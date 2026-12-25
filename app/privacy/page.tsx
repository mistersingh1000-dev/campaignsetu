import type { Metadata } from "next";
import Legal from "@/components/Legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Las Media Agency collects, uses, and protects your data.",
};

const sections = [
  { h: "1. Information we collect", p: "We collect account details (name, email, phone, company), payment metadata from Razorpay, and the WhatsApp Business Account identifiers, access token and App Secret you enter when you connect your own Meta app. Tokens and secrets are stored encrypted. We do not store your customers' message content beyond what is needed to deliver the service." },
  { h: "2. How we use data", p: "To provision and operate your API access, process payments, provide support, send service notices, and improve the product. We do not sell your personal data." },
  { h: "3. Meta & WhatsApp data", p: "When you connect your WhatsApp API, we use the WABA and phone number identifiers and the token you provide to send and receive messages and to register your number. Use of WhatsApp data is governed by Meta's terms and your own privacy obligations to your customers." },
  { h: "4. Google user data", p: "If you sign in with Google, we ask only for the permission of the feature you use: Google Ads to read your ad account list, currency and billing status and to create, start, pause and report on the ads you make here; Google Business Profile to manage your business listing; YouTube to upload the videos and captions you choose. We store the sign-in token encrypted, use this data only to provide these features to you, never sell it, never use it for our own advertising, and never use it to train AI models. You can disconnect in the dashboard at any time, which deletes our copy of the token, or remove our access at myaccount.google.com/permissions. Our use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements." },
  { h: "5. Data sharing", p: "We share data only with processors needed to run the service (e.g., payment and hosting providers) under appropriate safeguards, or where required by law." },
  { h: "6. Security", p: "Access tokens and secrets are stored securely and used server-side only. We apply industry-standard measures, though no system is perfectly secure." },
  { h: "7. Your rights", p: "You may request access, correction, or deletion of your personal data by contacting us. We retain data only as long as necessary for the purposes described or as required by law." },
  { h: "8. Cookies", p: "We use essential cookies for session and preference handling (such as your theme choice). Analytics cookies, if enabled, are described in our cookie notice." },
  { h: "9. Contact", p: "For privacy questions, contact us at the email listed in the footer." },
];

export default function PrivacyPage() {
  return <Legal title="Privacy Policy" updated="January 2026" sections={sections} />;
}
