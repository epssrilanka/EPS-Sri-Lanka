import type { EpsServiceTabKey } from '../types';

export interface RouteSeoMeta {
  title: string;
  description: string;
  keywords: string[];
  canonicalPath: string;
  robots?: string;
  schema: Record<string, unknown>;
}

const SITE_URL = 'https://epssrilanka.lk';
const SITE_NAME = 'EPS Sri Lanka';
const DEFAULT_IMAGE = `${SITE_URL}/assets/logo-optimized.webp`;

const CORE_MULTILINGUAL_KEYWORDS = [
  'EPS Sri Lanka',
  'EPS TOPIK Sri Lanka',
  'EPS-TOPIK',
  'Korea jobs Sri Lanka',
  'SLBFE Korea',
  'Korean language Sri Lanka',
  'Learn Korean Sinhala',
  'Korean Sinhala translate',
  'Sinhala to Korean translation',
  'Korean dictionary Sinhala',
  'UBT Online Exam Korea',
  'Korean Hangul lessons',
  'කොරියානු භාෂාව',
  'කොරියානු විභාග',
  'සිංහල කොරියානු ඩික්ෂනරිය',
  '한국어 시험',
];

const ORGANIZATION_SCHEMA = {
  '@type': 'EducationalOrganization',
  '@id': `${SITE_URL}/#organization`,
  name: 'EPS Sri Lanka',
  alternateName: ['EPSSL', 'EPS Sri Lanka Korean Academy'],
  url: SITE_URL,
  logo: {
    '@type': 'ImageObject',
    url: DEFAULT_IMAGE,
  },
  description:
    'Sri Lanka’s complete EPS-TOPIK Korean language learning platform featuring Beginner Hangul lessons, Free PDF Textbooks & Audio Packs, Live Korean-Sinhala Dictionary, 2,000+ Question Bank, UBT Online Mock Exams, and SLBFE EPS services.',
  areaServed: {
    '@type': 'Country',
    name: 'Sri Lanka',
  },
  knowsLanguage: ['si', 'en', 'ko'],
};

const WEBSITE_SCHEMA = {
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: SITE_URL,
  name: SITE_NAME,
  alternateName: 'EPS Sri Lanka - Your Korean Dream, Our Support',
  inLanguage: ['si-LK', 'en', 'ko'],
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SITE_URL}/dictionary?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
};

const EPS_SERVICE_SEO: Record<EpsServiceTabKey, Omit<RouteSeoMeta, 'schema'> & { headline: string }> = {
  all: {
    title: 'EPS Exam Services Hub & SLBFE Guides | EPS Sri Lanka',
    description:
      'Access official SLBFE EPS-TOPIK exam registration, admission cards, Korean exam dates, passport services, and latest Korea EPS employment news in Sri Lanka.',
    keywords: [
      'SLBFE EPS services',
      'EPS exam services Sri Lanka',
      'SLBFE Korea news',
      'EPS TOPIK Sri Lanka official updates',
      'කොරියානු විභාග සේවා',
    ],
    canonicalPath: '/eps-services',
    headline: 'SLBFE EPS Exam Services Hub',
  },
  registration: {
    title: 'SLBFE EPS-TOPIK Exam Registration Guide | EPS Sri Lanka',
    description:
      'Step-by-step SLBFE EPS-TOPIK exam registration portal links, eligibility criteria, required documents, and application instructions for Korean jobs.',
    keywords: [
      'SLBFE EPS registration',
      'EPS TOPIK exam registration Sri Lanka',
      'Korea job application SLBFE',
      'කොරියානු විභාග ලියාපදිංචිය',
    ],
    canonicalPath: '/eps-services/exam-registration',
    headline: 'EPS-TOPIK Exam Registration Guide',
  },
  admission: {
    title: 'EPS-TOPIK Admission Card Portal Sri Lanka | EPS Sri Lanka',
    description:
      'Check and download your SLBFE EPS-TOPIK Korean exam admission card, venue details, and UBT exam session instructions online.',
    keywords: [
      'EPS TOPIK admission card Sri Lanka',
      'SLBFE Korean exam admission download',
      'UBT exam admission Sri Lanka',
      'කොරියානු විභාග ඇඩ්මිෂන්',
    ],
    canonicalPath: '/eps-services/admission',
    headline: 'SLBFE Korean Exam Admission Card Portal',
  },
  dates: {
    title: 'EPS-TOPIK Exam Dates & UBT Schedule Sri Lanka | EPS Sri Lanka',
    description:
      'View the latest SLBFE EPS-TOPIK Korean language exam dates, batch schedules, UBT testing windows, and result release announcements.',
    keywords: [
      'EPS TOPIK exam dates Sri Lanka',
      'Korea exam schedule SLBFE',
      'UBT exam calendar Sri Lanka',
      'කොරියානු විභාග දින',
    ],
    canonicalPath: '/eps-services/exam-dates',
    headline: 'EPS-TOPIK Exam Dates & Schedules',
  },
  passport: {
    title: 'Sri Lanka Passport Services for Korea EPS Jobs | EPS Sri Lanka',
    description:
      'Complete Sri Lanka Immigration passport application guide, document checklist, and renewal tips for EPS-TOPIK Korean employment candidates.',
    keywords: [
      'Sri Lanka passport EPS Korea',
      'Immigration passport service Sri Lanka',
      'Korea visa passport guide',
      'පාස්පෝට් සේවා',
    ],
    canonicalPath: '/eps-services/passport',
    headline: 'Passport Services & Guidelines for EPS Candidates',
  },
  news: {
    title: 'SLBFE & Korea EPS News Updates Sri Lanka | EPS Sri Lanka',
    description:
      'Stay updated with official SLBFE announcements, Korea HRD Service updates, EPS-TOPIK quota news, and Sri Lanka Korean employment alerts.',
    keywords: [
      'SLBFE Korea news',
      'EPS news Sri Lanka',
      'HRD Korea Sri Lanka updates',
      'කොරියානු රැකියා පුවත්',
    ],
    canonicalPath: '/eps-services/eps-news',
    headline: 'SLBFE & EPS Official News Updates',
  },
};

export function getSeoForRoute(
  view: string,
  epsTab: EpsServiceTabKey = 'all'
): RouteSeoMeta {
  if (view === 'eps_services') {
    const svc = EPS_SERVICE_SEO[epsTab] || EPS_SERVICE_SEO.all;
    return {
      title: svc.title,
      description: svc.description,
      keywords: [...svc.keywords, ...CORE_MULTILINGUAL_KEYWORDS],
      canonicalPath: svc.canonicalPath,
      schema: {
        '@context': 'https://schema.org',
        '@graph': [
          ORGANIZATION_SCHEMA,
          WEBSITE_SCHEMA,
          {
            '@type': 'WebPage',
            url: `${SITE_URL}${svc.canonicalPath}`,
            name: svc.title,
            description: svc.description,
            isPartOf: { '@id': `${SITE_URL}/#website` },
          },
          {
            '@type': 'GovernmentService',
            name: svc.headline,
            serviceType: 'EPS-TOPIK & Overseas Employment Guidance',
            areaServed: { '@type': 'Country', name: 'Sri Lanka' },
          },
        ],
      },
    };
  }

  switch (view) {
    case 'beginner':
      return {
        title: 'Beginner Korean Lessons (Hangul) in Sinhala | EPS Sri Lanka',
        description:
          'Learn Korean from scratch in Sinhala and English. Master Hangul vowels, consonants, batchim pronunciation rules, and Korean phonics interactively.',
        keywords: [
          'Beginner Korean lessons',
          'Learn Hangul Sinhala',
          'Korean alphabet Sinhala',
          'Korean letters pronunciation',
          'මුල සිට කොරියානු',
          'කොරියානු හෝඩිය',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/beginner-korean',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'Course',
              name: 'Beginner Korean (Hangul) Foundation Course',
              description:
                'Interactive step-by-step Hangul alphabet, consonant, vowel, and pronunciation lessons taught in Sinhala for Sri Lankan EPS-TOPIK students.',
              provider: { '@id': `${SITE_URL}/#organization` },
              inLanguage: ['si', 'ko', 'en'],
            },
          ],
        },
      };

    case 'books':
      return {
        title: 'EPS-TOPIK Textbooks Book 1 & Book 2 PDF Free | EPS Sri Lanka',
        description:
          'Read and download official EPS-TOPIK Korean Standard Textbooks Book 1 & Book 2 PDFs, Sinhala study guides, and essential vocabulary packs.',
        keywords: [
          'EPS TOPIK Book 1 PDF',
          'EPS TOPIK Book 2 PDF',
          'Korean self study textbook Sinhala',
          'Korean book PDF download Sri Lanka',
          'කොරියානු පෙළපොත් PDF',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/books-and-audio',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'LearningResource',
              name: 'EPS-TOPIK Standard Textbooks (Book 1 & Book 2 PDF)',
              learningResourceType: 'Textbook',
              educationalLevel: 'EPS-TOPIK',
              inLanguage: ['ko', 'si'],
              provider: { '@id': `${SITE_URL}/#organization` },
            },
          ],
        },
      };

    case 'audio':
      return {
        title: 'EPS-TOPIK Korean Listening Audio Pack MP3 | EPS Sri Lanka',
        description:
          'Stream and practice official EPS-TOPIK Book 1 & Book 2 Korean listening audio tracks and dialogues tailored for UBT listening exam success.',
        keywords: [
          'EPS TOPIK audio pack',
          'Korean listening audio MP3',
          'EPS TOPIK listening tracks',
          'කොරියානු ශබ්ද පට',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/audio-pack',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'LearningResource',
              name: 'EPS-TOPIK Listening Audio Pack',
              learningResourceType: 'Audio',
              inLanguage: ['ko', 'si'],
              provider: { '@id': `${SITE_URL}/#organization` },
            },
          ],
        },
      };

    case 'dictionary':
      return {
        title: 'Korean–Sinhala Dictionary & Live Translator (කොරියානු ඩික්ෂනරිය) | EPS Sri Lanka',
        description:
          'Instant Korean to Sinhala and Sinhala to Korean dictionary & translator with native Korean voice audio, Sinhala phonetic pronunciation, and English meanings.',
        keywords: [
          'Korean Sinhala dictionary',
          'Sinhala Korean translate',
          'Korean to Sinhala translator',
          'Korean English Sinhala dictionary',
          'Korean pronunciation in Sinhala',
          'කොරියානු සිංහල ඩික්ෂනරිය',
          'සිංහල කොරියානු පරිවර්තනය',
          '한국어 싱할라어 사전',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/dictionary',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'DefinedTermSet',
              name: 'EPS-TOPIK Korean–Sinhala–English Dictionary',
              description:
                'Live searchable Korean-Sinhala-English vocabulary dictionary with Sinhala phonetic guide and voice audio pronunciation.',
              inLanguage: ['ko', 'si', 'en'],
            },
          ],
        },
      };

    case 'videos':
      return {
        title: 'EPS-TOPIK Korean Video Courses & Lecturer Classes | EPS Sri Lanka',
        description:
          'Watch structured EPS-TOPIK Korean video classes by top Sri Lankan lecturers. Buy full courses, individual units, or single video lessons online.',
        keywords: [
          'Korean video courses Sri Lanka',
          'EPS TOPIK online classes Sinhala',
          'Korean grammar video lessons',
          'කොරියානු වීඩියෝ පන්ති',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/video-courses',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'Course',
              name: 'EPS-TOPIK Korean Video Courses & Lecturer Classes',
              description:
                'Comprehensive Sinhala-medium Korean language video lessons covering Book 1, Book 2, grammar, listening, and reading.',
              provider: { '@id': `${SITE_URL}/#organization` },
            },
          ],
        },
      };

    case 'ubt_exam':
      return {
        title: 'UBT Online Mock Exams for EPS-TOPIK Sri Lanka (100+ Papers) | EPS Sri Lanka',
        description:
          'Practice realistic timed EPS-TOPIK UBT online mock exams with instant scoring, listening tracks, reading passages, and Sinhala explanations.',
        keywords: [
          'UBT online exam Sri Lanka',
          'EPS TOPIK UBT simulator',
          'Korean mock exam online',
          'EPS TOPIK past papers UBT',
          'කොරියානු UBT විභාග',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/ubt-exams',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'Quiz',
              name: 'EPS-TOPIK UBT Online Exam Simulator',
              educationalAlignment: {
                '@type': 'AlignmentObject',
                alignmentType: 'educationalSubject',
                targetName: 'EPS-TOPIK Korean Language Test',
              },
              about: 'EPS-TOPIK UBT Reading & Listening Online Mock Exams',
            },
          ],
        },
      };

    case 'questions':
      return {
        title: 'EPS-TOPIK 2,000+ Question Bank with Sinhala Explanations | EPS Sri Lanka',
        description:
          'Solve 2,000+ curated EPS-TOPIK reading, vocabulary, grammar, and listening practice questions with detailed Sinhala explanations.',
        keywords: [
          'EPS TOPIK 2000 questions',
          'Korean question bank Sinhala',
          'EPS TOPIK practice questions',
          'කොරියානු ප්‍රශ්න බැංකුව',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/question-bank',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'LearningResource',
              name: 'EPS-TOPIK 2,000+ Question Bank',
              learningResourceType: 'Practice Problem',
              inLanguage: ['ko', 'si'],
              provider: { '@id': `${SITE_URL}/#organization` },
            },
          ],
        },
      };

    case 'packages':
      return {
        title: 'Packages & Pricing (Silver, Gold, Premium & Video) | EPS Sri Lanka',
        description:
          'Compare EPS Sri Lanka study packages in LKR. Unlock unlimited UBT online exams, 2,000+ question bank, live Korean-Sinhala dictionary, and video courses.',
        keywords: [
          'EPS Sri Lanka packages',
          'EPS TOPIK course price Sri Lanka',
          'Korean online class packages LKR',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/packages',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'OfferCatalog',
              name: 'EPS Sri Lanka Study Packages',
              itemListElement: [
                {
                  '@type': 'Offer',
                  name: 'Silver Package (1 Month)',
                  priceCurrency: 'LKR',
                  price: '1500',
                },
                {
                  '@type': 'Offer',
                  name: 'Gold Package (6 Months)',
                  priceCurrency: 'LKR',
                  price: '4500',
                },
                {
                  '@type': 'Offer',
                  name: 'Premium Package (2 Years)',
                  priceCurrency: 'LKR',
                  price: '6000',
                },
              ],
            },
          ],
        },
      };

    case 'notices':
      return {
        title: 'Notifications & Official EPS Announcements | EPS Sri Lanka',
        description:
          'Read the latest announcements, exam updates, special offers, and notices from EPS Sri Lanka and SLBFE.',
        keywords: [
          'EPS Sri Lanka notices',
          'EPS TOPIK announcements Sri Lanka',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/notifications',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA],
        },
      };

    case 'support':
      return {
        title: 'Student Support & Help Desk | EPS Sri Lanka',
        description:
          'Get help with your EPS Sri Lanka student account, PayHere payments, UBT mock exams, or course access via live support tickets.',
        keywords: [
          'EPS Sri Lanka support',
          'EPS Sri Lanka contact',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/support',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA],
        },
      };

    case 'login':
      return {
        title: 'Student Login Portal | EPS Sri Lanka',
        description:
          'Sign in to your EPS Sri Lanka account to access UBT online exams, 2,000+ questions, dictionary, and purchased Korean video courses.',
        keywords: ['EPS Sri Lanka login', 'Student login EPS', ...CORE_MULTILINGUAL_KEYWORDS],
        canonicalPath: '/login',
        schema: { '@context': 'https://schema.org', '@graph': [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA] },
      };

    case 'register':
      return {
        title: 'Free Student Registration | EPS Sri Lanka',
        description:
          'Create a free EPS Sri Lanka student account and start learning Korean for the EPS-TOPIK exam with free textbooks, audio packs, and UBT mock exams.',
        keywords: ['EPS Sri Lanka register', 'Free Korean account Sri Lanka', ...CORE_MULTILINGUAL_KEYWORDS],
        canonicalPath: '/register',
        schema: { '@context': 'https://schema.org', '@graph': [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA] },
      };

    case 'checkout':
      return {
        title: 'Secure E-Commerce Checkout | EPS Sri Lanka',
        description:
          'Complete your EPS Sri Lanka study package or teacher video course purchase securely via PayHere or Bank Transfer.',
        keywords: ['EPS Sri Lanka checkout', 'PayHere Sri Lanka', ...CORE_MULTILINGUAL_KEYWORDS],
        canonicalPath: '/checkout',
        robots: 'noindex, follow',
        schema: { '@context': 'https://schema.org', '@graph': [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA] },
      };

    case 'dashboard':
      return {
        title: 'My Student Dashboard | EPS Sri Lanka',
        description: 'Track your daily UBT mock exam results, question progress, and Korean courses.',
        keywords: ['EPS Sri Lanka student dashboard', ...CORE_MULTILINGUAL_KEYWORDS],
        canonicalPath: '/dashboard',
        robots: 'noindex, nofollow',
        schema: { '@context': 'https://schema.org', '@graph': [ORGANIZATION_SCHEMA] },
      };

    case 'admin':
    case 'publisher':
    case 'lecturer':
    case 'thankyou':
      return {
        title: `${view.charAt(0).toUpperCase() + view.slice(1)} Portal | EPS Sri Lanka`,
        description: 'EPS Sri Lanka management and confirmation portal.',
        keywords: ['EPS Sri Lanka portal'],
        canonicalPath: `/${view}`,
        robots: 'noindex, nofollow',
        schema: { '@context': 'https://schema.org', '@graph': [ORGANIZATION_SCHEMA] },
      };

    case 'lecturer_promo':
      return {
        title: 'Become an EPS-TOPIK Korean Lecturer | EPS Sri Lanka',
        description:
          'Publish and monetize your Korean EPS-TOPIK video courses on EPS Sri Lanka and reach thousands of Sri Lankan students.',
        keywords: [
          'Korean teacher Sri Lanka',
          'Teach EPS TOPIK online',
          ...CORE_MULTILINGUAL_KEYWORDS,
        ],
        canonicalPath: '/lecturer/join',
        schema: { '@context': 'https://schema.org', '@graph': [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA] },
      };

    case 'terms':
    case 'privacy':
    case 'refund':
    case 'publisher_terms':
    case 'publisher_privacy':
    case 'lecturer_terms':
    case 'lecturer_privacy': {
      const pathMap: Record<string, string> = {
        terms: '/terms',
        privacy: '/privacy',
        refund: '/refund',
        publisher_terms: '/publisher/terms',
        publisher_privacy: '/publisher/privacy',
        lecturer_terms: '/lecturer/terms',
        lecturer_privacy: '/lecturer/privacy',
      };
      const labelMap: Record<string, string> = {
        terms: 'Terms & Conditions',
        privacy: 'Privacy Policy',
        refund: 'Refund & Cancellation Policy',
        publisher_terms: 'Publisher Terms & Conditions',
        publisher_privacy: 'Publisher Privacy Policy',
        lecturer_terms: 'Lecturer Terms & Conditions',
        lecturer_privacy: 'Lecturer Privacy Policy',
      };
      return {
        title: `${labelMap[view] || 'Legal Policy'} | EPS Sri Lanka`,
        description: `Read the official ${labelMap[view] || 'Legal Policy'} of EPS Sri Lanka.`,
        keywords: ['EPS Sri Lanka policy', labelMap[view] || 'Legal', ...CORE_MULTILINGUAL_KEYWORDS],
        canonicalPath: pathMap[view] || `/${view}`,
        schema: { '@context': 'https://schema.org', '@graph': [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA] },
      };
    }

    case 'home':
    default:
      return {
        title: 'EPS Sri Lanka | Learn Korean, UBT Exams & Korean–Sinhala Dictionary',
        description:
          'Prepare for Korea EPS-TOPIK in Sri Lanka: UBT Online Exams 100+, 2,000+ Question Bank, Free Korean Books & Audio Pack, Live Korean–Sinhala Dictionary, and SLBFE EPS Guides.',
        keywords: CORE_MULTILINGUAL_KEYWORDS,
        canonicalPath: '/',
        schema: {
          '@context': 'https://schema.org',
          '@graph': [
            ORGANIZATION_SCHEMA,
            WEBSITE_SCHEMA,
            {
              '@type': 'FAQPage',
              mainEntity: [
                {
                  '@type': 'Question',
                  name: 'How can I prepare for the EPS-TOPIK Korea exam in Sri Lanka?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: 'EPS Sri Lanka provides Beginner Hangul lessons, free official Book 1 & Book 2 PDFs with Audio Packs, a 2,000+ Question Bank, a live Korean–Sinhala Dictionary, and 100+ UBT Online Mock Exams.',
                  },
                },
                {
                  '@type': 'Question',
                  name: 'Does EPS Sri Lanka offer a Korean to Sinhala dictionary and translator?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: 'Yes. Our live Korean–Sinhala–English Dictionary instantly translates Korean, Sinhala, or English words with native voice audio and Sinhala phonetic pronunciation.',
                  },
                },
              ],
            },
          ],
        },
      };
  }
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string, hreflang?: string) {
  if (typeof document === 'undefined') return;
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function applySeoMetadata(view: string, epsTab: EpsServiceTabKey = 'all'): void {
  if (typeof document === 'undefined') return;
  const seo = getSeoForRoute(view, epsTab);
  const canonicalUrl = `${SITE_URL}${seo.canonicalPath === '/' ? '/' : seo.canonicalPath}`;
  const robotsValue =
    seo.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  document.title = seo.title;

  upsertMetaTag('name', 'description', seo.description);
  upsertMetaTag('name', 'keywords', seo.keywords.join(', '));
  upsertMetaTag('name', 'robots', robotsValue);

  upsertMetaTag('property', 'og:title', seo.title);
  upsertMetaTag('property', 'og:description', seo.description);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:site_name', SITE_NAME);
  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:image', DEFAULT_IMAGE);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', seo.title);
  upsertMetaTag('name', 'twitter:description', seo.description);
  upsertMetaTag('name', 'twitter:image', DEFAULT_IMAGE);

  upsertLinkTag('canonical', canonicalUrl);
  upsertLinkTag('alternate', canonicalUrl, 'si-LK');
  upsertLinkTag('alternate', canonicalUrl, 'en');
  upsertLinkTag('alternate', canonicalUrl, 'x-default');

  const existingScript = document.getElementById('eps-jsonld');
  if (existingScript) {
    existingScript.textContent = JSON.stringify(seo.schema);
  } else {
    const script = document.createElement('script');
    script.id = 'eps-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(seo.schema);
    document.head.appendChild(script);
  }
}
