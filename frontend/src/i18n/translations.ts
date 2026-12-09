export type LangCode = 'en' | 'hi' | 'mr';

export const TRANSLATIONS: Record<LangCode, Record<string, string>> = {
  en: {
    brand: 'MANDISETU',
    tagline: 'Transparent Markets & Collective Selling for Farmers',
    navHome: 'Home',
    navDashboard: 'Dashboard',
    navMarkets: 'Mandi Prices',
    navCompare: 'Net Realization',
    navAi: 'AI Assistant',
    navFpo: 'FPO Collective',
    navBuyers: 'Verified Buyers',
    navOrders: 'Orders',
    navAdmin: 'Admin',
    navLogin: 'Sign In',
    navLogout: 'Sign Out',
    navProfile: 'Profile',
    heroTitle: 'Your Produce. Your Market. Your Better Opportunity.',
    heroSubtitle:
      'Compare transparent mandi prices, calculate true net realization after transport & handling costs, pool produce with FPOs, and connect with verified buyers.',
    ctaExplorePrices: 'Explore Mandi Prices',
    ctaCompareNet: 'Calculate Net Realization',
    ctaGetStarted: 'Get Started Free',
    demoBanner:
      'REFERENCE DATA: Live AGMARKNET API is not connected. Showing stored reference market records (not live).',
    liveBanner: 'LIVE DATA CONNECTED: Verified official AGMARKNET market price feed from data.gov.in.',
    skipToContent: 'Skip to main content',
    languageLabel: 'Language'
  },
  hi: {
    brand: 'मंडीसेतु (MANDISETU)',
    tagline: 'किसानों के लिए पारदर्शी बाजार और सामूहिक बिक्री',
    navHome: 'होम',
    navDashboard: 'डैशबोर्ड',
    navMarkets: 'मंडी भाव',
    navCompare: 'शुद्ध लाभ तुलना',
    navAi: 'AI सहायक',
    navFpo: 'FPO समूह',
    navBuyers: 'सत्यापित खरीदार',
    navOrders: 'ऑर्डर ट्रैकिंग',
    navAdmin: 'एडमिन',
    navLogin: 'लॉगिन',
    navLogout: 'लॉगआउट',
    navProfile: 'प्रोफ़ाइल',
    heroTitle: 'आपकी उपज। आपका बाजार। आपका बेहतर अवसर।',
    heroSubtitle:
      'पारदर्शी मंडी भाव देखें, परिवहन और हमाली खर्च के बाद शुद्ध आय की गणना करें, FPO के साथ सामूहिक बिक्री करें और सत्यापित खरीदारों से जुड़ें।',
    ctaExplorePrices: 'मंडी भाव देखें',
    ctaCompareNet: 'शुद्ध आय की गणना करें',
    ctaGetStarted: 'शुरू करें',
    demoBanner:
      'संदर्भ डेटा (REFERENCE DATA): लाइव AGMARKNET API कनेक्ट नहीं है। संग्रहीत संदर्भ मंडी डेटा दिखाया जा रहा है (लाइव नहीं)।',
    liveBanner: 'लाइव डेटा कनेक्टेड (LIVE DATA CONNECTED): data.gov.in से सत्यापित आधिकारिक मंडी भाव।',
    skipToContent: 'मुख्य सामग्री पर जाएँ',
    languageLabel: 'भाषा'
  },
  mr: {
    brand: 'मंडीसेतू (MANDISETU)',
    tagline: 'शेतकऱ्यांसाठी पारदर्शक बाजारपेठ आणि सामूहिक विक्री',
    navHome: 'मुख्यपृष्ठ',
    navDashboard: 'डॅशबोर्ड',
    navMarkets: 'बाजारभाव',
    navCompare: 'निव्वळ नफा तुलना',
    navAi: 'AI सहाय्यक',
    navFpo: 'FPO गट',
    navBuyers: 'सत्यापित खरेदीदार',
    navOrders: 'ऑर्डर ट्रॅकिंग',
    navAdmin: 'अ‍ॅडमिन',
    navLogin: 'लॉगिन',
    navLogout: 'लॉगआउट',
    navProfile: 'प्रोफाइल',
    heroTitle: 'तुमचे पीक. तुमची बाजारपेठ. तुमची उत्तम संधी.',
    heroSubtitle:
      'पारदर्शक बाजारभाव तपासा, वाहतूक व हमाली खर्च वजा करून निव्वळ नफा मोजा, FPO गटाद्वारे सामूहिक विक्री करा आणि सत्यापित खरेदीदारांशी जोडा.',
    ctaExplorePrices: 'बाजारभाव पहा',
    ctaCompareNet: 'निव्वळ नफा मोजा',
    ctaGetStarted: 'सुरू करा',
    demoBanner:
      'संदर्भ डेटा (REFERENCE DATA): थेट AGMARKNET API कनेक्ट नाही. साठवलेले संदर्भ बाजारभाव दर्शवले आहेत (थेट नाहीत).',
    liveBanner: 'थेट डेटा कनेक्टेड (LIVE DATA CONNECTED): data.gov.in कडून सत्यापित अधिकृत बाजारभाव.',
    skipToContent: 'मुख्य मजकुरावर जा',
    languageLabel: 'भाषा'
  }
};
