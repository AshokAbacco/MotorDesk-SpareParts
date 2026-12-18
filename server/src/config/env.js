// server/src/config/env.js
import 'dotenv/config';
import { z } from 'zod';

/**
 * Cleans a pasted key: trims spaces / line breaks and removes wrapping quotes or <angle brackets>.
 * e.g.  "  'a1b2…'  "  →  a1b2…   (a common copy-paste mistake that makes R2 reject the key)
 */
const cleanKey = z
  .string()
  .optional()
  .default('')
  .transform((v) => v.trim().replace(/^(['"`<])(.*)(['"`>])$/s, '$2').trim());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('30d'), // renewed automatically while the user keeps using the app
  BCRYPT_SALT_ROUNDS: z.coerce.number().default(10),
  CLIENT_URL: z.string().default('http://localhost:5173'),

  CF_PUBLIC_BASE_URL: cleanKey,
  CF_ACCOUNT_ID: cleanKey,
  CF_ACCESS_KEY_ID: cleanKey,
  CF_SECRET_ACCESS_KEY: cleanKey,
  CF_BUCKET_NAME: cleanKey,

  // Razorpay keys: RAZORPAY_KEY / RAZORPAY_SECRET (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET also work)
  RAZORPAY_KEY: cleanKey,
  RAZORPAY_SECRET: cleanKey,
  RAZORPAY_KEY_ID: cleanKey,
  RAZORPAY_KEY_SECRET: cleanKey,
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  PAYMENT_HOLD_MINUTES: z.coerce.number().int().min(5).default(30), // stock reserved while customer pays

  // MotorDesk Garage CRM (auto-garage-crm) — garages registered there are shown to every shop
  GARAGE_CRM_API_URL: cleanKey,   // e.g. https://auto-garage-crm-zrxc.onrender.com
  GARAGE_CRM_API_KEY: cleanKey,   // = EXTERNAL_API_KEY in the Garage CRM server's .env
  GARAGE_CRM_CACHE_MINUTES: z.coerce.number().min(1).default(5),

  // Partner apps (Motor Konnect) place orders for their users server-to-server with this key.
  // Leave empty to switch the /api/v1/partner API off. Use a long random value (32+ chars).
  PARTNER_API_KEY: cleanKey,

  // Phone notifications in the Motor Konnect app when a partner order changes (accepted, shipped...).
  // Both empty = off. MOTOR_KONNECT_NOTIFY_KEY = NOTIFY_API_KEY on the Motor Konnect server.
  MOTOR_KONNECT_API_URL: cleanKey, // e.g. https://moto-clients.onrender.com
  MOTOR_KONNECT_NOTIFY_KEY: cleanKey,

  // Microsoft 365 email (Azure app with Microsoft Graph "Mail.Send" application permission)
  MS_TENANT_ID: cleanKey,
  MS_CLIENT_ID: cleanKey,
  MS_CLIENT_SECRET: cleanKey,
  MS_SMTP_USER: cleanKey, // mailbox the emails are sent from, e.g. support@themotordesk.com
  MS_LOGIN_URL: z.string().default('https://login.microsoftonline.com'),
  MS_GRAPH_URL: z.string().default('https://graph.microsoft.com'),

  // Seller details printed on plan invoices (MotorDesk's own company)
  COMPANY_NAME: z.string().default('MotorDesk'),
  COMPANY_ADDRESS: z.string().default(''),
  COMPANY_GSTIN: cleanKey, // set it → invoices show GST (plan prices are GST-inclusive)
  COMPANY_EMAIL: cleanKey, // defaults to MS_SMTP_USER
  COMPANY_WEBSITE: z.string().default('https://motordesk-spareparts.onrender.com/'),
  PLAN_GST_RATE: z.coerce.number().min(0).max(28).default(18),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  for (const issue of parsed.error.issues) console.error(`   ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;
env.RAZORPAY_KEY_ID = env.RAZORPAY_KEY || env.RAZORPAY_KEY_ID;
env.RAZORPAY_KEY_SECRET = env.RAZORPAY_SECRET || env.RAZORPAY_KEY_SECRET;
export const isProd = env.NODE_ENV === 'production';

/*
 * Cloudflare R2 key formats (R2 → Manage R2 API Tokens → Create API token, "S3 client" section):
 *   CF_ACCOUNT_ID         32 hex characters (also in the dashboard URL)
 *   CF_ACCESS_KEY_ID      32 characters  ("Access Key ID")
 *   CF_SECRET_ACCESS_KEY  64 characters  ("Secret Access Key")
 * The "Token value" shown on the same screen is NOT the access key — it is for Cloudflare's own API.
 */
const R2_KEY_RULES = [
  ['CF_ACCOUNT_ID', 32, 'Account ID'],
  ['CF_ACCESS_KEY_ID', 32, 'Access Key ID'],
  ['CF_SECRET_ACCESS_KEY', 64, 'Secret Access Key'],
];
export const r2KeyProblems = R2_KEY_RULES
  .filter(([key, len]) => env[key] && env[key].length !== len)
  .map(([key, len, label]) => `${key} has ${env[key].length} characters, should be ${len} (Cloudflare "${label}")`);

export const isR2Configured = Boolean(
  env.CF_ACCOUNT_ID && env.CF_ACCESS_KEY_ID && env.CF_SECRET_ACCESS_KEY && env.CF_BUCKET_NAME && env.CF_PUBLIC_BASE_URL &&
    r2KeyProblems.length === 0
);
export const isRazorpayConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
export const isMailConfigured = Boolean(env.MS_TENANT_ID && env.MS_CLIENT_ID && env.MS_CLIENT_SECRET && env.MS_SMTP_USER);
export const isGarageCrmConfigured = Boolean(env.GARAGE_CRM_API_URL && env.GARAGE_CRM_API_KEY);