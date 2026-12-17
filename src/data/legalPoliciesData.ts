export type LegalPolicyKey =
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'publisher_terms'
  | 'publisher_privacy'
  | 'lecturer_terms'
  | 'lecturer_privacy';
export type LegalLanguage = 'en' | 'si';

export interface LegalSubsection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  note?: string;
}

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  bulletsAfter?: number;
  orderedItems?: string[];
  orderedAfter?: number;
  subsections?: LegalSubsection[];
  highlights?: { label: string; value: string }[];
}

export interface LegalPolicyDocument {
  key: LegalPolicyKey;
  path: string;
  navLabel: string;
  brandTitle: string;
  title: string;
  effectiveDateLabel: string;
  sections: LegalSection[];
}

const ENGLISH_DOCUMENTS: Record<LegalPolicyKey, LegalPolicyDocument> = {
  terms: {
    key: 'terms',
    path: '/terms',
    navLabel: 'Terms & Conditions',
    brandTitle: 'EPS Sri Lanka (EPSSL)',
    title: 'TERMS & CONDITIONS',
    effectiveDateLabel: 'Effective Date: 02 December 2026',
    sections: [
      {
        id: 'terms-en-1',
        heading: '1. Introduction',
        paragraphs: [
          'Welcome to EPS Sri Lanka (EPSSL), an independently operated online educational platform based in Sri Lanka.',
          'These Terms and Conditions govern your access to and use of our website, educational resources, digital products, subscription packages, examination facilities and other services.',
          'By registering an account, purchasing a package or using our services, you agree to these Terms and Conditions.',
        ],
        highlights: [
          { label: 'Platform Name', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
        ],
      },
      {
        id: 'terms-en-2',
        heading: '2. Our Services',
        paragraphs: [
          'EPS Sri Lanka provides online educational resources and examination preparation facilities for students preparing for the Korean language EPS-TOPIK examination.',
          'Our services include:',
          'We are an independent educational platform. Unless expressly stated otherwise, we are not affiliated with, authorized by or officially representing the Korean Government, HRD Korea or any other government examination authority.',
        ],
        bulletsAfter: 1,
        bullets: [
          'EPS-TOPIK educational PDF books.',
          'Korean-Sinhala dictionary facilities.',
          'Korean language audio learning packages.',
          'Practice questions and answers.',
          'Online UBT examinations.',
          'Student dashboards and performance analysis.',
          'Recorded Korean language video lessons.',
        ],
      },
      {
        id: 'terms-en-3',
        heading: '3. Registration and User Accounts',
        paragraphs: [
          'Users must provide accurate and up-to-date information when registering.',
          'Registration information may include:',
          'Users are responsible for maintaining the confidentiality of their login credentials and for activities carried out through their accounts.',
          'Users must notify our support team if they suspect unauthorized access to their accounts.',
          "Account sharing is permitted subject to the platform's applicable account usage limits. Users must not sell, rent or commercially redistribute access to their accounts.",
          'We reserve the right to investigate suspicious activity, fraudulent use or misuse of our services.',
        ],
        bulletsAfter: 1,
        bullets: [
          'Full name.',
          'NIC number.',
          'WhatsApp/mobile number.',
          'Email address.',
        ],
      },
      {
        id: 'terms-en-4',
        heading: '4. Packages and Pricing',
        paragraphs: ['EPS Sri Lanka offers the following educational packages:'],
        subsections: [
          {
            title: '4.1 Free Plan – Rs. 0',
            bullets: [
              'Unlimited validity.',
              '5 practice questions per day.',
              '1 UBT examination per day.',
              '50 dictionary searches.',
              'Two EPS-TOPIK PDF books.',
              'EPS-TOPIK audio package.',
              'Free model UBT examination.',
            ],
          },
          {
            title: '4.2 Silver Package – Rs. 1,500',
            paragraphs: ['Regular price: Rs. 3,000 · Validity: 1 month.'],
            bullets: [
              '20 practice questions per day.',
              '2 UBT examinations per day.',
              '100 dictionary searches.',
              'Full access for one month.',
              'Student performance dashboard.',
              'Two EPS-TOPIK PDF books.',
              'EPS-TOPIK audio package.',
            ],
          },
          {
            title: '4.3 Gold Package – Rs. 4,500',
            paragraphs: ['Regular price: Rs. 9,000 · Validity: 6 months.'],
            bullets: [
              '50 practice questions per day.',
              '3 UBT examinations per day.',
              'Unlimited dictionary searches.',
              'Incorrect question review facility.',
              'Student performance dashboard.',
              'Two EPS-TOPIK PDF books.',
              'EPS-TOPIK audio package.',
            ],
          },
          {
            title: '4.4 Premium Package – Rs. 6,000',
            paragraphs: ['Regular price: Rs. 12,500 · Validity: Lifetime.'],
            bullets: [
              'Unlimited practice questions.',
              'Unlimited UBT examinations.',
              'Unlimited dictionary searches.',
              'Access to 2,000+ practice questions.',
              'Access to 100+ UBT online examinations.',
              'Korean-Sinhala dictionary.',
              'Performance charts and examination analysis.',
              'Two EPS-TOPIK PDF books.',
              'EPS-TOPIK audio package.',
            ],
            note: 'Lifetime validity means continued access to the purchased package for the lifetime of the relevant service, subject to these Terms and Conditions and the continued operation of the platform. It does not guarantee that the platform or its services will operate forever.',
          },
          {
            title: '4.5 Separate Video Course – 60 Lessons',
            paragraphs: [
              'The 60-lesson Korean language video course is a separate digital product and is not included in any of the above packages.',
              'Prices:',
            ],
            bullets: [
              'Free Plan users: Rs. 5,500.',
              'Silver users: Rs. 5,000.',
              'Gold users: Rs. 4,000.',
              'Premium users: Rs. 3,000.',
            ],
            note: 'Validity: Lifetime. Purchasing Silver, Gold or Premium does not automatically provide access to this video course. It must be purchased separately.',
          },
        ],
      },
      {
        id: 'terms-en-5',
        heading: '5. Payments',
        paragraphs: [
          'We currently provide the following payment options:',
          'For bank deposits and QR payments, users may be required to upload payment receipts or transaction evidence.',
          'Package activation may be automatic or manually completed by our administration team, depending on the payment method and transaction verification requirements.',
          'A payment confirmation or receipt alone does not guarantee package activation until the payment has been successfully verified.',
          'Users must provide accurate payment details and must not submit false or altered payment receipts.',
        ],
        orderedAfter: 0,
        orderedItems: [
          'Bank deposits.',
          'LankaQR payments.',
          'Debit and credit card payments through PayHere.',
        ],
      },
      {
        id: 'terms-en-6',
        heading: '6. Package Activation and Expiration',
        paragraphs: [
          'Paid package access will begin once the relevant payment has been successfully verified and the package has been activated.',
          'Silver packages remain valid for one month, Gold packages for six months, and Premium and the separate video course for lifetime access as described above.',
          'After a time-limited package expires, its premium facilities may become unavailable unless the user renews or purchases another eligible package.',
          'Daily usage limits and dictionary search limits apply according to the purchased package.',
        ],
      },
      {
        id: 'terms-en-7',
        heading: '7. Digital Products and Intellectual Property',
        paragraphs: [
          'All educational content, including PDF books, questions, answers, audio files, video lessons, dictionary databases, website designs, logos and other original platform materials, is protected by applicable intellectual property laws.',
          'Users may access and use purchased educational materials for personal learning purposes.',
          'Users must not:',
          'Unauthorized redistribution may result in suspension of access and appropriate legal action.',
        ],
        bulletsAfter: 2,
        bullets: [
          'Copy or redistribute paid educational materials without permission.',
          'Resell or commercially distribute our digital products.',
          'Record, reproduce or distribute paid video lessons without authorization.',
          'Copy or reproduce our question banks for commercial purposes.',
          'Attempt to bypass package restrictions or security systems.',
        ],
      },
      {
        id: 'terms-en-8',
        heading: '8. Acceptable Use',
        paragraphs: [
          'Users must not use the platform for fraudulent, unlawful or harmful activities.',
          'We reserve the right to restrict access where there is reasonable evidence of abuse, fraud, security threats or violations of these Terms.',
        ],
      },
      {
        id: 'terms-en-9',
        heading: '9. Refund and Cancellation',
        paragraphs: [
          'All purchases are subject to our separate Refund & Cancellation Policy.',
          'Digital products and activated educational packages are generally non-refundable once access has been provided, except where a refund is required by applicable law or approved under our Refund Policy.',
        ],
      },
      {
        id: 'terms-en-10',
        heading: '10. Service Availability',
        paragraphs: [
          'We make reasonable efforts to keep the website and educational services available.',
          'However, temporary interruptions may occur due to maintenance, technical issues, hosting failures, internet connectivity problems or third-party service interruptions.',
          'We do not guarantee uninterrupted or error-free operation at all times.',
        ],
      },
      {
        id: 'terms-en-11',
        heading: '11. Changes to Services and Prices',
        paragraphs: [
          'We reserve the right to update package prices, educational content, features and service arrangements.',
          'Any changes to purchased package benefits will be handled in a reasonable manner, taking into account the package already purchased and applicable legal obligations.',
        ],
      },
      {
        id: 'terms-en-12',
        heading: '12. Third-Party Services',
        paragraphs: [
          'Our platform may use third-party services, including PayHere, payment providers, website hosting providers and other technical service providers.',
          "Use of these services may also be subject to the relevant third party's terms and privacy policies.",
        ],
      },
      {
        id: 'terms-en-13',
        heading: '13. Limitation of Responsibility',
        paragraphs: [
          'EPS Sri Lanka provides educational resources to assist students in preparing for EPS-TOPIK examinations.',
          'We do not guarantee examination success, employment in South Korea, visa approval or selection by any recruitment authority.',
          "Actual examination results depend on the student's preparation, performance and decisions made by relevant official authorities.",
          'Nothing in these Terms excludes any liability or consumer rights that cannot lawfully be excluded under applicable law.',
        ],
      },
      {
        id: 'terms-en-14',
        heading: '14. Changes to These Terms',
        paragraphs: [
          'We may revise these Terms and Conditions when necessary.',
          'Updated versions will be published on this website with a revised effective date.',
          'Continued use of our services after an update constitutes acceptance of the revised Terms to the extent permitted by applicable law.',
        ],
      },
      {
        id: 'terms-en-15',
        heading: '15. Contact Information',
        paragraphs: ['For questions, complaints or assistance, please contact:'],
        highlights: [
          { label: 'Organization', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  privacy: {
    key: 'privacy',
    path: '/privacy',
    navLabel: 'Privacy Policy',
    brandTitle: 'EPS Sri Lanka (EPSSL)',
    title: 'PRIVACY POLICY',
    effectiveDateLabel: 'Effective Date: 02 December 2026',
    sections: [
      {
        id: 'privacy-en-1',
        heading: '1. Introduction',
        paragraphs: [
          'EPS Sri Lanka (EPSSL) respects the privacy of its users and is committed to handling personal information responsibly.',
          'This Privacy Policy explains what information we collect, why we collect it, how it is used, how it may be shared and how we seek to protect it.',
          'By using our website and services, you acknowledge the practices described in this Privacy Policy.',
        ],
      },
      {
        id: 'privacy-en-2',
        heading: '2. Information We Collect',
        paragraphs: [
          'We may collect the following information when you register, purchase a package or contact us:',
          'We may also collect limited technical information relating to website usage, such as browser and device information, where generated or made available through our hosting and website services.',
        ],
        bulletsAfter: 0,
        bullets: [
          'Full name.',
          'National Identity Card (NIC) number.',
          'WhatsApp/mobile number.',
          'Email address.',
          'Account registration and login information.',
          'Package purchase and activation information.',
          'Payment transaction references and payment receipts where applicable.',
          'Messages and information voluntarily provided to our support team.',
        ],
      },
      {
        id: 'privacy-en-3',
        heading: '3. How We Use Your Information',
        paragraphs: ['We use collected information for the following purposes:'],
        orderedItems: [
          'To create and manage student accounts.',
          'To verify student identities where necessary.',
          'To process package purchases and activate services.',
          'To verify bank deposit and QR payment receipts.',
          'To communicate with students regarding payments, packages and technical issues.',
          'To provide customer support.',
          'To maintain account security and prevent fraudulent activities.',
          'To improve our educational platform and services.',
          'To maintain relevant transaction and administrative records.',
        ],
      },
      {
        id: 'privacy-en-4',
        heading: '4. Payment Information',
        paragraphs: [
          'EPS Sri Lanka provides payment facilities through bank deposits, LankaQR and PayHere card payments.',
          'Card transactions are processed through PayHere and the relevant payment service providers.',
          'Users may be redirected to third-party payment interfaces to complete transactions.',
          "Payment information is handled according to the applicable payment provider's security procedures and privacy policies.",
          'We may retain payment confirmation details, transaction references and receipts necessary to verify purchases and manage customer accounts.',
          'Users should not send full card numbers, CVV codes, passwords or other confidential card authentication details to our support team.',
        ],
      },
      {
        id: 'privacy-en-5',
        heading: '5. Sharing of Personal Information',
        paragraphs: [
          "We do not sell users' personal information as a commercial product.",
          'Personal information may be shared only where reasonably necessary for the operation of our services, including:',
          'Third-party providers may process information according to their own applicable privacy policies and service terms.',
        ],
        bulletsAfter: 1,
        bullets: [
          'Payment processing providers such as PayHere.',
          'Banks and relevant payment service providers.',
          'Website hosting and technical service providers.',
          'Authorized administrative personnel responsible for account and payment management.',
          'Relevant authorities where disclosure is required by applicable law.',
        ],
      },
      {
        id: 'privacy-en-6',
        heading: '6. Data Security',
        paragraphs: [
          'We take reasonable steps to protect personal information against unauthorized access, misuse, alteration, loss or disclosure.',
          'However, no internet-based system can be guaranteed to be completely secure.',
          'Users are also responsible for protecting their passwords and account credentials.',
        ],
      },
      {
        id: 'privacy-en-7',
        heading: '7. Data Retention',
        paragraphs: [
          'Personal information may be retained for as long as necessary to:',
          'Where information is no longer required, we will take reasonable steps to delete it or securely dispose of it, subject to applicable legal obligations.',
        ],
        bulletsAfter: 0,
        bullets: [
          'Maintain active student accounts.',
          'Provide purchased services.',
          'Verify transactions and payment records.',
          'Resolve disputes and complaints.',
          'Meet applicable legal, accounting and administrative requirements.',
        ],
      },
      {
        id: 'privacy-en-8',
        heading: '8. Cookies and Technical Information',
        paragraphs: [
          'Our website or its hosting and technical service providers may use cookies or similar technologies to support essential website functionality and security.',
          'Where analytics or other optional tracking technologies are used, relevant information will be handled in accordance with applicable requirements.',
          'Users may manage cookies through their browser settings. Disabling certain cookies may affect website functionality.',
        ],
      },
      {
        id: 'privacy-en-9',
        heading: '9. User Responsibilities',
        paragraphs: [
          "Users must provide accurate information and must not submit another person's personal information without proper authority.",
          'Users should contact us if they believe their personal information has been used incorrectly or their account has been accessed without authorization.',
        ],
      },
      {
        id: 'privacy-en-10',
        heading: "10. Children's Privacy",
        paragraphs: [
          'Our platform is intended for individuals preparing for EPS-TOPIK examinations.',
          'Where a user is under the age of 18, a parent or legal guardian should assist with registration, purchases and the provision of personal information where appropriate.',
        ],
      },
      {
        id: 'privacy-en-11',
        heading: '11. Third-Party Websites and Services',
        paragraphs: [
          'Our website may contain links to third-party websites or payment services.',
          'EPS Sri Lanka is not responsible for the privacy practices or content of external websites. Users should review the relevant third-party privacy policies before using those services.',
        ],
      },
      {
        id: 'privacy-en-12',
        heading: '12. Changes to This Privacy Policy',
        paragraphs: [
          'We may update this Privacy Policy from time to time to reflect changes in our services, technologies or applicable legal requirements.',
          'The updated version will be published on this website with a revised effective date.',
        ],
      },
      {
        id: 'privacy-en-13',
        heading: '13. Contact Us',
        paragraphs: ['For privacy-related questions, concerns or requests, contact:'],
        highlights: [
          { label: 'Organization', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  refund: {
    key: 'refund',
    path: '/refund',
    navLabel: 'Refund & Cancellation Policy',
    brandTitle: 'EPS Sri Lanka (EPSSL)',
    title: 'REFUND & CANCELLATION POLICY',
    effectiveDateLabel: 'Effective Date: 02 December 2026',
    sections: [
      {
        id: 'refund-en-1',
        heading: '1. Introduction',
        paragraphs: [
          'Thank you for choosing EPS Sri Lanka (EPSSL).',
          'This Refund and Cancellation Policy explains the conditions under which payments, digital package purchases, cancellations and refund requests are handled on our platform.',
          'EPS Sri Lanka primarily provides digital educational products and services, including examination preparation materials, online examinations, dictionary facilities, audio packages and recorded video lessons.',
          'Please read this policy carefully before making a purchase.',
        ],
      },
      {
        id: 'refund-en-2',
        heading: '2. General No-Refund Policy',
        paragraphs: [
          'All digital products and educational packages purchased through EPS Sri Lanka are generally non-refundable and non-cancellable once the relevant digital access or package benefits have been activated or provided.',
          'This policy applies to:',
          'Once a user has received access to a purchased digital product or service, the purchase is considered completed.',
          'We do not normally provide refunds for:',
        ],
        bulletsAfter: 1,
        bullets: [
          'Silver Package.',
          'Gold Package.',
          'Premium Package.',
          'Separately purchased 60-Lesson Video Course.',
          'Other paid digital educational products and services.',
        ],
        subsections: [
          {
            title: 'Non-refundable circumstances',
            bullets: [
              'Change of mind after purchasing a package.',
              'Failure to use the purchased package.',
              'Failure to complete lessons or examinations.',
              'Unused daily questions or UBT examination allowances.',
              'Unused dictionary searches.',
              'Expiration of a time-limited package.',
              'Personal circumstances that prevent a user from continuing their studies.',
              'Incorrect package selection made by the customer.',
              'Dissatisfaction with examination results or personal learning progress.',
            ],
          },
        ],
      },
      {
        id: 'refund-en-3',
        heading: '3. Exceptions to the No-Refund Policy',
        paragraphs: [
          'Although our general policy is that purchases are non-refundable, certain exceptional situations may be reviewed.',
          'These include:',
        ],
        subsections: [
          {
            title: '3.1 Duplicate Payments',
            paragraphs: [
              'If a customer is charged twice for the same package or transaction due to a payment processing error, the duplicate payment may be reviewed for a refund.',
            ],
          },
          {
            title: '3.2 Incorrect Payment Amount',
            paragraphs: [
              'If an incorrect amount is charged due to a verified technical or payment processing error, the customer may contact our support team for investigation.',
            ],
          },
          {
            title: '3.3 Failure to Provide the Purchased Service',
            paragraphs: [
              'If a customer has successfully paid for a package but EPS Sri Lanka is unable to provide the purchased service due to an issue attributable to our platform, we will investigate the matter.',
              'Depending on the circumstances, an appropriate remedy may include service activation, replacement access or a refund.',
            ],
          },
          {
            title: '3.4 Legal Requirements',
            paragraphs: [
              'Nothing in this policy is intended to exclude or restrict any refund, remedy or consumer right that cannot lawfully be excluded under applicable law.',
              'All exceptional refund requests will be reviewed individually.',
            ],
          },
        ],
      },
      {
        id: 'refund-en-4',
        heading: '4. Refund Requests and Review Period',
        paragraphs: [
          'Customers who believe they qualify for an exception may contact our support team.',
          'Please provide:',
          'Refund requests will normally be reviewed within 3–7 business days after the necessary information has been received.',
          'This is the review period and not a guarantee that every request will be approved.',
          "If a refund is approved, the actual time required for the money to appear in the customer's account may depend on the bank, card issuer or payment service provider.",
        ],
        bulletsAfter: 1,
        bullets: [
          'Full name.',
          'Registered WhatsApp number.',
          'Registered email address.',
          'Purchased package name.',
          'Payment date.',
          'Payment method.',
          'Transaction reference or payment receipt.',
          'A clear explanation of the issue.',
        ],
      },
      {
        id: 'refund-en-5',
        heading: '5. Refund Method – Original Payment Method',
        paragraphs: [
          'In accordance with the payment processing requirements, approved refunds will be returned through the original payment method used for the transaction, where supported.',
          'Examples:',
        ],
        subsections: [
          {
            title: 'Card Payments through PayHere',
            paragraphs: [
              'Approved card refunds will be processed through the relevant PayHere refund facility and returned to the original payment card, subject to the applicable payment provider procedures.',
            ],
          },
          {
            title: 'Bank Deposit Payments',
            paragraphs: [
              'Approved refunds will be handled through the relevant bank payment process and returned through the original payment channel, where supported.',
            ],
          },
          {
            title: 'LankaQR Payments',
            paragraphs: [
              'Approved refunds will be handled through the relevant QR payment or banking process and returned through the original payment channel, where supported.',
              'We do not guarantee that a refund can be transferred through a different payment method selected by the customer.',
            ],
          },
        ],
      },
      {
        id: 'refund-en-6',
        heading: '6. Package Cancellation',
        paragraphs: [
          'Once a paid digital package has been activated, customers cannot normally cancel the package and request a refund for the unused remaining period.',
          'Silver and Gold packages remain valid for their specified durations.',
          'Premium and the separate 60-Lesson Video Course are offered with lifetime access as described in our Terms and Conditions.',
          'Customers are responsible for selecting the correct package before completing payment.',
        ],
      },
      {
        id: 'refund-en-7',
        heading: '7. Separate Video Course',
        paragraphs: [
          'The 60-lesson Korean language video course is a separate digital product.',
          'It must be purchased separately, even if the customer already owns Silver, Gold or Premium membership.',
          'Once access to the video course has been provided, the purchase is generally non-refundable, subject to the exceptions and legal requirements described in this policy.',
        ],
      },
      {
        id: 'refund-en-8',
        heading: '8. Payment Verification Issues',
        paragraphs: [
          'For bank deposits and LankaQR payments, customers may be required to provide valid payment receipts or transaction references.',
          'If payment verification is delayed, customers should contact our support team with the relevant payment evidence.',
          'A delay in verification does not automatically qualify as an approved refund.',
        ],
      },
      {
        id: 'refund-en-9',
        heading: '9. Fraudulent or Unauthorized Transactions',
        paragraphs: [
          'Customers should immediately inform us if they identify a payment that they did not authorize or suspect fraudulent activity.',
          'We may investigate suspicious transactions and request relevant supporting information.',
          "Any investigation or refund will be handled according to applicable laws and the relevant payment provider's procedures.",
        ],
      },
      {
        id: 'refund-en-10',
        heading: '10. Contact Information',
        paragraphs: ['For payment-related questions, cancellation requests or refund enquiries, contact:'],
        highlights: [
          { label: 'Organization', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
      {
        id: 'refund-en-11',
        heading: '11. Policy Updates',
        paragraphs: [
          'EPS Sri Lanka reserves the right to update this Refund and Cancellation Policy when necessary.',
          'Any revised policy will be published on our website with an updated effective date.',
        ],
      },
    ],
  },
  publisher_terms: {
    key: 'publisher_terms',
    path: '/publisher/terms',
    navLabel: 'Publisher Terms & Conditions',
    brandTitle: 'EPS Sri Lanka (EPSSL) — Partner Program',
    title: 'CONTENT CREATOR & PUBLISHER TERMS & CONDITIONS',
    effectiveDateLabel: 'Effective Date: 02 December 2026',
    sections: [
      {
        id: 'pub-terms-en-1',
        heading: '1. Program Overview & Eligibility',
        paragraphs: [
          'These Content Creator & Publisher Terms & Conditions ("Publisher Terms") govern participation in the EPS Sri Lanka (EPSSL) Affiliate & Promo Partner Program.',
          'By submitting a registration application at /publisher/register or accessing the Publisher Dashboard (/publisher), you agree to comply with these Publisher Terms, our platform Privacy Policy, and applicable Sri Lankan laws.',
        ],
        bulletsAfter: 1,
        bullets: [
          'Applicants must be 18 years of age or older and hold a valid Sri Lankan National Identity Card (NIC).',
          'You must provide accurate legal name, active WhatsApp contact, email address, and legitimate social media channel/page links.',
          'Approval and Promo Code assignment remain at the sole discretion of EPS Sri Lanka Administration.',
        ],
      },
      {
        id: 'pub-terms-en-2',
        heading: '2. Unique Promo Codes & Permissible Promotion',
        paragraphs: [
          'Approved Content Creators receive a unique 1-to-1 Promo Code and referral link (?promo=CODE) assigned strictly for honest educational promotion across YouTube, TikTok, Facebook, Instagram, or approved study groups.',
        ],
        bulletsAfter: 0,
        bullets: [
          'Promo Codes apply only to eligible packages and validity windows configured by Admin.',
          'You must accurately describe EPS Sri Lanka packages, pricing, and exam preparation scope without making false guarantees of exam passes or South Korean visa issuance.',
          'Bidding on brand keywords via paid search ads using misleading official claims, spamming unauthorized groups, or self-referring personal purchases to abuse commissions is strictly prohibited.',
        ],
      },
      {
        id: 'pub-terms-en-3',
        heading: '3. Commission Structure, Payment Gateway, Service & Transaction Fees',
        paragraphs: [
          'Commissions are earned exclusively on verified, fully paid, Admin-approved or PayHere auto-activated student enrollments linked to your Promo Code.',
        ],
        subsections: [
          {
            title: '3.1 Bank Deposit & LankaQR Enrollments (0% Gateway Fee)',
            paragraphs: [
              'Orders completed via Bank Transfer or LankaQR carry 0% gateway deduction. Your configured commission percentage (default 10%) is calculated on the net paid student amount after discount and any applicable Service & Transaction Fees.',
            ],
          },
          {
            title: '3.2 PayHere Online Card Enrollments (4% Gateway Fee Deduction)',
            paragraphs: [
              'Orders processed via PayHere Online Gateway are subject to a 4% payment gateway processing fee deduction in addition to applicable Service & Transaction Fees prior to commission calculation (Paid Amount - 4% PayHere Fee - Service & Tx Fees = Net Amount; Commission = Commission % of Net Amount, unless otherwise configured by Admin).',
            ],
          },
          {
            title: '3.3 Service & Transaction Fees (Service: LKR 70.00 · Tx: LKR 35.00)',
            paragraphs: [
              'Standard platform Service & Transaction Fees apply per verified transaction prior to commission calculation: Service: LKR 70.00 · Tx: LKR 35.00 (or the custom fixed/percentage fee schedule assigned to your partner account by Admin).',
              'Both the Service Fee and Transaction Fee (including any applicable tax or processing levies) may change from time to time at the discretion of EPS Sri Lanka Administration. Updated rates are displayed in your Publisher Dashboard (/publisher) and apply to subsequent transactions.',
            ],
            note: 'Current Standard Schedule: Service: LKR 70.00 · Tx: LKR 35.00 per order (subject to change from time to time).',
          },
          {
            title: '3.4 Reversals, Duplicates & Rejected Orders',
            paragraphs: [
              'Rejected, cancelled, duplicate, or fraudulent orders do not earn commissions. EPS Sri Lanka reserves the right to reverse unpaid or disputed commissions linked to chargebacks or policy breaches.',
            ],
          },
        ],
      },
      {
        id: 'pub-terms-en-4',
        heading: '4. Withdrawals, Verification & Pay Sheets',
        paragraphs: [
          'Earned commissions accrue in your Main Balance and may be withdrawn from the Publisher Dashboard (/publisher) into the Sri Lankan bank account registered on your profile.',
        ],
        bulletsAfter: 0,
        bullets: [
          'Once requested, withdrawals transition through live verification stages: Requested -> Accepted -> Checking -> Pending Bank Transfer -> Completed.',
          'Ensure your Bank Name, Branch, Account Holder Name, and Account Number are accurate. EPS Sri Lanka is not liable for delays caused by incorrect bank details submitted by the creator.',
          'Official PDF Pay Sheets are downloadable directly inside your Withdrawals & Pay Sheets panel for accounting and tax records.',
        ],
      },
      {
        id: 'pub-terms-en-5',
        heading: '5. Account Suspension & Termination',
        paragraphs: [
          'EPS Sri Lanka may suspend, deactivate, or revoke a Promo Code and Publisher account if there is evidence of misrepresentation, fraudulent referrals, abuse of student data, or breach of these Publisher Terms.',
          'Legitimate verified commissions earned prior to any non-fraudulent termination will be settled in accordance with standard payout verification.',
        ],
      },
      {
        id: 'pub-terms-en-6',
        heading: '6. Partner Support Contact',
        paragraphs: [
          'For onboarding questions, payout support, or Promo Code adjustments, please reach out via the Publisher Live Chat inside /publisher or via our official contact channels:',
        ],
        highlights: [
          { label: 'Organization', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  publisher_privacy: {
    key: 'publisher_privacy',
    path: '/publisher/privacy',
    navLabel: 'Publisher Privacy Policy',
    brandTitle: 'EPS Sri Lanka (EPSSL) — Partner Program',
    title: 'CONTENT CREATOR & PUBLISHER PRIVACY POLICY',
    effectiveDateLabel: 'Effective Date: 02 December 2026',
    sections: [
      {
        id: 'pub-privacy-en-1',
        heading: '1. Scope & Commitment',
        paragraphs: [
          'This Publisher Privacy Policy explains how EPS Sri Lanka (EPSSL) collects, processes, protects, and retains personal, identity, and banking details provided by Content Creators and Publishers.',
          'We respect partner privacy and strictly isolate student confidential information from public partner dashboards.',
        ],
      },
      {
        id: 'pub-privacy-en-2',
        heading: '2. Information We Collect From Publishers',
        paragraphs: ['When you apply or operate as an approved EPS Sri Lanka Publisher, we collect:'],
        bulletsAfter: 0,
        bullets: [
          'Full legal name, Date of Birth, and National Identity Card (NIC) number (used for verification and initial account authentication).',
          'WhatsApp number and email address (used as your Publisher Portal login username and official onboarding notices).',
          'Social media channel URLs and promotional profile notes.',
          'Sri Lankan Bank Name, Branch, Account Holder Name, and Account Number for commission payouts.',
          'Live support chat transcripts and attachments shared with EPS Sri Lanka Partner Support.',
        ],
      },
      {
        id: 'pub-privacy-en-3',
        heading: '3. How Publisher Information Is Used',
        orderedItems: [
          'To review and verify Content Creator partnership applications.',
          'To provision and authenticate secure 72-hour sessions for the Publisher Dashboard (/publisher).',
          'To attribute Promo Code discounts and calculate net commissions accurately.',
          'To verify and execute bank transfers for commission withdrawals and generate official PDF Pay Sheets.',
          'To communicate via WhatsApp, in-portal notifications, and Partner Live Chat regarding settlements or policy updates.',
        ],
      },
      {
        id: 'pub-privacy-en-4',
        heading: '4. Student Data Isolation & Confidentiality',
        paragraphs: [
          'To safeguard student privacy, Publisher Sales reports display only the referred student display name, purchased package tier, payment method fee deduction, and commission amount.',
          'Student NIC numbers, phone numbers, emails, and login credentials are never exposed to Publishers.',
        ],
      },
      {
        id: 'pub-privacy-en-5',
        heading: '5. Security, Storage & Retention',
        paragraphs: [
          'NIC credentials and session tokens are stored using cryptographic hashing and protected server-side access controls within our secure cloud database infrastructure.',
          'Banking and payout records are retained as required for financial reconciliation, audit compliance, and Sri Lankan accounting obligations.',
          'Session tokens persist safely in encrypted browser cookies/session/IndexedDB storage for up to 72 hours for cross-refresh convenience and are immediately cleared upon manual Sign Out.',
        ],
      },
      {
        id: 'pub-privacy-en-6',
        heading: '6. Privacy Inquiries & Data Updates',
        paragraphs: [
          'To request corrections to your bank account, contact details, or NIC records, message Partner Support via Publisher Live Chat or email us directly:',
        ],
        highlights: [
          { label: 'Organization', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  lecturer_terms: {
    key: 'lecturer_terms',
    path: '/lecturer/terms',
    navLabel: 'Lecturer Terms & Conditions',
    brandTitle: 'EPS Sri Lanka (EPSSL) — Lecturer Program',
    title: 'LECTURER TERMS & CONDITIONS',
    effectiveDateLabel: 'Effective Date: 17 December 2026',
    sections: [
      {
        id: 'lec-terms-en-1',
        heading: '1. Lecturer Eligibility, Verification & Binding Agreement',
        paragraphs: [
          'These Lecturer Terms & Conditions constitute a legally binding partnership agreement between the applying instructor ("Lecturer") and EPS Sri Lanka (EPSSL) governing the publication, sale, and delivery of EPS-TOPIK Korean video courses through this platform.',
          'By submitting an application via /lecturer/register or activating your Lecturer Portal account, you confirm that you have read, understood, and agreed to all rules, commission schedules, content standards, and legal obligations set out below.',
        ],
        bullets: [
          'Every applicant must be at least 18 years old and possess genuine qualifications or teaching expertise in EPS-TOPIK Korean language training.',
          'All self-registrations remain in Pending Review until verified and approved by the EPS Sri Lanka Administrator. Submission does not guarantee automatic approval.',
        ],
      },
      {
        id: 'lec-terms-en-2',
        heading: '2. What Lecturers Receive From EPS Sri Lanka (Benefits & Platform Entitlements)',
        paragraphs: [
          'Approved Lecturers receive full access to EPS Sri Lanka’s digital classroom infrastructure, automated multi-channel checkout, and student analytics at zero upfront hosting fee:',
        ],
        bullets: [
          'Competitive Revenue Share: Earn the agreed commission percentage (default 70%, or higher custom commission negotiated with Admin) on net verified sales.',
          'Flexible Monetization Models: Sell Complete Course Packages, individual Module Units, standalone Lessons, or Teacher Year-Pack Bundles with configurable validity periods (Days, Months, Years, or Lifetime).',
          'Multi-Gateway Payment Collection: Students pay seamlessly via PayHere (Visa, Mastercard, eZ Cash, Genie), Bank Transfer (Slip Upload), and LankaQR—strictly unlocked only after Admin Payment Signature verification or slip approval.',
          'Automated Validity & Expiry Enforcement: Access timers run down in real time from the purchase date and automatically lock expired courses with one-click online renewal prompts.',
          'Dedicated Lecturer Dashboard: Track total sales, Pending Balance, Main Withdrawable Balance, monthly earnings, student purchase status, and step-by-step bank payout progress.',
          'Platform-Wide Marketing Visibility: Your verified academic profile, portrait, and course cards are promoted across the EPS Sri Lanka Home Page, Video Courses Hub, and Student Dashboard.',
        ],
      },
      {
        id: 'lec-terms-en-3',
        heading: '3. What EPS Sri Lanka Requires From Lecturers (Submissions & Duties)',
        paragraphs: [
          'To ensure consistent educational excellence and strict regulatory compliance, Lecturers must provide accurate personal, banking, and instructional assets:',
        ],
        bullets: [
          'Identity & Contact Records: Full Name, valid National Identity Card (NIC) Number, active WhatsApp Number, Email Address, Academic Qualifications, Subject Specialization, Teaching Bio, and a professional Portrait Photo.',
          'Verified Banking Records: Valid Sri Lankan Bank Name, Branch, Account Holder Name, and Account Number matching your NIC identity for safe royalty disbursements.',
          'Original Teaching Content: High-clarity Korean language video lessons (hosted securely via unlisted YouTube/stream URLs), accurate Sinhala/Korean lesson titles, structured syllabus modules, and transparent pricing.',
          'Timely Support & Updates: Promptly address student curriculum clarifications through official platform channels and keep lesson streams active throughout active student validity windows.',
        ],
      },
      {
        id: 'lec-terms-en-4',
        heading: '4. Intellectual Property Rights & Content Ownership',
        paragraphs: [
          'Lecturers retain 100% ownership and copyright over all original video recordings, notes, and instructional slides authored by them.',
        ],
        bullets: [
          'License Granted to EPS Sri Lanka: By publishing a course, you grant EPS Sri Lanka a limited, non-exclusive license to host metadata, showcase previews, and stream your paid lessons exclusively to verified paying students during active partnership.',
          'Originality Warranty: You strictly warrant that no uploaded videos, PDFs, audio clips, or cover thumbnails infringe any third-party copyright, textbook publisher rights, or competitor trademarks.',
        ],
      },
      {
        id: 'lec-terms-en-5',
        heading: '5. Prohibited Conduct & Website Rules',
        paragraphs: [
          'All Lecturers must uphold academic integrity and respect EPS Sri Lanka platform rules at all times. Violation of any rule below will result in immediate enforcement action:',
        ],
        bullets: [
          'Bypassing Platform Checkout: Never solicit, share private bank numbers/QR codes inside course videos, or accept direct off-platform fees from students introduced via EPS Sri Lanka.',
          'Misleading Promises: Never make false employment guarantees, fake HRD Korea/SLBFE affiliations, or exaggerated exam-pass promises.',
          'Unauthorized Recording Theft or Re-upload: Never publish pirated content belonging to other teachers or share internal student lists outside the platform.',
          'Content Deletion Without Notice: Active paid lessons must not be made private or deleted before active paid student validity periods expire without prior written Admin coordination.',
        ],
      },
      {
        id: 'lec-terms-en-6',
        heading: '6. Commission Deductions, Gateways, Refunds & Bank Payouts',
        paragraphs: [
          'All financial settlements are recorded transparently in Sri Lankan Rupees (LKR) inside your Lecturer Wallet:',
        ],
        orderedItems: [
          'Payment Gateway Fee: On online PayHere card/wallet orders, the standard gateway processing fee (default 4%) is deducted prior to computing your commission percentage.',
          'Admin Verification Gate: Student purchases enter Pending status until the Administrator verifies the bank slip or accepts the verified PayHere Payment Signature. Only approved orders credit your Main Balance.',
          'Bank Withdrawals & Service/Tax Schedule: When requesting a payout from Main Balance, applicable platform service charges and statutory taxes configured by Admin are shown clearly before submission, producing your exact Net Bank Payout.',
          'Refund & Chargeback Adjustments: If a verified payment is reversed, disputed, or refunded due to unfulfilled or unavailable video lessons, the corresponding commission credit is reversed from the lecturer wallet.',
        ],
      },
      {
        id: 'lec-terms-en-7',
        heading: '7. Suspension, Termination & Governing Contact',
        paragraphs: [
          'EPS Sri Lanka reserves the right to pause course listings, hold suspicious payouts during audit, or suspend/terminate any Lecturer account found in breach of these Terms, copyright law, or student trust.',
          'Lecturers may voluntarily request course archival or account closure in writing, subject to honoring remaining active student access windows or equitable settlement.',
        ],
        highlights: [
          { label: 'Organization', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
        ],
      },
    ],
  },
  lecturer_privacy: {
    key: 'lecturer_privacy',
    path: '/lecturer/privacy',
    navLabel: 'Lecturer Privacy Policy',
    brandTitle: 'EPS Sri Lanka (EPSSL) — Lecturer Program',
    title: 'LECTURER PRIVACY POLICY',
    effectiveDateLabel: 'Effective Date: 17 December 2026',
    sections: [
      {
        id: 'lec-privacy-en-1',
        heading: '1. Privacy & Data Protection Commitment',
        paragraphs: [
          'EPS Sri Lanka (EPSSL) treats the personal identity, financial, and educational intellectual property data of every Lecturer with maximum confidentiality and technical protection.',
          'This Lecturer Privacy Policy explains clearly what information we collect from Lecturers, what protections and services Lecturers receive in return, how your data is isolated and secured, and your rights over your records.',
        ],
      },
      {
        id: 'lec-privacy-en-2',
        heading: '2. Data Collected From Lecturers',
        paragraphs: [
          'During registration, profile management, course creation, and royalty withdrawal, EPS Sri Lanka collects only essential operational data:',
        ],
        bullets: [
          'Identity & Verification Data: Full Legal Name, National Identity Card (NIC) Number, Batch/Subject focus, Academic Qualifications, and Biography.',
          'Authentication & Contact Details: WhatsApp Number, Email Address, and cryptographically protected login credentials.',
          'Visual Branding Assets: Lecturer Portrait Photo, Optional Cover Banner, and Course Thumbnails.',
          'Financial & Banking Records: Sri Lankan Bank Name, Branch, Account Holder Name, Account Number, Commission Rate, Withdrawal Requests, and Admin Payment Reference Records.',
          'Course & Operational Telemetry: Video lesson links, module structure, student purchase/expiry logs, and security audit timestamps.',
        ],
      },
      {
        id: 'lec-privacy-en-3',
        heading: '3. Public Profile Visibility vs. Strict Private Data',
        paragraphs: [
          'We strictly separate public teaching credentials from sensitive personal and banking details so Lecturers receive maximum exposure without compromising personal privacy:',
        ],
        bullets: [
          'Publicly Displayed on Platform: Approved Lecturer Name, Profile Photo, Cover Banner, Qualifications, Subject Bio, Published Course Titles, and Prices.',
          'Strictly Private & Never Public: NIC Numbers, Personal Email Addresses, WhatsApp Numbers (unless explicitly opted into public listing), Password Hashes, Full Bank Account Numbers, Tax Details, and Wallet Ledger Balances remain visible ONLY to you and the authorized EPS Sri Lanka Administrator.',
        ],
      },
      {
        id: 'lec-privacy-en-4',
        heading: '4. How Lecturer Data & Video Content Are Secured',
        paragraphs: [
          'EPS Sri Lanka enforces strict server-side architectural safeguards to defend Lecturer personal records and paid educational content against unauthorized access:',
        ],
        orderedItems: [
          'Zero Direct Client Database Exposure: Neither students, public visitors, nor rival lecturers ever receive direct database table credentials; all interactions travel strictly through authenticated server-side API gateways with strict role validation.',
          'Protected Paid Video Gating: Unlisted source video URLs are gated behind active enrollment checks (`status = approved` and unexpired `access_expires_at` verification) so unpaid users cannot access or scrape premium video feeds.',
          'Isolated Financial & Ledger Access: Each Lecturer can view only their own sales, balances, and withdrawal records—cross-lecturer or student private PII disclosure is strictly blocked.',
          'Verification Slip & Signature Security: Student payment slips and PayHere Payment Signatures are verified server-side and stored with restricted access strictly for audit and Admin approval.',
        ],
      },
      {
        id: 'lec-privacy-en-5',
        heading: '5. Zero Third-Party Data Selling & Legal Compliance',
        paragraphs: [
          'EPS Sri Lanka does NOT sell, rent, trade, or disclose Lecturer personal details, phone numbers, or financial earnings to external marketing agencies or unauthorized third parties.',
          'Data may be shared strictly with regulated payment processors (e.g., PayHere for verified settlement) or relevant Sri Lankan legal authorities solely when legally mandated.',
        ],
      },
      {
        id: 'lec-privacy-en-6',
        heading: '6. Data Retention, Update Rights & Privacy Support',
        paragraphs: [
          'Lecturers may update their biography, qualifications, profile photo, or bank details or request privacy assistance at any time through official EPS Sri Lanka support channels.',
        ],
        highlights: [
          { label: 'Organization', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'Address', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
        ],
      },
    ],
  },
};

const SINHALA_DOCUMENTS: Record<LegalPolicyKey, LegalPolicyDocument> = {
  terms: {
    key: 'terms',
    path: '/terms',
    navLabel: 'භාවිත නියමයන් සහ කොන්දේසි',
    brandTitle: 'EPS Sri Lanka (EPSSL)',
    title: 'භාවිත නියමයන් සහ කොන්දේසි',
    effectiveDateLabel: 'බලාත්මක දිනය: 2026 දෙසැම්බර් 02',
    sections: [
      {
        id: 'terms-si-1',
        heading: '1. හැඳින්වීම',
        paragraphs: [
          'EPS Sri Lanka (EPSSL) යනු ශ්‍රී ලංකාවේ සිට ස්වාධීනව පවත්වාගෙන යනු ලබන මාර්ගගත අධ්‍යාපනික වේදිකාවකි.',
          'මෙම නියමයන් වෙබ් අඩවිය භාවිතය, ගිණුම් ලියාපදිංචිය, අධ්‍යාපනික සේවා ලබාගැනීම, පැකේජ මිලදී ගැනීම සහ ඩිජිටල් නිෂ්පාදන භාවිතය සඳහා අදාළ වේ.',
          'වෙබ් අඩවිය භාවිතා කිරීමෙන් හෝ පැකේජයක් මිලදී ගැනීමෙන් ඔබ මෙම නියමයන්ට එකඟ වන බව සැලකේ.',
        ],
      },
      {
        id: 'terms-si-2',
        heading: '2. සපයනු ලබන සේවාවන්',
        paragraphs: [
          'EPS Sri Lanka මඟින් EPS-TOPIK විභාගයට සූදානම් වන සිසුන් සඳහා පහත පහසුකම් සපයනු ලබයි.',
          'EPS Sri Lanka යනු ස්වාධීන අධ්‍යාපනික සේවා වේදිකාවක් වන අතර, වෙනත් ආකාරයකින් පැහැදිලිව සඳහන් කර නොමැති නම්, එය කොරියානු රජය, HRD Korea හෝ වෙනත් නිල විභාග බලධාරියකුගේ නිල නියෝජිතයෙකු නොවේ.',
        ],
        bulletsAfter: 0,
        bullets: [
          'EPS-TOPIK PDF පොත්.',
          'කොරියානු-සිංහල ශබ්දකෝෂය.',
          'කොරියානු භාෂා ශ්‍රව්‍ය පැකේජ.',
          'ප්‍රශ්න සහ පිළිතුරු පුහුණුව.',
          'Online UBT විභාග.',
          'ශිෂ්‍ය Dashboard සහ ප්‍රගති විශ්ලේෂණ.',
          'කොරියානු භාෂා වීඩියෝ පාඩම්.',
        ],
      },
      {
        id: 'terms-si-3',
        heading: '3. ගිණුම් ලියාපදිංචිය',
        paragraphs: [
          'ලියාපදිංචි වන සියලුම පරිශීලකයන් නිවැරදි තොරතුරු ලබාදිය යුතුය.',
          'ලබාගන්නා තොරතුරු අතර නම, ජාතික හැඳුනුම්පත් අංකය, WhatsApp අංකය සහ ඊමේල් ලිපිනය ඇතුළත් විය හැකිය.',
          'ඔබගේ Login තොරතුරු ආරක්ෂා කිරීම සහ ගිණුම හරහා සිදුකරන ක්‍රියාකාරකම් පිළිබඳ වගකීම ඔබ සතුය.',
          'ගිණුම් බෙදාගැනීම වේදිකාවේ අදාළ භාවිත සීමාවන්ට යටත්ව අවසර දෙනු ලැබේ. එහෙත් ගිණුම් ප්‍රවේශය විකිණීම, කුලියට දීම හෝ වාණිජ අරමුණු සඳහා නැවත බෙදාහැරීම තහනම්ය.',
        ],
      },
      {
        id: 'terms-si-4',
        heading: '4. පැකේජ සහ මිල ගණන්',
        subsections: [
          {
            title: 'Free Plan – රු. 0',
            bullets: [
              'සීමා රහිත කාලයක්.',
              'දිනකට ප්‍රශ්න 5ක්.',
              'දිනකට UBT විභාග 1ක්.',
              'ශබ්දකෝෂ සෙවුම් 50ක්.',
              'EPS-TOPIK PDF පොත් දෙක.',
              'EPS-TOPIK Audio Package.',
              'නොමිලේ Model UBT Exam.',
            ],
          },
          {
            title: 'Silver Package – රු. 1,500',
            paragraphs: ['සාමාන්‍ය මිල රු. 3,000. වලංගු කාලය මාස 1කි.'],
            bullets: [
              'දිනකට ප්‍රශ්න 20ක්.',
              'දිනකට UBT විභාග 2ක්.',
              'ශබ්දකෝෂ සෙවුම් 100ක්.',
              'Dashboard පහසුකම.',
              'PDF පොත් දෙක සහ Audio Package.',
            ],
          },
          {
            title: 'Gold Package – රු. 4,500',
            paragraphs: ['සාමාන්‍ය මිල රු. 9,000. වලංගු කාලය මාස 6කි.'],
            bullets: [
              'දිනකට ප්‍රශ්න 50ක්.',
              'දිනකට UBT විභාග 3ක්.',
              'සීමා රහිත ශබ්දකෝෂ සෙවීම්.',
              'වැරදුණු ප්‍රශ්න නැවත පරීක්ෂා කිරීම.',
              'Dashboard පහසුකම.',
              'PDF පොත් දෙක සහ Audio Package.',
            ],
          },
          {
            title: 'Premium Package – රු. 6,000',
            paragraphs: ['සාමාන්‍ය මිල රු. 12,500. Lifetime වලංගු කාලය.'],
            bullets: [
              'සීමා රහිත ප්‍රශ්න.',
              'සීමා රහිත UBT විභාග.',
              'සීමා රහිත ශබ්දකෝෂ සෙවීම්.',
              'ප්‍රශ්න 2,000කට වැඩි ප්‍රශ්න බැංකුව.',
              'UBT Online Exams 100කට වැඩි ප්‍රමාණයක්.',
              'විභාග ප්‍රගති ප්‍රස්ථාර සහ විශ්ලේෂණ.',
              'PDF පොත් දෙක සහ Audio Package.',
            ],
            note: 'Lifetime යන්නෙන් අදහස් කරන්නේ අදාළ සේවාව පවත්වාගෙන යන කාලය තුළ, මෙම නියමයන්ට යටත්ව මිලදී ගත් පැකේජයට ප්‍රවේශය ලබාදීමයි. සේවාව සදාකාලිකව පවත්වාගෙන යන බවට සහතිකයක් නොවේ.',
          },
          {
            title: 'වෙනම වීඩියෝ පාඨමාලාව – පාඩම් 60',
            paragraphs: ['මෙම පාඨමාලාව අනෙකුත් පැකේජවලට ඇතුළත් නොවන අතර වෙනම මිලදී ගත යුතුය.'],
            bullets: [
              'Free සිසුන්ට රු. 5,500.',
              'Silver සිසුන්ට රු. 5,000.',
              'Gold සිසුන්ට රු. 4,000.',
              'Premium සිසුන්ට රු. 3,000.',
            ],
            note: 'වලංගු කාලය Lifetime වේ.',
          },
        ],
      },
      {
        id: 'terms-si-5',
        heading: '5. ගෙවීම්',
        paragraphs: [
          'බැංකු තැන්පතු, LankaQR සහ PayHere හරහා කාඩ්පත් ගෙවීම් සිදුකළ හැකිය.',
          'බැංකු තැන්පතු සහ QR ගෙවීම් සඳහා රිසිට්පත් හෝ ගෙවීම් සාක්ෂි Upload කිරීම අවශ්‍ය විය හැකිය.',
          'ගෙවීම් තහවුරු කිරීමෙන් පසු පැකේජය ස්වයංක්‍රීයව හෝ Admin විසින් සක්‍රිය කරනු ලැබේ.',
          'ව්‍යාජ හෝ වෙනස් කරන ලද ගෙවීම් රිසිට්පත් ඉදිරිපත් කිරීම තහනම්ය.',
        ],
      },
      {
        id: 'terms-si-6',
        heading: '6. පැකේජ සක්‍රිය කිරීම සහ කල් ඉකුත්වීම',
        paragraphs: [
          'ගෙවීම තහවුරු කර පැකේජය සක්‍රිය කළ පසු එහි පහසුකම් ලබාගත හැකිය.',
          'Silver මාස 1ක්, Gold මාස 6ක් සහ Premium සහ වීඩියෝ පාඨමාලාව Lifetime ලෙස වලංගු වේ.',
          'කාල සීමාවක් සහිත පැකේජයක කාලය අවසන් වූ පසු එහි Premium පහසුකම් ලබාගැනීමට නැවත පැකේජයක් ලබාගත යුතුය.',
        ],
      },
      {
        id: 'terms-si-7',
        heading: '7. බුද්ධිමය දේපළ අයිතිවාසිකම්',
        paragraphs: [
          'වෙබ් අඩවියේ ඇති PDF පොත්, ප්‍රශ්න, පිළිතුරු, Audio, Video, Dictionary දත්ත, Logo, Design සහ අනෙකුත් අන්තර්ගත අදාළ බුද්ධිමය දේපළ නීති යටතේ ආරක්ෂා වේ.',
          'අවසරයකින් තොරව ඒවා පිටපත් කිරීම, නැවත විකිණීම, බෙදාහැරීම හෝ වාණිජ කටයුතු සඳහා භාවිත කිරීම තහනම්ය.',
        ],
      },
      {
        id: 'terms-si-8',
        heading: '8. Refund සහ අවලංගු කිරීම',
        paragraphs: [
          'Refund සහ අවලංගු කිරීම් වෙනම Refund & Cancellation Policy පිටුවට යටත් වේ.',
          'සාමාන්‍යයෙන් ඩිජිටල් සේවා සක්‍රිය කිරීමෙන් හෝ ප්‍රවේශය ලබාදීමෙන් පසු මුදල් ආපසු ලබාදීම සිදු නොකෙරේ. එහෙත් අදාළ නීති යටතේ අවශ්‍ය අවස්ථා සහ Refund Policy හි සඳහන් ව්‍යතිරේක ඊට යටත් නොවේ.',
        ],
      },
      {
        id: 'terms-si-9',
        heading: '9. සේවා ලබාගැනීමේ සීමා',
        paragraphs: [
          'වෙබ් අඩවිය නඩත්තු කටයුතු, තාක්ෂණික ගැටලු, Hosting සේවා බිඳවැටීම් හෝ වෙනත් බාහිර හේතු නිසා තාවකාලිකව අක්‍රිය විය හැකිය.',
          'අඛණ්ඩ සේවාවක් සෑම විටම සහතික කළ නොහැකිය.',
        ],
      },
      {
        id: 'terms-si-10',
        heading: '10. විභාග ප්‍රතිඵල සහ රැකියා සහතික නොකිරීම',
        paragraphs: [
          'EPS Sri Lanka මඟින් සපයනු ලබන්නේ විභාග සූදානම් වීම සඳහා අධ්‍යාපනික පහසුකම් පමණි.',
          'EPS-TOPIK විභාගය සමත් වීම, දකුණු කොරියාවේ රැකියාවක් ලබාගැනීම හෝ වීසා අනුමැතිය ලබාගැනීම සහතික නොකරනු ලැබේ.',
        ],
      },
      {
        id: 'terms-si-11',
        heading: '11. නියමයන් සංශෝධනය කිරීම',
        paragraphs: [
          'අවශ්‍ය අවස්ථාවලදී මෙම නියමයන් සංශෝධනය කර වෙබ් අඩවියේ පළ කිරීමට EPS Sri Lanka හට හැකියාව ඇත.',
        ],
      },
      {
        id: 'terms-si-12',
        heading: '12. සම්බන්ධ වීම',
        paragraphs: ['මෙම නියමයන්ට අදාළව කිසියම් ගැටලුවක් ඇති විට අප හා සම්බන්ධ වන්න.'],
        highlights: [
          { label: 'ආයතනය', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'ලිපිනය', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  privacy: {
    key: 'privacy',
    path: '/privacy',
    navLabel: 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
    brandTitle: 'EPS Sri Lanka (EPSSL)',
    title: 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
    effectiveDateLabel: 'බලාත්මක දිනය: 2026 දෙසැම්බර් 02',
    sections: [
      {
        id: 'privacy-si-1',
        heading: '1. හැඳින්වීම',
        paragraphs: [
          'EPS Sri Lanka (EPSSL) වෙබ් අඩවිය භාවිතා කරන සියලුම පරිශීලකයන්ගේ පෞද්ගලිකත්වයට ගරු කරන අතර ඔවුන්ගේ පෞද්ගලික තොරතුරු වගකීමෙන් යුතුව භාවිත කිරීමට කැපවී සිටියි.',
          'මෙම ප්‍රතිපත්තිය මඟින් අප විසින් ලබාගන්නා තොරතුරු, ඒවා ලබාගන්නා හේතු, භාවිත කරන ආකාරය, බෙදාගන්නා අවස්ථා සහ ආරක්ෂා කරන ආකාරය පැහැදිලි කරයි.',
        ],
      },
      {
        id: 'privacy-si-2',
        heading: '2. අප විසින් ලබාගන්නා තොරතුරු',
        paragraphs: [
          'වෙබ් අඩවියේ ලියාපදිංචි වීමේදී, පැකේජ මිලදී ගැනීමේදී හෝ අප සමඟ සම්බන්ධ වීමේදී පහත තොරතුරු ලබාගත හැකිය.',
          'වෙබ් අඩවියේ තාක්ෂණික ක්‍රියාකාරිත්වය සඳහා අවශ්‍ය අවස්ථාවලදී Browser සහ Device තොරතුරු වැනි සීමිත තාක්ෂණික දත්ත ද ලබාගත හැකිය.',
        ],
        bulletsAfter: 0,
        bullets: [
          'සම්පූර්ණ නම.',
          'ජාතික හැඳුනුම්පත් අංකය.',
          'WhatsApp / ජංගම දුරකථන අංකය.',
          'ඊමේල් ලිපිනය.',
          'ගිණුම් ලියාපදිංචි කිරීමේ සහ Login තොරතුරු.',
          'මිලදී ගත් පැකේජ සහ ඒවා සක්‍රිය කිරීමේ තොරතුරු.',
          'ගනුදෙනු අංක සහ ගෙවීම් රිසිට්පත්.',
          'පාරිභෝගික සහාය සඳහා පරිශීලකයන් විසින් ලබාදෙන පණිවිඩ.',
        ],
      },
      {
        id: 'privacy-si-3',
        heading: '3. තොරතුරු භාවිත කරන ආකාරය',
        paragraphs: ['ලබාගන්නා තොරතුරු පහත අරමුණු සඳහා භාවිත කරනු ලැබේ.'],
        orderedItems: [
          'ශිෂ්‍ය ගිණුම් නිර්මාණය කිරීම සහ පවත්වාගෙන යාම.',
          'අවශ්‍ය අවස්ථාවලදී ශිෂ්‍ය අනන්‍යතාව තහවුරු කිරීම.',
          'පැකේජ මිලදී ගැනීම් සහ සේවා සක්‍රිය කිරීම.',
          'බැංකු තැන්පතු සහ QR ගෙවීම් තහවුරු කිරීම.',
          'ගෙවීම්, පැකේජ සහ තාක්ෂණික ගැටලු පිළිබඳ දැනුම්දීම් සිදු කිරීම.',
          'පාරිභෝගික සහාය ලබාදීම.',
          'ගිණුම් ආරක්ෂාව සහ වංචා වැළැක්වීම.',
          'අධ්‍යාපනික සේවාවන් වැඩිදියුණු කිරීම.',
          'අවශ්‍ය පරිපාලන සහ ගනුදෙනු වාර්තා පවත්වාගෙන යාම.',
        ],
      },
      {
        id: 'privacy-si-4',
        heading: '4. ගෙවීම් තොරතුරු',
        paragraphs: [
          'EPS Sri Lanka මඟින් බැංකු තැන්පතු, LankaQR සහ PayHere කාඩ්පත් ගෙවීම් පහසුකම් සපයනු ලැබේ.',
          'කාඩ්පත් ගනුදෙනු PayHere සහ අදාළ ගෙවීම් සේවා සපයන්නන් හරහා සිදුකරනු ලැබේ.',
          'ගනුදෙනු තහවුරු කිරීම සඳහා අවශ්‍ය රිසිට්පත් සහ ගනුදෙනු අංක අප විසින් පවත්වාගෙන යා හැකිය.',
          'ඔබගේ සම්පූර්ණ කාඩ්පත් අංක, CVV අංක, මුරපද හෝ රහස්‍ය කාඩ්පත් තොරතුරු අපගේ සහාය සේවාව වෙත එවීමෙන් වළකින්න.',
        ],
      },
      {
        id: 'privacy-si-5',
        heading: '5. තොරතුරු තෙවන පාර්ශ්වයන් සමඟ බෙදාගැනීම',
        paragraphs: [
          'පරිශීලකයන්ගේ පෞද්ගලික තොරතුරු වාණිජ භාණ්ඩයක් ලෙස විකිණීම සිදු නොකරයි.',
          'කෙසේ වෙතත් සේවාව පවත්වාගෙන යාම සඳහා අවශ්‍ය අවස්ථාවලදී පහත පාර්ශ්වයන් සමඟ තොරතුරු හුවමාරු විය හැකිය.',
          'එම පාර්ශ්වයන්ගේ දත්ත භාවිතය ඔවුන්ගේ අදාළ ප්‍රතිපත්ති සහ නියමයන්ට යටත් වේ.',
        ],
        bulletsAfter: 1,
        bullets: [
          'PayHere වැනි ගෙවීම් සේවා සපයන්නන්.',
          'බැංකු සහ ගෙවීම් සේවා සපයන ආයතන.',
          'Website Hosting සහ තාක්ෂණික සේවා සපයන්නන්.',
          'ගිණුම් සහ ගෙවීම් කළමනාකරණය සඳහා බලයලත් පරිපාලකයන්.',
          'නීතියෙන් අවශ්‍ය කරන බලධාරීන්.',
        ],
      },
      {
        id: 'privacy-si-6',
        heading: '6. දත්ත ආරක්ෂාව',
        paragraphs: [
          'පරිශීලකයන්ගේ තොරතුරු අනවසර ප්‍රවේශයන්, අනිසි භාවිතය, වෙනස් කිරීම, අහිමිවීම සහ අනවසර හෙළිදරව් කිරීම්වලින් ආරක්ෂා කිරීම සඳහා සාධාරණ පියවර ගනු ලැබේ.',
          'කෙසේ වෙතත් අන්තර්ජාලය හරහා සිදුකරන කිසිදු දත්ත හුවමාරුවක් සම්පූර්ණයෙන්ම අවදානම් රහිත බවට සහතික කළ නොහැකිය.',
        ],
      },
      {
        id: 'privacy-si-7',
        heading: '7. දත්ත රඳවා තබාගැනීම',
        paragraphs: [
          'ගිණුම් පවත්වාගෙන යාම, මිලදී ගත් සේවා ලබාදීම, ගෙවීම් තහවුරු කිරීම, පැමිණිලි විසඳීම සහ නීතිමය හෝ පරිපාලන අවශ්‍යතා සඳහා අවශ්‍ය කාලය තුළ දත්ත රඳවා තබාගත හැකිය.',
          'තවදුරටත් අවශ්‍ය නොවන තොරතුරු අදාළ නීතිමය බැඳීම්වලට යටත්ව මකා දැමීමට හෝ ආරක්ෂිතව ඉවත් කිරීමට සාධාරණ පියවර ගනු ලැබේ.',
        ],
      },
      {
        id: 'privacy-si-8',
        heading: '8. Cookies සහ තාක්ෂණික තොරතුරු',
        paragraphs: [
          'වෙබ් අඩවියේ මූලික ක්‍රියාකාරිත්වය සහ ආරක්ෂාව සඳහා Cookies හෝ ඒ හා සමාන තාක්ෂණයන් භාවිත විය හැකිය.',
          'Analytics හෝ වෙනත් විකල්ප Tracking පහසුකම් භාවිත කරන අවස්ථාවලදී ඒවාට අදාළ නීතිමය අවශ්‍යතා අනුව කටයුතු කරනු ලැබේ.',
        ],
      },
      {
        id: 'privacy-si-9',
        heading: '9. පරිශීලකයන්ගේ වගකීම්',
        paragraphs: [
          'පරිශීලකයන් නිවැරදි තොරතුරු ලබාදිය යුතු අතර නිසි අවසරයකින් තොරව වෙනත් පුද්ගලයකුගේ පෞද්ගලික තොරතුරු ලබාදීමෙන් වැළකිය යුතුය.',
          'ඔබගේ තොරතුරු වැරදි ලෙස භාවිත කර ඇති බව හෝ ඔබගේ ගිණුමට අනවසරයෙන් ඇතුළු වී ඇති බව සැක කරන්නේ නම් අපට දැනුම් දෙන්න.',
        ],
      },
      {
        id: 'privacy-si-10',
        heading: '10. තෙවන පාර්ශ්ව වෙබ් අඩවි',
        paragraphs: [
          'අපගේ වෙබ් අඩවියේ තෙවන පාර්ශ්ව වෙබ් අඩවි සහ ගෙවීම් සේවාවන් සඳහා සබැඳි තිබිය හැකිය.',
          'එම වෙබ් අඩවිවල පෞද්ගලිකත්ව ප්‍රතිපත්ති පිළිබඳ EPS Sri Lanka වගකීමක් දරන්නේ නැත.',
        ],
      },
      {
        id: 'privacy-si-11',
        heading: '11. ප්‍රතිපත්තිය සංශෝධනය කිරීම',
        paragraphs: [
          'සේවා, තාක්ෂණික පහසුකම් හෝ අදාළ නීතිමය අවශ්‍යතා වෙනස් වන අවස්ථාවලදී මෙම ප්‍රතිපත්තිය සංශෝධනය කළ හැකිය.',
        ],
      },
      {
        id: 'privacy-si-12',
        heading: '12. සම්බන්ධ වීම',
        paragraphs: ['පෞද්ගලික තොරතුරු සම්බන්ධ ගැටලුවක් හෝ විමසීමක් තිබේ නම් අප හා සම්බන්ධ වන්න.'],
        highlights: [
          { label: 'ආයතනය', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'ලිපිනය', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  refund: {
    key: 'refund',
    path: '/refund',
    navLabel: 'මුදල් ආපසු ලබාදීමේ සහ අවලංගු කිරීමේ ප්‍රතිපත්තිය',
    brandTitle: 'EPS Sri Lanka (EPSSL)',
    title: 'මුදල් ආපසු ලබාදීමේ සහ අවලංගු කිරීමේ ප්‍රතිපත්තිය',
    effectiveDateLabel: 'බලාත්මක දිනය: 2026 දෙසැම්බර් 02',
    sections: [
      {
        id: 'refund-si-1',
        heading: '1. හැඳින්වීම',
        paragraphs: [
          'EPS Sri Lanka (EPSSL) වෙතින් සේවා ලබාගැනීම පිළිබඳව ඔබට ස්තුතියි.',
          'මෙම ප්‍රතිපත්තිය මඟින් අපගේ වෙබ් අඩවිය හරහා සිදුකරන පැකේජ මිලදී ගැනීම්, ඩිජිටල් නිෂ්පාදන, ගෙවීම් අවලංගු කිරීම් සහ මුදල් ආපසු ලබාගැනීමේ ඉල්ලීම් සම්බන්ධ කොන්දේසි පැහැදිලි කරනු ලබයි.',
          'EPS Sri Lanka මඟින් ප්‍රධාන වශයෙන් ඩිජිටල් අධ්‍යාපනික සේවා සහ නිෂ්පාදන සපයනු ලබයි.',
        ],
      },
      {
        id: 'refund-si-2',
        heading: '2. සාමාන්‍ය Refund නොලැබීමේ ප්‍රතිපත්තිය',
        paragraphs: [
          'EPS Sri Lanka හරහා මිලදී ගන්නා ඩිජිටල් පැකේජ සහ අධ්‍යාපනික නිෂ්පාදනවලට අදාළ ප්‍රවේශය හෝ පහසුකම් සක්‍රිය කර ලබාදුන් පසු සාමාන්‍යයෙන් මුදල් ආපසු ලබාදීම හෝ මිලදී ගැනීම අවලංගු කිරීම සිදු නොකෙරේ.',
          'මෙම ප්‍රතිපත්තිය පහත පැකේජ සඳහා අදාළ වේ.',
          'ඩිජිටල් සේවාවට ප්‍රවේශය ලබාදුන් පසු මිලදී ගැනීම සම්පූර්ණ වූ ගනුදෙනුවක් ලෙස සැලකේ.',
          'සාමාන්‍යයෙන් පහත හේතු මත මුදල් ආපසු ලබාදීම සිදු නොකෙරේ.',
        ],
        bulletsAfter: 1,
        bullets: [
          'Silver Package.',
          'Gold Package.',
          'Premium Package.',
          'වෙනම මිලදී ගන්නා පාඩම් 60 වීඩියෝ පාඨමාලාව.',
          'වෙනත් ගෙවීම් සහිත ඩිජිටල් අධ්‍යාපනික සේවා.',
        ],
        orderedAfter: 3,
        orderedItems: [
          'පැකේජය මිලදී ගැනීමෙන් පසු අදහස වෙනස් වීම.',
          'මිලදී ගත් පැකේජය භාවිත නොකිරීම.',
          'පාඩම් හෝ විභාග සම්පූර්ණ නොකිරීම.',
          'භාවිත නොකළ දෛනික ප්‍රශ්න ප්‍රමාණය.',
          'භාවිත නොකළ UBT විභාග අවස්ථා.',
          'භාවිත නොකළ Dictionary සෙවුම් ප්‍රමාණය.',
          'කාල සීමාවක් සහිත පැකේජයක කාලය අවසන් වීම.',
          'පෞද්ගලික හේතු මත අධ්‍යාපන කටයුතු නතර කිරීම.',
          'පාරිභෝගිකයා විසින් වැරදි පැකේජයක් තෝරාගැනීම.',
          'විභාග ප්‍රතිඵල හෝ තමන්ගේ ඉගෙනුම් ප්‍රගතිය පිළිබඳ අතෘප්තිය.',
        ],
      },
      {
        id: 'refund-si-3',
        heading: '3. විශේෂ අවස්ථාවල Refund ලබාදීම',
        paragraphs: ['සාමාන්‍යයෙන් Refund ලබා නොදුන්නද පහත විශේෂ අවස්ථා සලකා බැලිය හැකිය.'],
        subsections: [
          {
            title: '3.1 එකම ගෙවීම දෙවරක් සිදුවීම',
            paragraphs: [
              'එකම පැකේජය සඳහා තාක්ෂණික දෝෂයක් හෝ ගෙවීම් ක්‍රියාවලියේ දෝෂයක් හේතුවෙන් දෙවරක් මුදල් අයවී ඇත්නම් අමතර ගෙවීම පරීක්ෂා කර Refund ලබාදීමට සලකා බැලිය හැකිය.',
            ],
          },
          {
            title: '3.2 වැරදි මුදලක් අයවීම',
            paragraphs: [
              'තහවුරු කළ හැකි තාක්ෂණික හෝ ගෙවීම් දෝෂයක් හේතුවෙන් වැරදි මුදලක් අයවී ඇත්නම් ඒ පිළිබඳව පරීක්ෂණයක් සිදුකරනු ලැබේ.',
            ],
          },
          {
            title: '3.3 ගෙවූ සේවාව ලබාදීමට නොහැකි වීම',
            paragraphs: [
              'පාරිභෝගිකයා විසින් නිවැරදිව මුදල් ගෙවා තිබුණද EPS Sri Lanka වේදිකාවේ ඇති ගැටලුවක් හේතුවෙන් මිලදී ගත් සේවාව ලබාදීමට නොහැකි නම් ඒ පිළිබඳව පරීක්ෂණයක් සිදුකරනු ලැබේ.',
              'එහි ප්‍රතිඵලය අනුව සේවාව සක්‍රිය කිරීම, වෙනත් සුදුසු ප්‍රවේශයක් ලබාදීම හෝ Refund ලබාදීම සලකා බැලිය හැකිය.',
            ],
          },
          {
            title: '3.4 නීතියෙන් අවශ්‍ය කරන අවස්ථා',
            paragraphs: [
              'අදාළ නීතිය යටතේ පාරිභෝගිකයකුට අනිවාර්යයෙන් හිමිවන Refund හෝ වෙනත් නීතිමය සහන මෙම ප්‍රතිපත්තිය මඟින් ඉවත් කිරීමක් හෝ සීමා කිරීමක් අදහස් නොකෙරේ.',
              'සියලුම විශේෂ Refund ඉල්ලීම් වෙන වෙනම සලකා බලනු ලැබේ.',
            ],
          },
        ],
      },
      {
        id: 'refund-si-4',
        heading: '4. Refund ඉල්ලීම සහ පරීක්ෂණ කාලය',
        paragraphs: [
          'Refund සඳහා සුදුසුකම් ඇති බව විශ්වාස කරන පාරිභෝගිකයන් අපගේ සහාය සේවාව අමතන්න.',
          'පහත තොරතුරු ලබාදිය යුතුය.',
          'අවශ්‍ය සියලුම තොරතුරු ලැබුණු පසු Refund ඉල්ලීමක් පරීක්ෂා කිරීම සඳහා සාමාන්‍යයෙන් වැඩ කරන දින 3–7ක් ගත විය හැකිය.',
          'මෙම කාලය ඉල්ලීම පරීක්ෂා කිරීම සඳහා වන කාලය මිස සෑම ඉල්ලීමක්ම අනුමත කරන බවට සහතිකයක් නොවේ.',
          'Refund එකක් අනුමත කළහොත් මුදල පාරිභෝගිකයාගේ ගිණුමට ලැබීමට ගතවන කාලය අදාළ බැංකුව හෝ ගෙවීම් සේවා සපයන්නා අනුව වෙනස් විය හැකිය.',
        ],
        bulletsAfter: 1,
        bullets: [
          'සම්පූර්ණ නම.',
          'ලියාපදිංචි WhatsApp අංකය.',
          'ලියාපදිංචි ඊමේල් ලිපිනය.',
          'මිලදී ගත් පැකේජයේ නම.',
          'ගෙවූ දිනය.',
          'ගෙවීම් ක්‍රමය.',
          'ගනුදෙනු අංකය හෝ රිසිට්පත.',
          'ගැටලුව පිළිබඳ පැහැදිලි විස්තරයක්.',
        ],
      },
      {
        id: 'refund-si-5',
        heading: '5. Refund ලබාදෙන ගෙවීම් ක්‍රමය',
        paragraphs: [
          'අනුමත කරන ලද Refund මුදල්, අදාළ ගනුදෙනුවේදී මුල්වරට භාවිත කළ ගෙවීම් මාධ්‍යයටම නැවත ලබාදෙනු ලැබේ.',
        ],
        subsections: [
          {
            title: 'PayHere හරහා සිදුකළ කාඩ්පත් ගෙවීම්',
            paragraphs: [
              'අනුමත කරන ලද කාඩ්පත් Refund, අදාළ PayHere Refund පහසුකම හරහා මුල් කාඩ්පතටම නැවත ලබාදෙනු ලැබේ.',
            ],
          },
          {
            title: 'බැංකු තැන්පතු',
            paragraphs: [
              'අනුමත කරන ලද Refund අදාළ බැංකු ගෙවීම් ක්‍රියාවලිය හරහා මුල් ගෙවීම් මාධ්‍යයටම නැවත ලබාදීමට කටයුතු කරනු ලැබේ.',
            ],
          },
          {
            title: 'LankaQR ගෙවීම්',
            paragraphs: [
              'අනුමත කරන ලද Refund අදාළ QR ගෙවීම් හෝ බැංකු ක්‍රියාවලිය හරහා මුල් ගෙවීම් මාධ්‍යයටම නැවත ලබාදීමට කටයුතු කරනු ලැබේ.',
              'පාරිභෝගිකයා කැමති වෙනත් ගෙවීම් ක්‍රමයකට Refund මුදල් ලබාදීම සහතික කළ නොහැකිය.',
            ],
          },
        ],
      },
      {
        id: 'refund-si-6',
        heading: '6. පැකේජ අවලංගු කිරීම',
        paragraphs: [
          'ගෙවා ලබාගත් ඩිජිටල් පැකේජයක් සක්‍රිය කිරීමෙන් පසු එහි ඉතිරි කාලය සඳහා සාමාන්‍යයෙන් අවලංගු කිරීමක් හෝ මුදල් ආපසු ලබාදීමක් සිදු නොකෙරේ.',
          'Silver සහ Gold පැකේජ ඒවාට නියමිත කාලය දක්වා වලංගු වේ.',
          'Premium සහ වෙනම මිලදී ගන්නා පාඩම් 60 වීඩියෝ පාඨමාලාව Terms & Conditions හි සඳහන් පරිදි Lifetime ප්‍රවේශයක් ලබාදේ.',
          'ගෙවීම් සම්පූර්ණ කිරීමට පෙර නිවැරදි පැකේජය තෝරාගැනීම පාරිභෝගිකයාගේ වගකීමකි.',
        ],
      },
      {
        id: 'refund-si-7',
        heading: '7. වෙනම වීඩියෝ පාඨමාලාව',
        paragraphs: [
          'පාඩම් 60කින් සමන්විත කොරියානු භාෂා වීඩියෝ පාඨමාලාව වෙනම ඩිජිටල් නිෂ්පාදනයකි.',
          'Silver, Gold හෝ Premium පැකේජයක් ලබාගෙන තිබුණද එම වීඩියෝ පාඨමාලාව වෙනම මිලදී ගත යුතුය.',
          'වීඩියෝ පාඨමාලාව සඳහා ප්‍රවේශය ලබාදුන් පසු සාමාන්‍යයෙන් Refund ලබාදීම සිදු නොකෙරේ. එහෙත් මෙම ප්‍රතිපත්තියේ සඳහන් විශේෂ අවස්ථා සහ නීතිමය අවශ්‍යතා අදාළ වේ.',
        ],
      },
      {
        id: 'refund-si-8',
        heading: '8. ගෙවීම් තහවුරු කිරීමේ ගැටලු',
        paragraphs: [
          'බැංකු තැන්පතු සහ LankaQR ගෙවීම් සඳහා වලංගු රිසිට්පත් හෝ ගනුදෙනු අංක ලබාදීම අවශ්‍ය විය හැකිය.',
          'ගෙවීම තහවුරු කිරීම ප්‍රමාද වුවහොත් අදාළ ගෙවීම් සාක්ෂි සමඟ අපගේ සහාය සේවාව අමතන්න.',
          'ගෙවීම තහවුරු කිරීමේ ප්‍රමාදයක් පමණක් Refund ලබාදීමට ස්වයංක්‍රීය හේතුවක් නොවේ.',
        ],
      },
      {
        id: 'refund-si-9',
        heading: '9. වංචා සහ අනවසර ගනුදෙනු',
        paragraphs: [
          'ඔබ විසින් අනුමත නොකළ ගෙවීමක් හෝ සැක සහිත ගනුදෙනුවක් හඳුනාගතහොත් වහාම අපට දැනුම් දෙන්න.',
          'අවශ්‍ය අවස්ථාවලදී අදාළ ගෙවීම් සාක්ෂි ඉල්ලා ගනුදෙනුව පිළිබඳ පරීක්ෂණයක් සිදුකළ හැකිය.',
        ],
      },
      {
        id: 'refund-si-10',
        heading: '10. සම්බන්ධ වීම',
        highlights: [
          { label: 'ආයතනය', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'ලිපිනය', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
      {
        id: 'refund-si-11',
        heading: '11. ප්‍රතිපත්තිය සංශෝධනය කිරීම',
        paragraphs: [
          'අවශ්‍ය අවස්ථාවලදී මෙම Refund සහ Cancellation Policy සංශෝධනය කර වෙබ් අඩවියේ පළ කිරීමට EPS Sri Lanka හට හැකියාව ඇත.',
        ],
      },
    ],
  },
  publisher_terms: {
    key: 'publisher_terms',
    path: '/publisher/terms',
    navLabel: 'Publisher නියමයන් සහ කොන්දේසි',
    brandTitle: 'EPS Sri Lanka (EPSSL) — Partner Program',
    title: 'CONTENT CREATOR & PUBLISHER නියමයන් සහ කොන්දේසි',
    effectiveDateLabel: 'බලාත්මක දිනය: 2026 දෙසැම්බර් 02',
    sections: [
      {
        id: 'pub-terms-si-1',
        heading: '1. වැඩසටහනේ අරමුණ සහ සුදුසුකම්',
        paragraphs: [
          'මෙම Content Creator & Publisher නියමයන් සහ කොන්දේසි EPS Sri Lanka (EPSSL) හවුල්කාර ප්‍රවර්ධන වැඩසටහන සඳහා සහභාගී වන සියලුම Creators සහ Publishers හට අදාළ වේ.',
          '/publisher/register හරහා අයදුම් කිරීමෙන් හෝ /publisher ඩෑෂ්බෝඩ් එක භාවිත කිරීමෙන් ඔබ මෙම නියමයන්ට එකඟ වේ.',
        ],
        bulletsAfter: 1,
        bullets: [
          'අයදුම්කරුවන් වයස අවුරුදු 18 හෝ ඊට වැඩි වලංගු ශ්‍රී ලාංකික ජාතික හැඳුනුම්පතක් (NIC) හිමි අය විය යුතුය.',
          'නිවැරදි නම, ක්‍රියාකාරී WhatsApp අංකය, ඊමේල් ලිපිනය සහ ඔබගේ සමාජ මාධ්‍ය නාලිකා විස්තර ලබාදිය යුතුය.',
          'අයදුම්පත් අනුමත කිරීම සහ Promo Code ලබාදීම EPS Sri Lanka පරිපාලනයේ අභිමතය පරිදි සිදුවේ.',
        ],
      },
      {
        id: 'pub-terms-si-2',
        heading: '2. Promo Code භාවිතය සහ ප්‍රවර්ධන නීති',
        paragraphs: [
          'අනුමත Content Creators හට අනන්‍ය (1-to-1) Promo Code එකක් සහ සෘජු Referral Link එකක් (?promo=CODE) හිමිවේ.',
        ],
        bulletsAfter: 0,
        bullets: [
          'Promo Code වලංගු වන්නේ Admin විසින් සකසා ඇති පැකේජ සහ කාලසීමාවන් සඳහා පමණි.',
          'EPS-TOPIK විභාග සමත් වීම හෝ කොරියානු වීසා සහතික කිරීම පිළිබඳ ව්‍යාජ පොරොන්දු ලබාදීම තහනම්ය.',
          'ව්‍යාජ ප්‍රචාර, Spam කිරීම හෝ තමාගේම මිලදී ගැනීම් සඳහා Promo Code අනිසි ලෙස භාවිත කිරීම සපුරා තහනම්ය.',
        ],
      },
      {
        id: 'pub-terms-si-3',
        heading: '3. කොමිස් මුදල්, PayHere 4% සහ Service & Transaction ගාස්තු ගණනය කිරීම',
        paragraphs: [
          'ඔබගේ Promo Code එක භාවිතයෙන් Admin අනුමත කළ හෝ PayHere හරහා ස්වයංක්‍රීයව සක්‍රිය වූ සැබෑ ගෙවීම් සඳහා පමණක් කොමිස් මුදල් හිමිවේ.',
        ],
        subsections: [
          {
            title: '3.1 බැංකු තැන්පතු සහ LankaQR ගෙවීම් (0% Gateway ගාස්තුව)',
            paragraphs: [
              'Bank Transfer සහ LankaQR ගෙවීම් සඳහා Gateway ගාස්තු (0%) අඩු නොවේ. වට්ටම සහ අදාළ Service & Transaction ගාස්තු අඩු කිරීමෙන් පසු ඉතිරි ශුද්ධ මුදලින් නියමිත කොමිස් ප්‍රතිශතය (සාමාන්‍යයෙන් 10%) ගණනය වේ.',
            ],
          },
          {
            title: '3.2 PayHere Online ගෙවීම් (4% ගාස්තුව අඩු වේ)',
            paragraphs: [
              'PayHere හරහා සිදුකරන කාඩ්පත් ගෙවීම්වලදී ගෙවූ මුදලින් 4% ක PayHere Gateway ගාස්තුව සහ අදාළ Service & Transaction ගාස්තු අඩු කර ඉතිරි ශුද්ධ මුදලින් ඔබගේ කොමිස් මුදල ගණනය කරනු ලැබේ.',
            ],
          },
          {
            title: '3.3 Service & Transaction Fees (Service: LKR 70.00 · Tx: LKR 35.00)',
            paragraphs: [
              'ශුද්ධ කොමිස් මුදල ගණනය කිරීමට පෙර සෑම ගනුදෙනුවක් සඳහාම Service & Transaction Fees ලෙස වර්තමානයේ Service: LKR 70.00 · Tx: LKR 35.00 (හෝ Admin විසින් ඔබගේ ගිණුමට නියම කර ඇති ගාස්තු ක්‍රමය) අදාළ වේ.',
              'වැදගත් දැනුම්දීම: මෙම Service Fee (සේවා ගාස්තුව) සහ Transaction / Tax Fee (ගනුදෙනු/බදු ගාස්තුව) කාලෙන් කාලෙට වෙනස් විය හැකිය. යාවත්කාලීන වන ගාස්තු ප්‍රමාණයන් ඔබගේ Publisher ඩෑෂ්බෝඩ් එකේ (/publisher) පෙන්වනු ලබන අතර ඉන්පසු සිදුවන ගනුදෙනු සඳහා බලාත්මක වේ.',
            ],
            note: 'වර්තමාන සම්මත ගාස්තු: Service: LKR 70.00 · Tx: LKR 35.00 (කාලෙන් කාලෙට වෙනස් විය හැකිය).',
          },
          {
            title: '3.4 ප්‍රතික්ෂේපිත හෝ අවලංගු ගෙවීම්',
            paragraphs: [
              'ප්‍රතික්ෂේප කළ, ව්‍යාජ හෝ ආපසු හැරවූ (Chargeback) ගෙවීම් සඳහා කොමිස් හිමි නොවන අතර එවැනි කොමිස් අවලංගු කිරීමට පරිපාලනයට අයිතිය ඇත.',
            ],
          },
        ],
      },
      {
        id: 'pub-terms-si-4',
        heading: '4. මුදල් ලබාගැනීම (Withdrawals) සහ Pay Sheets',
        paragraphs: [
          'Main Balance හි එකතු වන කොමිස් මුදල් /publisher ඩෑෂ්බෝඩ් එක හරහා ඔබගේ ලියාපදිංචි බැංකු ගිණුමට ලබාගැනීමට ඉල්ලීම් කළ හැකිය.',
        ],
        bulletsAfter: 0,
        bullets: [
          'ඉල්ලීම් Requested -> Accepted -> Checking -> Pending Bank Transfer -> Completed යන අදියර ඔස්සේ සැකසේ.',
          'නිවැරදි බැංකු විස්තර ලබාදීම ඔබගේ වගකීමක් වන අතර වැරදි ගිණුම් තොරතුරු නිසා සිදුවන ප්‍රමාදයන් සඳහා EPS Sri Lanka වගකියනු නොලැබේ.',
          'සෑම Withdrawal ගනුදෙනුවක් සඳහාම නිල PDF Pay Sheet එකක් ඩවුන්ලෝඩ් කළ හැකිය.',
        ],
      },
      {
        id: 'pub-terms-si-5',
        heading: '5. ගිණුම් අත්හිටුවීම සහ අවසන් කිරීම',
        paragraphs: [
          'නියමයන් උල්ලංඝනය කිරීම, වංචනික ක්‍රියා හෝ ශිෂ්‍ය දත්ත අනිසි භාවිතය අනාවරණය වුවහොත් Promo Code සහ Publisher ගිණුම අත්හිටුවීමට අපට අයිතිය ඇත.',
        ],
      },
      {
        id: 'pub-terms-si-6',
        heading: '6. සහාය සහ සම්බන්ධ වීම',
        paragraphs: ['/publisher තුළ ඇති Live Chat මඟින් හෝ පහත නිල මාර්ග හරහා අප හා සම්බන්ධ වන්න.'],
        highlights: [
          { label: 'ආයතනය', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'ලිපිනය', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  publisher_privacy: {
    key: 'publisher_privacy',
    path: '/publisher/privacy',
    navLabel: 'Publisher පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
    brandTitle: 'EPS Sri Lanka (EPSSL) — Partner Program',
    title: 'CONTENT CREATOR & PUBLISHER පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
    effectiveDateLabel: 'බලාත්මක දිනය: 2026 දෙසැම්බර් 02',
    sections: [
      {
        id: 'pub-privacy-si-1',
        heading: '1. හැඳින්වීම සහ කැපවීම',
        paragraphs: [
          'මෙම ප්‍රතිපත්තිය Content Creators සහ Publishers විසින් ලබාදෙන පෞද්ගලික, හැඳුනුම්පත් සහ බැංකු තොරතුරු EPS Sri Lanka (EPSSL) විසින් ආරක්ෂා කරන සහ භාවිතා කරන ආකාරය පැහැදිලි කරයි.',
        ],
      },
      {
        id: 'pub-privacy-si-2',
        heading: '2. රැස් කරන තොරතුරු',
        bullets: [
          'සම්පූර්ණ නම, උපන් දිනය සහ ජාතික හැඳුනුම්පත් අංකය (NIC - අනන්‍යතාව තහවුරු කිරීම සහ පිවිසුම් මුරපදය සඳහා).',
          'WhatsApp අංකය සහ ඊමේල් ලිපිනය (Login Username සහ නිල දැනුම්දීම් සඳහා).',
          'සමාජ මාධ්‍ය නාලිකා ලින්ක් සහ ප්‍රවර්ධන සටහන්.',
          'කොමිස් මුදල් බැර කිරීම සඳහා බැංකුවේ නම, ශාඛාව, ගිණුම් හිමියාගේ නම සහ ගිණුම් අංකය.',
          'Partner Live Chat හරහා හුවමාරු වන පණිවිඩ සහ ඇමුණුම්.',
        ],
      },
      {
        id: 'pub-privacy-si-3',
        heading: '3. තොරතුරු භාවිතා කරන ආකාරය',
        orderedItems: [
          'Content Creator අයදුම්පත් පරීක්ෂා කර අනුමත කිරීම සඳහා.',
          '/publisher ඩෑෂ්බෝඩ් එක සඳහා පැය 72ක ආරක්ෂිත පිවිසුම් සැසි පවත්වාගැනීමට.',
          'Promo Code වට්ටම් සහ කොමිස් මුදල් නිවැරදිව ගණනය කිරීමට.',
          'බැංකු මුදල් හුවමාරු සිදුකිරීමට සහ නිල PDF Pay Sheets නිකුත් කිරීමට.',
          'WhatsApp, Notifications සහ Live Chat හරහා සහාය ලබාදීමට.',
        ],
      },
      {
        id: 'pub-privacy-si-4',
        heading: '4. ශිෂ්‍ය දත්ත රහස්‍යතාව',
        paragraphs: [
          'සිසුන්ගේ පෞද්ගලිකත්වය සුරැකීම සඳහා Publisher ඩෑෂ්බෝඩ් එකෙහි පෙන්වන්නේ ශිෂ්‍යයාගේ නම, පැකේජය, ගෙවීම් ක්‍රමය සහ කොමිස් මුදල පමණි.',
          'සිසුන්ගේ NIC, දුරකථන අංක හෝ ඊමේල් ලිපින කිසිවිටෙකත් Publishers හට නිරාවරණය නොකෙරේ.',
        ],
      },
      {
        id: 'pub-privacy-si-5',
        heading: '5. දත්ත ආරක්ෂාව සහ සුරැකීම',
        paragraphs: [
          'NIC මුරපද සහ සැසි Token ගුප්තකේතන (Encryption / Hashing) ක්‍රම මඟින් අපගේ ආරක්ෂිත වලාකුළු දත්ත ගබඩා පද්ධතිය තුළ ආරක්ෂිතව ගබඩා කෙරේ.',
          'ඔබගේ පහසුව සඳහා පිවිසුම් සැසිය පැය 72ක් දක්වා ආරක්ෂිතව රඳවා තබා ගන්නා අතර Sign Out වූ විගස සම්පූර්ණයෙන්ම ඉවත් වේ.',
        ],
      },
      {
        id: 'pub-privacy-si-6',
        heading: '6. විමසීම් සහ දත්ත යාවත්කාලීන කිරීම',
        paragraphs: ['ඔබගේ බැංකු හෝ සම්බන්ධතා තොරතුරු සංශෝධනය කිරීමට Live Chat හෝ ඊමේල් මඟින් අප අමතන්න.'],
        highlights: [
          { label: 'ආයතනය', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'ලිපිනය', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
          { label: 'Website', value: 'https://eps-sri-lanka.pages.dev/' },
        ],
      },
    ],
  },
  lecturer_terms: {
    key: 'lecturer_terms',
    path: '/lecturer/terms',
    navLabel: 'Lecturer Terms & Conditions',
    brandTitle: 'EPS Sri Lanka (EPSSL) — කථිකාචාර්ය වැඩසටහන',
    title: 'කථිකාචාර්ය (LECTURER) නියමයන් සහ කොන්දේසි',
    effectiveDateLabel: 'බලාත්මක දිනය: 2026 දෙසැම්බර් 17',
    sections: [
      {
        id: 'lec-terms-si-1',
        heading: '1. සුදුසුකම්, ලියාපදිංචිය සහ නෛතික එකඟතාවය',
        paragraphs: [
          'මෙම නියමයන් සහ කොන්දේසි EPS Sri Lanka (EPSSL) වෙබ් අඩවිය හරහා EPS-TOPIK කොරියානු භාෂා වීඩියෝ පාඨමාලා ඉගැන්වීමට සහ ප්‍රකාශයට පත් කිරීමට සම්බන්ධ වන සියලුම ගුරුවරුන් / කථිකාචාර්යවරුන් සඳහා බලපාන නීත්‍යානුකූල එකඟතාවයකි.',
          '/lecturer/register හරහා ලියාපදිංචි වීමෙන් හෝ ඔබගේ Lecturer Portal ගිණුම භාවිතා කිරීමෙන් ඔබ මෙම සියලු නීති, කොමිස් ක්‍රමවේද සහ ප්‍රතිපත්තිවලට පූර්ණ එකඟතාවය පළ කරනු ලැබේ.',
        ],
        bullets: [
          'අයදුම්කරුවන් වයස අවුරුදු 18ට වැඩි, කොරියානු භාෂාව හා EPS-TOPIK විෂය නිර්දේශය පිළිබඳ පිළිගත් දැනුම හා ඉගැන්වීමේ හැකියාව ඇති අය විය යුතුය.',
          'ලියාපදිංචි කරන සියලුම ගුරු අයදුම්පත් පරිපාලක (Admin) පරීක්ෂාවෙන් අනුමත වන තෙක් Pending Review තත්ත්වයේ පවතී.',
        ],
      },
      {
        id: 'lec-terms-si-2',
        heading: '2. EPS Sri Lanka වෙතින් ලෙක්චර්වරුන්ට ලැබෙන දේවල් (වරප්‍රසාද හා පහසුකම්)',
        paragraphs: [
          'අනුමත ගුරුවරුන් හට මූලික පිරිවැයකින් (Upfront Fee) තොරව දිවයින පුරා සිසුන් වෙත ළඟා වීමට පහත සියලුම ඩිජිටල් පහසුකම් හිමිවේ:',
        ],
        bullets: [
          'ඉහළ ආදායම් කොමිස් ප්‍රතිශතය: සෑම සත්‍යාපිත අලෙවියකින්ම ගිවිසගත් කොමිස් ප්‍රතිශතය (සාමාන්‍යයෙන් 70% හෝ Admin අනුමත විශේෂ ප්‍රතිශතය) සෘජුවම ඔබගේ ගිණුමට බැර වේ.',
          'නම්‍යශීලී අලෙවි ක්‍රම: සම්පූර්ණ පාඨමාලා (Full Course), ඒකක/පරිච්ඡේද (Modules), තනි පාඩම් (Single Lessons) හෝ වාර්ෂික පැකේජ (Year Packs) ලෙස මිල හා වලංගු කාලසීමා (දින/මාස/වසර/Life Time) තීරණය කර විකිණීමේ හැකියාව.',
          'බහු-මාර්ග ගෙවීම් එකතු කිරීම: PayHere (Card / eZ Cash / Genie), Bank Transfer (Slip Upload) සහ LankaQR හරහා සිසුන්ට මුදල් ගෙවීමේ පහසුකම සහ Admin විසින් Payment Signature / ස්ලිප්පත තහවුරු කළ වහාම ආරක්ෂිතව වීඩියෝ විවෘත වීම.',
          'ස්වයංක්‍රීය කාලසීමා පාලනය (Auto-Expiry Lock): මිලදී ගත් දිනයේ සිට සජීවී කවුන්ට්ඩවුන් එකක් ක්‍රියාත්මක වන අතර වලංගු කාලය අවසන් වූ පසු වීඩියෝ ස්වයංක්‍රීයව ලොක් වී නැවත ගෙවා ලබාගැනීමේ ක්‍රමය ක්‍රියාත්මක වේ.',
          'විශේෂ Lecturer Dashboard එක: සිසුන් ලියාපදිංචි සංඛ්‍යාව, Pending සහ Main Balance, මාසික ආදායම සහ බැංකු Withdrawal පියවර සජීවීව නිරීක්ෂණය කිරීමේ පහසුකම.',
          'වෙබ් අඩවිය පුරා ප්‍රචාරණය: EPS Sri Lanka මුල් පිටුව, වීඩියෝ පාඨමාලා පිටුව සහ ශිෂ්‍ය Dashboard තුළ ඔබගේ ප්‍රොෆයිලය හා පාඨමාලා ප්‍රදර්ශනය වීම.',
        ],
      },
      {
        id: 'lec-terms-si-3',
        heading: '3. ලෙක්චර්වරයාගෙන් අපේක්ෂා කරන දේවල් සහ වගකීම්',
        paragraphs: [
          'සිසුන්ගේ විශ්වාසය හා අධ්‍යාපනික ගුණාත්මකභාවය රැක ගැනීම සඳහා ගුරුවරුන් පහත තොරතුරු හා සේවාවන් නිවැරදිව ලබා දිය යුතුය:',
        ],
        bullets: [
          'නිවැරදි අනන්‍යතා විස්තර: සම්පූර්ණ නම, වලංගු NIC අංකය, WhatsApp අංකය, Email ලිපිනය, සුදුසුකම්, කෙටි හැඳින්වීම (Bio) සහ පැහැදිලි ඡායාරූපයක් (Profile Photo).',
          'සත්‍යාපිත බැංකු ගිණුම් තොරතුරු: ආදායම් මුදල් බැර කිරීම සඳහා ඔබගේ නමින් පවතින වලංගු ශ්‍රී ලංකා බැංකු ගිණුම් විස්තර.',
          'මුල් ගුණාත්මක වීඩියෝ පාඩම්: පැහැදිලි හඬ සහ දර්ශන සහිත EPS-TOPIK විෂය නිර්දේශයට අනුකූල ඔබගේම වීඩියෝ පාඩම් (Unlisted YouTube / Secure Stream Links) සහ නිවැරදි පාඩම් විස්තර.',
          'අඛණ්ඩ සේවාව: සිසුන් මිලදී ගත් වලංගු කාලසීමාව අවසන් වන තෙක් අදාළ වීඩියෝ සක්‍රියව තබා ගැනීම.',
        ],
      },
      {
        id: 'lec-terms-si-4',
        heading: '4. බුද්ධිමය දේපළ අයිතිය (Intellectual Property Rights)',
        paragraphs: [
          'ඔබ විසින් නිර්මාණය කරන සියලුම වීඩියෝ පාඩම්, PDF සටහන් සහ ඉගැන්වීම් ද්‍රව්‍යවල 100% හිමිකාරීත්වය සහ ප්‍රකාශන අයිතිය (Copyright) සදාකාලිකවම ඔබ සතු වේ.',
        ],
        bullets: [
          'වේදිකා බලපත්‍රය: පාඨමාලා ප්‍රකාශයට පත් කිරීමෙන්, මුදල් ගෙවූ අනුමත සිසුන්ට පමණක් වීඩියෝ ප්‍රදර්ශනය කිරීමට සහ පාඨමාලා කාඩ්පත් ප්‍රචාරණය කිරීමට EPS Sri Lanka වෙත සීමිත අවසරයක් ලබා දෙනු ලැබේ.',
          'වෙනත් ගුරුවරුන්ගේ හෝ තෙවන පාර්ශවයක ප්‍රකාශන හිමිකම් උල්ලංඝනය වන වීඩියෝ හෝ පොත්පත් ඇතුළත් කිරීම සම්පූර්ණයෙන්ම තහනම්ය.',
        ],
      },
      {
        id: 'lec-terms-si-5',
        heading: '5. වෙබ් අඩවියේ නීති රීති සහ තහනම් ක්‍රියා',
        bullets: [
          'වෙබ් අඩවිය මඟහැර පෞද්ගලික ගෙවීම් ලබා ගැනීම: වීඩියෝ පාඩම් හෝ විස්තර තුළ ඔබගේ පෞද්ගලික බැංකු ගිණුම් හෝ QR කේත දක්වා වෙබ් අඩවියෙන් පිටත සිසුන්ගෙන් සෘජු මුදල් අය කිරීම සම්පූර්ණයෙන්ම තහනම් වේ.',
          'ව්‍යාජ පොරොන්දු: කොරියානු රැකියා, වීසා හෝ HRD Korea/SLBFE නිල අනුමැතීන් පිළිබඳ ව්‍යාජ සහතික හෝ නොමඟ යවන සුළු ප්‍රචාරණ සිදු නොකළ යුතුය.',
          'මුදල් ගෙවූ සිසුන්ගේ වලංගු කාලය අවසන් වීමට පෙර පාඨමාලා හෝ වීඩියෝ පූර්ව දැනුම්දීමකින් තොරව ඉවත් කිරීම නොකළ යුතුය.',
        ],
      },
      {
        id: 'lec-terms-si-6',
        heading: '6. කොමිස් ගණනය, ගේට්වේ ගාස්තු, Refund සහ බැංකු ගෙවීම්',
        orderedItems: [
          'PayHere ගේට්වේ ගාස්තු: කාඩ්පත් / ඔන්ලයින් ගෙවීම් සඳහා සම්මත PayHere ගේට්වේ ගාස්තුව (සාමාන්‍යයෙන් 4%) අඩු කිරීමෙන් පසු ඔබගේ කොමිස් ප්‍රතිශතය ගණනය කෙරේ.',
          'Admin අනුමැතිය: සිසුවෙකු ගෙවීමක් සිදු කළ පසු Admin විසින් PayHere Payment Signature එක ඇක්සෙප්ට් කළ හෝ බැංකු ස්ලිප්පත අනුමත කළ පසුව පමණක් අදාළ කොමිස් මුදල Main Balance එකට බැර වේ.',
          'බැංකු මුදල් ආපසු ගැනීම (Withdrawal): අදාළ වේදිකා සේවා ගාස්තු හා බදු ගාස්තු ප්‍රමාණය පැහැදිලිව පෙන්වා ශුද්ධ මුදල (Net Payout) ඔබගේ ලියාපදිංචි බැංකු ගිණුමට යොමු කෙරේ.',
          'වංචනික ගනුදෙනු හෝ වීඩියෝ නොමැති වීම මත සිදු කරන Refund වලදී ඊට අදාළ කොමිස් මුදල ගිණුමෙන් අඩු කරනු ලැබේ.',
        ],
      },
      {
        id: 'lec-terms-si-7',
        heading: '7. ගිණුම අත්හිටුවීම, අවසන් කිරීම සහ සම්බන්ධතා විස්තර',
        paragraphs: [
          'ඉහත නීති, ප්‍රකාශන අයිතීන් හෝ ශිෂ්‍ය විශ්වාසය කඩ කරන ඕනෑම කථිකාචාර්ය ගිණුමක් හෝ පාඨමාලාවක් තාවකාලිකව අත්හිටුවීමට හෝ ස්ථිරවම අවසන් කිරීමට EPS Sri Lanka වෙත පූර්ණ අයිතිය ඇත.',
        ],
        highlights: [
          { label: 'ආයතනය', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'ලිපිනය', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
        ],
      },
    ],
  },
  lecturer_privacy: {
    key: 'lecturer_privacy',
    path: '/lecturer/privacy',
    navLabel: 'Lecturer Privacy Policy',
    brandTitle: 'EPS Sri Lanka (EPSSL) — කථිකාචාර්ය වැඩසටහන',
    title: 'කථිකාචාර්ය (LECTURER) පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
    effectiveDateLabel: 'බලාත්මක දිනය: 2026 දෙසැම්බර් 17',
    sections: [
      {
        id: 'lec-privacy-si-1',
        heading: '1. දත්ත ආරක්ෂණ ප්‍රතිඥාව',
        paragraphs: [
          'EPS Sri Lanka (EPSSL) වෙත සම්බන්ධ වන සෑම කථිකාචාර්යවරයෙකුගේම පෞද්ගලික තොරතුරු, අනන්‍යතා වාර්තා, බැංකු විස්තර සහ අධ්‍යාපනික නිර්මාණවල රහස්‍යභාවය උපරිමයෙන් ආරක්ෂා කිරීම අපගේ ප්‍රමුඛ වගකීමයි.',
          'ඔබගෙන් රැස් කරන දත්ත මොනවාද, ඒ වෙනුවෙන් ඔබට ලැබෙන ආරක්ෂණ හා පහසුකම් මොනවාද සහ එම දත්ත ආරක්ෂා කරන තාක්ෂණික ක්‍රමවේද පිළිබඳව මෙහි සවිස්තරව දැක්වේ.',
        ],
      },
      {
        id: 'lec-privacy-si-2',
        heading: '2. ලෙක්චර්වරයාගෙන් ලබා ගන්නා දත්ත (Information Collected)',
        bullets: [
          'අනන්‍යතා හා අධ්‍යාපනික තොරතුරු: සම්පූර්ණ නම, ජාතික හැඳුනුම්පත් අංකය (NIC), උගන්වන විෂය හා කණ්ඩායම් වර්ෂය, අධ්‍යාපන සුදුසුකම් සහ කෙටි හැඳින්වීම (Bio).',
          'සම්බන්ධතා හා පිවිසුම් දත්ත: WhatsApp අංකය, ඊමේල් ලිපිනය සහ ආරක්ෂිත කේතනය කළ මුරපද (Encrypted Credentials).',
          'ප්‍රොෆයිල් ඡායාරූප සහ කවර: ලියාපදිංචියේදී ලබාදෙන ඡායාරූප, කවර බැනර් සහ පාඨමාලා තම්නේල්.',
          'බැංකු හා මූල්‍ය තොරතුරු: මුදල් බැර කිරීම සඳහා බැංකුවේ නම, ශාඛාව, ගිණුම් හිමියාගේ නම, ගිණුම් අංකය, කොමිස් ප්‍රතිශතය සහ Withdrawal රිසිට්පත්.',
          'පාඨමාලා සහ පද්ධති දත්ත: වීඩියෝ පාඩම් සබැඳි, මිලදී ගැනීම් වාර්තා සහ ආරක්ෂක පරීක්ෂණ වාර්තා.',
        ],
      },
      {
        id: 'lec-privacy-si-3',
        heading: '3. ප්‍රසිද්ධව පෙන්වන තොරතුරු vs. රහසිගත දත්ත ආරක්ෂාව',
        paragraphs: [
          'ඔබගේ පෞද්ගලිකත්වය ආරක්ෂා කරමින් ඔබට සිසුන් අතර ප්‍රචාරණය ලැබෙන සේ ප්‍රසිද්ධ හා රහසිගත දත්ත සම්පූර්ණයෙන්ම වෙන් කර ඇත:',
        ],
        bullets: [
          'ප්‍රසිද්ධව ප්‍රදර්ශනය වන දේවල්: අනුමත ගුරු නාමය, ප්‍රොෆයිල් ඡායාරූපය, කවර පින්තූරය, සුදුසුකම්, විෂය හැඳින්වීම සහ ප්‍රකාශිත පාඨමාලා විස්තර.',
          'සදාකාලිකව රහසිගත දත්ත (කිසිවිටෙක ප්‍රසිද්ධ නොවේ): NIC අංකය, පෞද්ගලික ඊමේල්, WhatsApp අංකය, මුරපද, බැංකු ගිණුම් අංක සහ ඔබගේ මූල්‍ය ශේෂයන් (Balances) බැලිය හැක්කේ ඔබට සහ බලයලත් Admin පරිපාලකට පමණි.',
        ],
      },
      {
        id: 'lec-privacy-si-4',
        heading: '4. ලෙක්චර්ගේ දත්ත සහ වීඩියෝ ආරක්ෂා කරන තාක්ෂණික ක්‍රමවේද',
        orderedItems: [
          'සෘජු ඩේටාබේස් ප්‍රවේශය අවහිර කිරීම: සිසුන්ට, බාහිර අමුත්තන්ට හෝ වෙනත් ගුරුවරුන්ට කිසිවිටෙක ඩේටාබේස් වගු වෙත සෘජු ප්‍රවේශයක් නැත. සියලු දත්ත ගමන් කරන්නේ ආරක්ෂිත සේවාදායක API (Authenticated Server-Side Gateway) හරහා පමණි.',
          'ගෙවන ලද වීඩියෝ ආරක්ෂාව: වලංගු කාලසීමාව තුළ සිටින අනුමත සිසුන්ට හැර අනවසර අයට ඔබගේ Unlisted වීඩියෝ සබැඳි හෝ අන්තර්ගතය විවෘත නොවේ.',
          'මූල්‍ය වාර්තා වෙන් කිරීම: එක් ගුරුවරයෙකුගේ අලෙවි හෝ බැංකු තොරතුරු වෙනත් කිසිදු ගුරුවරයෙකුට හෝ සිසුවෙකුට දැකගත නොහැක.',
        ],
      },
      {
        id: 'lec-privacy-si-5',
        heading: '5. තෙවන පාර්ශවයන්ට දත්ත ලබා නොදීම',
        paragraphs: [
          'EPS Sri Lanka විසින් ගුරුවරුන්ගේ පෞද්ගලික තොරතුරු, දුරකථන අංක හෝ මූල්‍ය වාර්තා කිසිදු බාහිර වෙළඳ ආයතනයකට විකිණීම, කුලියට දීම හෝ බෙදාහැරීම සිදු නොකරයි. PayHere වැනි නියාමනය කළ ගෙවීම් සේවා හෝ නීතිමය අවශ්‍යතා සඳහා පමණක් අවම අවශ්‍ය දත්ත භාවිතා කෙරේ.',
        ],
      },
      {
        id: 'lec-privacy-si-6',
        heading: '6. දත්ත යාවත්කාලීන කිරීමේ අයිතිය සහ සම්බන්ධතා',
        paragraphs: [
          'ඔබගේ බැංකු විස්තර, සුදුසුකම්, ප්‍රොෆයිල් තොරතුරු වෙනස් කිරීමට හෝ ගිණුම අක්‍රිය කිරීමට ඕනෑම අවස්ථාවක Admin සහාය ලබා ගත හැක.',
        ],
        highlights: [
          { label: 'ආයතනය', value: 'EPS Sri Lanka (EPSSL)' },
          { label: 'ලිපිනය', value: 'No. 183/E, Wevellagara Road, Bollatha, Ganemulla, Sri Lanka.' },
          { label: 'WhatsApp', value: '0719591100 (WhatsApp only)' },
          { label: 'Email', value: 'epssrilanka.help@gmail.com' },
        ],
      },
    ],
  },
};

export type LegalPoliciesMap = Record<
  LegalPolicyKey,
  {
    en: LegalPolicyDocument;
    si: LegalPolicyDocument;
    updatedAt?: string;
  }
>;

export const ALL_LEGAL_POLICY_KEYS: LegalPolicyKey[] = [
  'terms',
  'privacy',
  'refund',
  'publisher_terms',
  'publisher_privacy',
  'lecturer_terms',
  'lecturer_privacy',
];

export function getLegalPolicyPath(key: LegalPolicyKey): string {
  switch (key) {
    case 'publisher_terms':
      return '/publisher/terms';
    case 'publisher_privacy':
      return '/publisher/privacy';
    case 'lecturer_terms':
      return '/lecturer/terms';
    case 'lecturer_privacy':
      return '/lecturer/privacy';
    default:
      return `/${key}`;
  }
}

export function createDefaultLegalPolicies(): LegalPoliciesMap {
  return {
    terms: {
      en: JSON.parse(JSON.stringify(ENGLISH_DOCUMENTS.terms)),
      si: JSON.parse(JSON.stringify(SINHALA_DOCUMENTS.terms)),
    },
    privacy: {
      en: JSON.parse(JSON.stringify(ENGLISH_DOCUMENTS.privacy)),
      si: JSON.parse(JSON.stringify(SINHALA_DOCUMENTS.privacy)),
    },
    refund: {
      en: JSON.parse(JSON.stringify(ENGLISH_DOCUMENTS.refund)),
      si: JSON.parse(JSON.stringify(SINHALA_DOCUMENTS.refund)),
    },
    publisher_terms: {
      en: JSON.parse(JSON.stringify(ENGLISH_DOCUMENTS.publisher_terms)),
      si: JSON.parse(JSON.stringify(SINHALA_DOCUMENTS.publisher_terms)),
    },
    publisher_privacy: {
      en: JSON.parse(JSON.stringify(ENGLISH_DOCUMENTS.publisher_privacy)),
      si: JSON.parse(JSON.stringify(SINHALA_DOCUMENTS.publisher_privacy)),
    },
    lecturer_terms: {
      en: JSON.parse(JSON.stringify(ENGLISH_DOCUMENTS.lecturer_terms)),
      si: JSON.parse(JSON.stringify(SINHALA_DOCUMENTS.lecturer_terms)),
    },
    lecturer_privacy: {
      en: JSON.parse(JSON.stringify(ENGLISH_DOCUMENTS.lecturer_privacy)),
      si: JSON.parse(JSON.stringify(SINHALA_DOCUMENTS.lecturer_privacy)),
    },
  };
}

export function ensurePublisherTermsFeeNotice(
  doc: LegalPolicyDocument,
  lang: LegalLanguage
): LegalPolicyDocument {
  const sections = doc.sections || [];
  const alreadyHasFeeClause = sections.some((sec) => {
    const textBlob = [
      sec.heading || '',
      ...(sec.paragraphs || []),
      ...(sec.subsections || []).flatMap((sub) => [
        sub.title || '',
        ...(sub.paragraphs || []),
        sub.note || '',
      ]),
    ].join(' ');
    return /Service\s*&\s*Transaction|Service:\s*LKR/i.test(textBlob);
  });

  if (alreadyHasFeeClause) return doc;

  const defaultDoc = lang === 'si' ? SINHALA_DOCUMENTS.publisher_terms : ENGLISH_DOCUMENTS.publisher_terms;
  const defaultSec3 = defaultDoc.sections[2];
  const defaultFeeSub = defaultSec3?.subsections?.[2];
  if (!defaultFeeSub) return doc;

  const targetSecIdx = sections.findIndex(
    (s) => s.id === 'pub-terms-en-3' || s.id === 'pub-terms-si-3' || /^3\./.test(s.heading || '')
  );

  if (targetSecIdx === -1) {
    return {
      ...doc,
      sections: [...sections, defaultSec3],
    };
  }

  return {
    ...doc,
    sections: sections.map((sec, idx) => {
      if (idx !== targetSecIdx) return sec;
      const existingSubs = [...(sec.subsections || [])];
      const updatedSubs = existingSubs.map((sub) =>
        sub.title.startsWith('3.3 ') ? { ...sub, title: sub.title.replace(/^3\.3\s+/, '3.4 ') } : sub
      );
      const insertAt = Math.min(2, updatedSubs.length);
      updatedSubs.splice(insertAt, 0, JSON.parse(JSON.stringify(defaultFeeSub)));
      return {
        ...sec,
        subsections: updatedSubs,
      };
    }),
  };
}

export function getLegalPolicyDocument(
  key: LegalPolicyKey,
  lang: LegalLanguage,
  source?: LegalPoliciesMap
): LegalPolicyDocument {
  const raw =
    source && source[key] && source[key][lang]
      ? source[key][lang]
      : lang === 'si'
      ? SINHALA_DOCUMENTS[key]
      : ENGLISH_DOCUMENTS[key];
  if (key === 'publisher_terms') {
    return ensurePublisherTermsFeeNotice(raw, lang);
  }
  return raw;
}

export const LEGAL_POLICY_LINKS: Array<{
  key: 'terms' | 'privacy' | 'refund';
  path: '/terms' | '/privacy' | '/refund';
  labelEn: string;
  labelSi: string;
}> = [
  {
    key: 'terms',
    path: '/terms',
    labelEn: 'Terms & Conditions',
    labelSi: 'භාවිත නියමයන් සහ කොන්දේසි',
  },
  {
    key: 'privacy',
    path: '/privacy',
    labelEn: 'Privacy Policy',
    labelSi: 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
  },
  {
    key: 'refund',
    path: '/refund',
    labelEn: 'Refund & Cancellation Policy',
    labelSi: 'මුදල් ආපසු ලබාදීමේ සහ අවලංගු කිරීමේ ප්‍රතිපත්තිය',
  },
];

export const PUBLISHER_LEGAL_POLICY_LINKS: Array<{
  key: 'publisher_terms' | 'publisher_privacy';
  path: '/publisher/terms' | '/publisher/privacy';
  labelEn: string;
  labelSi: string;
}> = [
  {
    key: 'publisher_terms',
    path: '/publisher/terms',
    labelEn: 'Publisher Terms & Conditions',
    labelSi: 'Publisher නියමයන් සහ කොන්දේසි',
  },
  {
    key: 'publisher_privacy',
    path: '/publisher/privacy',
    labelEn: 'Publisher Privacy Policy',
    labelSi: 'Publisher පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
  },
];

export const LECTURER_LEGAL_POLICY_LINKS: Array<{
  key: 'lecturer_terms' | 'lecturer_privacy';
  path: '/lecturer/terms' | '/lecturer/privacy';
  labelEn: string;
  labelSi: string;
}> = [
  {
    key: 'lecturer_terms',
    path: '/lecturer/terms',
    labelEn: 'Lecturer Terms & Conditions',
    labelSi: 'Lecturer නියමයන් සහ කොන්දේසි',
  },
  {
    key: 'lecturer_privacy',
    path: '/lecturer/privacy',
    labelEn: 'Lecturer Privacy Policy',
    labelSi: 'Lecturer පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
  },
];

export const ALL_LEGAL_POLICY_LINKS: Array<{
  key: LegalPolicyKey;
  path: string;
  labelEn: string;
  labelSi: string;
}> = [...LEGAL_POLICY_LINKS, ...PUBLISHER_LEGAL_POLICY_LINKS, ...LECTURER_LEGAL_POLICY_LINKS];
