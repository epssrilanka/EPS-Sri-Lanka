export const PUBLISHER_PROPOSAL_PDF_FILENAME = 'EPS_Sri_Lanka_Creator_Partner_Proposal.pdf';
export const PUBLISHER_PROPOSAL_PDF_PATH = `/assets/${PUBLISHER_PROPOSAL_PDF_FILENAME}`;
export const PUBLISHER_PROPOSAL_PDF_URL = `https://epssrilanka.lk/assets/${PUBLISHER_PROPOSAL_PDF_FILENAME}`;
export const PUBLISHER_REGISTER_URL = 'https://epssrilanka.lk/publisher/register';
export const DEFAULT_EMAIL_REPLY_TO = 'reply@epssrilanka.lk';
export const SUPPORT_EMAIL_ADDRESS = 'support@epssrilanka.lk';

export const PUBLISHER_OUTREACH_EMAIL_SUBJECT =
  'Partnership Invitation: Earn 10% Commission with EPS Sri Lanka! | EPS Sri Lanka හවුල්කාරීත්ව ආරාධනාව';

export function buildPublisherOutreachEmailBody(opts?: {
  creatorName?: string;
  platform?: string;
}): string {
  const creatorLabel = opts?.creatorName?.trim() || '[Content Creator Name / Page Name]';
  const platformLabel = opts?.platform?.trim() || '[YouTube / Facebook / TikTok]';

  return `Dear ${creatorLabel},

Greetings from EPS Sri Lanka!

We have been following your great work on ${platformLabel}, and we are excited to invite you to join the EPS Sri Lanka Publisher Partner Program — an opportunity to turn your audience reach into a rewarding income stream while supporting Sri Lankan students preparing for the Korean EPS-TOPIK examination.

Why Partner with EPS Sri Lanka?

EPS Sri Lanka is a dedicated online learning platform featuring 2,000+ practice questions, 100+ UBT online mock exams, a Korean–Sinhala online dictionary, textbook resources, and 60-lesson video courses.

As an official Publisher Partner, you will enjoy:

- 10% Commission on Every Sale: Earn a 10% commission on the net amount whenever a student purchases a Silver, Gold, Premium, or 60-Lesson Video package using your Promo Code.
- Unique Promo Code & 10% Student Discount: Receive your own 1-to-1 unique Promo Code and direct Share Link that gives your followers a real 10% discount on packages.
- Live Earnings Dashboard: Track your daily, weekly, monthly, and yearly enrollments and earnings in real time via the /publisher portal.
- Direct Bank Payouts & Pay Sheet PDFs: Withdraw your Main Balance directly to your Sri Lankan bank account anytime and download official Pay Sheet PDFs.
- Transparent Calculations: Zero (0%) gateway fees are deducted on Bank Transfer or LankaQR payments (4% applies only to PayHere card payments; standard service/tx fees apply as per terms).
- Fast Admin Approval & WhatsApp Support: Once approved, your Promo Code and login details are sent straight to your WhatsApp.

Partnership Proposal PDF (Full Details & Sample Dashboard):
${PUBLISHER_PROPOSAL_PDF_URL}
(The official proposal PDF is also attached to this email for your convenience.)

How to Get Started

1. Visit our Publisher Registration page: ${PUBLISHER_REGISTER_URL}
2. Submit your details and bank account information.
3. Receive your unique Promo Code & login credentials via WhatsApp after Admin verification.
4. Start sharing your link and earning from every eligible enrollment!

We would be delighted to welcome you to our growing partner network. If you have any questions, please reply to ${DEFAULT_EMAIL_REPLY_TO} (or contact ${SUPPORT_EMAIL_ADDRESS}) or reach out via our Partner Live Chat on the website.

Let's grow together while helping Sri Lankan students achieve their Korean dream!

Best Regards,

EPS Sri Lanka Team
Your Korean Dream, Our Support
Website: https://epssrilanka.lk/
Publisher Registration: ${PUBLISHER_REGISTER_URL}
Proposal PDF: ${PUBLISHER_PROPOSAL_PDF_URL}
Reply-To: ${DEFAULT_EMAIL_REPLY_TO}`;
}

export function buildPublisherOutreachWhatsAppMessage(opts?: {
  creatorName?: string;
}): string {
  const creatorLabel = opts?.creatorName?.trim() || '[නම / Page එකේ නම]';

  return `ආයුබෝවන් ${creatorLabel}! 👋

EPS Sri Lanka වෙතින් ඔබට විශේෂ හවුල්කාරීත්ව (Publisher Partner) ආරාධනාවක්!

ඔබගේ YouTube, Facebook, TikTok හෝ අධ්‍යාපනික සමාජ මාධ්‍ය ගිණුම් හරහා කොරියානු EPS-TOPIK විභාගයට සූදානම් වන ශ්‍රී ලාංකික සිසුන්ට උදව් කරන ගමන්, ඔබටත් අමතර ආදායමක් උපයා ගැනීමට දැන් අවස්ථාව තිබෙනවා.

✨ ඔබට ලැබෙන ප්‍රතිලාභ:
✅ 10% කොමිස් මුදලක්: ඔබගේ Promo Code එක හරහා සිසුන් Silver, Gold, Premium හෝ 60-Lesson Video පැකේජයක් මිලදී ගන්නා සෑම අවස්ථාවකම ශුද්ධ ගෙවූ මුදලින් 10% ක කොමිස් මුදලක් ඔබගේ ගිණුමට එක්වේ.
✅ සිසුන්ට 10% වට්ටමක්: ඔබගේ නමින් අනන්‍ය Promo Code එකක් සහ Share Link එකක් ලැබෙන අතර, එමගින් ඔබගේ අනුගාමිකයින්ට සැබෑ මිලෙන් 10% ක වට්ටමක් හිමිවේ.
✅ සජීවී ආදායම් පුවරුව (Live Dashboard): දිනපතා, සතිපතා, මාසික සහ වාර්ෂික ආදායම් ප්‍රස්තාර /publisher පිවිසුම හරහා සජීවීව බලාගත හැක.
✅ සෘජු බැංකු ගෙවීම් & Pay Sheet PDF: Main Balance එකේ එකතු වන මුදල් ඕනෑම වේලාවක ඔබගේ බැංකු ගිණුමට ලබාගෙන නිල Pay Sheet PDF බාගත කළ හැක.
✅ පැහැදිලි ගණනය කිරීම්: Bank Transfer සහ LankaQR ගෙවීම් සඳහා කිසිදු Gateway ගාස්තුවක් (0%) අඩු නොවේ (PayHere කාඩ් ගෙවීම් සඳහා පමණක් 4%).

📄 Official Partnership Proposal PDF (සම්පූර්ණ විස්තර):
👉 ${PUBLISHER_PROPOSAL_PDF_URL}

🚀 අදම ලියාපදිංචි වන්න:
👉 ${PUBLISHER_REGISTER_URL}

ලියාපදිංචි වූ පසු Admin අනුමැතිය ලැබුණු විගස ඔබගේ Promo Code එක සහ Login විස්තර WhatsApp හරහා ඔබට ලැබෙනු ඇත.

වැඩි විස්තර සඳහා වෙබ් අඩවියේ Partner Live Chat හරහා, මෙම පණිවිඩයට reply කර හෝ ${SUPPORT_EMAIL_ADDRESS} වෙත සම්බන්ධ වන්න!

ස්තූතියි,
EPS Sri Lanka Team
Your Korean Dream, Our Support`;
}

/**
 * Fetches the updated Proposal PDF from /assets and returns a base64 string
 * suitable for attaching via Cloudflare Email Sending API.
 */
export async function fetchProposalPdfAsBase64(): Promise<string> {
  const res = await fetch(PUBLISHER_PROPOSAL_PDF_PATH, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error('Proposal PDF ගොනුව ලබාගත නොහැකි විය.');
  }
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
