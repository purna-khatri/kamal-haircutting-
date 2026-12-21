import type { Language } from '../../shared/types';

export interface Translations {
  // Navigation
  home: string;
  about: string;
  services: string;
  hairstyles: string;
  team: string;
  gallery: string;
  offers: string;
  contact: string;
  queue: string;
  login: string;
  dashboard: string;
  admin: string;
  logout: string;
  bookNow: string;
  bookAppointment: string;
  // Theme & Language
  lightMode: string;
  darkMode: string;
  switchToLight: string;
  switchToDark: string;
  languageLabel: string;
  // Homepage sections
  exploreHairstyles: string;
  popularServices: string;
  menuAndPricing: string;
  selectAction: string;
  featuredHaircuts: string;
  lookbookLabel: string;
  whyChooseUs: string;
  craftReliability: string;
  barberTeam: string;
  masterCraftspeople: string;
  meetEveryone: string;
  haircutGallery: string;
  insideTheShop: string;
  customerReviews: string;
  verifiedClients: string;
  openingHours: string;
  locationAndMap: string;
  openInMaps: string;
  visitUsHeading: string;
  sundayToFriday: string;
  saturdayClosed: string;
  directCall: string;
  liveShopQueue: string;
  waitingToday: string;
  openLiveQueue: string;
  onlinePayments: string;
  allPricesNpr: string;
  timezoneLabel: string;
  anyAvailableBarber: string;
  bookThisStyle: string;
  bookWith: string;
  minutes: string;
  closed: string;
  open: string;
  openNow: string;
  closedNow: string;
  viewAll: string;
  fromPrice: string;
  yearsExp: string;
  // About, Services, Hairstyles, Gallery, Offers, Contact
  aboutEyebrow: string;
  aboutHeading: string;
  missionHeading: string;
  visionHeading: string;
  commitmentHeading: string;
  commitmentBody: string;
  serviceMenuEyebrow: string;
  servicesSubtitle: string;
  barbersLabel: string;
  allActiveBarbers: string;
  hairstylesSubtitle: string;
  searchPlaceholder: string;
  stylesFound: string;
  noStylesMatched: string;
  clearFilters: string;
  teamSubtitle: string;
  specialtiesLabel: string;
  workingDaysLabel: string;
  availableToday: string;
  offDuty: string;
  anyBarberCardText: string;
  portfolioEyebrow: string;
  offersEyebrow: string;
  offersHeading: string;
  offersSubtitle: string;
  couponCodeLabel: string;
  copyCode: string;
  copied: string;
  minOrder: string;
  getInTouch: string;
  contactSubtitle: string;
  sendMessageHeading: string;
  messageSent: string;
  fullName: string;
  phoneNumber: string;
  emailAddress: string;
  subjectLabel: string;
  messageLabel: string;
  sendMessageBtn: string;
  sending: string;
  // Live Queue
  liveStreamActive: string;
  reconnectingQueue: string;
  queueNote: string;
  currentlyInChair: string;
  chairReady: string;
  chairReadyDesc: string;
  nextUp: string;
  noWaitingClients: string;
  lineClear: string;
  waitingQueueHeading: string;
  noWaitingToday: string;
  waitingCountLabel: string;
  estWait: string;
  aheadLabel: string;
  // Auth
  customerPortal: string;
  signIn: string;
  signInSubtitle: string;
  signingIn: string;
  password: string;
  rememberMe: string;
  forgotPassword: string;
  continueWithGoogle: string;
  newToShop: string;
  createAccount: string;
  newCustomer: string;
  registerSubtitle: string;
  creatingAccount: string;
  alreadyRegistered: string;
  accountRecovery: string;
  forgotSubtitle: string;
  requestResetLink: string;
  backToSignIn: string;
  orLabel: string;
  authVisualTitle: string;
  authVisualText: string;
  authSecureNote: string;
  // Customer Dashboard
  customerDashboard: string;
  welcomeLabel: string;
  newBooking: string;
  overviewTab: string;
  upcomingTab: string;
  historyTab: string;
  paymentsTab: string;
  notificationsTab: string;
  writeReviewTab: string;
  profileTab: string;
  upcomingAppointments: string;
  completedVisits: string;
  totalPaid: string;
  nextAppointment: string;
  directions: string;
  noUpcoming: string;
  noUpcomingDesc: string;
  cancelBooking: string;
  noHistory: string;
  nowServing: string;
  chairAvailable: string;
  openFullQueue: string;
  waitingRightNow: string;
  viewReceipt: string;
  closeReceipt: string;
  printBtn: string;
  noPayments: string;
  markAllRead: string;
  noNotifications: string;
  shareExperience: string;
  submitReview: string;
  profileDetails: string;
  saveProfile: string;
  changePassword: string;
  currentPassword: string;
  newPassword: string;
  updatePassword: string;
  // Footer & Legal
  quickLinks: string;
  privacyPolicy: string;
  termsOfService: string;
  allRightsReserved: string;
  allTimesNote: string;
  closeBtn: string;
  // Day names
  dayNames: Record<string, string>;
  // Status labels
  statusLabels: Record<string, string>;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    home: 'Home',
    about: 'About',
    services: 'Services',
    hairstyles: 'Hairstyles',
    team: 'Team',
    gallery: 'Gallery',
    offers: 'Offers',
    contact: 'Contact',
    queue: 'Live Queue',
    login: 'Login',
    dashboard: 'My Account',
    admin: 'Admin',
    logout: 'Logout',
    bookNow: 'Book Now',
    bookAppointment: 'Book Appointment',
    lightMode: 'Light',
    darkMode: 'Dark',
    switchToLight: 'Switch to Light Mode',
    switchToDark: 'Switch to Dark Mode',
    languageLabel: 'Language',
    exploreHairstyles: 'Explore Hairstyles',
    popularServices: 'Popular Services',
    menuAndPricing: 'Menu & Pricing',
    selectAction: 'Select →',
    featuredHaircuts: 'Featured Haircuts',
    lookbookLabel: 'Lookbook',
    whyChooseUs: 'Why Choose Kamal Hair Cutting',
    craftReliability: 'Craft & Reliability',
    barberTeam: 'Our Barber Team',
    masterCraftspeople: 'Master Craftspeople',
    meetEveryone: 'Meet everyone →',
    haircutGallery: 'Shop & Haircut Gallery',
    insideTheShop: 'Inside the Shop',
    customerReviews: 'Customer Reviews',
    verifiedClients: 'Verified Clients',
    openingHours: 'Opening Hours',
    locationAndMap: 'Location & Directions',
    openInMaps: 'Open in Google Maps',
    visitUsHeading: 'Visit Us in Sanibheri–Simli',
    sundayToFriday: 'Sunday to Friday',
    saturdayClosed: 'Saturday — Weekly Holiday',
    directCall: 'Direct Call',
    liveShopQueue: 'Live Shop Queue',
    waitingToday: 'waiting today',
    openLiveQueue: 'Open live queue →',
    onlinePayments: 'Online Payments',
    allPricesNpr: 'All prices in NPR',
    timezoneLabel: 'Timezone',
    anyAvailableBarber: 'Any Available Barber',
    bookThisStyle: 'Book This Style',
    bookWith: 'Book with',
    minutes: 'min',
    closed: 'Closed',
    open: 'Open',
    openNow: 'Open Now',
    closedNow: 'Closed Now',
    viewAll: 'View All',
    fromPrice: 'From',
    yearsExp: 'years experience',
    aboutEyebrow: 'About Kamal Hair Cutting',
    aboutHeading: 'Rooted in Rukum West, Built for Modern Grooming',
    missionHeading: 'Our Mission',
    visionHeading: 'Our Vision',
    commitmentHeading: 'Our Commitment',
    commitmentBody: 'Sterilized instruments, transparent NPR pricing, punctual Sunday–Friday scheduling, and honest craft for every client who sits in our chairs.',
    serviceMenuEyebrow: 'Service Menu',
    servicesSubtitle: 'All prices are in Nepalese Rupees (NPR) and synced live with our shop menu.',
    barbersLabel: 'Barbers',
    allActiveBarbers: 'All active barbers',
    hairstylesSubtitle: 'Select your haircut before booking, or pick Custom Style to upload a reference image.',
    searchPlaceholder: 'Search hairstyles by keyword or tag (e.g. fade, crop, classic)...',
    stylesFound: 'styles found',
    noStylesMatched: 'No hairstyles matched',
    clearFilters: 'Clear Filters',
    teamSubtitle: 'Pick your preferred barber during online booking, or select Any Available Barber for the earliest open chair.',
    specialtiesLabel: 'Specialties',
    workingDaysLabel: 'Working days',
    availableToday: 'Available Today',
    offDuty: 'Off Duty',
    anyBarberCardText: "Need the earliest opening? We'll match you with the next available barber.",
    portfolioEyebrow: 'Portfolio',
    offersEyebrow: 'Current Promotions',
    offersHeading: 'Offers & Coupons',
    offersSubtitle: 'Apply any active coupon code during Step 7 of your online booking.',
    couponCodeLabel: 'Coupon Code',
    copyCode: 'Copy Code',
    copied: 'Copied',
    minOrder: 'Min order',
    getInTouch: 'Get in Touch',
    contactSubtitle: 'Questions about styles, group bookings, or directions in Sanibheri–Simli? Reach out directly.',
    sendMessageHeading: 'Send a Message',
    messageSent: 'Thank you — your message has been delivered to Kamal Hair Cutting.',
    fullName: 'Full Name',
    phoneNumber: 'Phone Number',
    emailAddress: 'Email Address',
    subjectLabel: 'Subject',
    messageLabel: 'Message',
    sendMessageBtn: 'Send Message',
    sending: 'Sending...',
    liveStreamActive: 'Live stream active',
    reconnectingQueue: 'Reconnecting to queue',
    queueNote: 'Estimated waiting time is separate from your scheduled appointment slot and updates automatically as haircuts complete.',
    currentlyInChair: 'Currently in Chair',
    chairReady: 'Chair Ready',
    chairReadyDesc: 'No client is currently in service. Walk in or book your slot online.',
    nextUp: 'Next Up',
    noWaitingClients: 'No Waiting Clients',
    lineClear: 'The line is completely clear right now.',
    waitingQueueHeading: 'Waiting Queue',
    noWaitingToday: 'No customers currently waiting in today’s queue.',
    waitingCountLabel: 'waiting',
    estWait: 'Est. wait',
    aheadLabel: 'ahead',
    customerPortal: 'Customer Portal',
    signIn: 'Sign In',
    signInSubtitle: 'Access bookings, live queue position, and receipts.',
    signingIn: 'Signing In...',
    password: 'Password',
    rememberMe: 'Remember Me',
    forgotPassword: 'Forgot Password?',
    continueWithGoogle: 'Continue with Google',
    newToShop: 'New to Kamal Hair Cutting?',
    createAccount: 'Create Account',
    newCustomer: 'New Customer',
    registerSubtitle: 'Save hairstyles, receive reminders, and book faster.',
    creatingAccount: 'Creating Account...',
    alreadyRegistered: 'Already registered?',
    accountRecovery: 'Account Recovery',
    forgotSubtitle: 'Enter the email linked to your customer account.',
    requestResetLink: 'Request Reset Link',
    backToSignIn: '← Back to Sign In',
    orLabel: 'or',
    authVisualTitle: 'Your style, in trusted hands.',
    authVisualText: 'Book a chair, follow the live queue, and keep every visit organized in one place.',
    authSecureNote: 'Secure access to your bookings, queue updates, and receipts.',
    customerDashboard: 'Customer Dashboard',
    welcomeLabel: 'Welcome',
    newBooking: 'New Booking',
    overviewTab: 'Overview',
    upcomingTab: 'Upcoming',
    historyTab: 'History',
    paymentsTab: 'Payments & Receipts',
    notificationsTab: 'Notifications',
    writeReviewTab: 'Write Review',
    profileTab: 'Profile & Security',
    upcomingAppointments: 'Upcoming Appointments',
    completedVisits: 'Completed Visits',
    totalPaid: 'Total Paid',
    nextAppointment: 'Next Appointment',
    directions: 'Directions →',
    noUpcoming: 'No upcoming appointments',
    noUpcomingDesc: 'Reserve your next haircut online with live barber availability.',
    cancelBooking: 'Cancel Booking',
    noHistory: 'No past bookings recorded yet.',
    nowServing: 'Now Serving',
    chairAvailable: 'Chair Available',
    openFullQueue: 'Open Full Live Queue →',
    waitingRightNow: 'Clients waiting right now',
    viewReceipt: 'View Receipt',
    closeReceipt: 'Close receipt',
    printBtn: 'Print',
    noPayments: 'No payment records yet.',
    markAllRead: 'Mark all as read',
    noNotifications: 'No notifications yet.',
    shareExperience: 'Share Your Experience',
    submitReview: 'Submit Review',
    profileDetails: 'Profile Details',
    saveProfile: 'Save Profile',
    changePassword: 'Change Password',
    currentPassword: 'Current Password',
    newPassword: 'New Password (8+ chars)',
    updatePassword: 'Update Password',
    quickLinks: 'Quick Links',
    privacyPolicy: 'Privacy Policy',
    termsOfService: 'Terms of Service',
    allRightsReserved: 'Rukum West, Nepal.',
    allTimesNote: 'All times shown in',
    closeBtn: 'Close',
    dayNames: {
      Sunday: 'Sunday',
      Monday: 'Monday',
      Tuesday: 'Tuesday',
      Wednesday: 'Wednesday',
      Thursday: 'Thursday',
      Friday: 'Friday',
      Saturday: 'Saturday',
    },
    statusLabels: {
      pending: 'Pending',
      confirmed: 'Confirmed',
      arrived: 'Arrived',
      waiting: 'Waiting',
      called: 'Called',
      in_service: 'In Service',
      completed: 'Completed',
      cancelled: 'Cancelled',
      no_show: 'No Show',
      unpaid: 'Unpaid',
      paid: 'Paid',
      failed: 'Failed',
      refunded: 'Refunded',
    },
  },
  ne: {
    home: 'गृहपृष्ठ',
    about: 'हाम्रो बारेमा',
    services: 'सेवाहरू',
    hairstyles: 'हेयरस्टाइल',
    team: 'हाम्रो टोली',
    gallery: 'ग्यालरी',
    offers: 'अफरहरू',
    contact: 'सम्पर्क',
    queue: 'लाइभ लाइन',
    login: 'लगइन',
    dashboard: 'मेरो खाता',
    admin: 'एडमिन',
    logout: 'लगआउट',
    bookNow: 'बुक गर्नुहोस्',
    bookAppointment: 'अपोइन्टमेन्ट बुक',
    lightMode: 'लाइट',
    darkMode: 'डार्क',
    switchToLight: 'लाइट मोडमा जानुहोस्',
    switchToDark: 'डार्क मोडमा जानुहोस्',
    languageLabel: 'भाषा',
    exploreHairstyles: 'हेयरस्टाइल हेर्नुहोस्',
    popularServices: 'लोकप्रिय सेवाहरू',
    menuAndPricing: 'मेनु र मूल्यसूची',
    selectAction: 'छान्नुहोस् →',
    featuredHaircuts: 'विशेष हेयरकटहरू',
    lookbookLabel: 'लुकबुक',
    whyChooseUs: 'किन कमल हेयर कटिङ रोज्ने',
    craftReliability: 'कला र विश्वास',
    barberTeam: 'हाम्रा अनुभवी नाईहरू',
    masterCraftspeople: 'दक्ष कारीगरहरू',
    meetEveryone: 'सबैलाई चिन्नुहोस् →',
    haircutGallery: 'ग्यालरी',
    insideTheShop: 'सैलुन भित्र',
    customerReviews: 'ग्राहक प्रतिक्रिया',
    verifiedClients: 'प्रमाणित ग्राहकहरू',
    openingHours: 'खुल्ने समय',
    locationAndMap: 'ठेगाना र नक्सा',
    openInMaps: 'गुगल म्याप्समा खोल्नुहोस्',
    visitUsHeading: 'सानीभेरी–सिम्लीमा हामीलाई भेट्नुहोस्',
    sundayToFriday: 'आइतबार देखि शुक्रबार',
    saturdayClosed: 'शनिबार — साप्ताहिक बिदा',
    directCall: 'सिधा फोन',
    liveShopQueue: 'लाइभ लाइन स्थिति',
    waitingToday: 'आज पर्खाइमा',
    openLiveQueue: 'लाइभ लाइन हेर्नुहोस् →',
    onlinePayments: 'अनलाइन भुक्तानी',
    allPricesNpr: 'सबै मूल्य नेपाली रुपैयाँमा',
    timezoneLabel: 'समय क्षेत्र',
    anyAvailableBarber: 'कुनै पनि उपलब्ध नाई',
    bookThisStyle: 'यो स्टाइल बुक गर्नुहोस्',
    bookWith: 'सॅंग बुक गर्नुहोस्',
    minutes: 'मिनेट',
    closed: 'बन्द',
    open: 'खुला',
    openNow: 'अहिले खुला छ',
    closedNow: 'अहिले बन्द छ',
    viewAll: 'सबै हेर्नुहोस्',
    fromPrice: 'सुरु',
    yearsExp: 'वर्षको अनुभव',
    aboutEyebrow: 'कमल हेयर कटिङको बारेमा',
    aboutHeading: 'रुकुम पश्चिममा आधारित, आधुनिक ग्रूमिङको लागि तयार',
    missionHeading: 'हाम्रो उद्देश्य',
    visionHeading: 'हाम्रो दृष्टिकोण',
    commitmentHeading: 'हाम्रो प्रतिबद्धता',
    commitmentBody: 'सफा र निर्मलीकृत औजार, पारदर्शी NPR मूल्यसूची, आइतबार–शुक्रबार समयपालन र प्रत्येक ग्राहकलाई उत्कृष्ट सेवा।',
    serviceMenuEyebrow: 'सेवा मेनु',
    servicesSubtitle: 'सबै मूल्य नेपाली रुपैयाँ (NPR) मा छन् र हाम्रो सैलुन मेनुसँग प्रत्यक्ष अद्यावधिक हुन्छन्।',
    barbersLabel: 'नाईहरू',
    allActiveBarbers: 'सबै उपलब्ध नाईहरू',
    hairstylesSubtitle: 'बुक गर्नुअघि आफ्नो हेयरकट छान्नुहोस्, वा कस्टम स्टाइलमार्फत रेफरेन्स फोटो अपलोड गर्नुहोस्।',
    searchPlaceholder: 'नाम, ट्याग वा विवरणबाट हेयरस्टाइल खोज्नुहोस्...',
    stylesFound: 'स्टाइल भेटिए',
    noStylesMatched: 'कुनै हेयरस्टाइल भेटिएन',
    clearFilters: 'फिल्टर हटाउनुहोस्',
    teamSubtitle: 'अनलाइन बुकिङ गर्दा मनपर्ने नाई छान्नुहोस् वा छिटो सेवाको लागि कुनै पनि उपलब्ध नाई रोज्नुहोस्।',
    specialtiesLabel: 'विशेषताहरू',
    workingDaysLabel: 'कार्य दिनहरू',
    availableToday: 'आज उपलब्ध',
    offDuty: 'बिदामा',
    anyBarberCardText: 'सबैभन्दा छिटो समय चाहिन्छ? हामी तपाईंलाई उपलब्ध नाईसँग जोड्नेछौं।',
    portfolioEyebrow: 'पोर्टफोलियो',
    offersEyebrow: 'चालू अफरहरू',
    offersHeading: 'अफर र कुपनहरू',
    offersSubtitle: 'अनलाइन बुकिङको चरण ७ मा कुनै पनि सक्रिय कुपन कोड प्रयोग गर्नुहोस्।',
    couponCodeLabel: 'कुपन कोड',
    copyCode: 'कोड कपी गर्नुहोस्',
    copied: 'कपी भयो',
    minOrder: 'न्यूनतम अर्डर',
    getInTouch: 'सम्पर्कमा रहनुहोस्',
    contactSubtitle: 'हेयरस्टाइल, समूह बुकिङ वा सानीभेरी–सिम्लीको ठेगाना बारे जानकारीको लागि सिधा सम्पर्क गर्नुहोस्।',
    sendMessageHeading: 'सन्देश पठाउनुहोस्',
    messageSent: 'धन्यवाद — तपाईंको सन्देश कमल हेयर कटिङमा प्राप्त भयो।',
    fullName: 'पूरा नाम',
    phoneNumber: 'फोन नम्बर',
    emailAddress: 'इमेल ठेगाना',
    subjectLabel: 'विषय',
    messageLabel: 'सन्देश',
    sendMessageBtn: 'सन्देश पठाउनुहोस्',
    sending: 'पठाउँदै...',
    liveStreamActive: 'लाइभ स्ट्रिम सक्रिय',
    reconnectingQueue: 'पुनः जडान हुँदैछ',
    queueNote: 'अनुमानित पर्खाइ समय तपाईंको अपोइन्टमेन्ट समयभन्दा फरक हुन्छ र कटिङ सकिएअनुसार स्वतः अपडेट हुन्छ।',
    currentlyInChair: 'अहिले कुर्सीमा',
    chairReady: 'कुर्सी खाली छ',
    chairReadyDesc: 'अहिले कोही पनि सेवामा हुनुहुन्न। सिधै आउनुहोस् वा अनलाइन बुक गर्नुहोस्।',
    nextUp: 'अर्को पालो',
    noWaitingClients: 'कोही पर्खाइमा हुनुहुन्न',
    lineClear: 'अहिले लाइन पूर्ण रूपमा खाली छ।',
    waitingQueueHeading: 'पर्खाइ सूची',
    noWaitingToday: 'आजको लाइनमा कोही ग्राहक पर्खाइमा हुनुहुन्न।',
    waitingCountLabel: 'पर्खाइमा',
    estWait: 'अनुमानित पर्खाइ',
    aheadLabel: 'अगाडि',
    customerPortal: 'ग्राहक पोर्टल',
    signIn: 'साइन इन',
    signInSubtitle: 'आफ्ना बुकिङ, लाइभ लाइन र रसिदहरू हेर्नुहोस्।',
    signingIn: 'साइन इन हुँदै...',
    password: 'पासवर्ड',
    rememberMe: 'मलाई सम्झनुहोस्',
    forgotPassword: 'पासवर्ड बिर्सनुभयो?',
    continueWithGoogle: 'गुगलमार्फत जारी राख्नुहोस्',
    newToShop: 'कमल हेयर कटिङमा नयाँ हुनुहुन्छ?',
    createAccount: 'खाता खोल्नुहोस्',
    newCustomer: 'नयाँ ग्राहक',
    registerSubtitle: 'हेयरस्टाइल सेभ गर्नुहोस् र छिटो अपोइन्टमेन्ट बुक गर्नुहोस्।',
    creatingAccount: 'खाता बन्दैछ...',
    alreadyRegistered: 'पहिले नै खाता छ?',
    accountRecovery: 'खाता पुनर्प्राप्ति',
    forgotSubtitle: 'आफ्नो ग्राहक खातासँग जोडिएको इमेल राख्नुहोस्।',
    requestResetLink: 'रिसेट लिङ्क माग्नुहोस्',
    backToSignIn: '← साइन इनमा फर्कनुहोस्',
    orLabel: 'वा',
    authVisualTitle: 'तपाईंको स्टाइल, भरपर्दो हातमा।',
    authVisualText: 'अपोइन्टमेन्ट बुक गर्नुहोस्, लाइभ लाइन हेर्नुहोस् र हरेक भ्रमण एउटै ठाउँमा व्यवस्थित राख्नुहोस्।',
    authSecureNote: 'तपाईंका बुकिङ, लाइन अपडेट र रसिदहरू सुरक्षित पहुँच।',
    customerDashboard: 'ग्राहक ड्यासबोर्ड',
    welcomeLabel: 'स्वागत छ',
    newBooking: 'नयाँ बुकिङ',
    overviewTab: 'सारांश',
    upcomingTab: 'आगामी',
    historyTab: 'इतिहास',
    paymentsTab: 'भुक्तानी र रसिद',
    notificationsTab: 'सूचनाहरू',
    writeReviewTab: 'प्रतिक्रिया लेख्नुहोस्',
    profileTab: 'प्रोफाइल र सुरक्षा',
    upcomingAppointments: 'आगामी अपोइन्टमेन्ट',
    completedVisits: 'सम्पन्न भ्रमण',
    totalPaid: 'कुल भुक्तानी',
    nextAppointment: 'अर्को अपोइन्टमेन्ट',
    directions: 'नक्सा दिशा →',
    noUpcoming: 'कुनै आगामी अपोइन्टमेन्ट छैन',
    noUpcomingDesc: 'उपलब्ध समय हेरेर अनलाइन अर्को हेयरकट बुक गर्नुहोस्।',
    cancelBooking: 'बुकिङ रद्द गर्नुहोस्',
    noHistory: 'अहिलेसम्म कुनै पुरानो बुकिङ छैन।',
    nowServing: 'अहिले सेवामा',
    chairAvailable: 'कुर्सी खाली छ',
    openFullQueue: 'पूरा लाइभ लाइन हेर्नुहोस् →',
    waitingRightNow: 'अहिले पर्खाइमा ग्राहक',
    viewReceipt: 'रसिद हेर्नुहोस्',
    closeReceipt: 'रसिद बन्द गर्नुहोस्',
    printBtn: 'प्रिन्ट',
    noPayments: 'अहिलेसम्म भुक्तानी रेकर्ड छैन।',
    markAllRead: 'सबै पढेको चिन्ह लगाउनुहोस्',
    noNotifications: 'अहिले कुनै सूचना छैन।',
    shareExperience: 'आफ्नो अनुभव साझा गर्नुहोस्',
    submitReview: 'प्रतिक्रिया पठाउनुहोस्',
    profileDetails: 'प्रोफाइल विवरण',
    saveProfile: 'प्रोफाइल सेभ गर्नुहोस्',
    changePassword: 'पासवर्ड परिवर्तन',
    currentPassword: 'हालको पासवर्ड',
    newPassword: 'नयाँ पासवर्ड (८+ अक्षर)',
    updatePassword: 'पासवर्ड अपडेट गर्नुहोस्',
    quickLinks: 'छिटो लिङ्कहरू',
    privacyPolicy: 'गोपनीयता नीति',
    termsOfService: 'सेवाका सर्तहरू',
    allRightsReserved: 'रुकुम पश्चिम, नेपाल।',
    allTimesNote: 'सबै समय देखाइएको:',
    closeBtn: 'बन्द गर्नुहोस्',
    dayNames: {
      Sunday: 'आइतबार',
      Monday: 'सोमबार',
      Tuesday: 'मंगलबार',
      Wednesday: 'बुधबार',
      Thursday: 'बिहिबार',
      Friday: 'शुक्रबार',
      Saturday: 'शनिबार',
    },
    statusLabels: {
      pending: 'प्रतीक्षारत',
      confirmed: 'पुष्टि भएको',
      arrived: 'आइपुगेको',
      waiting: 'पर्खाइमा',
      called: 'बोलाइएको',
      in_service: 'सेवामा',
      completed: 'सम्पन्न',
      cancelled: 'रद्द गरिएको',
      no_show: 'अनुपस्थित',
      unpaid: 'तिर्न बाँकी',
      paid: 'भुक्तानी भयो',
      failed: 'असफल',
      refunded: 'फिर्ता भयो',
    },
  },
};

export function formatNpr(amount: number): string {
  return `NPR ${Math.round(amount).toLocaleString('en-NP')}`;
}
