export type Language = 'en' | 'ne';

export type UserRole = 'customer' | 'barber' | 'admin' | 'super_admin';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'arrived'
  | 'waiting'
  | 'called'
  | 'in_service'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type PaymentMethod = 'cash' | 'esewa' | 'khalti';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  mustChangePassword?: boolean;
  provider?: 'local' | 'google';
  createdAt: string;
}

export interface StoredUser extends PublicUser {
  passwordHash: string;
  googleId?: string;
}

export interface BarberSchedule {
  dayOfWeek: number; // 0 = Sunday ... 6 = Saturday
  isOpen: boolean;
  openTime: string; // HH:mm
  closeTime: string; // HH:mm
}

export interface BarberBreak {
  id: string;
  barberId: string;
  dayOfWeek: number; // 0-6
  startTime: string;
  endTime: string;
  label: string;
}

export interface Barber {
  id: string;
  name: string;
  title: string;
  titleNe: string;
  photo: string;
  showPhoto?: boolean;
  experienceYears: number;
  skills: string[];
  bio: string;
  bioNe: string;
  serviceIds: string[];
  active: boolean;
  availableNow: boolean;
  schedules: BarberSchedule[];
}

export interface ServiceItem {
  id: string;
  name: string;
  nameNe: string;
  category: string;
  description: string;
  descriptionNe: string;
  priceNpr: number;
  durationMinutes: number;
  image: string;
  barberIds: string[];
  active: boolean;
  featured: boolean;
}

export interface Hairstyle {
  id: string;
  name: string;
  nameNe: string;
  category: string;
  description: string;
  descriptionNe: string;
  estimatedMinutes: number;
  startingPriceNpr: number;
  image: string;
  active: boolean;
  featured: boolean;
}

export interface BusinessDayHours {
  dayOfWeek: number; // 0 = Sunday ... 6 = Saturday
  dayName: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface Holiday {
  id: string;
  date: string; // YYYY-MM-DD
  reason: string;
}

export interface BlockedSlot {
  id: string;
  barberId: string; // 'all' or specific barber id
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  reason: string;
}

export interface AppointmentServiceSnapshot {
  serviceId: string;
  name: string;
  priceNpr: number;
  durationMinutes: number;
}

export interface Appointment {
  id: string;
  reference: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  hairstyleId: string | null;
  hairstyleName: string;
  referenceImageUrl: string | null;
  specialInstructions: string;
  services: AppointmentServiceSnapshot[];
  barberId: string;
  barberName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  subtotalNpr: number;
  discountNpr: number;
  totalPriceNpr: number;
  couponCode: string | null;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  queueNumber: number | null;
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  appointmentId: string;
  appointmentReference: string;
  customerId: string;
  customerName: string;
  method: PaymentMethod;
  amountNpr: number;
  status: PaymentStatus;
  transactionRef: string;
  refundAmountNpr: number;
  refundReason: string;
  verifiedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  image: string;
  featured: boolean;
}

export interface OfferItem {
  id: string;
  code: string;
  title: string;
  titleNe: string;
  description: string;
  descriptionNe: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderNpr: number;
  validUntil: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
}

export interface ReviewItem {
  id: string;
  customerId: string | null;
  customerName: string;
  barberName: string;
  rating: number;
  comment: string;
  photo?: string | null;
  approved: boolean;
  isTestimonial: boolean;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string; // customer id or 'admin'
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'queue' | 'system' | 'contact';
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface BusinessSettings {
  businessName: string;
  tagline: string;
  taglineNe: string;
  heroSubheading: string;
  heroSubheadingNe: string;
  aboutStory: string;
  aboutStoryNe: string;
  aboutMission: string;
  aboutVision: string;
  phone: string;
  email: string;
  location: string;
  locationNe: string;
  mapsUrl: string;
  currency: string;
  timezone: string;
  bufferMinutes: number;
  slotIntervalMinutes: number;
  cancellationHoursBefore: number;
  defaultLanguage: Language;
  seoTitle: string;
  seoDescription: string;
}

export interface TimeSlot {
  time: string; // HH:mm
  endTime: string; // HH:mm
  available: boolean;
  reason?: string;
  barberId?: string;
  barberName?: string;
}

export interface QueueEntry {
  appointmentId: string;
  reference: string;
  queueNumber: number;
  customerName: string;
  barberId: string;
  barberName: string;
  hairstyleName: string;
  serviceNames: string;
  appointmentTime: string;
  durationMinutes: number;
  status: AppointmentStatus;
  estimatedWaitMinutes: number;
  customersAhead: number;
}

export interface QueueSnapshot {
  date: string;
  current: QueueEntry | null;
  next: QueueEntry | null;
  waiting: QueueEntry[];
  allToday: QueueEntry[];
  updatedAt: string;
}

export interface IntegrationStatus {
  googleOAuthConfigured: boolean;
  esewaConfigured: boolean;
  khaltiConfigured: boolean;
  smtpConfigured: boolean;
  esewaEnv: string;
  khaltiEnv: string;
  adminClaimed: boolean;
  adminEmail: string;
}

export interface PublicBootstrapData {
  settings: BusinessSettings;
  businessHours: BusinessDayHours[];
  holidays: Holiday[];
  services: ServiceItem[];
  hairstyles: Hairstyle[];
  barbers: Barber[];
  gallery: GalleryItem[];
  offers: OfferItem[];
  reviews: ReviewItem[];
  queue: QueueSnapshot;
  integrations: IntegrationStatus;
}
