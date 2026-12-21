import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, MapPin, Phone, Mail, Clock, Check, Copy, Search, Sparkles, X } from 'lucide-react';
import heroBarbershop from '../assets/images/hero_barbershop_1797772371169.jpg';
import type { Barber, GalleryItem, Language, PublicBootstrapData } from '../../shared/types';
import { buildWhatsAppUrl } from '../components/Layout';
import { BarberPhoto, SafeImage } from '../components/SafeImage';
import { apiFetch } from '../lib/api';
import { TRANSLATIONS, formatNpr } from '../lib/i18n';
import { formatTime12h, getShopOpenStatus } from '../lib/kathmandu';
import { navigateTo } from '../lib/router';

interface BaseProps {
  data: PublicBootstrapData;
  lang: Language;
}

export function AboutPage({ data, lang }: BaseProps) {
  const { settings } = data;
  const t = TRANSLATIONS[lang];
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="max-w-3xl mb-14">
        <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.aboutEyebrow}</div>
        <h1 className="font-display text-5xl sm:text-6xl font-semibold text-[#1A1917]">
          {t.aboutHeading}
        </h1>
        <p className="mt-6 text-lg text-[#625E57] leading-relaxed">
          {lang === 'ne' ? settings.aboutStoryNe : settings.aboutStory}
        </p>
      </div>

      <div className="aspect-[16/9] overflow-hidden bg-[#EFECE4] mb-16 rounded-xl">
        <SafeImage
          src="/src/assets/images/hero_barbershop_1797772371169.jpg"
          alt="Kamal Hair Cutting shop interior"
          className="h-full w-full object-cover"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-12 border-t border-[#E3DED3] pt-12">
        <div>
          <div className="font-mono text-xs text-[#9E7C44] mb-2">01.</div>
          <h2 className="font-display text-3xl font-semibold text-[#1A1917] mb-3">{t.missionHeading}</h2>
          <p className="text-sm text-[#625E57] leading-relaxed">{settings.aboutMission}</p>
        </div>
        <div>
          <div className="font-mono text-xs text-[#9E7C44] mb-2">02.</div>
          <h2 className="font-display text-3xl font-semibold text-[#1A1917] mb-3">{t.visionHeading}</h2>
          <p className="text-sm text-[#625E57] leading-relaxed">{settings.aboutVision}</p>
        </div>
        <div>
          <div className="font-mono text-xs text-[#9E7C44] mb-2">03.</div>
          <h2 className="font-display text-3xl font-semibold text-[#1A1917] mb-3">{t.commitmentHeading}</h2>
          <p className="text-sm text-[#625E57] leading-relaxed">{t.commitmentBody}</p>
        </div>
      </div>
    </div>
  );
}

export function ServicesPage({
  data,
  lang,
  onSelectService,
}: BaseProps & { onSelectService: (id: string) => void }) {
  const t = TRANSLATIONS[lang];
  const activeServices = data.services.filter((s) => s.active);
  const categories = ['All', ...Array.from(new Set(activeServices.map((s) => s.category)))];
  const [cat, setCat] = useState('All');
  const filtered = cat === 'All' ? activeServices : activeServices.filter((s) => s.category === cat);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E3DED3]">
        <div>
          <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.serviceMenuEyebrow}</div>
          <h1 className="font-display text-5xl font-semibold text-[#1A1917]">{t.services}</h1>
          <p className="mt-2 text-sm text-[#625E57]">{t.servicesSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#EFECE4] p-1 rounded-lg">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                cat === c ? 'bg-[#0E0E0D] text-[#FAF9F6]' : 'text-[#625E57] hover:text-[#1A1917]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12 pt-12">
        {filtered.map((srv) => {
          const assignedNames = data.barbers
            .filter((b) => srv.barberIds.includes(b.id))
            .map((b) => b.name.split(' ')[0])
            .join(', ');
          return (
            <article key={srv.id} className="flex flex-col h-full border-b border-[#E3DED3] pb-6">
              <div className="aspect-[4/3] overflow-hidden bg-[#EFECE4] mb-4">
                <SafeImage src={srv.image} alt={srv.name} className="h-full w-full object-cover object-top" />
              </div>
              <div className="text-xs text-[#625E57] flex items-center gap-1.5">
                <span>{srv.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{srv.durationMinutes} {t.minutes}</span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#1A1917]">
                {lang === 'ne' ? srv.nameNe : srv.name}
              </h2>
              <p className="mt-1.5 text-sm text-[#625E57] leading-relaxed flex-1">
                {lang === 'ne' ? srv.descriptionNe : srv.description}
              </p>
              <div className="mt-4 text-xs text-[#625E57]">
                {t.barbersLabel}: {assignedNames || t.allActiveBarbers}
              </div>
              <div className="mt-3 pt-3 border-t border-[#E3DED3] flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-[#1A1917] tabular-nums">
                  {formatNpr(srv.priceNpr)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectService(srv.id);
                    navigateTo('/book');
                  }}
                  className="bg-[#0E0E0D] text-[#FAF9F6] px-4 py-2 text-xs font-semibold hover:bg-[#9E7C44] transition-colors"
                >
                  {t.bookNow}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function HairstylesPage({
  data,
  lang,
  onSelectHairstyle,
}: BaseProps & { onSelectHairstyle: (id: string) => void }) {
  const t = TRANSLATIONS[lang];
  const active = data.hairstyles.filter((h) => h.active);
  const categories = ['All', ...Array.from(new Set(active.map((h) => h.category)))];
  const [cat, setCat] = useState('All');
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = active.filter((h) => {
    const matchesCat = cat === 'All' || h.category === cat;
    if (!matchesCat) return false;
    if (!normalizedQuery) return true;
    const haystack = `${h.name} ${h.nameNe} ${h.category} ${h.description} ${h.descriptionNe}`.toLowerCase();
    return normalizedQuery.split(/\s+/).every((term) => haystack.includes(term));
  });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="flex flex-col gap-6 pb-8 border-b border-[#E3DED3]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.lookbookLabel}</div>
            <h1 className="font-display text-5xl font-semibold text-[#1A1917]">{t.hairstyles}</h1>
            <p className="mt-2 text-sm text-[#625E57]">{t.hairstylesSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-1 bg-[#EFECE4] p-1 rounded-lg">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  cat === c ? 'bg-[#0E0E0D] text-[#FAF9F6]' : 'text-[#625E57] hover:text-[#1A1917]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-md">
            <Search className="h-4 w-4 text-[#625E57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'ne'
                  ? 'नाम, ट्याग वा विवरणबाट खोज्नुहोस्...'
                  : 'Search hairstyles by keyword or tag (e.g. fade, crop, classic)...'
              }
              aria-label="Search hairstyles"
              className="w-full border border-[#D9D3C7] bg-white pl-10 pr-10 py-2.5 text-sm text-[#1A1917] placeholder:text-[#8E8980] focus:border-[#9E7C44] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#625E57] hover:text-[#1A1917] p-1"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="text-xs text-[#625E57] tabular-nums">
            {filtered.length} {t.stylesFound}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center space-y-4">
          <p className="text-sm text-[#625E57]">
            {t.noStylesMatched} “{query || cat}”.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCat('All');
            }}
            className="border border-[#0E0E0D] px-5 py-2.5 text-xs font-semibold text-[#1A1917] hover:bg-[#0E0E0D] hover:text-[#FAF9F6] transition-colors"
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12 pt-12">
          {filtered.map((style) => (
            <article key={style.id} className="flex flex-col h-full border-b border-[#E3DED3] pb-6">
              <div className="aspect-[3/4] overflow-hidden bg-[#EFECE4] mb-4">
                <SafeImage src={style.image} alt={style.name} className="h-full w-full object-cover object-top" />
              </div>
              <div className="text-xs text-[#625E57] flex items-center gap-1.5">
                <span>{style.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{style.estimatedMinutes} {t.minutes}</span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#1A1917]">
                {lang === 'ne' ? style.nameNe : style.name}
              </h2>
              <p className="mt-1.5 text-sm text-[#625E57] flex-1">
                {lang === 'ne' ? style.descriptionNe : style.description}
              </p>
              <div className="mt-4 pt-3 border-t border-[#E3DED3] flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-[#1A1917] tabular-nums">
                  From {formatNpr(style.startingPriceNpr)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectHairstyle(style.id);
                    navigateTo('/book');
                  }}
                  className="text-xs font-semibold text-[#9E7C44] hover:text-[#1A1917]"
                >
                  {t.bookThisStyle} →
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function TeamPage({
  data,
  lang,
  onSelectBarber,
}: BaseProps & { onSelectBarber: (id: string) => void }) {
  const t = TRANSLATIONS[lang];
  const activeBarbers = data.barbers.filter((b) => b.active);
  const totalYears = activeBarbers.reduce((sum, b) => sum + b.experienceYears, 0);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const workingDays = (barber: Barber) => {
    const days = barber.schedules.filter((s) => s.isOpen).map((s) => dayNames[s.dayOfWeek]);
    if (days.length === 6 && days[0] === 'Sun' && days[5] === 'Fri') return 'Sun–Fri';
    return days.join(', ') || '—';
  };

  const bookBarber = (id: string) => {
    onSelectBarber(id);
    navigateTo('/book');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="flex flex-col gap-6 border-b border-[#E3DED3] pb-10 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 text-xs font-semibold text-[#9E7C44]">{t.masterCraftspeople}</div>
          <h1 className="font-display text-5xl font-semibold text-[#1A1917]">{t.barberTeam}</h1>
          <p className="mt-3 text-sm text-[#625E57]">{t.teamSubtitle}</p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-full border border-[#E3DED3] bg-[#F5F1E8] px-4 py-2 text-[11px] font-semibold text-[#625E57] md:self-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-[#C9A45C]" />
          {activeBarbers.length} {t.barbersLabel} · {totalYears} {t.yearsExp}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {activeBarbers.map((b) => (
          <article
            key={b.id}
            className="group flex flex-col overflow-hidden rounded-2xl border border-[#E3DED3] bg-white transition-all duration-200 hover:-translate-y-1 hover:border-[#C9A45C] hover:shadow-[0_20px_50px_rgba(17,17,17,0.10)]"
          >
            <div className="relative aspect-[4/5] overflow-hidden bg-[#EFECE4]">
              <BarberPhoto
                src={b.photo}
                alt={b.name}
                showPhoto={b.showPhoto !== false}
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0B0B0B]/70 to-transparent" />
              <div
                className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold shadow-sm backdrop-blur ${
                  b.availableNow ? 'text-[#1A1917]' : 'text-[#625E57]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${b.availableNow ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {b.availableNow ? t.availableToday : t.offDuty}
              </div>
              <div className="absolute bottom-3 left-3 rounded-full bg-[#0E0E0D]/80 px-2.5 py-1 text-[10px] font-medium text-[#FAF9F6] backdrop-blur">
                {b.experienceYears} {t.yearsExp}
              </div>
            </div>

            <div className="flex flex-1 flex-col p-5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9E7C44]">
                {lang === 'ne' ? b.titleNe : b.title}
              </div>
              <h2 className="mt-2 font-display text-2xl font-semibold text-[#1A1917]">{b.name}</h2>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#625E57]">
                {lang === 'ne' ? b.bioNe : b.bio}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {b.skills.slice(0, 3).map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-[#E3DED3] bg-[#F5F1E8] px-2 py-1 text-[10px] font-medium text-[#625E57]"
                  >
                    {skill}
                  </span>
                ))}
                {b.skills.length > 3 && (
                  <span className="rounded-md border border-[#E3DED3] px-2 py-1 text-[10px] font-medium text-[#625E57]">
                    +{b.skills.length - 3}
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-[#E3DED3] pt-3 text-[11px] text-[#625E57]">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#9E7C44]" />
                <span>{workingDays(b)}</span>
              </div>

              <button
                type="button"
                onClick={() => bookBarber(b.id)}
                className="group/btn mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0E0E0D] text-[11px] font-semibold text-[#FAF9F6] transition-colors hover:bg-[#9E7C44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44]"
              >
                {lang === 'ne' ? `${b.name} ${t.bookWith}` : `${t.bookWith} ${b.name}`}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5" />
              </button>
            </div>
          </article>
        ))}

        {/* Fourth card: flexible booking option */}
        <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#C9A45C]/50 bg-[#F5F1E8] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(17,17,17,0.10)]">
          <div className="relative aspect-[4/5] overflow-hidden bg-[#0E0E0D]">
            <SafeImage
              src={heroBarbershop}
              alt="Kamal Hair Cutting shop"
              className="h-full w-full object-cover opacity-70 transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0B]/90 via-[#0B0B0B]/35 to-transparent" />
            <div className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C9A45C] text-[#0E0E0D]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="absolute bottom-4 left-4 right-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#DFBD78]">Flexible</div>
              <div className="mt-1 font-display text-2xl font-semibold text-[#FAF9F6]">{t.anyAvailableBarber}</div>
            </div>
          </div>

          <div className="flex flex-1 flex-col p-5">
            <p className="line-clamp-3 text-xs leading-relaxed text-[#625E57]">{t.anyBarberCardText}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {[t.bookAppointment, t.liveShopQueue, t.onlinePayments].map((label) => (
                <span
                  key={label}
                  className="rounded-md border border-[#D9D3C7] bg-white px-2 py-1 text-[10px] font-medium text-[#625E57]"
                >
                  {label}
                </span>
              ))}
            </div>
            <div className="mt-auto pt-5">
              <button
                type="button"
                onClick={() => bookBarber('any')}
                className="group/btn inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#9E7C44] bg-white text-[11px] font-semibold text-[#1A1917] transition-colors hover:bg-[#9E7C44] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E7C44]"
              >
                {t.bookNow}
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5" />
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

export function GalleryPage({ data, lang }: BaseProps) {
  const t = TRANSLATIONS[lang];
  const categories = ['All', ...Array.from(new Set(data.gallery.map((g) => g.category)))];
  const [cat, setCat] = useState('All');
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const filtered = cat === 'All' ? data.gallery : data.gallery.filter((g) => g.category === cat);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E3DED3]">
        <div>
          <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.portfolioEyebrow}</div>
          <h1 className="font-display text-5xl font-semibold text-[#1A1917]">{t.haircutGallery}</h1>
        </div>
        <div className="flex flex-wrap gap-1 bg-[#EFECE4] p-1 rounded-lg">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3.5 py-2 text-xs font-medium transition-colors ${
                cat === c ? 'bg-[#0E0E0D] text-[#FAF9F6]' : 'text-[#625E57] hover:text-[#1A1917]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-12">
        {filtered.map((item) => (
          <figure key={item.id} className="bg-[#EFECE4] overflow-hidden rounded-lg group">
            <button
              type="button"
              onClick={() => setLightbox(item)}
              className="w-full text-left block rounded-none"
              aria-label={`Preview ${item.title}`}
            >
              <div className="aspect-[4/3] overflow-hidden">
                <SafeImage
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <figcaption className="px-4 py-3 flex items-center justify-between text-xs">
                <span className="font-medium text-[#1A1917]">{item.title}</span>
                <span className="text-[#625E57]">{item.category}</span>
              </figcaption>
            </button>
          </figure>
        ))}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative w-full max-w-4xl bg-[#0B0B0B] border border-[#2A2824] rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label={t.closeBtn}
              className="absolute top-3 right-3 z-10 h-9 w-9 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-[#C9A45C] hover:text-[#0B0B0B] transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="max-h-[75vh] overflow-hidden flex items-center justify-center bg-black">
              <SafeImage src={lightbox.image} alt={lightbox.title} className="max-h-[75vh] w-auto object-contain" />
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between text-xs text-[#E5DFD2]">
              <span className="font-medium text-sm text-white">{lightbox.title}</span>
              <span className="text-[#C9A45C]">{lightbox.category}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function OffersPage({ data, lang }: BaseProps) {
  const t = TRANSLATIONS[lang];
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="max-w-2xl pb-10 border-b border-[#E3DED3]">
        <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.offersEyebrow}</div>
        <h1 className="font-display text-5xl font-semibold text-[#1A1917]">{t.offersHeading}</h1>
        <p className="mt-2 text-sm text-[#625E57]">{t.offersSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-12">
        {data.offers.map((offer) => (
          <div key={offer.id} className="border border-[#E3DED3] bg-[#FAF9F6] p-8 flex flex-col justify-between rounded-xl">
            <div>
              <div className="text-xs font-medium text-[#9E7C44] tabular-nums">
                {offer.discountType === 'percent' ? `${offer.discountValue}% Off` : `NPR ${offer.discountValue} Off`}
                <span className="mx-2 text-[#E3DED3]">·</span>
                {t.minOrder} {formatNpr(offer.minOrderNpr)}
              </div>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#1A1917]">
                {lang === 'ne' ? offer.titleNe : offer.title}
              </h2>
              <p className="mt-2 text-sm text-[#625E57]">
                {lang === 'ne' ? offer.descriptionNe : offer.description}
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-[#E3DED3] flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#625E57]">{t.couponCodeLabel}</div>
                <div className="font-mono text-base font-semibold text-[#1A1917] tracking-wide">{offer.code}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(offer.code)}
                className="inline-flex items-center gap-2 border border-[#0E0E0D] px-4 py-2 text-xs font-semibold text-[#0E0E0D] hover:bg-[#0E0E0D] hover:text-[#FAF9F6] transition-colors"
              >
                {copiedCode === offer.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode === offer.code ? t.copied : t.copyCode}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage({ data, lang }: BaseProps) {
  const { settings, businessHours, holidays } = data;
  const t = TRANSLATIONS[lang];
  const openStatus = getShopOpenStatus(businessHours, holidays);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      setSuccess(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-14">
        <div className="lg:col-span-5 space-y-8">
          <div>
            <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.getInTouch}</div>
            <h1 className="font-display text-5xl font-semibold text-[#1A1917]">{t.contact}</h1>
            <p className="mt-3 text-sm text-[#625E57]">{t.contactSubtitle}</p>
          </div>

          <div className="space-y-4 text-sm border-t border-b border-[#E3DED3] py-6">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-[#9E7C44] mt-0.5 shrink-0" />
              <span>{lang === 'ne' ? settings.locationNe : settings.location}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-[#9E7C44] shrink-0" />
              <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="tabular-nums hover:text-[#9E7C44]">
                {settings.phone}
              </a>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-[#9E7C44] shrink-0" />
              <a href={`mailto:${settings.email}`} className="hover:text-[#9E7C44]">
                {settings.email}
              </a>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-[#9E7C44] mt-0.5 shrink-0" />
              <div>
                <div className={`inline-flex items-center gap-1.5 text-xs font-semibold mb-1 ${openStatus.isOpen ? 'text-emerald-600' : 'text-[#9E7C44]'}`}>
                  <span className={`h-2 w-2 rounded-full ${openStatus.isOpen ? 'bg-emerald-500' : 'bg-[#9E7C44]'}`} aria-hidden="true" />
                  <span>{openStatus.isOpen ? t.openNow : t.closedNow}</span>
                </div>
                <div>{t.sundayToFriday}: {formatTime12h(businessHours[0]?.openTime || '08:30')} – {formatTime12h(businessHours[0]?.closeTime || '19:30')}</div>
                <div className="text-[#9E7C44] text-xs mt-0.5">{t.saturdayClosed}</div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={settings.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-lg bg-[#0E0E0D] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:bg-[#9E7C44] transition-colors"
            >
              {t.openInMaps} →
            </a>
            <a
              href={buildWhatsAppUrl(settings.phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-lg bg-[#25D366] text-white px-6 py-3 text-xs font-semibold hover:bg-[#1EBE5D] transition-colors"
            >
              WhatsApp
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#EFECE4] p-8 sm:p-10 rounded-xl">
          <h2 className="font-display text-3xl font-semibold text-[#1A1917] mb-6">{t.sendMessageHeading}</h2>
          {success && (
            <div className="mb-6 border border-[#1A1917]/20 bg-[#FAF9F6] px-4 py-3 text-sm text-[#1A1917]">
              {t.messageSent}
            </div>
          )}
          {error && (
            <div className="mb-6 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A1917] mb-1.5">{t.fullName}</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#D9D3C7] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#9E7C44] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A1917] mb-1.5">{t.phoneNumber}</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+977 98..."
                  className="w-full rounded-lg border border-[#D9D3C7] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#9E7C44] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1A1917] mb-1.5">{t.emailAddress}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#D9D3C7] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#9E7C44] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1A1917] mb-1.5">{t.subjectLabel}</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-lg border border-[#D9D3C7] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#9E7C44] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1A1917] mb-1.5">{t.messageLabel}</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-[#D9D3C7] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#9E7C44] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#0E0E0D] text-[#FAF9F6] px-7 py-3 text-xs font-semibold hover:bg-[#9E7C44] transition-colors disabled:opacity-60"
            >
              {submitting ? t.sending : t.sendMessageBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
