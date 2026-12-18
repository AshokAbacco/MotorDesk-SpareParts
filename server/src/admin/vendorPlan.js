// server/src/admin/vendorPlan.js
/**
 * Plan / subscription details of a shop for the admin Vendors page (read-only).
 *
 * Everything is worked out from the database at the moment of the request:
 *   Vendor.trialStartedAt / trialEndsAt → free trial
 *   Subscription                        → plan periods
 *   Payment                             → what was really charged through Razorpay
 * Dates are compared with "now" instead of trusting the saved status, because a lapsed plan stays
 * ACTIVE in the table until the shop opens its dashboard again (see subscriptions/access.js).
 */
import { toNum } from '../utils/money.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const PLAN_STATUSES = ['TRIAL_ACTIVE', 'TRIAL_EXPIRED', 'PAID_ACTIVE', 'PAID_EXPIRED'];

// ───────────── Filters (must match planStatusOf below) ─────────────

// Paid plan = not the trial, and it was paid for or has a price (a ₹0 plan isn't "paid")
const PAID = { plan: { isTrial: false }, OR: [{ paymentId: { not: null } }, { plan: { price: { gt: 0 } } }] };
const ZERO_PRICE = { plan: { isTrial: false, price: { lte: 0 } }, paymentId: null };

/** Prisma `where` for one plan status. Every shop matches at most one of them. */
export function planStatusWhere(planStatus, now = new Date()) {
  const running = { status: 'ACTIVE', endDate: { gt: now } };
  const noPaidNow = { subscriptions: { none: { ...running, ...PAID } } };
  const noZeroPriceNow = { subscriptions: { none: { ...running, ...ZERO_PRICE } } };

  switch (planStatus) {
    case 'PAID_ACTIVE':
      return { subscriptions: { some: { ...running, ...PAID } } };
    case 'TRIAL_ACTIVE':
      return { AND: [noPaidNow, { trialEndsAt: { gt: now } }] };
    case 'PAID_EXPIRED':
      return {
        AND: [
          noPaidNow, noZeroPriceNow,
          { OR: [{ trialEndsAt: null }, { trialEndsAt: { lte: now } }] },
          { subscriptions: { some: PAID } },
        ],
      };
    case 'TRIAL_EXPIRED':
      return { AND: [noZeroPriceNow, { trialEndsAt: { lte: now } }, { subscriptions: { none: PAID } }] };
    default:
      return {};
  }
}

// ───────────── Reading one shop ─────────────

/** Subscriptions needed by the functions below, newest first */
export const planSubscriptions = {
  orderBy: { createdAt: 'desc' },
  select: {
    id: true, status: true, startDate: true, endDate: true, paymentId: true,
    plan: { select: { name: true, price: true, durationDays: true, area: true, isTrial: true } },
  },
};

const isPaid = (s) => !s.plan.isTrial && (s.paymentId !== null || toNum(s.plan.price) > 0);
const isRunning = (s, now) => s.status === 'ACTIVE' && s.endDate > now;

/** { status, subscription } — the plan that decides the shop's status right now (both null = never had a plan) */
function currentPlan(vendor, now) {
  const subs = vendor.subscriptions;
  const paid = subs.filter(isPaid);
  const trialSub = subs.find((s) => s.plan.isTrial) ?? null;

  const paidNow = paid.find((s) => isRunning(s, now));
  if (paidNow) return { status: 'PAID_ACTIVE', subscription: paidNow };
  if (vendor.trialEndsAt && vendor.trialEndsAt > now) return { status: 'TRIAL_ACTIVE', subscription: trialSub };
  const zeroPriceNow = subs.find((s) => !s.plan.isTrial && !isPaid(s) && isRunning(s, now));
  if (zeroPriceNow) return { status: null, subscription: zeroPriceNow };
  if (paid.length) return { status: 'PAID_EXPIRED', subscription: paid[0] };
  if (vendor.trialEndsAt) return { status: 'TRIAL_EXPIRED', subscription: trialSub };
  return { status: null, subscription: null };
}

const isTrialStatus = (status) => status === 'TRIAL_ACTIVE' || status === 'TRIAL_EXPIRED';

/** Plan name + status for the vendors table */
export function planSummary(vendor, now = new Date()) {
  const { status, subscription } = currentPlan(vendor, now);
  return { planName: subscription?.plan.name ?? (isTrialStatus(status) ? 'Free Trial' : 'Free'), planStatus: status };
}

const AREA_TYPE = { URBAN: 'Premium – Urban', RURAL: 'Premium – Rural' };
const planTypeOf = (plan) => (plan.isTrial ? 'Free Trial' : AREA_TYPE[plan.area] ?? plan.name);

const paymentOf = (p) =>
  p && {
    amount: p.amount / 100, // rupees really charged
    currency: p.currency,
    status: p.status,
    paidAt: p.paidAt,
    provider: p.provider,
    transactionId: p.razorpayPaymentId,
    orderId: p.razorpayOrderId,
  };

/** Full plan details for the "View" window. `subscriptions` must include `payment`. */
export function planDetails(vendor, now = new Date()) {
  const { status, subscription } = currentPlan(vendor, now);
  const { planName } = planSummary(vendor, now);
  const onTrial = isTrialStatus(status);

  const paidSubs = vendor.subscriptions.filter(isPaid);
  const paid = paidSubs.map((s) => ({
    id: s.id,
    planName: s.plan.name,
    planType: planTypeOf(s.plan),
    planPrice: toNum(s.plan.price), // today's price of the plan; payment.amount is what the shop paid
    durationDays: s.plan.durationDays,
    startDate: s.startDate,
    endDate: s.endDate,
    // Buying another plan closes the running one (activateSubscription) → REPLACED
    status: isRunning(s, now) ? 'ACTIVE' : s.status !== 'CANCELLED' ? 'EXPIRED' : vendor.subscriptions[0].id !== s.id ? 'REPLACED' : 'CANCELLED',
    payment: paymentOf(s.payment),
  }));

  let trial = null;
  if (vendor.trialStartedAt && vendor.trialEndsAt) {
    const msLeft = vendor.trialEndsAt - now;
    const active = status === 'TRIAL_ACTIVE';
    trial = {
      startDate: vendor.trialStartedAt,
      endDate: vendor.trialEndsAt,
      totalDays: Math.round((vendor.trialEndsAt - vendor.trialStartedAt) / DAY_MS),
      remainingDays: active ? Math.ceil(msLeft / DAY_MS) : 0, // same rounding as the shop's own countdown
      // UPGRADED = a paid plan took over before the 30 days were used up
      status: active ? 'ACTIVE' : msLeft > 0 ? 'UPGRADED' : 'EXPIRED',
      upgradedAt: paidSubs.at(-1)?.startDate ?? null, // first paid plan
    };
  }

  return {
    current: {
      planName,
      planType: subscription ? planTypeOf(subscription.plan) : planName,
      status,
      startDate: onTrial ? vendor.trialStartedAt : subscription?.startDate ?? null,
      endDate: onTrial ? vendor.trialEndsAt : subscription?.endDate ?? null,
      payment: paymentOf(subscription?.payment),
    },
    trial,
    paid,
  };
}