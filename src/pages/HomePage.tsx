import { useEffect, useState } from 'react';
import { ArrowRight, MapPin, Phone, Clock, Star, X } from 'lucide-react';
import type { GalleryItem, Language, PublicBootstrapData } from '../../shared/types';
import { BarberPhoto, SafeImage } from '../components/SafeImage';
import { TRANSLATIONS, formatNpr } from '../lib/i18n';
import { formatTime12h, getShopOpenStatus } from '../lib/kathmandu';
import { navigateTo } from '../lib/router';

interface HomePageProps {
  data: PublicBootstrapData;
  lang: Language;
  onSelectHairstyle: (id: string) => void;
  onSelectService: (id: string) => void;
  onSelectBarber: (id: string) => void;
}

export function HomePage({
  data,
  lang,
  onSelectHairstyle,
  onSelectService,
  onSelectBarber,
}: HomePageProps) {
  const t = TRANSLATIONS[lang];
  const { settings, services, hairstyles, barbers, gallery, reviews, businessHours, holidays, queue } = data;
  const popularServices = services.filter((s) => s.active && s.featured).slice(0, 6);
  const featuredHaircuts = hairstyles.filter((h) => h.active && h.featured).slice(0, 4);
  const activeBarbers = barbers.filter((b) => b.active).slice(0, 3);
  const topReviews = reviews.filter((r) => r.approved);
  const openStatus = getShopOpenStatus(businessHours, holidays);
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  return (
    <div className="bg-[#FAF9F6]">
      {/* Hero Section: Full-bleed luxury dark split */}
      <section className="relative bg-[#0E0E0D] text-[#FAF9F6]">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[580px] lg:min-h-[640px]">
          <div className="lg:col-span-6 flex flex-col justify-center px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
            <div className="text-xs font-medium tracking-wide text-[#C9A96E] mb-5">
              {lang === 'ne' ? settings.locationNe : settings.location}
              <span className="mx-2 text-[#625E57]">·</span>
              {t.sundayToFriday}
            </div>
            <h1 className="font-display text-[clamp(2.6rem,5vw,4.25rem)] leading-[1.06] font-semibold tracking-tight text-[#FAF9F6] max-w-xl">
              {lang === 'ne' ? settings.taglineNe : settings.tagline}
            </h1>
            <p className="mt-6 text-base sm:text-lg leading-relaxed text-[#C9C3B8] max-w-lg">
              {lang === 'ne' ? settings.heroSubheadingNe : settings.heroSubheading}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigateTo('/book')}
                className="bg-[#C9A96E] text-[#0E0E0D] px-7 py-3.5 text-sm font-semibold hover:bg-[#FAF9F6] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                {t.bookAppointment}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/hairstyles')}
                className="border border-[#433F39] text-[#FAF9F6] px-6 py-3.5 text-sm font-medium hover:border-[#C9A96E] hover:text-[#C9A96E] transition-colors whitespace-nowrap shrink-0"
              >
                {t.exploreHairstyles}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-full overflow-hidden">
            <SafeImage
              src="/src/assets/images/hero_barbershop_1797772371169.jpg"
              alt="Kamal Hair Cutting minimalist barbershop interior in Sanibheri–Simli"
              loading="eager"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E0D]/70 via-[#0E0E0D]/15 to-transparent lg:bg-gradient-to-r lg:from-[#0E0E0D]/55 lg:via-transparent lg:to-transparent" />
          </div>
        </div>
      </section>

      {/* Full-width 4-column info strip below hero */}
      <section className="border-b border-[#E3DED3] bg-[#EFECE4]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#D9D3C7]">
          <div className="py-6 sm:pr-6">
            <div className="text-xs font-medium text-[#625E57]">{t.openingHours}</div>
            <div className="mt-1 font-medium text-sm text-[#1A1917] tabular-nums">
              Sun–Fri · 8:30 AM – 7:30 PM
            </div>
            <div className="text-xs text-[#9E7C44] mt-0.5">{t.saturdayClosed}</div>
          </div>
          <div className="py-6 sm:px-6">
            <div className="text-xs font-medium text-[#625E57]">{t.directCall}</div>
            <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="mt-1 block font-medium text-sm text-[#1A1917] tabular-nums hover:text-[#9E7C44]">
              {settings.phone}
            </a>
            <div className="text-xs text-[#625E57] mt-0.5">{settings.email}</div>
          </div>
          <div className="py-6 sm:px-6">
            <div className="text-xs font-medium text-[#625E57]">{t.liveShopQueue}</div>
            <div className="mt-1 font-medium text-sm text-[#1A1917] tabular-nums">
              {queue.waiting.length} {t.waitingToday}
            </div>
            <button
              type="button"
              onClick={() => navigateTo('/queue')}
              className="text-xs font-medium text-[#9E7C44] hover:underline mt-0.5"
            >
              {t.openLiveQueue}
            </button>
          </div>
          <div className="py-6 sm:pl-6">
            <div className="text-xs font-medium text-[#625E57]">{t.onlinePayments}</div>
            <div className="mt-1 font-medium text-sm text-[#1A1917]">
              eSewa · Khalti · Cash at Shop
            </div>
            <div className="text-xs text-[#625E57] mt-0.5">{t.allPricesNpr}</div>
          </div>
        </div>
      </section>

      {/* Popular Services: Clean editorial numbered ledger */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E3DED3]">
          <div>
            <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.menuAndPricing}</div>
            <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#1A1917]">
              {t.popularServices}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/services')}
            className="text-sm font-medium text-[#1A1917] border-b border-[#1A1917] pb-0.5 hover:text-[#9E7C44] hover:border-[#9E7C44] self-start sm:self-auto"
          >
            {t.viewAll} ({services.filter((s) => s.active).length}) →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-14">
          {popularServices.map((srv, idx) => (
            <div
              key={srv.id}
              className="flex items-start gap-4 sm:gap-5 py-7 border-b border-[#E3DED3] group"
            >
              <div className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden bg-[#EFECE4]">
                <SafeImage
                  src={srv.image}
                  alt={lang === 'ne' ? srv.nameNe : srv.name}
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs text-[#9E7C44] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <h3 className="font-display text-2xl font-semibold text-[#1A1917] group-hover:text-[#9E7C44] transition-colors leading-tight">
                        {lang === 'ne' ? srv.nameNe : srv.name}
                      </h3>
                    </div>
                    <p className="text-sm text-[#625E57] leading-relaxed line-clamp-2">
                      {lang === 'ne' ? srv.descriptionNe : srv.description}
                    </p>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                    <div className="font-mono text-sm font-semibold text-[#1A1917] tabular-nums whitespace-nowrap">
                      {formatNpr(srv.priceNpr)}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectService(srv.id);
                        navigateTo('/book');
                      }}
                      className="text-xs font-medium text-[#9E7C44] hover:text-[#1A1917] transition-colors whitespace-nowrap"
                    >
                      {t.selectAction}
                    </button>
                  </div>
                </div>

                <div className="text-xs text-[#625E57] flex items-center gap-2 pt-0.5">
                  <span>{srv.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{srv.durationMinutes} {t.minutes}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Haircuts */}
      <section className="bg-[#EFECE4] py-20 lg:py-24 border-y border-[#E3DED3]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.lookbookLabel}</div>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#1A1917]">
                {t.featuredHaircuts}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('/hairstyles')}
              className="text-sm font-medium text-[#1A1917] border-b border-[#1A1917] pb-0.5 hover:text-[#9E7C44] hover:border-[#9E7C44] self-start sm:self-auto"
            >
              {t.exploreHairstyles} ({hairstyles.filter((h) => h.active).length}) →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {featuredHaircuts.map((style) => (
              <article key={style.id} className="flex flex-col h-full">
                <div className="overflow-hidden bg-[#E3DED3] aspect-[3/4]">
                  <SafeImage
                    src={style.image}
                    alt={style.name}
                    className="h-full w-full object-cover object-top transition-transform duration-500 hover:scale-[1.03]"
                  />
                </div>
                <div className="pt-4 flex flex-col flex-1 justify-between">
                  <div>
                    <div className="text-xs text-[#625E57] flex items-center gap-1.5">
                      <span>{style.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{style.estimatedMinutes} {t.minutes}</span>
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-[#1A1917]">
                      {lang === 'ne' ? style.nameNe : style.name}
                    </h3>
                    <p className="mt-1 text-sm text-[#625E57] line-clamp-2">
                      {lang === 'ne' ? style.descriptionNe : style.description}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#D9D3C7] flex items-center justify-between">
                    <span className="font-mono text-xs font-medium text-[#1A1917] tabular-nums">
                      From {formatNpr(style.startingPriceNpr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectHairstyle(style.id);
                        navigateTo('/book');
                      }}
                      className="text-xs font-semibold text-[#1A1917] hover:text-[#9E7C44] transition-colors"
                    >
                      {t.bookThisStyle} →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us + Barber Craft Photo */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          <div className="lg:col-span-6">
            <div className="h-full min-h-[380px] overflow-hidden bg-[#EFECE4]">
              <SafeImage
                src="/src/assets/images/beard_grooming_1797772370997.jpg"
                alt="Precision barber scissor work at Kamal Hair Cutting"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="text-xs font-semibold text-[#9E7C44] mb-2">Craft & Reliability</div>
            <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#1A1917]">
              {t.whyChooseUs}
            </h2>
            <p className="mt-4 text-base text-[#625E57] leading-relaxed">
              {lang === 'ne' ? settings.aboutStoryNe : settings.aboutStory}
            </p>
            <div className="mt-8 divide-y divide-[#E3DED3] border-t border-b border-[#E3DED3]">
              {[
                ['01. Real-Time Slot Locking', 'Every confirmed appointment immediately updates availability across all visitors — zero double-booking.'],
                ['02. Sanitized Tools & Fresh Blades', 'Each haircut and beard line-up begins with cleaned clippers, sterilized combs, and a new single-use blade.'],
                ['03. Reference Photo Uploads', 'Share the exact cut you want before sitting down so your barber prepares properly.'],
                ['04. Transparent NPR Pricing', 'Menu rates, durations, and discounts are shown upfront with digital receipts.'],
              ].map(([title, desc]) => (
                <div key={title} className="py-4">
                  <div className="font-medium text-sm text-[#1A1917]">{title}</div>
                  <div className="text-sm text-[#625E57] mt-0.5">{desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Barber Team */}
      <section className="bg-[#0E0E0D] text-[#FAF9F6] py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <div className="text-xs font-semibold text-[#C9A96E] mb-2">{t.masterCraftspeople}</div>
              <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#FAF9F6]">
                {t.barberTeam}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('/team')}
              className="text-sm font-medium text-[#C9A96E] border-b border-[#C9A96E]/50 pb-0.5 hover:border-[#C9A96E] self-start sm:self-auto"
            >
              {t.meetEveryone}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {activeBarbers.map((b) => (
              <article key={b.id} className="flex flex-col h-full border-t border-[#2A2825] pt-6">
                <div className="aspect-square overflow-hidden bg-[#1D1C19] mb-5">
                  <BarberPhoto
                    src={b.photo}
                    alt={b.name}
                    showPhoto={b.showPhoto !== false}
                    placeholderClassName="bg-[#1D1C19] text-[#B8B2A6]"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div className="text-xs text-[#C9A96E] tabular-nums">
                  {lang === 'ne' ? b.titleNe : b.title} · {b.experienceYears} yrs
                </div>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[#FAF9F6]">{b.name}</h3>
                <p className="mt-2 text-sm text-[#B8B2A6] leading-relaxed flex-1">
                  {lang === 'ne' ? b.bioNe : b.bio}
                </p>
                <div className="mt-5 pt-4 border-t border-[#2A2825] flex items-center justify-between">
                  <span className="text-xs text-[#B8B2A6] truncate pr-3">
                    {b.skills.slice(0, 2).join(' · ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectBarber(b.id);
                      navigateTo('/book');
                    }}
                    className="text-xs font-semibold text-[#C9A96E] hover:text-[#FAF9F6] whitespace-nowrap shrink-0"
                  >
                    Book {b.name.split(' ')[0]} →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery Preview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="flex items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.insideTheShop}</div>
            <h2 className="font-display text-4xl font-semibold text-[#1A1917]">{t.haircutGallery}</h2>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/gallery')}
            className="text-sm font-medium text-[#1A1917] border-b border-[#1A1917] pb-0.5 hover:text-[#9E7C44] hover:border-[#9E7C44]"
          >
            {t.viewAll} →
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {gallery.slice(0, 6).map((item) => (
            <figure key={item.id} className="overflow-hidden bg-[#EFECE4] group rounded-lg">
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
                <figcaption className="px-3 py-2.5 flex items-center justify-between text-xs text-[#625E57]">
                  <span className="font-medium text-[#1A1917] truncate">{item.title}</span>
                  <span className="shrink-0 ml-2">{item.category}</span>
                </figcaption>
              </button>
            </figure>
          ))}
        </div>
      </section>

      {/* Customer Reviews & Testimonials */}
      <section className="bg-[#EFECE4] border-y border-[#E3DED3] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <div className="text-xs font-semibold text-[#9E7C44] mb-2">{t.verifiedClients}</div>
            <h2 className="font-display text-4xl font-semibold text-[#1A1917]">{t.customerReviews}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {topReviews.map((rev) => (
              <blockquote key={rev.id} className="border-t border-[#1A1917]/20 pt-6 flex flex-col justify-between">
                <div>
                  {rev.photo && (
                    <div className="mb-5 h-24 w-24 rounded-full overflow-hidden bg-[#E3DED3] ring-2 ring-[#C9A96E]/40">
                      <SafeImage
                        src={rev.photo}
                        alt={`Review by ${rev.customerName}`}
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-1 text-[#9E7C44] mb-4" aria-label={`${rev.rating} out of 5 stars`}>
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="font-display text-xl leading-relaxed text-[#1A1917]">
                    “{rev.comment}”
                  </p>
                </div>
                <footer className="mt-5 text-xs text-[#625E57]">
                  <span className="font-semibold text-[#1A1917]">{rev.customerName}</span>
                  <span className="mx-1.5">·</span>
                  <span>Styled by {rev.barberName}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Opening Hours & Google Maps Location */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <div className="text-xs font-semibold text-[#9E7C44]">{t.openingHours}</div>
              <div className={`inline-flex items-center gap-2 text-xs font-semibold ${openStatus.isOpen ? 'text-emerald-600' : 'text-[#9E7C44]'}`}>
                <span className={`h-2 w-2 rounded-full ${openStatus.isOpen ? 'bg-emerald-500' : 'bg-[#9E7C44]'}`} aria-hidden="true" />
                <span>{openStatus.isOpen ? t.openNow : t.closedNow}</span>
              </div>
            </div>
            <h2 className="font-display text-4xl font-semibold text-[#1A1917]">
              {t.sundayToFriday}
            </h2>
            <p className="mt-1 mb-6 text-xs text-[#625E57]">
              {lang === 'ne' ? openStatus.detailNe : openStatus.detailEn}
            </p>
            <div className="divide-y divide-[#E3DED3] border-t border-b border-[#E3DED3]">
              {businessHours.map((d) => (
                <div key={d.dayOfWeek} className="flex items-center justify-between py-3 text-sm">
                  <span className="font-medium text-[#1A1917]">{t.dayNames[d.dayName] || d.dayName}</span>
                  {d.isOpen ? (
                    <span className="font-mono text-xs text-[#625E57] tabular-nums">
                      {formatTime12h(d.openTime)} – {formatTime12h(d.closeTime)}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-[#9E7C44]">{t.closed}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between bg-[#0E0E0D] text-[#FAF9F6] p-8 sm:p-10 rounded-xl">
            <div className="space-y-5">
              <div className="text-xs font-semibold text-[#C9A96E]">{t.locationAndMap}</div>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#FAF9F6]">
                {t.visitUsHeading}
              </h2>
              <div className="space-y-3 text-sm text-[#C9C3B8] pt-2">
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-[#C9A96E] mt-0.5 shrink-0" />
                  <span>{lang === 'ne' ? settings.locationNe : settings.location}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-[#C9A96E] shrink-0" />
                  <span className="tabular-nums">{settings.phone}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 text-[#C9A96E] shrink-0" />
                  <span>{t.timezoneLabel}: {settings.timezone}</span>
                </div>
              </div>
            </div>
            <div className="mt-8 flex flex-wrap gap-4">
              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-[#C9A96E] text-[#0E0E0D] px-6 py-3 text-xs font-semibold hover:bg-[#FAF9F6] transition-colors whitespace-nowrap"
              >
                {t.openInMaps} →
              </a>
              <button
                type="button"
                onClick={() => navigateTo('/book')}
                className="border border-[#433F39] text-[#FAF9F6] px-6 py-3 text-xs font-semibold hover:border-[#C9A96E] transition-colors whitespace-nowrap"
              >
                {t.bookAppointment}
              </button>
            </div>
          </div>
        </div>
      </section>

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
