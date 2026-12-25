import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAdminSession } from "@/lib/admin-auth";

export const runtime = "nodejs";

function configured(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

async function databaseReady(): Promise<boolean> {
  try {
    const db = getDb();
    if (!db) return false;
    // A read-only Firestore request verifies connectivity and credentials;
    // merely constructing the Admin SDK client is not a readiness check.
    await db.collection("users").limit(1).get();
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 403 });
  }

  const firebaseConfigured = Boolean(
    configured("FIREBASE_SERVICE_ACCOUNT") || configured("FIREBASE_SERVICE_ACCOUNT_BASE64")
  );
  const firebaseReady = firebaseConfigured && await databaseReady();
  const trialDays = Number(process.env.TRIAL_DAYS || 7);

  const checks = [
    {
      id: "auth",
      label: "Authentication secret",
      configured: configured("AUTH_SECRET"),
      required: true,
      help: "Required to sign customer login sessions safely in production.",
    },
    {
      id: "trial",
      label: "7-day free trial",
      configured: trialDays === 7,
      required: true,
      help: `TRIAL_DAYS is currently ${Number.isFinite(trialDays) ? trialDays : "invalid"}. Your business rule is exactly 7 days.`,
    },
    {
      id: "firebase",
      label: "Firebase service account",
      configured: firebaseReady,
      required: true,
      help: "Required for users, conversations, contacts, orders, campaigns and automations.",
    },
    {
      id: "credential-encryption",
      label: "Credential encryption key",
      configured: configured("CREDENTIAL_ENCRYPTION_KEY"),
      required: true,
      help: "Encrypts customer WhatsApp access tokens and registration metadata at rest.",
    },
    {
      id: "site-url",
      label: "Production site URL",
      configured: configured("NEXT_PUBLIC_SITE_URL"),
      required: true,
      help: "Used for canonical links, password reset links and webhook callback URLs.",
    },
    {
      id: "admin-email",
      label: "Admin account email",
      configured: configured("ADMIN_EMAIL") || configured("ADMIN_EMAILS"),
      required: true,
      help: "Controls access to owner/admin pages. No hardcoded production fallback is used.",
    },
    {
      id: "meta-app-id",
      label: "Meta App ID",
      configured: configured("NEXT_PUBLIC_META_APP_ID"),
      required: true,
      help: "Platform Meta app (Facebook Page login for lead capture).",
    },
    {
      id: "meta-app-secret",
      label: "Meta App Secret",
      configured: configured("META_APP_SECRET"),
      required: true,
      help: "Used server-side for authorization and webhook signature verification.",
    },
    {
      id: "facebook-lead-login",
      label: "Facebook Lead Ads login configuration",
      configured: configured("FACEBOOK_LEAD_LOGIN_CONFIG_ID"),
      required: true,
      help: "Customer Page login configuration. A configured ID does not prove permission approval or a successful test lead.",
    },
    {
      id: "facebook-lead-webhook",
      label: "Facebook Lead Ads verify token",
      configured: configured("FACEBOOK_LEAD_WEBHOOK_TOKEN"),
      required: true,
      help: "Meta must verify the leadgen callback and a genuine lead event must be processed.",
    },
    {
      id: "webhook-token",
      label: "WhatsApp webhook verify token",
      configured: configured("WHATSAPP_WEBHOOK_TOKEN"),
      required: true,
      help: "Required when Meta verifies the webhook subscription endpoint.",
    },
    {
      id: "email",
      label: "Email notifications",
      configured: configured("RESEND_API_KEY") && configured("EMAIL_FROM"),
      required: false,
      help: "Recommended for password reset, payment and plan-activation emails.",
    },
    {
      id: "razorpay",
      label: "Automatic Razorpay checkout",
      configured: configured("RAZORPAY_KEY_ID") && configured("RAZORPAY_KEY_SECRET"),
      required: false,
      help: "When configured, customers can pay online and activate their plan after signed payment verification. Manual UPI remains available as fallback.",
    },
    {
      id: "razorpay-webhook",
      label: "Razorpay webhook secret",
      configured: configured("RAZORPAY_WEBHOOK_SECRET"),
      required: false,
      help: "Recommended for server-to-server payment recovery if the customer closes checkout before browser verification finishes.",
    },
  ];

  const requiredChecks = checks.filter((c) => c.required);
  const requiredReady = requiredChecks.every((c) => c.configured);

  return NextResponse.json({
    requiredReady,
    checks,
    trialDays,
    metaApiVersion: process.env.WHATSAPP_API_VERSION || "v26.0",
    externalMetaChecks: [
      "Each customer's own Meta app is Published (Live) so real webhooks are delivered",
      "Customer System User token has whatsapp_business_management and whatsapp_business_messaging",
      "Customer webhook verified with their workspace verify token and messages field subscribed",
      "One real customer account passes manual connect -> webhook -> chatbot reply -> template campaign end to end",
    ],
  });
}
