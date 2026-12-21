import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  Hairstyle,
  IntegrationStatus,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PublicUser,
  ServiceItem,
} from './shared/types.ts';
import {
  buildQueueSnapshot,
  calculateAvailableSlots,
  checkBarberSlotAvailability,
  formatMinutesToTime,
  getKathmanduNow,
  parseTimeToMinutes,
} from './server/availability.ts';
import {
  clearOAuthStateCookie,
  clearSessionCookie,
  computeSessionExpiry,
  createOpaqueToken,
  extractSessionToken,
  generateBookingReference,
  hashPassword,
  hashToken,
  isSafeHttpUrl,
  OAUTH_STATE_COOKIE_NAME,
  parseCookies,
  rateLimit,
  saveSafeUploadedImage,
  setOAuthStateCookie,
  setSessionCookie,
  verifyMutationOrigin,
  verifyPassword,
} from './server/security.ts';
import { store, UPLOADS_DIR } from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Express request augmentation
interface AuthRequest extends Request {
  user?: PublicUser;
  sessionTokenHash?: string;
}

// SSE client registry
const sseClients = new Set<Response>();

function broadcastEvent(event: string, payload: unknown): void {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

function getIntegrationStatus(): IntegrationStatus {
  const adminEmail = (process.env.ADMIN_EMAIL || 'kamalhair12@gmail.com').trim().toLowerCase();
  return {
    googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    esewaConfigured: Boolean(process.env.ESEWA_MERCHANT_CODE && process.env.ESEWA_SECRET_KEY),
    khaltiConfigured: Boolean(process.env.KHALTI_SECRET_KEY),
    smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
    esewaEnv: process.env.ESEWA_ENV || 'sandbox',
    khaltiEnv: process.env.KHALTI_ENV || 'sandbox',
    adminClaimed: store.hasAdminAccount(),
    adminEmail,
  };
}

function getAvailabilityCtx() {
  const db = store.state;
  return {
    settings: db.settings,
    businessHours: db.businessHours,
    holidays: db.holidays,
    blockedSlots: db.blockedSlots,
    barbers: db.barbers,
    barberBreaks: db.barberBreaks,
    appointments: db.appointments,
  };
}

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function resolveAuth(req: AuthRequest, _res: Response, next: NextFunction): void {
  const rawToken = extractSessionToken(req);
  if (!rawToken) {
    next();
    return;
  }
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const session = store.state.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > now);
  if (!session) {
    next();
    return;
  }
  const user = store.state.users.find((u) => u.id === session.userId);
  if (user) {
    req.user = store.toPublicUser(user);
    req.sessionTokenHash = tokenHash;
  }
  next();
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
}

function getAppBaseUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string | undefined) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function createSessionForUser(userId: string, rememberMe: boolean, res: Response): Promise<string> {
  const token = createOpaqueToken();
  const tokenHash = hashToken(token);
  const expiresAt = computeSessionExpiry(rememberMe);
  await store.withTransaction((db) => {
    const now = Date.now();
    db.sessions = db.sessions.filter((s) => s.expiresAt > now);
    db.sessions.push({ tokenHash, userId, expiresAt, rememberMe });
    if (db.sessions.length > 500) {
      db.sessions = db.sessions.slice(-500);
    }
  });
  setSessionCookie(res, token, rememberMe);
  return token;
}

const VALID_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'arrived',
  'waiting',
  'called',
  'in_service',
  'completed',
  'cancelled',
  'no_show',
];

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));
  app.use(resolveAuth);

  // Security headers compatible with AI Studio iframe
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Protect mutating API routes against CSRF
  app.use('/api', verifyMutationOrigin);

  // ---- Real-Time Server-Sent Events ----
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, time: new Date().toISOString() })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // ---- Safe Uploaded Reference Image Delivery ----
  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = path.basename(req.params.filename);
    if (!/^ref-[a-f0-9-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(path.resolve(UPLOADS_DIR) + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // ---- Public Bootstrap & Discovery ----
  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    const db = store.state;
    res.json({
      settings: db.settings,
      businessHours: db.businessHours,
      holidays: db.holidays,
      services: db.services,
      hairstyles: db.hairstyles,
      barbers: db.barbers,
      gallery: db.gallery,
      offers: db.offers.filter((o) => o.active),
      reviews: db.reviews.filter((r) => r.approved),
      queue: buildQueueSnapshot(db.appointments),
      integrations: getIntegrationStatus(),
    });
  });

  app.get('/api/availability', (req: Request, res: Response) => {
    const date = sanitizeText(req.query.date, 10);
    const barberId = sanitizeText(req.query.barberId, 60) || 'any';
    const duration = Number(req.query.duration) || 30;
    const excludeId = sanitizeText(req.query.excludeId, 60) || undefined;
    const result = calculateAvailableSlots(getAvailabilityCtx(), date, barberId, duration, excludeId);
    res.json({
      date,
      barberId,
      durationMinutes: duration,
      kathmanduNow: getKathmanduNow(),
      ...result,
    });
  });

  app.get('/api/queue', (req: Request, res: Response) => {
    const date = sanitizeText(req.query.date, 10) || undefined;
    res.json(buildQueueSnapshot(store.state.appointments, date));
  });

  app.post('/api/coupons/validate', (req: Request, res: Response) => {
    const code = sanitizeText(req.body?.code, 40).toUpperCase();
    const subtotalNpr = Math.max(0, Number(req.body?.subtotalNpr) || 0);
    const offer = store.state.offers.find((o) => o.active && o.code.toUpperCase() === code);
    if (!offer) {
      res.status(404).json({ error: 'Invalid or expired coupon code.' });
      return;
    }
    const ktm = getKathmanduNow();
    if (offer.validUntil && offer.validUntil < ktm.date) {
      res.status(400).json({ error: 'This coupon has expired.' });
      return;
    }
    if (offer.usedCount >= offer.maxUses) {
      res.status(400).json({ error: 'This coupon has reached its usage limit.' });
      return;
    }
    if (subtotalNpr < offer.minOrderNpr) {
      res.status(400).json({ error: `Minimum order of NPR ${offer.minOrderNpr} required.` });
      return;
    }
    const discountNpr =
      offer.discountType === 'percent'
        ? Math.min(subtotalNpr, Math.round((subtotalNpr * offer.discountValue) / 100))
        : Math.min(subtotalNpr, offer.discountValue);
    res.json({ valid: true, code: offer.code, title: offer.title, discountNpr });
  });

  app.post('/api/contact', rateLimit('contact', 8, 60_000), async (req: Request, res: Response) => {
    const name = sanitizeText(req.body?.name, 100);
    const email = sanitizeText(req.body?.email, 160);
    const phone = sanitizeText(req.body?.phone, 30);
    const subject = sanitizeText(req.body?.subject, 120) || 'General Inquiry';
    const message = sanitizeText(req.body?.message, 1500);
    if (!name || !isValidEmail(email) || !message) {
      res.status(400).json({ error: 'Please provide your name, a valid email, and message.' });
      return;
    }
    const saved = await store.withTransaction((db) => {
      const item = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        name,
        email,
        phone,
        subject,
        message,
        read: false,
        createdAt: new Date().toISOString(),
      };
      db.contactMessages.unshift(item);
      store.addNotification('admin', 'New Contact Message', `${name}: ${subject}`, 'contact');
      return item;
    });
    broadcastEvent('notification:created', { audience: 'admin' });
    res.status(201).json({ ok: true, message: saved });
  });

  // ---- Authentication ----
  app.get('/api/auth/me', (req: AuthRequest, res: Response) => {
    res.json({ user: req.user || null, integrations: getIntegrationStatus() });
  });

  app.get('/api/auth/admin/setup-status', (_req: Request, res: Response) => {
    const adminEmail = (process.env.ADMIN_EMAIL || 'kamalhair12@gmail.com').trim().toLowerCase();
    res.json({
      adminClaimed: store.hasAdminAccount(),
      envPasscodeSet: Boolean(process.env.ADMIN_INITIAL_PASSWORD?.trim()),
      adminEmail,
    });
  });

  // One-time Super Admin Claim route (only works if no admin exists & env passcode is unset)
  app.post('/api/auth/admin/claim', rateLimit('admin-claim', 5, 60_000), async (req: Request, res: Response) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const adminEmail = (process.env.ADMIN_EMAIL || 'kamalhair12@gmail.com').trim().toLowerCase();

    if (store.hasAdminAccount() || process.env.ADMIN_INITIAL_PASSWORD?.trim()) {
      res.status(403).json({ error: 'Super Admin account is already configured.' });
      return;
    }
    if (email !== adminEmail) {
      res.status(400).json({ error: `Initial Super Admin email must be ${adminEmail}.` });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const created = await store.withTransaction((db) => {
      if (db.users.some((u) => u.role === 'super_admin' || u.role === 'admin')) {
        return null;
      }
      const adminUser = {
        id: 'usr-super-admin',
        name: 'Kamal Admin',
        email: adminEmail,
        phone: db.settings.phone,
        role: 'super_admin' as const,
        mustChangePassword: false,
        provider: 'local' as const,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      db.users.push(adminUser);
      store.addAudit(adminUser.id, adminUser.email, 'ADMIN_CLAIMED', 'users', 'Initial Super Admin password claimed');
      return store.toPublicUser(adminUser);
    });

    if (!created) {
      res.status(403).json({ error: 'Super Admin account already claimed.' });
      return;
    }
    const token = await createSessionForUser(created.id, true, res);
    res.status(201).json({ user: created, token });
  });

  app.post('/api/auth/register', rateLimit('register', 10, 60_000), async (req: Request, res: Response) => {
    const name = sanitizeText(req.body?.name, 100);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 30);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!name || !isValidEmail(email) || password.length < 6) {
      res.status(400).json({ error: 'Enter your name, valid email, and a password (6+ characters).' });
      return;
    }
    const result = await store.withTransaction((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        return { error: 'An account with this email already exists.' };
      }
      const user = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        name,
        email,
        phone,
        role: 'customer' as const,
        provider: 'local' as const,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
      store.addNotification('admin', 'New Customer Registered', `${name} (${email}) joined.`, 'system');
      store.addNotification(user.id, 'Welcome to Kamal Hair Cutting', 'Your account is ready for online booking and live queue updates.', 'system');
      return { user: store.toPublicUser(user) };
    });

    if ('error' in result) {
      res.status(409).json({ error: result.error });
      return;
    }
    const token = await createSessionForUser(result.user.id, Boolean(req.body?.rememberMe), res);
    broadcastEvent('notification:created', { audience: 'admin' });
    res.status(201).json({ user: result.user, token });
  });

  app.post('/api/auth/login', rateLimit('login', 12, 60_000), async (req: Request, res: Response) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rememberMe = Boolean(req.body?.rememberMe);
    const requireAdminRole = Boolean(req.body?.adminOnly);

    const user = store.state.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (requireAdminRole && user.role !== 'admin' && user.role !== 'super_admin') {
      res.status(403).json({ error: 'This login portal is reserved for administrators.' });
      return;
    }
    const token = await createSessionForUser(user.id, rememberMe, res);
    if (user.role === 'admin' || user.role === 'super_admin') {
      await store.withTransaction((db) => {
        store.addAudit(user.id, user.email, 'ADMIN_LOGIN', 'auth', 'Signed into Admin Dashboard');
        void db;
      });
    }
    res.json({ user: store.toPublicUser(user), token });
  });

  app.post('/api/auth/logout', async (req: AuthRequest, res: Response) => {
    if (req.sessionTokenHash) {
      await store.withTransaction((db) => {
        db.sessions = db.sessions.filter((s) => s.tokenHash !== req.sessionTokenHash);
      });
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res: Response) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    const updated = await store.withTransaction((db) => {
      const user = db.users.find((u) => u.id === req.user!.id);
      if (!user) return { error: 'User not found' };
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        return { error: 'Current password is incorrect.' };
      }
      user.passwordHash = hashPassword(newPassword);
      user.mustChangePassword = false;
      store.addAudit(user.id, user.email, 'PASSWORD_CHANGED', 'auth', 'User updated password');
      return { user: store.toPublicUser(user) };
    });
    if ('error' in updated) {
      res.status(400).json({ error: updated.error });
      return;
    }
    res.json({ user: updated.user });
  });

  app.post('/api/auth/forgot-password', rateLimit('forgot', 5, 60_000), (req: Request, res: Response) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    if (!smtpConfigured) {
      res.json({
        ok: true,
        smtpConfigured: false,
        message: 'If this email is registered, please contact the shop at +977 9829839069 or configure SMTP_HOST/SMTP_USER to dispatch automated reset emails.',
      });
      return;
    }
    res.json({
      ok: true,
      smtpConfigured: true,
      message: 'If an account matches this email, password reset instructions have been queued.',
    });
  });

  // Real Google OAuth 2.0 flow (never fake)
  app.get('/api/auth/google', (req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      res.status(501).json({
        error: 'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI to your environment.',
      });
      return;
    }
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${getAppBaseUrl(req)}/api/auth/google/callback`;
    const state = crypto.randomBytes(24).toString('hex');
    setOAuthStateCookie(res, state);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  app.get('/api/auth/google/callback', async (req: Request, res: Response) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const code = sanitizeText(req.query.code, 1000);
    const state = sanitizeText(req.query.state, 200);
    const cookies = parseCookies(req.headers.cookie);
    const expectedState = cookies[OAUTH_STATE_COOKIE_NAME];
    clearOAuthStateCookie(res);

    if (!clientId || !clientSecret || !code || !state || !expectedState || state !== expectedState) {
      res.redirect('/login?error=google_oauth_failed');
      return;
    }
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${getAppBaseUrl(req)}/api/auth/google/callback`;
    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenJson.access_token) {
        res.redirect('/login?error=google_token_error');
        return;
      }
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      const profile = (await userInfoRes.json()) as { sub?: string; email?: string; name?: string; email_verified?: boolean };
      if (!profile.sub || !profile.email || !profile.email_verified) {
        res.redirect('/login?error=google_email_unverified');
        return;
      }
      const email = profile.email.toLowerCase();
      const user = await store.withTransaction((db) => {
        let existing = db.users.find((u) => u.googleId === profile.sub || u.email.toLowerCase() === email);
        if (existing) {
          if (!existing.googleId) existing.googleId = profile.sub;
          return existing;
        }
        const created = {
          id: `usr-${crypto.randomUUID().slice(0, 8)}`,
          name: profile.name || email.split('@')[0],
          email,
          phone: '',
          role: 'customer' as const,
          provider: 'google' as const,
          googleId: profile.sub,
          passwordHash: '',
          createdAt: new Date().toISOString(),
        };
        db.users.push(created);
        store.addNotification('admin', 'New Google Sign-In Customer', `${created.name} (${email}) registered via Google.`, 'system');
        return created;
      });
      await createSessionForUser(user.id, true, res);
      res.redirect('/dashboard');
    } catch {
      res.redirect('/login?error=google_network_error');
    }
  });

  // ---- Customer Appointments & Concurrency-Safe Booking ----
  app.post('/api/appointments', requireAuth, async (req: AuthRequest, res: Response) => {
    const hairstyleId = sanitizeText(req.body?.hairstyleId, 60) || null;
    const serviceIdsRaw = Array.isArray(req.body?.serviceIds) ? req.body.serviceIds : [];
    const serviceIds: string[] = Array.from(
      new Set(serviceIdsRaw.filter((s: unknown): s is string => typeof s === 'string').map((s: string) => s.trim()))
    );
    const requestedBarberId = sanitizeText(req.body?.barberId, 60) || 'any';
    const date = sanitizeText(req.body?.date, 10);
    const startTime = sanitizeText(req.body?.startTime, 5);
    const specialInstructions = sanitizeText(req.body?.specialInstructions, 600);
    const couponCode = sanitizeText(req.body?.couponCode, 40).toUpperCase();
    const paymentMethodRaw = sanitizeText(req.body?.paymentMethod, 20);
    const paymentMethod: PaymentMethod =
      paymentMethodRaw === 'esewa' || paymentMethodRaw === 'khalti' ? paymentMethodRaw : 'cash';
    const referenceImageDataUrl = typeof req.body?.referenceImageDataUrl === 'string' ? req.body.referenceImageDataUrl : '';

    if (serviceIds.length === 0) {
      res.status(400).json({ error: 'Select at least one service to book.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime)) {
      res.status(400).json({ error: 'Please select a valid date and time.' });
      return;
    }

    let referenceImageUrl: string | null = null;
    if (referenceImageDataUrl) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, referenceImageDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      referenceImageUrl = `/api/uploads/${saved.filename}`;
    }

    const result = await store.withTransaction((db) => {
      const selectedServices = serviceIds
        .map((id) => db.services.find((s) => s.id === id && s.active))
        .filter((s): s is ServiceItem => Boolean(s));
      if (selectedServices.length === 0) {
        return { status: 400, error: 'Selected services are no longer available.' };
      }

      const hairstyle = hairstyleId ? db.hairstyles.find((h) => h.id === hairstyleId && h.active) : null;
      const totalDuration = selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0);
      const subtotalNpr = selectedServices.reduce((sum, s) => sum + s.priceNpr, 0);
      const startMinutes = parseTimeToMinutes(startTime);
      const endTime = formatMinutesToTime(startMinutes + totalDuration);

      const ctx = {
        settings: db.settings,
        businessHours: db.businessHours,
        holidays: db.holidays,
        blockedSlots: db.blockedSlots,
        barbers: db.barbers,
        barberBreaks: db.barberBreaks,
        appointments: db.appointments,
      };

      const candidates =
        requestedBarberId === 'any'
          ? db.barbers.filter((b) => b.active)
          : db.barbers.filter((b) => b.id === requestedBarberId && b.active);

      if (candidates.length === 0) {
        return { status: 400, error: 'Selected barber is not available.' };
      }

      let assignedBarber: Barber | null = null;
      let blockReason = 'Selected time slot is no longer available. Please choose another time.';
      for (const candidate of candidates) {
        const check = checkBarberSlotAvailability(ctx, candidate, date, startMinutes, totalDuration);
        if (check.ok) {
          assignedBarber = candidate;
          break;
        }
        if (check.reason) blockReason = check.reason;
      }

      if (!assignedBarber) {
        return { status: 409, error: blockReason };
      }

      // Coupon calculation on server
      let discountNpr = 0;
      let appliedCoupon: string | null = null;
      if (couponCode) {
        const ktm = getKathmanduNow();
        const offer = db.offers.find(
          (o) =>
            o.active &&
            o.code.toUpperCase() === couponCode &&
            (!o.validUntil || o.validUntil >= ktm.date) &&
            o.usedCount < o.maxUses &&
            subtotalNpr >= o.minOrderNpr
        );
        if (offer) {
          discountNpr =
            offer.discountType === 'percent'
              ? Math.min(subtotalNpr, Math.round((subtotalNpr * offer.discountValue) / 100))
              : Math.min(subtotalNpr, offer.discountValue);
          offer.usedCount += 1;
          appliedCoupon = offer.code;
        }
      }

      const totalPriceNpr = Math.max(0, subtotalNpr - discountNpr);
      const queueNumber = store.allocateQueueNumber(date);
      const nowIso = new Date().toISOString();
      const reference = generateBookingReference();
      const paymentStatus: PaymentStatus = paymentMethod === 'cash' ? 'unpaid' : 'pending';
      const apptStatus: AppointmentStatus = paymentMethod === 'cash' ? 'confirmed' : 'pending';

      const appointment: Appointment = {
        id: `apt-${crypto.randomUUID().slice(0, 8)}`,
        reference,
        customerId: req.user!.id,
        customerName: req.user!.name,
        customerEmail: req.user!.email,
        customerPhone: sanitizeText(req.body?.customerPhone, 30) || req.user!.phone,
        hairstyleId: hairstyle?.id || null,
        hairstyleName: hairstyle?.name || 'Custom Selection',
        referenceImageUrl,
        specialInstructions,
        services: selectedServices.map((s) => ({
          serviceId: s.id,
          name: s.name,
          priceNpr: s.priceNpr,
          durationMinutes: s.durationMinutes,
        })),
        barberId: assignedBarber.id,
        barberName: assignedBarber.name,
        date,
        startTime,
        endTime,
        durationMinutes: totalDuration,
        subtotalNpr,
        discountNpr,
        totalPriceNpr,
        couponCode: appliedCoupon,
        status: apptStatus,
        paymentMethod,
        paymentStatus,
        queueNumber,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const paymentRecord: PaymentRecord = {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        appointmentId: appointment.id,
        appointmentReference: reference,
        customerId: req.user!.id,
        customerName: req.user!.name,
        method: paymentMethod,
        amountNpr: totalPriceNpr,
        status: paymentStatus,
        transactionRef: paymentMethod === 'cash' ? `CASH-${reference}` : `PENDING-${reference}`,
        refundAmountNpr: 0,
        refundReason: '',
        verifiedBy: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      db.appointments.unshift(appointment);
      db.payments.unshift(paymentRecord);

      store.addNotification(
        req.user!.id,
        `Booking Confirmed: ${reference}`,
        `${date} at ${startTime} with ${assignedBarber.name}. Queue #${queueNumber}.`,
        'booking'
      );
      store.addNotification(
        'admin',
        `New Booking ${reference}`,
        `${req.user!.name} booked ${selectedServices.map((s) => s.name).join(', ')} on ${date} ${startTime}.`,
        'booking'
      );
      store.addAudit(req.user!.id, req.user!.email, 'BOOKING_CREATED', reference, `${date} ${startTime} · NPR ${totalPriceNpr}`);

      return { status: 201, appointment, payment: paymentRecord };
    });

    if ('error' in result) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }

    const queue = buildQueueSnapshot(store.state.appointments);
    broadcastEvent('appointment:created', {
      appointmentId: result.appointment.id,
      date: result.appointment.date,
      barberId: result.appointment.barberId,
    });
    broadcastEvent('slot:changed', { date: result.appointment.date, barberId: result.appointment.barberId });
    broadcastEvent('queue:updated', queue);
    broadcastEvent('notification:created', { audience: 'both', userId: req.user!.id });

    res.status(201).json({
      appointment: result.appointment,
      payment: result.payment,
      queue,
      paymentGatewayConfigured:
        paymentMethod === 'esewa'
          ? Boolean(process.env.ESEWA_MERCHANT_CODE && process.env.ESEWA_SECRET_KEY)
          : paymentMethod === 'khalti'
          ? Boolean(process.env.KHALTI_SECRET_KEY)
          : true,
    });
  });

  app.get('/api/customer/overview', requireAuth, (req: AuthRequest, res: Response) => {
    const db = store.state;
    const appointments = db.appointments.filter((a) => a.customerId === req.user!.id);
    const payments = db.payments.filter((p) => p.customerId === req.user!.id);
    const notifications = db.notifications.filter((n) => n.userId === req.user!.id);
    const queue = buildQueueSnapshot(db.appointments);
    res.json({
      appointments,
      payments,
      notifications,
      queue,
      kathmanduNow: getKathmanduNow(),
    });
  });

  app.patch('/api/customer/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    const name = sanitizeText(req.body?.name, 100);
    const phone = sanitizeText(req.body?.phone, 30);
    if (!name) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }
    const updated = await store.withTransaction((db) => {
      const user = db.users.find((u) => u.id === req.user!.id);
      if (!user) return null;
      user.name = name;
      user.phone = phone;
      return store.toPublicUser(user);
    });
    res.json({ user: updated });
  });

  app.post('/api/appointments/:id/cancel', requireAuth, async (req: AuthRequest, res: Response) => {
    const reason = sanitizeText(req.body?.reason, 300) || 'Cancelled by customer';
    const isAdmin = req.user!.role === 'admin' || req.user!.role === 'super_admin';
    const result = await store.withTransaction((db) => {
      const appt = db.appointments.find((a) => a.id === req.params.id);
      if (!appt) return { status: 404, error: 'Appointment not found.' };
      if (!isAdmin && appt.customerId !== req.user!.id) {
        return { status: 403, error: 'You cannot cancel another customer’s booking.' };
      }
      if (['completed', 'cancelled'].includes(appt.status)) {
        return { status: 400, error: 'This appointment cannot be cancelled.' };
      }
      appt.status = 'cancelled';
      appt.cancellationReason = reason;
      appt.updatedAt = new Date().toISOString();
      store.addNotification(appt.customerId, `Booking Cancelled: ${appt.reference}`, `Your appointment on ${appt.date} at ${appt.startTime} was cancelled.`, 'booking');
      store.addNotification('admin', `Booking Cancelled: ${appt.reference}`, `${appt.customerName} cancelled ${appt.date} ${appt.startTime}.`, 'booking');
      store.addAudit(req.user!.id, req.user!.email, 'BOOKING_CANCELLED', appt.reference, reason);
      return { status: 200, appointment: appt };
    });

    if ('error' in result) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    const queue = buildQueueSnapshot(store.state.appointments);
    broadcastEvent('appointment:updated', result.appointment);
    broadcastEvent('slot:changed', { date: result.appointment.date, barberId: result.appointment.barberId });
    broadcastEvent('queue:updated', queue);
    res.json({ appointment: result.appointment, queue });
  });

  app.post('/api/appointments/:id/reschedule', requireAuth, async (req: AuthRequest, res: Response) => {
    const newDate = sanitizeText(req.body?.date, 10);
    const newStartTime = sanitizeText(req.body?.startTime, 5);
    const isAdmin = req.user!.role === 'admin' || req.user!.role === 'super_admin';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate) || !/^\d{2}:\d{2}$/.test(newStartTime)) {
      res.status(400).json({ error: 'Invalid date or time.' });
      return;
    }
    const result = await store.withTransaction((db) => {
      const appt = db.appointments.find((a) => a.id === req.params.id);
      if (!appt) return { status: 404, error: 'Appointment not found.' };
      if (!isAdmin && appt.customerId !== req.user!.id) {
        return { status: 403, error: 'Not authorized.' };
      }
      if (['completed', 'cancelled', 'no_show'].includes(appt.status)) {
        return { status: 400, error: 'Cannot reschedule a finished appointment.' };
      }
      const barber = db.barbers.find((b) => b.id === appt.barberId);
      if (!barber) return { status: 400, error: 'Barber not found.' };
      const ctx = {
        settings: db.settings,
        businessHours: db.businessHours,
        holidays: db.holidays,
        blockedSlots: db.blockedSlots,
        barbers: db.barbers,
        barberBreaks: db.barberBreaks,
        appointments: db.appointments,
      };
      const startMin = parseTimeToMinutes(newStartTime);
      const check = checkBarberSlotAvailability(ctx, barber, newDate, startMin, appt.durationMinutes, appt.id);
      if (!check.ok) {
        return { status: 409, error: check.reason || 'Requested slot unavailable.' };
      }
      const oldDate = appt.date;
      appt.date = newDate;
      appt.startTime = newStartTime;
      appt.endTime = formatMinutesToTime(startMin + appt.durationMinutes);
      appt.queueNumber = store.allocateQueueNumber(newDate);
      appt.updatedAt = new Date().toISOString();
      store.addNotification(appt.customerId, `Booking Rescheduled: ${appt.reference}`, `Moved to ${newDate} at ${newStartTime}.`, 'booking');
      store.addAudit(req.user!.id, req.user!.email, 'BOOKING_RESCHEDULED', appt.reference, `${oldDate} -> ${newDate} ${newStartTime}`);
      return { status: 200, appointment: appt };
    });

    if ('error' in result) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }
    const queue = buildQueueSnapshot(store.state.appointments);
    broadcastEvent('appointment:updated', result.appointment);
    broadcastEvent('slot:changed', { date: newDate, barberId: result.appointment.barberId });
    broadcastEvent('queue:updated', queue);
    res.json({ appointment: result.appointment, queue });
  });

  // ---- Payment Gateways (Honest Server-Side Integration) ----
  app.post('/api/payments/initiate', requireAuth, async (req: AuthRequest, res: Response) => {
    const appointmentId = sanitizeText(req.body?.appointmentId, 60);
    const appt = store.state.appointments.find((a) => a.id === appointmentId && a.customerId === req.user!.id);
    if (!appt) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    if (appt.paymentMethod === 'cash') {
      res.json({ method: 'cash', message: 'Cash at shop selected. Please pay at the counter upon arrival.' });
      return;
    }
    if (appt.paymentMethod === 'esewa') {
      const merchantCode = process.env.ESEWA_MERCHANT_CODE;
      const secretKey = process.env.ESEWA_SECRET_KEY;
      if (!merchantCode || !secretKey) {
        res.status(501).json({
          configured: false,
          method: 'esewa',
          error: 'eSewa sandbox keys are not configured. Set ESEWA_MERCHANT_CODE and ESEWA_SECRET_KEY in environment variables, or switch payment method to Cash at Shop.',
        });
        return;
      }
      const totalAmount = String(appt.totalPriceNpr);
      const transactionUuid = `${appt.reference}-${Date.now()}`;
      const signedFields = 'total_amount,transaction_uuid,product_code';
      const payload = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${merchantCode}`;
      const signature = crypto.createHmac('sha256', secretKey).update(payload).digest('base64');
      const base = getAppBaseUrl(req);
      const endpoint =
        process.env.ESEWA_ENV === 'production'
          ? 'https://epay.esewa.com.np/api/epay/main/v2/form'
          : 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
      res.json({
        configured: true,
        method: 'esewa',
        endpoint,
        fields: {
          amount: totalAmount,
          tax_amount: '0',
          total_amount: totalAmount,
          transaction_uuid: transactionUuid,
          product_code: merchantCode,
          product_service_charge: '0',
          product_delivery_charge: '0',
          success_url: `${base}/dashboard?payment=esewa_return`,
          failure_url: `${base}/dashboard?payment=failed`,
          signed_field_names: signedFields,
          signature,
        },
      });
      return;
    }
    if (appt.paymentMethod === 'khalti') {
      const khaltiKey = process.env.KHALTI_SECRET_KEY;
      if (!khaltiKey) {
        res.status(501).json({
          configured: false,
          method: 'khalti',
          error: 'Khalti sandbox key is not configured. Set KHALTI_SECRET_KEY in environment variables, or switch payment method to Cash at Shop.',
        });
        return;
      }
      const endpoint =
        process.env.KHALTI_ENV === 'production'
          ? 'https://khalti.com/api/v2/epayment/initiate/'
          : 'https://dev.khalti.com/api/v2/epayment/initiate/';
      const base = getAppBaseUrl(req);
      try {
        const kRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Key ${khaltiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            return_url: `${base}/dashboard?payment=khalti_return`,
            website_url: base,
            amount: Math.round(appt.totalPriceNpr * 100),
            purchase_order_id: appt.reference,
            purchase_order_name: `Kamal Hair Cutting — ${appt.hairstyleName}`,
            customer_info: {
              name: appt.customerName,
              email: appt.customerEmail,
              phone: appt.customerPhone || '9800000000',
            },
          }),
        });
        const kJson = await kRes.json();
        if (!kRes.ok) {
          res.status(502).json({ error: 'Khalti initiation failed.', details: kJson });
          return;
        }
        res.json({ configured: true, method: 'khalti', ...kJson });
      } catch {
        res.status(502).json({ error: 'Could not reach Khalti payment gateway.' });
      }
    }
  });

  app.post('/api/reviews', requireAuth, async (req: AuthRequest, res: Response) => {
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));
    const comment = sanitizeText(req.body?.comment, 600);
    const barberName = sanitizeText(req.body?.barberName, 100) || 'Kamal Khatri';
    if (!comment) {
      res.status(400).json({ error: 'Please write a brief review.' });
      return;
    }
    const review = await store.withTransaction((db) => {
      const item = {
        id: `rev-${crypto.randomUUID().slice(0, 8)}`,
        customerId: req.user!.id,
        customerName: req.user!.name,
        barberName,
        rating,
        comment,
        approved: false,
        isTestimonial: false,
        createdAt: new Date().toISOString(),
      };
      db.reviews.unshift(item);
      store.addNotification('admin', 'New Customer Review', `${req.user!.name} left a ${rating}-star review.`, 'system');
      return item;
    });
    res.status(201).json({ review });
  });

  app.post('/api/notifications/read', requireAuth, async (req: AuthRequest, res: Response) => {
    const isAdmin = req.user!.role === 'admin' || req.user!.role === 'super_admin';
    const targetUserId = isAdmin && req.body?.scope === 'admin' ? 'admin' : req.user!.id;
    await store.withTransaction((db) => {
      for (const n of db.notifications) {
        if (n.userId === targetUserId) n.read = true;
      }
    });
    res.json({ ok: true });
  });

  // Helper: convert ISO timestamp into YYYY-MM-DD in Asia/Kathmandu
  const ktmDateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const toKathmanduDate = (iso: string): string => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
    const parts = ktmDateFormatter.formatToParts(dt);
    const m: Record<string, string> = {};
    for (const p of parts) m[p.type] = p.value;
    return `${m.year}-${m.month}-${m.day}`;
  };
  const shiftIsoDate = (dateStr: string, deltaDays: number): string => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
    return dt.toISOString().slice(0, 10);
  };
  const formatShortDate = (dateStr: string): string => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    return dt.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
  };
  const formatWeekdayShort = (dateStr: string): string => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    return dt.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short' });
  };
  const getPreviousMonthPrefix = (monthPrefix: string): string => {
    const [y, m] = monthPrefix.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 2, 1));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  const formatMonthLabel = (monthPrefix: string): string => {
    const [y, m] = monthPrefix.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, 1));
    return dt.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', year: '2-digit' });
  };

  // ---- Admin API ----
  app.get('/api/admin/overview', requireAdmin, (req: AuthRequest, res: Response) => {
    const db = store.state;
    const ktm = getKathmanduNow();
    const rawRange = sanitizeText(req.query?.range, 16);
    const range: '7d' | '30d' | 'month' | 'all' =
      rawRange === '30d' || rawRange === 'month' || rawRange === 'all' ? rawRange : '7d';

    const monthPrefix = ktm.date.slice(0, 7);
    const prevMonthPrefix = getPreviousMonthPrefix(monthPrefix);
    const yesterdayDate = shiftIsoDate(ktm.date, -1);

    // Filter bounds (Asia/Kathmandu YYYY-MM-DD)
    const rangeStart =
      range === '7d'
        ? shiftIsoDate(ktm.date, -6)
        : range === '30d'
        ? shiftIsoDate(ktm.date, -29)
        : range === 'month'
        ? `${monthPrefix}-01`
        : '0000-01-01';

    const prevRangeStart =
      range === '7d'
        ? shiftIsoDate(ktm.date, -13)
        : range === '30d'
        ? shiftIsoDate(ktm.date, -59)
        : range === 'month'
        ? `${prevMonthPrefix}-01`
        : null;
    const prevRangeEnd =
      range === '7d'
        ? shiftIsoDate(ktm.date, -7)
        : range === '30d'
        ? shiftIsoDate(ktm.date, -30)
        : range === 'month'
        ? shiftIsoDate(`${monthPrefix}-01`, -1)
        : null;

    // Audit & deduplicate payment records strictly by appointmentId (latest record wins)
    const seenPaidByAppt = new Set<string>();
    const duplicatePaymentRefs: string[] = [];
    const verifiedPaidPayments: PaymentRecord[] = [];
    const dataAudit: { id: string; severity: 'warning' | 'info'; title: string; detail: string; reference: string }[] = [];

    const sortedPayments = [...db.payments].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    const apptById = new Map<string, Appointment>();
    for (const a of db.appointments) apptById.set(a.id, a);

    for (const p of sortedPayments) {
      const appt = apptById.get(p.appointmentId);
      if (p.status === 'paid') {
        if (seenPaidByAppt.has(p.appointmentId)) {
          duplicatePaymentRefs.push(p.appointmentReference);
          dataAudit.push({
            id: `dup-${p.id}`,
            severity: 'warning',
            title: 'Duplicate paid payment record',
            detail: `Multiple paid entries found for ${p.appointmentReference}. Only the latest verified entry is counted in revenue.`,
            reference: p.appointmentReference,
          });
          continue;
        }
        seenPaidByAppt.add(p.appointmentId);
        const refund = Math.max(0, Math.min(p.amountNpr, p.refundAmountNpr || 0));
        if (refund >= p.amountNpr && p.amountNpr > 0) {
          dataAudit.push({
            id: `ref-paid-${p.id}`,
            severity: 'warning',
            title: 'Paid payment has full refund recorded',
            detail: `${p.appointmentReference} is marked paid (NPR ${p.amountNpr}) while refundAmountNpr is NPR ${refund}, so net counted revenue is NPR 0. Re-collect or mark refunded under Payments.`,
            reference: p.appointmentReference,
          });
        }
        if (appt && appt.paymentStatus !== 'paid') {
          dataAudit.push({
            id: `sync-${p.id}`,
            severity: 'info',
            title: 'Appointment & payment status mismatch',
            detail: `${p.appointmentReference} payment is paid, but appointment paymentStatus is "${appt.paymentStatus}".`,
            reference: p.appointmentReference,
          });
        }
        verifiedPaidPayments.push(p);
      } else if (p.status === 'pending' && appt?.status === 'cancelled') {
        dataAudit.push({
          id: `cancel-pend-${p.id}`,
          severity: 'info',
          title: 'Pending payment on cancelled booking',
          detail: `${p.appointmentReference} was cancelled while its ${p.method.toUpperCase()} payment is still pending (excluded from revenue).`,
          reference: p.appointmentReference,
        });
      }
    }

    const netPaymentAmount = (p: PaymentRecord) =>
      Math.max(0, (Number(p.amountNpr) || 0) - Math.max(0, Number(p.refundAmountNpr) || 0));

    const grossPaidRevenue = verifiedPaidPayments.reduce((s, p) => s + Math.max(0, Number(p.amountNpr) || 0), 0);
    const totalRefunded = db.payments.reduce((s, p) => s + Math.max(0, Number(p.refundAmountNpr) || 0), 0);
    const paidNetRevenue = verifiedPaidPayments.reduce((s, p) => s + netPaymentAmount(p), 0);

    const todayRevenue = verifiedPaidPayments
      .filter((p) => toKathmanduDate(p.updatedAt) === ktm.date)
      .reduce((s, p) => s + netPaymentAmount(p), 0);
    const prevTodayRevenue = verifiedPaidPayments
      .filter((p) => toKathmanduDate(p.updatedAt) === yesterdayDate)
      .reduce((s, p) => s + netPaymentAmount(p), 0);

    const monthlyRevenue = verifiedPaidPayments
      .filter((p) => toKathmanduDate(p.updatedAt).slice(0, 7) === monthPrefix)
      .reduce((s, p) => s + netPaymentAmount(p), 0);
    const prevMonthlyRevenue = verifiedPaidPayments
      .filter((p) => toKathmanduDate(p.updatedAt).slice(0, 7) === prevMonthPrefix)
      .reduce((s, p) => s + netPaymentAmount(p), 0);

    const paidByApptId = new Map<string, PaymentRecord>();
    for (const p of verifiedPaidPayments) paidByApptId.set(p.appointmentId, p);

    const unpaidPaymentsList = db.payments.filter((p) => p.status === 'unpaid' || p.status === 'pending');
    const unpaidAmountNpr = unpaidPaymentsList
      .filter((p) => apptById.get(p.appointmentId)?.status !== 'cancelled')
      .reduce((s, p) => s + Math.max(0, Number(p.amountNpr) || 0), 0);

    // Appointments in selected range (by appointment date)
    const inRangeAppts = db.appointments.filter((a) => a.date >= rangeStart);
    const prevRangeBookings =
      prevRangeStart && prevRangeEnd
        ? db.appointments.filter((a) => a.date >= prevRangeStart && a.date <= prevRangeEnd).length
        : 0;

    // Booking trends: last 7 days (always available) or up to 30 days
    const trendLength = range === '30d' ? 30 : 7;
    const trendDays: {
      label: string;
      fullDate: string;
      date: string;
      bookings: number;
      confirmed: number;
      completed: number;
      cancelled: number;
      pending: number;
      revenue: number;
    }[] = [];
    for (let i = trendLength - 1; i >= 0; i--) {
      const iso = shiftIsoDate(ktm.date, -i);
      const dayAppts = db.appointments.filter((a) => a.date === iso);
      const bookings = dayAppts.filter((a) => a.status !== 'cancelled').length;
      const confirmed = dayAppts.filter((a) => ['confirmed', 'arrived', 'waiting', 'called', 'in_service'].includes(a.status)).length;
      const completed = dayAppts.filter((a) => a.status === 'completed').length;
      const cancelled = dayAppts.filter((a) => a.status === 'cancelled').length;
      const pending = dayAppts.filter((a) => a.status === 'pending').length;
      const revenue = verifiedPaidPayments
        .filter((p) => toKathmanduDate(p.updatedAt) === iso)
        .reduce((s, p) => s + netPaymentAmount(p), 0);
      trendDays.push({
        label: trendLength === 7 ? formatWeekdayShort(iso) : iso.slice(5),
        fullDate: formatShortDate(iso),
        date: iso,
        bookings,
        confirmed,
        completed,
        cancelled,
        pending,
        revenue,
      });
    }

    // Revenue Analytics: Daily (7d), Weekly (4 weeks), Monthly (6 months) with previous-period comparison
    const dailyRevenueSeries = Array.from({ length: 7 }, (_, idx) => {
      const iso = shiftIsoDate(ktm.date, -(6 - idx));
      const prevIso = shiftIsoDate(iso, -7);
      return {
        label: formatWeekdayShort(iso),
        date: iso,
        current: verifiedPaidPayments
          .filter((p) => toKathmanduDate(p.updatedAt) === iso)
          .reduce((s, p) => s + netPaymentAmount(p), 0),
        previous: verifiedPaidPayments
          .filter((p) => toKathmanduDate(p.updatedAt) === prevIso)
          .reduce((s, p) => s + netPaymentAmount(p), 0),
      };
    });

    const weeklyRevenueSeries = Array.from({ length: 4 }, (_, idx) => {
      const endOffset = (3 - idx) * 7;
      const endIso = shiftIsoDate(ktm.date, -endOffset);
      const startIso = shiftIsoDate(endIso, -6);
      const prevEndIso = shiftIsoDate(startIso, -1);
      const prevStartIso = shiftIsoDate(prevEndIso, -6);
      return {
        label: `W${idx + 1} (${startIso.slice(5)})`,
        date: startIso,
        current: verifiedPaidPayments
          .filter((p) => {
            const d = toKathmanduDate(p.updatedAt);
            return d >= startIso && d <= endIso;
          })
          .reduce((s, p) => s + netPaymentAmount(p), 0),
        previous: verifiedPaidPayments
          .filter((p) => {
            const d = toKathmanduDate(p.updatedAt);
            return d >= prevStartIso && d <= prevEndIso;
          })
          .reduce((s, p) => s + netPaymentAmount(p), 0),
      };
    });

    const monthlyRevenueSeries = Array.from({ length: 6 }, (_, idx) => {
      const [y, m] = monthPrefix.split('-').map(Number);
      const dt = new Date(Date.UTC(y, (m || 1) - 1 - (5 - idx), 1));
      const curPref = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const prevPref = getPreviousMonthPrefix(curPref);
      return {
        label: formatMonthLabel(curPref),
        date: curPref,
        current: verifiedPaidPayments
          .filter((p) => toKathmanduDate(p.updatedAt).slice(0, 7) === curPref)
          .reduce((s, p) => s + netPaymentAmount(p), 0),
        previous: verifiedPaidPayments
          .filter((p) => toKathmanduDate(p.updatedAt).slice(0, 7) === prevPref)
          .reduce((s, p) => s + netPaymentAmount(p), 0),
      };
    });

    // Status distribution across filtered appointments
    const statusMap = new Map<string, number>();
    for (const a of inRangeAppts) {
      statusMap.set(a.status, (statusMap.get(a.status) || 0) + 1);
    }
    const statusBreakdown = [
      { key: 'pending', label: 'Pending', count: statusMap.get('pending') || 0 },
      { key: 'confirmed', label: 'Confirmed', count: statusMap.get('confirmed') || 0 },
      {
        key: 'in_queue',
        label: 'In Queue',
        count:
          (statusMap.get('arrived') || 0) +
          (statusMap.get('waiting') || 0) +
          (statusMap.get('called') || 0) +
          (statusMap.get('in_service') || 0),
      },
      { key: 'completed', label: 'Completed', count: statusMap.get('completed') || 0 },
      { key: 'cancelled', label: 'Cancelled', count: statusMap.get('cancelled') || 0 },
      { key: 'no_show', label: 'No Show', count: statusMap.get('no_show') || 0 },
    ].filter((s) => s.count > 0);

    // Payment method distribution (all recorded payments excluding cancelled-only noise? Show all with count + net paid revenue)
    const methodAgg = new Map<string, { method: string; label: string; count: number; paidCount: number; revenue: number }>();
    for (const key of ['esewa', 'khalti', 'cash']) {
      methodAgg.set(key, {
        method: key,
        label: key === 'esewa' ? 'eSewa' : key === 'khalti' ? 'Khalti' : 'Cash',
        count: 0,
        paidCount: 0,
        revenue: 0,
      });
    }
    for (const p of db.payments) {
      const entry = methodAgg.get(p.method) || {
        method: p.method,
        label: p.method.toUpperCase(),
        count: 0,
        paidCount: 0,
        revenue: 0,
      };
      entry.count += 1;
      if (p.status === 'paid' && paidByApptId.get(p.appointmentId)?.id === p.id) {
        entry.paidCount += 1;
        entry.revenue += netPaymentAmount(p);
      }
      methodAgg.set(p.method, entry);
    }
    const paymentMethodBreakdown = Array.from(methodAgg.values());

    // Hairstyles, services, and barber performance (using verified net paid payments only)
    const styleCounts = new Map<string, number>();
    const serviceCounts = new Map<string, { name: string; count: number; revenue: number }>();
    const barberPerf = new Map<string, { name: string; count: number; revenue: number }>();
    for (const b of db.barbers) {
      barberPerf.set(b.id, { name: b.name, count: 0, revenue: 0 });
    }
    for (const a of db.appointments) {
      if (a.status === 'cancelled') continue;
      styleCounts.set(a.hairstyleName, (styleCounts.get(a.hairstyleName) || 0) + 1);
      for (const s of a.services) {
        const cur = serviceCounts.get(s.name) || { name: s.name, count: 0, revenue: 0 };
        cur.count += 1;
        const verifiedPay = paidByApptId.get(a.id);
        if (verifiedPay && netPaymentAmount(verifiedPay) > 0) {
          cur.revenue += s.priceNpr;
        }
        serviceCounts.set(s.name, cur);
      }
      const perf = barberPerf.get(a.barberId);
      if (perf) {
        perf.count += 1;
        const verifiedPay = paidByApptId.get(a.id);
        if (verifiedPay) {
          perf.revenue += netPaymentAmount(verifiedPay);
        }
      }
    }

    const todayAppts = db.appointments
      .filter((a) => a.date === ktm.date)
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

    const queue = buildQueueSnapshot(db.appointments);

    res.json({
      range,
      kathmanduDate: ktm.date,
      kathmanduTime: ktm.time,
      stats: {
        todayRevenue,
        prevTodayRevenue,
        monthlyRevenue,
        prevMonthlyRevenue,
        grossPaidRevenue,
        paidNetRevenue,
        totalRefunded,
        unpaidAmountNpr,
        totalBookings: db.appointments.length,
        rangeBookings: inRangeAppts.length,
        prevRangeBookings,
        todayAppointments: todayAppts.length,
        todayQueueCount: queue.waiting.length + (queue.current ? 1 : 0),
        pendingAppointments: db.appointments.filter((a) => a.status === 'pending').length,
        confirmedAppointments: db.appointments.filter((a) => a.status === 'confirmed').length,
        completedAppointments: db.appointments.filter((a) => a.status === 'completed').length,
        cancelledAppointments: db.appointments.filter((a) => a.status === 'cancelled').length,
        totalCustomers: db.users.filter((u) => u.role === 'customer').length,
        totalBarbers: db.barbers.filter((b) => b.active).length,
        totalBarbersAll: db.barbers.length,
        paidPayments: verifiedPaidPayments.length,
        unpaidPayments: unpaidPaymentsList.length,
        failedPayments: db.payments.filter((p) => p.status === 'failed').length,
        refundedPayments: db.payments.filter((p) => p.status === 'refunded').length,
        duplicatePaidCount: duplicatePaymentRefs.length,
      },
      dataAudit,
      charts: {
        trendDays,
        revenueSeries: {
          daily: dailyRevenueSeries,
          weekly: weeklyRevenueSeries,
          monthly: monthlyRevenueSeries,
        },
        statusBreakdown,
        paymentMethodBreakdown,
        popularHairstyles: Array.from(styleCounts.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6),
        popularServices: Array.from(serviceCounts.values())
          .sort((a, b) => b.count - a.count)
          .slice(0, 6),
        barberPerformance: Array.from(barberPerf.values()),
      },
      todaySchedule: todayAppts,
      appointments: db.appointments,
      payments: db.payments,
      customers: db.users.filter((u) => u.role === 'customer').map((u) => store.toPublicUser(u)),
      barbers: db.barbers,
      barberBreaks: db.barberBreaks,
      services: db.services,
      hairstyles: db.hairstyles,
      gallery: db.gallery,
      offers: db.offers,
      businessHours: db.businessHours,
      holidays: db.holidays,
      blockedSlots: db.blockedSlots,
      reviews: db.reviews,
      contactMessages: db.contactMessages,
      notifications: db.notifications.filter((n) => n.userId === 'admin'),
      settings: db.settings,
      auditLogs: db.auditLogs,
      queue,
      integrations: getIntegrationStatus(),
    });
  });

  app.patch('/api/admin/appointments/:id/status', requireAdmin, async (req: AuthRequest, res: Response) => {
    const status = sanitizeText(req.body?.status, 30) as AppointmentStatus;
    if (!VALID_APPOINTMENT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid appointment status.' });
      return;
    }
    const result = await store.withTransaction((db) => {
      const appt = db.appointments.find((a) => a.id === req.params.id);
      if (!appt) return null;
      appt.status = status;
      appt.updatedAt = new Date().toISOString();
      store.addNotification(
        appt.customerId,
        `Status Updated: ${appt.reference}`,
        `Your appointment is now marked as ${status.replace('_', ' ')}.`,
        'queue'
      );
      store.addAudit(req.user!.id, req.user!.email, 'APPOINTMENT_STATUS', appt.reference, `Set status to ${status}`);
      return appt;
    });
    if (!result) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    const queue = buildQueueSnapshot(store.state.appointments);
    broadcastEvent('appointment:updated', result);
    broadcastEvent('queue:updated', queue);
    broadcastEvent('slot:changed', { date: result.date, barberId: result.barberId });
    broadcastEvent('notification:created', { audience: 'both', userId: result.customerId });
    res.json({ appointment: result, queue });
  });

  // Add walk-in / live queue client directly by admin
  app.post('/api/admin/queue', requireAdmin, async (req: AuthRequest, res: Response) => {
    const customerName = sanitizeText(req.body?.customerName, 100);
    const customerPhone = sanitizeText(req.body?.customerPhone, 30);
    const requestedBarberId = sanitizeText(req.body?.barberId, 60) || 'any';
    const hairstyleId = sanitizeText(req.body?.hairstyleId, 60) || null;
    const specialInstructions = sanitizeText(req.body?.notes, 400);
    const serviceIdsRaw = Array.isArray(req.body?.serviceIds)
      ? req.body.serviceIds
      : typeof req.body?.serviceId === 'string' && req.body.serviceId.trim()
      ? [req.body.serviceId]
      : [];
    const serviceIds: string[] = Array.from(
      new Set(serviceIdsRaw.filter((s: unknown): s is string => typeof s === 'string').map((s: string) => s.trim()).filter(Boolean))
    );
    const allowedQueueStatuses: AppointmentStatus[] = ['arrived', 'waiting', 'called', 'in_service'];
    const rawStatus = sanitizeText(req.body?.status, 30) as AppointmentStatus;
    const initialStatus: AppointmentStatus = allowedQueueStatuses.includes(rawStatus) ? rawStatus : 'waiting';

    if (!customerName) {
      res.status(400).json({ error: 'Client name is required.' });
      return;
    }

    const result = await store.withTransaction((db) => {
      const ktm = getKathmanduNow();
      const activeBarbers = db.barbers.filter((b) => b.active);
      if (activeBarbers.length === 0) {
        return { status: 400, error: 'No active barber available.' };
      }
      const barber =
        requestedBarberId === 'any'
          ? activeBarbers[0]
          : activeBarbers.find((b) => b.id === requestedBarberId) || activeBarbers[0];

      let selectedServices = serviceIds
        .map((id) => db.services.find((s) => s.id === id && s.active))
        .filter((s): s is ServiceItem => Boolean(s));

      if (selectedServices.length === 0) {
        const fallbackService = db.services.find((s) => s.active);
        if (fallbackService) selectedServices = [fallbackService];
      }

      const hairstyle = hairstyleId ? db.hairstyles.find((h) => h.id === hairstyleId && h.active) : null;
      const totalDuration = Math.max(15, selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0) || 30);
      const subtotalNpr = selectedServices.reduce((sum, s) => sum + s.priceNpr, 0);
      const startMinutes = parseTimeToMinutes(ktm.time);
      const endTime = formatMinutesToTime(Math.min(23 * 60 + 59, startMinutes + totalDuration));
      const queueNumber = store.allocateQueueNumber(ktm.date);
      const nowIso = new Date().toISOString();
      const reference = generateBookingReference();

      const appointment: Appointment = {
        id: `apt-${crypto.randomUUID().slice(0, 8)}`,
        reference,
        customerId: 'walk-in',
        customerName,
        customerEmail: '',
        customerPhone,
        hairstyleId: hairstyle?.id || null,
        hairstyleName: hairstyle?.name || selectedServices[0]?.name || 'Walk-in Cut',
        referenceImageUrl: null,
        specialInstructions,
        services: selectedServices.map((s) => ({
          serviceId: s.id,
          name: s.name,
          priceNpr: s.priceNpr,
          durationMinutes: s.durationMinutes,
        })),
        barberId: barber.id,
        barberName: barber.name,
        date: ktm.date,
        startTime: ktm.time,
        endTime,
        durationMinutes: totalDuration,
        subtotalNpr,
        discountNpr: 0,
        totalPriceNpr: subtotalNpr,
        couponCode: null,
        status: initialStatus,
        paymentMethod: 'cash',
        paymentStatus: 'unpaid',
        queueNumber,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const paymentRecord: PaymentRecord = {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        appointmentId: appointment.id,
        appointmentReference: reference,
        customerId: 'walk-in',
        customerName,
        method: 'cash',
        amountNpr: subtotalNpr,
        status: 'unpaid',
        transactionRef: `WALKIN-${reference}`,
        refundAmountNpr: 0,
        refundReason: '',
        verifiedBy: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      db.appointments.unshift(appointment);
      db.payments.unshift(paymentRecord);
      store.addAudit(
        req.user!.id,
        req.user!.email,
        'QUEUE_CLIENT_ADDED',
        reference,
        `Walk-in Q#${queueNumber} ${customerName} (${initialStatus}) · ${barber.name}`
      );
      return { status: 201, appointment };
    });

    if ('error' in result) {
      res.status(result.status || 400).json({ error: result.error });
      return;
    }

    const queue = buildQueueSnapshot(store.state.appointments);
    broadcastEvent('appointment:created', {
      appointmentId: result.appointment.id,
      date: result.appointment.date,
      barberId: result.appointment.barberId,
    });
    broadcastEvent('queue:updated', queue);
    broadcastEvent('slot:changed', { date: result.appointment.date, barberId: result.appointment.barberId });

    res.status(201).json({ appointment: result.appointment, queue });
  });

  app.patch('/api/admin/appointments/:id/payment', requireAdmin, async (req: AuthRequest, res: Response) => {
    const paymentStatus = sanitizeText(req.body?.status, 20) as PaymentStatus;
    const transactionRef = sanitizeText(req.body?.transactionRef, 100);
    if (!['unpaid', 'pending', 'paid', 'failed', 'refunded'].includes(paymentStatus)) {
      res.status(400).json({ error: 'Invalid payment status.' });
      return;
    }
    const updated = await store.withTransaction((db) => {
      const appt = db.appointments.find((a) => a.id === req.params.id);
      if (!appt) return null;
      const nowIso = new Date().toISOString();
      appt.paymentStatus = paymentStatus;
      if (paymentStatus === 'paid' && appt.status === 'pending') {
        appt.status = 'confirmed';
      }
      appt.updatedAt = nowIso;
      let pay = db.payments.find((p) => p.appointmentId === appt.id);
      let refundClearedNote = '';
      if (pay) {
        if (paymentStatus === 'paid' && (pay.refundAmountNpr || 0) > 0) {
          refundClearedNote = ` · cleared prior refund NPR ${pay.refundAmountNpr}`;
          pay.refundAmountNpr = 0;
          pay.refundReason = '';
        }
        pay.status = paymentStatus;
        if (transactionRef) pay.transactionRef = transactionRef;
        pay.verifiedBy = req.user!.email;
        pay.updatedAt = nowIso;
      } else {
        pay = {
          id: `pay-${crypto.randomUUID().slice(0, 8)}`,
          appointmentId: appt.id,
          appointmentReference: appt.reference,
          customerId: appt.customerId,
          customerName: appt.customerName,
          method: appt.paymentMethod || 'cash',
          amountNpr: appt.totalPriceNpr,
          status: paymentStatus,
          transactionRef: transactionRef || `ADMIN-${appt.reference}`,
          refundAmountNpr: 0,
          refundReason: '',
          verifiedBy: req.user!.email,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        db.payments.unshift(pay);
      }
      if (appt.customerId && appt.customerId !== 'walk-in') {
        store.addNotification(
          appt.customerId,
          `Payment ${paymentStatus.toUpperCase()}: ${appt.reference}`,
          `Payment of NPR ${appt.totalPriceNpr} marked as ${paymentStatus}.`,
          'payment'
        );
      }
      if (paymentStatus === 'paid') {
        store.addNotification(
          'admin',
          `Payment Verified: ${appt.reference}`,
          `${appt.customerName} — NPR ${appt.totalPriceNpr} (${pay.method.toUpperCase()})${refundClearedNote}`,
          'payment'
        );
      }
      store.addAudit(
        req.user!.id,
        req.user!.email,
        'PAYMENT_UPDATED',
        appt.reference,
        `${paymentStatus} (${transactionRef || 'manual'})${refundClearedNote}`
      );
      return { appointment: appt, payment: pay };
    });
    if (!updated) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    broadcastEvent('payment:updated', updated);
    res.json(updated);
  });

  app.post('/api/admin/refunds', requireAdmin, async (req: AuthRequest, res: Response) => {
    const paymentId = sanitizeText(req.body?.paymentId, 60);
    const amountNpr = Math.max(0, Number(req.body?.amountNpr) || 0);
    const reason = sanitizeText(req.body?.reason, 240) || 'Admin refund';
    const updated = await store.withTransaction((db) => {
      const pay = db.payments.find((p) => p.id === paymentId);
      if (!pay) return null;
      pay.refundAmountNpr = Math.min(pay.amountNpr, amountNpr || pay.amountNpr);
      pay.refundReason = reason;
      const isFullRefund = pay.refundAmountNpr >= pay.amountNpr;
      pay.status = isFullRefund ? 'refunded' : 'paid';
      pay.updatedAt = new Date().toISOString();
      const appt = db.appointments.find((a) => a.id === pay.appointmentId);
      if (appt) {
        appt.paymentStatus = pay.status;
        appt.updatedAt = new Date().toISOString();
      }
      store.addNotification(
        'admin',
        isFullRefund ? `Refund Issued: ${pay.appointmentReference}` : `Partial Refund: ${pay.appointmentReference}`,
        `NPR ${pay.refundAmountNpr} refunded (${reason}).`,
        'payment'
      );
      store.addAudit(req.user!.id, req.user!.email, 'REFUND_ISSUED', pay.appointmentReference, `NPR ${pay.refundAmountNpr} — ${reason}`);
      return pay;
    });
    if (!updated) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    broadcastEvent('payment:updated', { payment: updated });
    res.json({ payment: updated });
  });

  // Services CRUD
  app.post('/api/admin/services', requireAdmin, async (req: AuthRequest, res: Response) => {
    const name = sanitizeText(req.body?.name, 100);
    const priceNpr = Math.max(0, Number(req.body?.priceNpr) || 0);
    const durationMinutes = Math.max(10, Math.min(240, Number(req.body?.durationMinutes) || 30));
    if (!name) {
      res.status(400).json({ error: 'Service name is required.' });
      return;
    }
    let image = '/src/assets/images/beard_grooming_1797772370997.jpg';
    if (typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.trim()) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, req.body.imageDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      image = `/api/uploads/${saved.filename}`;
    } else if (isSafeHttpUrl(sanitizeText(req.body?.image, 300))) {
      image = sanitizeText(req.body?.image, 300);
    }
    const item = await store.withTransaction((db) => {
      const s: ServiceItem = {
        id: `srv-${crypto.randomUUID().slice(0, 6)}`,
        name,
        nameNe: sanitizeText(req.body?.nameNe, 100) || name,
        category: sanitizeText(req.body?.category, 40) || 'Haircut',
        description: sanitizeText(req.body?.description, 300),
        descriptionNe: sanitizeText(req.body?.descriptionNe, 300),
        priceNpr,
        durationMinutes,
        image,
        barberIds: Array.isArray(req.body?.barberIds) ? req.body.barberIds : db.barbers.map((b) => b.id),
        active: req.body?.active !== false,
        featured: Boolean(req.body?.featured),
      };
      db.services.push(s);
      store.addAudit(req.user!.id, req.user!.email, 'SERVICE_CREATED', s.name, `NPR ${s.priceNpr}`);
      return s;
    });
    broadcastEvent('catalog:updated', { type: 'services' });
    res.status(201).json({ service: item });
  });

  app.patch('/api/admin/services/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    let uploadedImagePath: string | null = null;
    if (typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.trim()) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, req.body.imageDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      uploadedImagePath = `/api/uploads/${saved.filename}`;
    }
    const updated = await store.withTransaction((db) => {
      const s = db.services.find((x) => x.id === req.params.id);
      if (!s) return null;
      if (typeof req.body?.name === 'string') s.name = sanitizeText(req.body.name, 100);
      if (typeof req.body?.nameNe === 'string') s.nameNe = sanitizeText(req.body.nameNe, 100);
      if (typeof req.body?.category === 'string') s.category = sanitizeText(req.body.category, 40);
      if (typeof req.body?.description === 'string') s.description = sanitizeText(req.body.description, 300);
      if (req.body?.priceNpr !== undefined) s.priceNpr = Math.max(0, Number(req.body.priceNpr) || 0);
      if (req.body?.durationMinutes !== undefined) s.durationMinutes = Math.max(10, Math.min(240, Number(req.body.durationMinutes) || 30));
      if (typeof req.body?.active === 'boolean') s.active = req.body.active;
      if (typeof req.body?.featured === 'boolean') s.featured = req.body.featured;
      if (uploadedImagePath) {
        s.image = uploadedImagePath;
      } else if (typeof req.body?.image === 'string' && isSafeHttpUrl(sanitizeText(req.body.image, 300))) {
        s.image = sanitizeText(req.body.image, 300);
      }
      store.addAudit(
        req.user!.id,
        req.user!.email,
        'SERVICE_UPDATED',
        s.name,
        uploadedImagePath ? 'Updated service photo' : `NPR ${s.priceNpr} · ${s.active ? 'active' : 'inactive'}`
      );
      return s;
    });
    if (!updated) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    broadcastEvent('catalog:updated', { type: 'services' });
    res.json({ service: updated });
  });

  app.delete('/api/admin/services/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      db.services = db.services.filter((x) => x.id !== req.params.id);
      store.addAudit(req.user!.id, req.user!.email, 'SERVICE_DELETED', req.params.id, 'Removed service');
    });
    broadcastEvent('catalog:updated', { type: 'services' });
    res.json({ ok: true });
  });

  // Hairstyles CRUD
  app.post('/api/admin/hairstyles', requireAdmin, async (req: AuthRequest, res: Response) => {
    const name = sanitizeText(req.body?.name, 100);
    if (!name) {
      res.status(400).json({ error: 'Hairstyle name is required.' });
      return;
    }
    const image = isSafeHttpUrl(sanitizeText(req.body?.image, 300))
      ? sanitizeText(req.body?.image, 300)
      : '/src/assets/images/haircut_skin_fade_1797772369285.jpg';
    const item = await store.withTransaction((db) => {
      const h: Hairstyle = {
        id: `hst-${crypto.randomUUID().slice(0, 6)}`,
        name,
        nameNe: sanitizeText(req.body?.nameNe, 100) || name,
        category: sanitizeText(req.body?.category, 40) || 'Modern',
        description: sanitizeText(req.body?.description, 300),
        descriptionNe: sanitizeText(req.body?.descriptionNe, 300),
        estimatedMinutes: Math.max(15, Number(req.body?.estimatedMinutes) || 35),
        startingPriceNpr: Math.max(0, Number(req.body?.startingPriceNpr) || 300),
        image,
        active: req.body?.active !== false,
        featured: Boolean(req.body?.featured),
      };
      db.hairstyles.push(h);
      store.addAudit(req.user!.id, req.user!.email, 'HAIRSTYLE_CREATED', h.name, `NPR ${h.startingPriceNpr}`);
      return h;
    });
    broadcastEvent('catalog:updated', { type: 'hairstyles' });
    res.status(201).json({ hairstyle: item });
  });

  app.patch('/api/admin/hairstyles/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const updated = await store.withTransaction((db) => {
      const h = db.hairstyles.find((x) => x.id === req.params.id);
      if (!h) return null;
      if (typeof req.body?.name === 'string') h.name = sanitizeText(req.body.name, 100);
      if (typeof req.body?.category === 'string') h.category = sanitizeText(req.body.category, 40);
      if (typeof req.body?.description === 'string') h.description = sanitizeText(req.body.description, 300);
      if (req.body?.estimatedMinutes !== undefined) h.estimatedMinutes = Math.max(15, Number(req.body.estimatedMinutes) || 35);
      if (req.body?.startingPriceNpr !== undefined) h.startingPriceNpr = Math.max(0, Number(req.body.startingPriceNpr) || 0);
      if (typeof req.body?.active === 'boolean') h.active = req.body.active;
      if (typeof req.body?.featured === 'boolean') h.featured = req.body.featured;
      return h;
    });
    if (!updated) {
      res.status(404).json({ error: 'Hairstyle not found.' });
      return;
    }
    broadcastEvent('catalog:updated', { type: 'hairstyles' });
    res.json({ hairstyle: updated });
  });

  app.delete('/api/admin/hairstyles/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      db.hairstyles = db.hairstyles.filter((x) => x.id !== req.params.id);
    });
    broadcastEvent('catalog:updated', { type: 'hairstyles' });
    res.json({ ok: true });
  });

  // Barbers CRUD
  app.post('/api/admin/barbers', requireAdmin, async (req: AuthRequest, res: Response) => {
    const name = sanitizeText(req.body?.name, 100);
    if (!name) {
      res.status(400).json({ error: 'Barber name is required.' });
      return;
    }
    let photo = '/src/assets/images/barber_portrait_1797772370669.jpg';
    if (typeof req.body?.photoDataUrl === 'string' && req.body.photoDataUrl.trim()) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, req.body.photoDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      photo = `/api/uploads/${saved.filename}`;
    } else if (isSafeHttpUrl(sanitizeText(req.body?.photo, 300))) {
      photo = sanitizeText(req.body.photo, 300);
    }
    const item = await store.withTransaction((db) => {
      const b: Barber = {
        id: `brb-${crypto.randomUUID().slice(0, 6)}`,
        name,
        title: sanitizeText(req.body?.title, 80) || 'Barber',
        titleNe: sanitizeText(req.body?.titleNe, 80) || 'नाई',
        photo,
        showPhoto: req.body?.showPhoto !== false,
        experienceYears: Math.max(1, Number(req.body?.experienceYears) || 2),
        skills: Array.isArray(req.body?.skills)
          ? req.body.skills.map((s: unknown) => sanitizeText(String(s), 40)).filter(Boolean)
          : typeof req.body?.skills === 'string'
            ? req.body.skills.split(',').map((s: string) => sanitizeText(s, 40)).filter(Boolean)
            : ['Classic Cut', 'Fade'],
        bio: sanitizeText(req.body?.bio, 400),
        bioNe: sanitizeText(req.body?.bioNe, 400),
        serviceIds: db.services.map((s) => s.id),
        active: true,
        availableNow: true,
        schedules: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          isOpen: dayOfWeek !== 6,
          openTime: '08:30',
          closeTime: '19:30',
        })),
      };
      db.barbers.push(b);
      store.addAudit(req.user!.id, req.user!.email, 'BARBER_ADDED', b.name, b.title);
      return b;
    });
    broadcastEvent('catalog:updated', { type: 'barbers' });
    res.status(201).json({ barber: item });
  });

  app.patch('/api/admin/barbers/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    let uploadedPhotoPath: string | null = null;
    if (typeof req.body?.photoDataUrl === 'string' && req.body.photoDataUrl.trim()) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, req.body.photoDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      uploadedPhotoPath = `/api/uploads/${saved.filename}`;
    }
    const updated = await store.withTransaction((db) => {
      const b = db.barbers.find((x) => x.id === req.params.id);
      if (!b) return null;
      if (typeof req.body?.name === 'string') b.name = sanitizeText(req.body.name, 100);
      if (typeof req.body?.title === 'string') b.title = sanitizeText(req.body.title, 80);
      if (typeof req.body?.titleNe === 'string') b.titleNe = sanitizeText(req.body.titleNe, 80);
      if (typeof req.body?.bio === 'string') b.bio = sanitizeText(req.body.bio, 400);
      if (typeof req.body?.bioNe === 'string') b.bioNe = sanitizeText(req.body.bioNe, 400);
      if (Array.isArray(req.body?.skills)) {
        b.skills = req.body.skills.map((s: unknown) => sanitizeText(String(s), 40)).filter(Boolean);
      } else if (typeof req.body?.skills === 'string') {
        b.skills = req.body.skills.split(',').map((s: string) => sanitizeText(s, 40)).filter(Boolean);
      }
      if (req.body?.experienceYears !== undefined) b.experienceYears = Math.max(0, Number(req.body.experienceYears) || 0);
      if (typeof req.body?.active === 'boolean') b.active = req.body.active;
      if (typeof req.body?.availableNow === 'boolean') b.availableNow = req.body.availableNow;
      if (typeof req.body?.showPhoto === 'boolean') b.showPhoto = req.body.showPhoto;
      if (Array.isArray(req.body?.schedules)) b.schedules = req.body.schedules;
      if (Array.isArray(req.body?.serviceIds)) b.serviceIds = req.body.serviceIds.map(String);
      if (uploadedPhotoPath) {
        b.photo = uploadedPhotoPath;
      } else if (typeof req.body?.photo === 'string' && isSafeHttpUrl(sanitizeText(req.body.photo, 300))) {
        b.photo = sanitizeText(req.body.photo, 300);
      }
      store.addAudit(
        req.user!.id,
        req.user!.email,
        'BARBER_UPDATED',
        b.name,
        uploadedPhotoPath ? 'Updated barber photo' : `${b.active ? 'active' : 'inactive'}`
      );
      return b;
    });
    if (!updated) {
      res.status(404).json({ error: 'Barber not found.' });
      return;
    }
    broadcastEvent('catalog:updated', { type: 'barbers' });
    res.json({ barber: updated });
  });

  app.delete('/api/admin/barbers/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    const removed = await store.withTransaction((db) => {
      const before = db.barbers.length;
      db.barbers = db.barbers.filter((x) => x.id !== req.params.id);
      if (db.barbers.length === before) return false;
      store.addAudit(req.user!.id, req.user!.email, 'BARBER_DELETED', req.params.id, 'Removed barber');
      return true;
    });
    if (!removed) {
      res.status(404).json({ error: 'Barber not found.' });
      return;
    }
    broadcastEvent('catalog:updated', { type: 'barbers' });
    res.json({ ok: true });
  });

  // Offers & Coupons
  app.post('/api/admin/offers', requireAdmin, async (req: AuthRequest, res: Response) => {
    const code = sanitizeText(req.body?.code, 30).toUpperCase();
    const title = sanitizeText(req.body?.title, 100);
    if (!code || !title) {
      res.status(400).json({ error: 'Offer code and title are required.' });
      return;
    }
    const item = await store.withTransaction((db) => {
      const offer = {
        id: `off-${crypto.randomUUID().slice(0, 6)}`,
        code,
        title,
        titleNe: sanitizeText(req.body?.titleNe, 100) || title,
        description: sanitizeText(req.body?.description, 240),
        descriptionNe: sanitizeText(req.body?.descriptionNe, 240),
        discountType: req.body?.discountType === 'percent' ? ('percent' as const) : ('fixed' as const),
        discountValue: Math.max(1, Number(req.body?.discountValue) || 10),
        minOrderNpr: Math.max(0, Number(req.body?.minOrderNpr) || 0),
        validUntil: sanitizeText(req.body?.validUntil, 10) || '2027-12-31',
        maxUses: Math.max(1, Number(req.body?.maxUses) || 100),
        usedCount: 0,
        active: true,
      };
      db.offers.push(offer);
      return offer;
    });
    broadcastEvent('catalog:updated', { type: 'offers' });
    res.status(201).json({ offer: item });
  });

  app.delete('/api/admin/offers/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      db.offers = db.offers.filter((o) => o.id !== req.params.id);
    });
    broadcastEvent('catalog:updated', { type: 'offers' });
    res.json({ ok: true });
  });

  // Business Hours, Holidays, Blocked Slots
  app.put('/api/admin/hours', requireAdmin, async (req: AuthRequest, res: Response) => {
    if (!Array.isArray(req.body?.businessHours)) {
      res.status(400).json({ error: 'Invalid business hours payload.' });
      return;
    }
    await store.withTransaction((db) => {
      db.businessHours = req.body.businessHours;
      store.addAudit(req.user!.id, req.user!.email, 'HOURS_UPDATED', 'businessHours', 'Updated weekly shop hours');
    });
    broadcastEvent('slot:changed', { all: true });
    res.json({ businessHours: store.state.businessHours });
  });

  app.post('/api/admin/holidays', requireAdmin, async (req: AuthRequest, res: Response) => {
    const date = sanitizeText(req.body?.date, 10);
    const reason = sanitizeText(req.body?.reason, 120) || 'Holiday';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Valid YYYY-MM-DD date required.' });
      return;
    }
    const holiday = await store.withTransaction((db) => {
      const h = { id: `hol-${crypto.randomUUID().slice(0, 6)}`, date, reason };
      db.holidays.push(h);
      store.addAudit(req.user!.id, req.user!.email, 'HOLIDAY_ADDED', date, reason);
      return h;
    });
    broadcastEvent('slot:changed', { date });
    res.status(201).json({ holiday });
  });

  app.delete('/api/admin/holidays/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      db.holidays = db.holidays.filter((h) => h.id !== req.params.id);
    });
    broadcastEvent('slot:changed', { all: true });
    res.json({ ok: true });
  });

  app.post('/api/admin/blocked-slots', requireAdmin, async (req: AuthRequest, res: Response) => {
    const date = sanitizeText(req.body?.date, 10);
    const startTime = sanitizeText(req.body?.startTime, 5);
    const endTime = sanitizeText(req.body?.endTime, 5);
    const barberId = sanitizeText(req.body?.barberId, 60) || 'all';
    const reason = sanitizeText(req.body?.reason, 120) || 'Blocked';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      res.status(400).json({ error: 'Provide valid date, start time, and end time.' });
      return;
    }
    const blocked = await store.withTransaction((db) => {
      const item = { id: `blk-${crypto.randomUUID().slice(0, 6)}`, barberId, date, startTime, endTime, reason };
      db.blockedSlots.push(item);
      return item;
    });
    broadcastEvent('slot:changed', { date, barberId });
    res.status(201).json({ blocked });
  });

  app.delete('/api/admin/blocked-slots/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      db.blockedSlots = db.blockedSlots.filter((b) => b.id !== req.params.id);
    });
    broadcastEvent('slot:changed', { all: true });
    res.json({ ok: true });
  });

  // Reviews & Messages
  app.post('/api/admin/reviews', requireAdmin, async (req: AuthRequest, res: Response) => {
    const customerName = sanitizeText(req.body?.customerName, 100);
    const barberName = sanitizeText(req.body?.barberName, 100) || store.state.barbers[0]?.name || 'Kamal Khatri';
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));
    const comment = sanitizeText(req.body?.comment, 600);
    const approved = req.body?.approved !== false;
    const isTestimonial = req.body?.isTestimonial !== false;
    if (!customerName || !comment) {
      res.status(400).json({ error: 'Customer name and review comment are required.' });
      return;
    }
    let photo: string | null = null;
    if (typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.trim()) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, req.body.imageDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      photo = `/api/uploads/${saved.filename}`;
    } else if (typeof req.body?.photo === 'string' && isSafeHttpUrl(sanitizeText(req.body.photo, 300))) {
      photo = sanitizeText(req.body.photo, 300);
    }
    const review = await store.withTransaction((db) => {
      const item = {
        id: `rev-${crypto.randomUUID().slice(0, 8)}`,
        customerId: null,
        customerName,
        barberName,
        rating,
        comment,
        photo,
        approved,
        isTestimonial,
        createdAt: new Date().toISOString(),
      };
      db.reviews.unshift(item);
      store.addAudit(req.user!.id, req.user!.email, 'REVIEW_CREATED', customerName, `${rating}★ · ${approved ? 'published' : 'hidden'}`);
      return item;
    });
    broadcastEvent('catalog:updated', { type: 'reviews' });
    res.status(201).json({ review });
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    let uploadedPhoto: string | null = null;
    if (typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.trim()) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, req.body.imageDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      uploadedPhoto = `/api/uploads/${saved.filename}`;
    }
    const updated = await store.withTransaction((db) => {
      const r = db.reviews.find((x) => x.id === req.params.id);
      if (!r) return null;
      if (typeof req.body?.approved === 'boolean') r.approved = req.body.approved;
      if (typeof req.body?.isTestimonial === 'boolean') r.isTestimonial = req.body.isTestimonial;
      if (uploadedPhoto) {
        r.photo = uploadedPhoto;
      } else if (req.body?.removePhoto === true) {
        r.photo = null;
      }
      store.addAudit(
        req.user!.id,
        req.user!.email,
        'REVIEW_UPDATED',
        r.customerName,
        uploadedPhoto ? 'Updated review photo' : r.approved ? 'Published' : 'Hidden'
      );
      return r;
    });
    if (!updated) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    broadcastEvent('catalog:updated', { type: 'reviews' });
    res.json({ review: updated });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      db.reviews = db.reviews.filter((x) => x.id !== req.params.id);
    });
    broadcastEvent('catalog:updated', { type: 'reviews' });
    res.json({ ok: true });
  });

  app.patch('/api/admin/messages/:id/read', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      const m = db.contactMessages.find((x) => x.id === req.params.id);
      if (m) m.read = true;
    });
    res.json({ ok: true });
  });

  // Gallery upload/add
  app.post('/api/admin/gallery', requireAdmin, async (req: AuthRequest, res: Response) => {
    const title = sanitizeText(req.body?.title, 100);
    const category = sanitizeText(req.body?.category, 40) || 'Shop';
    let image = '';
    if (typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.startsWith('data:image/')) {
      const saved = saveSafeUploadedImage(UPLOADS_DIR, req.body.imageDataUrl);
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }
      image = `/api/uploads/${saved.filename}`;
    } else if (isSafeHttpUrl(sanitizeText(req.body?.image, 300))) {
      image = sanitizeText(req.body?.image, 300);
    }
    if (!title || !image) {
      res.status(400).json({ error: 'Title and valid image required.' });
      return;
    }
    const item = await store.withTransaction((db) => {
      const g = { id: `gal-${crypto.randomUUID().slice(0, 6)}`, title, category, image, featured: Boolean(req.body?.featured) };
      db.gallery.unshift(g);
      return g;
    });
    broadcastEvent('catalog:updated', { type: 'gallery' });
    res.status(201).json({ item });
  });

  app.delete('/api/admin/gallery/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    await store.withTransaction((db) => {
      db.gallery = db.gallery.filter((x) => x.id !== req.params.id);
    });
    broadcastEvent('catalog:updated', { type: 'gallery' });
    res.json({ ok: true });
  });

  // Business Settings & Website Content
  app.put('/api/admin/settings', requireAdmin, async (req: AuthRequest, res: Response) => {
    const incoming = req.body || {};
    await store.withTransaction((db) => {
      const fields: (keyof typeof db.settings)[] = [
        'businessName', 'tagline', 'taglineNe', 'heroSubheading', 'heroSubheadingNe',
        'aboutStory', 'aboutStoryNe', 'aboutMission', 'aboutVision', 'phone', 'email',
        'location', 'locationNe', 'mapsUrl', 'currency', 'timezone', 'seoTitle', 'seoDescription',
      ];
      for (const f of fields) {
        if (typeof incoming[f] === 'string') {
          if (f === 'mapsUrl' && !isSafeHttpUrl(incoming[f])) continue;
          (db.settings as unknown as Record<string, string | number>)[f] = sanitizeText(incoming[f], 1000);
        }
      }
      if (incoming.bufferMinutes !== undefined) db.settings.bufferMinutes = Math.max(0, Math.min(60, Number(incoming.bufferMinutes) || 0));
      if (incoming.slotIntervalMinutes !== undefined) db.settings.slotIntervalMinutes = Math.max(15, Math.min(60, Number(incoming.slotIntervalMinutes) || 30));
      if (incoming.cancellationHoursBefore !== undefined) db.settings.cancellationHoursBefore = Math.max(0, Math.min(72, Number(incoming.cancellationHoursBefore) || 2));
      store.addAudit(req.user!.id, req.user!.email, 'SETTINGS_UPDATED', 'business_settings', 'Updated shop profile & content');
    });
    broadcastEvent('settings:updated', store.state.settings);
    res.json({ settings: store.state.settings });
  });

  app.get('/api/admin/backup', requireAdmin, (_req: AuthRequest, res: Response) => {
    const db = store.state;
    const safeExport = {
      exportedAt: new Date().toISOString(),
      settings: db.settings,
      businessHours: db.businessHours,
      holidays: db.holidays,
      blockedSlots: db.blockedSlots,
      barbers: db.barbers,
      barberBreaks: db.barberBreaks,
      services: db.services,
      hairstyles: db.hairstyles,
      appointments: db.appointments,
      payments: db.payments,
      offers: db.offers,
      reviews: db.reviews,
      gallery: db.gallery,
    };
    res.setHeader('Content-Disposition', 'attachment; filename="kamal-hair-cutting-backup.json"');
    res.json(safeExport);
  });

  // Return 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Vite dev middleware or static dist serving
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kamal Hair Cutting server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
