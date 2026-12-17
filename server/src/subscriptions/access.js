// server/src/subscriptions/access.js
/**
 * 30-day free trial + dashboard access rules.
 *
 *  - Only shops that started on the free trial (Vendor.trialStartedAt set) are checked here.
 *    Shops that signed up with a paid plan before the trial existed keep exactly the access they had.
 *  - Trial shop: full access until trialEndsAt (exactly 30 days after registration), then blocked
 *    until a paid plan is active. Upgrading keeps the same shop, user and data.
 *  - The status is worked out on the server on every dashboard request (tenant middleware), at
 *    login and in /auth/me, and saved on the Vendor row (accessStatus) for reports and the marketplace.
 */
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';

export const TRIAL_DAYS = 30;
export const TRIAL_REMINDER_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

export const TRIAL_EXPIRED_MESSAGE = 'Your 30-day free trial has expired. To continue using MotorDesk, please choose a subscription plan.';
export const PLAN_EXPIRED_MESSAGE = 'Your MotorDesk plan has expired. To continue using MotorDesk, please choose a subscription plan.';
export const ACCESS_BLOCKED_CODE = 'SUBSCRIPTION_REQUIRED';

const TRIAL_PLAN = {
  name: 'Free Trial',
  price: 0,
  durationDays: TRIAL_DAYS,
  maxSkus: 5000, // same as the paid plans — nothing is restricted during the trial
  features: ['30 days free, no payment needed', 'POS billing with GST invoices', 'Car & bike inventory', 'Online orders from the marketplace', 'Billing history, P&L and GST reports'],
  isTrial: true,
};

/** The Free Trial plan row (created automatically the first time it's needed) */
export async function getTrialPlan(db = prisma) {
  const existing = await db.plan.findFirst({ where: { isTrial: true }, orderBy: { createdAt: 'asc' } });
  if (existing) return existing;
  return db.plan.upsert({ where: { name: TRIAL_PLAN.name }, update: { isTrial: true }, create: TRIAL_PLAN });
}

/** Trial dates for a shop registering now */
export function newTrialDates(now = new Date()) {
  return { trialStartedAt: now, trialEndsAt: new Date(now.getTime() + TRIAL_DAYS * DAY_MS) };
}

const isBlockedStatus = (s) => s === 'TRIAL_EXPIRED' || s === 'PAID_EXPIRED';

/** Marketplace / checkout filter: approved shops whose access isn't blocked */
export const SELLING_VENDOR_WHERE = {
  status: 'APPROVED',
  OR: [{ accessStatus: null }, { accessStatus: { in: ['TRIAL_ACTIVE', 'PAID_ACTIVE'] } }],
};

/**
 * Works out (and saves) a shop's plan access right now.
 * Returns { status, blocked, message, planName, trialStartedAt, trialEndsAt, trialDaysLeft, paidStartedAt, paidEndsAt }.
 * For shops that never had a trial: { status: null, blocked: false } — their access is unchanged.
 */
export async function resolveAccess(vendor, db = prisma) {
  if (!vendor?.trialStartedAt || !vendor.trialEndsAt) return { status: null, blocked: false };

  const now = new Date();
  // Lapsed plans → EXPIRED (same lazy expiry the Subscription page already does)
  await db.subscription.updateMany({ where: { vendorId: vendor.id, status: 'ACTIVE', endDate: { lte: now } }, data: { status: 'EXPIRED' } });

  const paid = await db.subscription.findFirst({
    where: { vendorId: vendor.id, status: 'ACTIVE', endDate: { gt: now }, plan: { isTrial: false } },
    include: { plan: { select: { name: true } } },
    orderBy: { endDate: 'desc' },
  });

  let status;
  if (paid) status = 'PAID_ACTIVE';
  else if (now < vendor.trialEndsAt) status = 'TRIAL_ACTIVE';
  else {
    const everPaid = await db.subscription.count({ where: { vendorId: vendor.id, paymentId: { not: null }, plan: { isTrial: false } } });
    status = everPaid ? 'PAID_EXPIRED' : 'TRIAL_EXPIRED';
  }

  if (status !== vendor.accessStatus) {
    await db.vendor.update({ where: { id: vendor.id }, data: { accessStatus: status } });
    vendor.accessStatus = status;
  }

  const trialMsLeft = vendor.trialEndsAt.getTime() - now.getTime();
  return {
    status,
    blocked: isBlockedStatus(status),
    message: status === 'TRIAL_EXPIRED' ? TRIAL_EXPIRED_MESSAGE : status === 'PAID_EXPIRED' ? PLAN_EXPIRED_MESSAGE : null,
    planName: paid ? paid.plan.name : status === 'TRIAL_ACTIVE' ? 'Free Trial' : null,
    trialStartedAt: vendor.trialStartedAt,
    trialEndsAt: vendor.trialEndsAt,
    // 5, 4, 3, 2, 1 in the last days (rounded up, so the final day shows 1)
    trialDaysLeft: status === 'TRIAL_ACTIVE' ? Math.max(1, Math.ceil(trialMsLeft / DAY_MS)) : 0,
    showTrialReminder: status === 'TRIAL_ACTIVE' && trialMsLeft <= TRIAL_REMINDER_DAYS * DAY_MS,
    paidStartedAt: paid?.startDate ?? null,
    paidEndsAt: paid?.endDate ?? null,
  };
}

/** 403 for a blocked shop (the app shows the "choose a plan" screen on this code) */
export const accessBlockedError = (access) =>
  Object.assign(ApiError.forbidden(access.message ?? TRIAL_EXPIRED_MESSAGE), { code: ACCESS_BLOCKED_CODE });

/**
 * Background job: saves the new status of trial shops whose trial or paid plan has just run out,
 * so they drop out of the marketplace even if the owner never opens the dashboard again.
 */
export async function syncTrialAccess() {
  const now = new Date();
  const due = await prisma.vendor.findMany({
    where: {
      trialStartedAt: { not: null },
      OR: [
        { accessStatus: null },
        { accessStatus: 'TRIAL_ACTIVE', trialEndsAt: { lte: now } },
        { accessStatus: 'PAID_ACTIVE', subscriptions: { none: { status: 'ACTIVE', endDate: { gt: now }, plan: { isTrial: false } } } },
      ],
    },
    take: 200,
  });
  for (const v of due) await resolveAccess(v);
  return due.length;
}