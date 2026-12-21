import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  Appointment,
  AuditLog,
  Barber,
  BarberBreak,
  BarberSchedule,
  BlockedSlot,
  BusinessDayHours,
  BusinessSettings,
  ContactMessage,
  GalleryItem,
  Hairstyle,
  Holiday,
  NotificationItem,
  OfferItem,
  PaymentRecord,
  PublicUser,
  ReviewItem,
  ServiceItem,
  StoredUser,
} from '../shared/types.ts';
import { getKathmanduNow } from './availability.ts';
import { hashPassword, type SessionRecord } from './security.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'kamal-store.json');

export const IMG_HERO = '/src/assets/images/hero_barbershop_1797772371169.jpg';
export const IMG_SKIN_FADE = '/src/assets/images/haircut_skin_fade_1797772369285.jpg';
export const IMG_POMPADOUR = '/src/assets/images/haircut_pompadour_1797772370918.jpg';
export const IMG_FRENCH_CROP = '/src/assets/images/haircut_french_crop_1797772370774.jpg';
export const IMG_BEARD = '/src/assets/images/beard_grooming_1797772370997.jpg';
export const IMG_BARBER = '/src/assets/images/barber_portrait_1797772370669.jpg';

export interface DatabaseSchema {
  users: StoredUser[];
  sessions: SessionRecord[];
  settings: BusinessSettings;
  businessHours: BusinessDayHours[];
  holidays: Holiday[];
  blockedSlots: BlockedSlot[];
  barbers: Barber[];
  barberBreaks: BarberBreak[];
  services: ServiceItem[];
  hairstyles: Hairstyle[];
  appointments: Appointment[];
  payments: PaymentRecord[];
  gallery: GalleryItem[];
  offers: OfferItem[];
  reviews: ReviewItem[];
  contactMessages: ContactMessage[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  nextQueueDate: string;
  nextQueueSeq: number;
}

function defaultSchedules(): BarberSchedule[] {
  return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    isOpen: dayOfWeek !== 6, // Sunday–Friday open, Saturday closed
    openTime: '08:30',
    closeTime: '19:30',
  }));
}

function createInitialData(): DatabaseSchema {
  const ktm = getKathmanduNow();
  const adminEmail = (process.env.ADMIN_EMAIL || 'kamalhair12@gmail.com').trim().toLowerCase();
  const envAdminPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();

  const users: StoredUser[] = [];
  if (envAdminPass) {
    users.push({
      id: 'usr-super-admin',
      name: 'Kamal Admin',
      email: adminEmail,
      phone: '+977 9829839069',
      role: 'super_admin',
      mustChangePassword: true,
      provider: 'local',
      passwordHash: hashPassword(envAdminPass),
      createdAt: new Date().toISOString(),
    });
  }

  const barbers: Barber[] = [
    {
      id: 'brb-kamal',
      name: 'Kamal Khatri',
      title: 'Founder & Master Barber',
      titleNe: 'संस्थापक तथा मुख्य नाई',
      photo: IMG_BARBER,
      experienceYears: 9,
      skills: ['Skin Fade', 'Classic Scissor Cut', 'Beard Sculpting', 'Pompadour'],
      bio: 'Founded Kamal Hair Cutting in Sanibheri–Simli with a focus on crisp fades, clean hygiene, and calm unhurried grooming for every client.',
      bioNe: 'सानिभेरी–सिम्लीमा सफा, आधुनिक र भरपर्दो हेयर कटिङ सेवा दिने उद्देश्यले कमल हेयर कटिङ स्थापना गरिएको हो।',
      serviceIds: [
        'srv-normal', 'srv-premium', 'srv-low-fade', 'srv-mid-fade', 'srv-high-fade',
        'srv-skin-fade', 'srv-taper-fade', 'srv-kids', 'srv-beard', 'srv-styling',
        'srv-wash', 'srv-combo', 'srv-facial', 'srv-color',
      ],
      active: true,
      availableNow: true,
      schedules: defaultSchedules(),
    },
    {
      id: 'brb-bikram',
      name: 'Bikram Pun',
      title: 'Senior Fade Specialist',
      titleNe: 'वरिष्ठ फेड विशेषज्ञ',
      photo: IMG_POMPADOUR,
      experienceYears: 6,
      skills: ['High Fade', 'French Crop', 'Modern Mullet', 'Razor Line-Up'],
      bio: 'Known across Rukum West for smooth taper blends, sharp temple transitions, and modern textured crops tailored to natural hair growth.',
      bioNe: 'रुकुम पश्चिममा सफा टेपर ब्लेन्ड, आधुनिक फेड र टेक्सचर्ड क्रप कटिङका लागि परिचित वरिष्ठ नाई।',
      serviceIds: [
        'srv-normal', 'srv-premium', 'srv-low-fade', 'srv-mid-fade', 'srv-high-fade',
        'srv-skin-fade', 'srv-taper-fade', 'srv-beard', 'srv-styling', 'srv-combo',
      ],
      active: true,
      availableNow: true,
      schedules: defaultSchedules(),
    },
    {
      id: 'brb-sandip',
      name: 'Sandip Oli',
      title: 'Grooming & Styling Artist',
      titleNe: 'ग्रुमिङ तथा स्टाइलिङ कलाकार',
      photo: IMG_FRENCH_CROP,
      experienceYears: 4,
      skills: ['Kids Haircut', 'Hair Wash', 'Facial Care', 'Hair Coloring'],
      bio: 'Patient with young clients and meticulous with scalp care, beard conditioning, natural coloring, and finishing texture.',
      bioNe: 'बालबालिकाको हेयरकट, फेसियल केयर, हेयर वाश र प्राकृतिक हेयर कलरिङमा अनुभवी कलाकार।',
      serviceIds: [
        'srv-normal', 'srv-kids', 'srv-beard', 'srv-styling', 'srv-wash',
        'srv-combo', 'srv-facial', 'srv-color',
      ],
      active: true,
      availableNow: true,
      schedules: defaultSchedules(),
    },
  ];

  const barberBreaks: BarberBreak[] = [
    { id: 'brk-1', barberId: 'brb-kamal', dayOfWeek: 0, startTime: '13:00', endTime: '13:30', label: 'Lunch Break' },
    { id: 'brk-2', barberId: 'brb-kamal', dayOfWeek: 1, startTime: '13:00', endTime: '13:30', label: 'Lunch Break' },
    { id: 'brk-3', barberId: 'brb-kamal', dayOfWeek: 2, startTime: '13:00', endTime: '13:30', label: 'Lunch Break' },
    { id: 'brk-4', barberId: 'brb-kamal', dayOfWeek: 3, startTime: '13:00', endTime: '13:30', label: 'Lunch Break' },
    { id: 'brk-5', barberId: 'brb-kamal', dayOfWeek: 4, startTime: '13:00', endTime: '13:30', label: 'Lunch Break' },
    { id: 'brk-6', barberId: 'brb-kamal', dayOfWeek: 5, startTime: '13:00', endTime: '13:30', label: 'Lunch Break' },
    { id: 'brk-7', barberId: 'brb-bikram', dayOfWeek: 0, startTime: '13:30', endTime: '14:00', label: 'Lunch Break' },
    { id: 'brk-8', barberId: 'brb-bikram', dayOfWeek: 1, startTime: '13:30', endTime: '14:00', label: 'Lunch Break' },
    { id: 'brk-9', barberId: 'brb-bikram', dayOfWeek: 2, startTime: '13:30', endTime: '14:00', label: 'Lunch Break' },
    { id: 'brk-10', barberId: 'brb-bikram', dayOfWeek: 3, startTime: '13:30', endTime: '14:00', label: 'Lunch Break' },
    { id: 'brk-11', barberId: 'brb-bikram', dayOfWeek: 4, startTime: '13:30', endTime: '14:00', label: 'Lunch Break' },
    { id: 'brk-12', barberId: 'brb-bikram', dayOfWeek: 5, startTime: '13:30', endTime: '14:00', label: 'Lunch Break' },
  ];

  const allBarbers = ['brb-kamal', 'brb-bikram', 'brb-sandip'];

  const services: ServiceItem[] = [
    { id: 'srv-normal', name: 'Normal Haircut', nameNe: 'साधारण हेयरकट', category: 'Haircut', description: 'Clean everyday scissor and clipper cut with crisp neck finishing.', descriptionNe: 'सफा र आरामदायी दैनिक हेयरकट तथा नेक फिनिसिङ।', priceNpr: 200, durationMinutes: 25, image: IMG_FRENCH_CROP, barberIds: allBarbers, active: true, featured: true },
    { id: 'srv-premium', name: 'Premium Haircut', nameNe: 'प्रिमियम हेयरकट', category: 'Haircut', description: 'Tailored consultation cut with hair wash, precision detailing, and blow-dry styling.', descriptionNe: 'परामर्श सहितको विशेष कटिङ, हेयर वाश र स्टाइलिङ।', priceNpr: 450, durationMinutes: 45, image: IMG_POMPADOUR, barberIds: ['brb-kamal', 'brb-bikram'], active: true, featured: true },
    { id: 'srv-low-fade', name: 'Low Fade', nameNe: 'लो फेड', category: 'Fade', description: 'Subtle low graduation above the ear for a neat, timeless outline.', descriptionNe: 'कानको माथिबाट मिलाइएको सफा र आकर्षक लो फेड।', priceNpr: 300, durationMinutes: 30, image: IMG_SKIN_FADE, barberIds: ['brb-kamal', 'brb-bikram'], active: true, featured: false },
    { id: 'srv-mid-fade', name: 'Mid Fade', nameNe: 'मिड फेड', category: 'Fade', description: 'Balanced mid-head fade blending cleanly into textured volume on top.', descriptionNe: 'बीच भागबाट सन्तुलित रूपमा मिलाइएको मिड फेड कट।', priceNpr: 350, durationMinutes: 35, image: IMG_FRENCH_CROP, barberIds: ['brb-kamal', 'brb-bikram'], active: true, featured: true },
    { id: 'srv-high-fade', name: 'High Fade', nameNe: 'हाई फेड', category: 'Fade', description: 'High-contrast crisp fade starting near the temples for bold definition.', descriptionNe: 'माथिल्लो भागबाट स्पष्ट र सफा हाई फेड।', priceNpr: 350, durationMinutes: 35, image: IMG_SKIN_FADE, barberIds: ['brb-kamal', 'brb-bikram'], active: true, featured: false },
    { id: 'srv-skin-fade', name: 'Skin Fade', nameNe: 'स्किन फेड', category: 'Fade', description: 'Zero-gap foil shaver transition blended seamlessly to your chosen top length.', descriptionNe: 'शून्य लेभलदेखि मिलाइएको शार्प स्किन फेड कट।', priceNpr: 400, durationMinutes: 40, image: IMG_SKIN_FADE, barberIds: ['brb-kamal', 'brb-bikram'], active: true, featured: true },
    { id: 'srv-taper-fade', name: 'Taper Fade', nameNe: 'टेपर फेड', category: 'Fade', description: 'Refined sideburn and neckline taper keeping full length around the crown.', descriptionNe: 'साइड र गर्दनमा मात्र मिलाइएको क्लासिक टेपर फेड।', priceNpr: 300, durationMinutes: 30, image: IMG_POMPADOUR, barberIds: ['brb-kamal', 'brb-bikram'], active: true, featured: false },
    { id: 'srv-kids', name: 'Kids Haircut', nameNe: 'बालबालिका हेयरकट', category: 'Haircut', description: 'Gentle, patient styling tailored for children under 12 years.', descriptionNe: '१२ वर्ष मुनिका बालबालिकाका लागि सुरक्षित र सफा कट।', priceNpr: 150, durationMinutes: 25, image: IMG_FRENCH_CROP, barberIds: ['brb-kamal', 'brb-sandip'], active: true, featured: false },
    { id: 'srv-beard', name: 'Beard Trimming', nameNe: 'दाह्री ट्रिमिङ', category: 'Beard', description: 'Razor line-up, balanced cheek/jaw taper, and soothing balm finish.', descriptionNe: 'रेजर लाइन-अप र दाह्रीको सन्तुलित आकार मिलान।', priceNpr: 150, durationMinutes: 20, image: IMG_BEARD, barberIds: allBarbers, active: true, featured: true },
    { id: 'srv-styling', name: 'Hair Styling', nameNe: 'हेयर स्टाइलिङ', category: 'Grooming', description: 'Blow-dry, matte clay, or natural gloss event finish.', descriptionNe: 'विवाह, उत्सव वा दैनिक प्रयोजनका लागि प्रोफेशनल स्टाइलिङ।', priceNpr: 200, durationMinutes: 20, image: IMG_POMPADOUR, barberIds: allBarbers, active: true, featured: false },
    { id: 'srv-wash', name: 'Hair Wash', nameNe: 'हेयर वाश', category: 'Care', description: 'Warm soothing rinse with gentle cleansing shampoo and scalp massage.', descriptionNe: 'मनतातो पानी, शैम्पू र आरामदायी टाउको मसाज।', priceNpr: 150, durationMinutes: 15, image: IMG_HERO, barberIds: ['brb-kamal', 'brb-sandip'], active: true, featured: false },
    { id: 'srv-combo', name: 'Hair and Beard Combo', nameNe: 'हेयर र दाह्री कम्बो', category: 'Combo', description: 'Signature haircut paired with complete beard sculpt, hot towel, and tonic.', descriptionNe: 'पूर्ण हेयरकट र दाह्री ट्रिमिङको लोकप्रिय कम्बो प्याकेज।', priceNpr: 500, durationMinutes: 55, image: IMG_BEARD, barberIds: allBarbers, active: true, featured: true },
    { id: 'srv-facial', name: 'Facial', nameNe: 'फेसियल', category: 'Care', description: 'Deep cleansing charcoal & herbal facial with steam hydration.', descriptionNe: 'छाला सफा गर्ने र ताजगी दिने हर्बल तथा स्टिम फेसियल।', priceNpr: 700, durationMinutes: 45, image: IMG_HERO, barberIds: ['brb-kamal', 'brb-sandip'], active: true, featured: false },
    { id: 'srv-color', name: 'Hair Coloring', nameNe: 'हेयर कलरिङ', category: 'Care', description: 'Natural black or tone-matched ammonia-free color application.', descriptionNe: 'प्राकृतिक र टिकाउ एमोनिया-फ्री हेयर कलरिङ सेवा।', priceNpr: 800, durationMinutes: 60, image: IMG_POMPADOUR, barberIds: ['brb-kamal', 'brb-sandip'], active: true, featured: false },
  ];

  const hairstyles: Hairstyle[] = [
    { id: 'hst-classic', name: 'Classic Cut', nameNe: 'क्लासिक कट', category: 'Classic', description: 'Balanced scissor finish built for effortless daily combing.', descriptionNe: 'दैनिक प्रयोजनका लागि सधैं सफा देखिने क्लासिक कट।', estimatedMinutes: 25, startingPriceNpr: 200, image: IMG_POMPADOUR, active: true, featured: false },
    { id: 'hst-low-fade', name: 'Low Fade', nameNe: 'लो फेड', category: 'Fade', description: 'Clean low gradient framing the ear and nape subtly.', descriptionNe: 'कानको तलतिर सन्तुलित लो फेड।', estimatedMinutes: 30, startingPriceNpr: 300, image: IMG_SKIN_FADE, active: true, featured: false },
    { id: 'hst-mid-fade', name: 'Mid Fade', nameNe: 'मिड फेड', category: 'Fade', description: 'Modern balanced contrast that pairs well with any top texture.', descriptionNe: 'सबै अनुहारमा सुहाउने सन्तुलित मिड फेड।', estimatedMinutes: 35, startingPriceNpr: 350, image: IMG_FRENCH_CROP, active: true, featured: true },
    { id: 'hst-high-fade', name: 'High Fade', nameNe: 'हाई फेड', category: 'Fade', description: 'Sharp elevated fade highlighting crisp volume on top.', descriptionNe: 'माथिबाट स्पष्ट देखिने हाई फेड स्टाइल।', estimatedMinutes: 35, startingPriceNpr: 350, image: IMG_SKIN_FADE, active: true, featured: false },
    { id: 'hst-skin-fade', name: 'Skin Fade', nameNe: 'स्किन फेड', category: 'Fade', description: 'Razor-close zero blend for clean lines and modern edge.', descriptionNe: 'एकदमै सफा र शार्प स्किन फेड।', estimatedMinutes: 40, startingPriceNpr: 400, image: IMG_SKIN_FADE, active: true, featured: true },
    { id: 'hst-taper-fade', name: 'Taper Fade', nameNe: 'टेपर फेड', category: 'Fade', description: 'Subtle temple and neck taper retaining fuller side volume.', descriptionNe: 'कपालको साइड लम्बाइ जोगाउँदै टेपर फिनिसिङ।', estimatedMinutes: 30, startingPriceNpr: 300, image: IMG_POMPADOUR, active: true, featured: false },
    { id: 'hst-buzz', name: 'Buzz Cut', nameNe: 'बज कट', category: 'Short', description: 'Uniform low clipper cut with crisp hairline detailing.', descriptionNe: 'छोटो, सफा र सजिलो बज कट।', estimatedMinutes: 20, startingPriceNpr: 200, image: IMG_FRENCH_CROP, active: true, featured: false },
    { id: 'hst-crew', name: 'Crew Cut', nameNe: 'क्रु कट', category: 'Short', description: 'Tidy tapered sides with slightly lifted textured front.', descriptionNe: 'अगाडि हल्का उठाएर मिलाइएको सफा क्रु कट।', estimatedMinutes: 25, startingPriceNpr: 250, image: IMG_FRENCH_CROP, active: true, featured: false },
    { id: 'hst-french-crop', name: 'French Crop', nameNe: 'फ्रेन्च क्रप', category: 'Modern', description: 'Textured crown paired with a neat straight fringe and mid fade.', descriptionNe: 'अगाडि स्ट्रेट फ्रिन्ज र मिड फेड भएको आधुनिक फ्रेन्च क्रप।', estimatedMinutes: 35, startingPriceNpr: 350, image: IMG_FRENCH_CROP, active: true, featured: true },
    { id: 'hst-textured-crop', name: 'Textured Crop', nameNe: 'टेक्सचर्ड क्रप', category: 'Modern', description: 'Point-cut movement across the top for natural matte volume.', descriptionNe: 'प्राकृतिक म्याट लुक दिने टेक्सचर्ड क्रप।', estimatedMinutes: 35, startingPriceNpr: 350, image: IMG_FRENCH_CROP, active: true, featured: false },
    { id: 'hst-pompadour', name: 'Pompadour', nameNe: 'पोम्पाडोर', category: 'Classic', description: 'Elevated swept-back volume with neatly tapered contours.', descriptionNe: 'पछाडि उठाएर बनाइएको क्लासिक पोम्पाडोर।', estimatedMinutes: 45, startingPriceNpr: 450, image: IMG_POMPADOUR, active: true, featured: true },
    { id: 'hst-side-part', name: 'Side Part', nameNe: 'साइड पार्ट', category: 'Classic', description: 'Structured gentleman part tailored for formal or daily wear.', descriptionNe: 'औपचारिक र दैनिक दुवैमा सुहाउने साइड पार्ट।', estimatedMinutes: 30, startingPriceNpr: 300, image: IMG_POMPADOUR, active: true, featured: false },
    { id: 'hst-undercut', name: 'Undercut', nameNe: 'अन्डरकट', category: 'Modern', description: 'Disconnected sleek sides supporting longer versatile hair on top.', descriptionNe: 'छोटो साइड र लामो टपको आकर्षक अन्डरकट।', estimatedMinutes: 40, startingPriceNpr: 350, image: IMG_SKIN_FADE, active: true, featured: false },
    { id: 'hst-mullet', name: 'Modern Mullet', nameNe: 'मोडर्न मलेट', category: 'Modern', description: 'Tapered temples flowing naturally into a controlled textured nape.', descriptionNe: 'ट्रेन्डी टेक्सचर र सन्तुलित पछाडिको लम्बाइ भएको मलेट।', estimatedMinutes: 45, startingPriceNpr: 400, image: IMG_BEARD, active: true, featured: false },
    { id: 'hst-custom', name: 'Custom Style', nameNe: 'कस्टम स्टाइल', category: 'Custom', description: 'Upload your reference photo and describe the exact look you want.', descriptionNe: 'आफ्नो मनपर्ने फोटो अपलोड गरी विशेष स्टाइल बनाउनुहोस्।', estimatedMinutes: 45, startingPriceNpr: 400, image: IMG_BEARD, active: true, featured: false },
  ];

  const businessHours: BusinessDayHours[] = [
    { dayOfWeek: 0, dayName: 'Sunday', isOpen: true, openTime: '08:30', closeTime: '19:30' },
    { dayOfWeek: 1, dayName: 'Monday', isOpen: true, openTime: '08:30', closeTime: '19:30' },
    { dayOfWeek: 2, dayName: 'Tuesday', isOpen: true, openTime: '08:30', closeTime: '19:30' },
    { dayOfWeek: 3, dayName: 'Wednesday', isOpen: true, openTime: '08:30', closeTime: '19:30' },
    { dayOfWeek: 4, dayName: 'Thursday', isOpen: true, openTime: '08:30', closeTime: '19:30' },
    { dayOfWeek: 5, dayName: 'Friday', isOpen: true, openTime: '08:30', closeTime: '19:30' },
    { dayOfWeek: 6, dayName: 'Saturday', isOpen: false, openTime: '09:00', closeTime: '18:00' },
  ];

  const gallery: GalleryItem[] = [
    { id: 'gal-1', title: 'Sanibheri–Simli Interior', category: 'Shop', image: IMG_HERO, featured: true },
    { id: 'gal-2', title: 'Zero Skin Fade Finish', category: 'Fade', image: IMG_SKIN_FADE, featured: true },
    { id: 'gal-3', title: 'Classic Modern Pompadour', category: 'Classic', image: IMG_POMPADOUR, featured: true },
    { id: 'gal-4', title: 'Textured French Crop', category: 'Modern', image: IMG_FRENCH_CROP, featured: true },
    { id: 'gal-5', title: 'Precision Scissor Craft', category: 'Craft', image: IMG_BEARD, featured: true },
    { id: 'gal-6', title: 'Kamal Khatri at Work', category: 'Team', image: IMG_BARBER, featured: false },
  ];

  const offers: OfferItem[] = [
    {
      id: 'off-welcome',
      code: 'WELCOME50',
      title: 'First Visit Discount',
      titleNe: 'पहिलो भ्रमण छुट',
      description: 'Save NPR 50 on your first online haircut or combo booking.',
      descriptionNe: 'पहिलो अनलाइन बुकिङमा रु. ५० छुट पाउनुहोस्।',
      discountType: 'fixed',
      discountValue: 50,
      minOrderNpr: 300,
      validUntil: '2027-12-31',
      maxUses: 500,
      usedCount: 12,
      active: true,
    },
    {
      id: 'off-combo',
      code: 'GROOM10',
      title: '10% Off Hair & Beard',
      titleNe: 'हेयर र दाह्री कम्बोमा १०% छुट',
      description: 'Enjoy 10% savings when booking services totaling NPR 500 or more.',
      descriptionNe: 'रु. ५०० वा सोभन्दा माथिको बुकिङमा १०% छुट।',
      discountType: 'percent',
      discountValue: 10,
      minOrderNpr: 500,
      validUntil: '2027-06-30',
      maxUses: 300,
      usedCount: 8,
      active: true,
    },
  ];

  const reviews: ReviewItem[] = [
    {
      id: 'rev-1',
      customerId: null,
      customerName: 'Ramesh Sharma',
      barberName: 'Kamal Khatri',
      rating: 5,
      comment: 'Cleanest skin fade in Sanibheri–Simli. Booking online saved me the whole afternoon wait.',
      approved: true,
      isTestimonial: true,
      createdAt: new Date(Date.now() - 86400000 * 6).toISOString(),
    },
    {
      id: 'rev-2',
      customerId: null,
      customerName: 'Prakash Rokaya',
      barberName: 'Bikram Pun',
      rating: 5,
      comment: 'Consistent timing, sterilized tools, and great attention to detail on my beard line-up.',
      approved: true,
      isTestimonial: true,
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    },
    {
      id: 'rev-3',
      customerId: null,
      customerName: 'Sujan Budha',
      barberName: 'Kamal Khatri',
      rating: 5,
      comment: 'Calm atmosphere and genuine respect for appointments. Best grooming shop in Rukum West.',
      approved: true,
      isTestimonial: true,
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  ];

  const settings: BusinessSettings = {
    businessName: 'Kamal Hair Cutting',
    tagline: 'Your Style, Our Expertise.',
    taglineNe: 'तपाईंको स्टाइल, हाम्रो दक्षता।',
    heroSubheading: 'Precision fades, classic cuts, and calm grooming in Rukum West, Sanibheri–Simli. Book your exact chair online with live availability.',
    heroSubheadingNe: 'रुकुम पश्चिम, सानिभेरी–सिम्लीमा आधुनिक फेड, क्लासिक हेयरकट र आरामदायी ग्रुमिङ सेवा। लाइव उपलब्धता सहित अनलाइन समय बुक गर्नुहोस्।',
    aboutStory: 'Established in Sanibheri–Simli, Rukum West, Kamal Hair Cutting combines disciplined classic barbering with modern hygiene and digital appointment scheduling. Every chair uses sterilized blades, thoughtful consultation, and unhurried craft.',
    aboutStoryNe: 'रुकुम पश्चिमको सानिभेरी–सिम्लीमा स्थापित कमल हेयर कटिङले परम्परागत नाई कला र आधुनिक सरसफाइ तथा डिजिटल बुकिङ प्रविधिलाई जोडेको छ।',
    aboutMission: 'To provide dependable, hygienic, and precisely tailored grooming services with zero guesswork on wait times or pricing.',
    aboutVision: 'To be Rukum West’s most trusted modern barbershop setting the standard for craft, hospitality, and real-time convenience.',
    phone: '+977 9829839069',
    email: 'kamalhair12@gmail.com',
    location: 'Rukum West, Sanibheri–Simli, Nepal',
    locationNe: 'रुकुम पश्चिम, सानिभेरी–सिम्ली, नेपाल',
    mapsUrl: 'https://share.google/rYsOxBnJ0o7nC5woZ',
    currency: 'NPR',
    timezone: 'Asia/Kathmandu',
    bufferMinutes: 5,
    slotIntervalMinutes: 30,
    cancellationHoursBefore: 2,
    defaultLanguage: 'en',
    seoTitle: 'Kamal Hair Cutting — Rukum West, Nepal',
    seoDescription: 'Book your haircut online with live barber availability, hairstyle selection, and real-time queue updates at Kamal Hair Cutting, Sanibheri–Simli.',
  };

  return {
    users,
    sessions: [],
    settings,
    businessHours,
    holidays: [],
    blockedSlots: [],
    barbers,
    barberBreaks,
    services,
    hairstyles,
    appointments: [],
    payments: [],
    gallery,
    offers,
    reviews,
    contactMessages: [],
    notifications: [
      {
        id: 'ntf-welcome',
        userId: 'admin',
        title: 'System Ready',
        message: 'Kamal Hair Cutting booking, availability, and live queue engine are ready for Sunday–Friday operations.',
        type: 'system',
        read: false,
        createdAt: new Date().toISOString(),
      },
    ],
    auditLogs: [],
    nextQueueDate: ktm.date,
    nextQueueSeq: 1,
  };
}

class PersistentStore {
  private data: DatabaseSchema;
  private lockChain: Promise<void> = Promise.resolve();

  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    if (fs.existsSync(STORE_PATH)) {
      try {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        this.data = JSON.parse(raw) as DatabaseSchema;
        this.syncEnvAdminAccount();
      } catch {
        this.data = createInitialData();
        this.persistSync();
      }
    } else {
      this.data = createInitialData();
      this.persistSync();
    }
  }

  private syncEnvAdminAccount(): void {
    const adminEmail = (process.env.ADMIN_EMAIL || 'kamalhair12@gmail.com').trim().toLowerCase();
    const envPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
    if (!envPass) return;
    const existing = this.data.users.find((u) => u.email.toLowerCase() === adminEmail && (u.role === 'super_admin' || u.role === 'admin'));
    if (!existing) {
      this.data.users.push({
        id: 'usr-super-admin',
        name: 'Kamal Admin',
        email: adminEmail,
        phone: this.data.settings.phone,
        role: 'super_admin',
        mustChangePassword: true,
        provider: 'local',
        passwordHash: hashPassword(envPass),
        createdAt: new Date().toISOString(),
      });
      this.persistSync();
    }
  }

  public get state(): DatabaseSchema {
    return this.data;
  }

  public persistSync(): void {
    const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  // Serializes concurrent booking/write operations atomically
  public async withTransaction<T>(fn: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.lockChain;
    this.lockChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      const result = await fn(this.data);
      this.persistSync();
      return result;
    } finally {
      release();
    }
  }

  public toPublicUser(user: StoredUser): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      provider: user.provider,
      createdAt: user.createdAt,
    };
  }

  public hasAdminAccount(): boolean {
    return this.data.users.some((u) => u.role === 'super_admin' || u.role === 'admin');
  }

  public addAudit(actorId: string, actorEmail: string, action: string, target: string, details: string): void {
    this.data.auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      actorId,
      actorEmail,
      action,
      target,
      details,
      createdAt: new Date().toISOString(),
    });
    if (this.data.auditLogs.length > 300) {
      this.data.auditLogs.length = 300;
    }
  }

  public addNotification(
    userId: string,
    title: string,
    message: string,
    type: NotificationItem['type']
  ): NotificationItem {
    const note: NotificationItem = {
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      title,
      message,
      type,
      read: false,
      createdAt: new Date().toISOString(),
    };
    this.data.notifications.unshift(note);
    if (this.data.notifications.length > 400) {
      this.data.notifications.length = 400;
    }
    return note;
  }

  public allocateQueueNumber(date: string): number {
    const existingForDate = this.data.appointments.filter((a) => a.date === date);
    const maxNum = existingForDate.reduce((m, a) => Math.max(m, a.queueNumber || 0), 0);
    return maxNum + 1;
  }
}

export const store = new PersistentStore();
