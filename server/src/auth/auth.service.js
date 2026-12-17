// server/src/auth/auth.service.js
import { isRazorpayConfigured } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { getTrialPlan, newTrialDates, resolveAccess } from '../subscriptions/access.js';
import { activateSubscription } from '../subscriptions/subscriptions.service.js';
import { ApiError } from '../utils/ApiError.js';
import { comparePassword, hashPassword } from '../utils/hash.js';
import { signToken } from '../utils/jwt.js';

/** user.vendor.access — plan / free-trial status the dashboard uses (null for shops without a trial) */
const publicUser = (u, access = null) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  vendor: u.vendor
    ? {
        id: u.vendor.id,
        shopName: u.vendor.shopName,
        status: u.vendor.status,
        state: u.vendor.state,
        inventoryType: u.vendor.inventoryType, // CAR | BIKE | BOTH → decides the Car / Bike sidebar menus
        access: access?.status ? access : null,
      }
    : null,
});

export async function register(data) {
  const exists = await prisma.user.findFirst({
    where: { OR: [{ email: data.email }, ...(data.phone ? [{ phone: data.phone }] : [])] },
    select: { email: true },
  });
  if (exists) throw ApiError.conflict(exists.email === data.email ? 'Email already registered' : 'Phone already registered');

  // Free trial (Pricing page → Start free trial): no payment, full access for 30 days
  const isTrial = data.role === 'VENDOR' && data.plan === 'TRIAL';
  let trialPlan = null;
  if (isTrial) {
    trialPlan = await getTrialPlan();
    if (!trialPlan.isActive) throw ApiError.badRequest('The free trial is not available right now — please choose a plan on the Pricing page');
  }

  // Shops must buy a plan on /pricing first (skipped only when Razorpay isn't set up, e.g. local dev)
  let signup = null;
  if (data.role === 'VENDOR' && !isTrial && (isRazorpayConfigured || data.signupId)) {
    if (!data.signupId) throw new ApiError(402, 'Buy a plan on the Pricing page before registering your shop');
    signup = await prisma.vendorSignupPayment.findUnique({ where: { id: data.signupId }, include: { plan: true } });
    if (!signup) throw ApiError.badRequest('Plan payment not found — buy a plan on the Pricing page first');
    if (signup.usedAt) throw ApiError.conflict('This plan payment was already used to create a shop account — please log in');
    if (signup.email.toLowerCase() !== data.email.toLowerCase()) {
      throw ApiError.badRequest(`Use the email you paid with (${signup.email})`);
    }
  }

  const password = await hashPassword(data.password);
  const trial = isTrial ? newTrialDates() : null;

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        password,
        role: data.role,
        ...(data.role === 'VENDOR' && {
          vendor: {
            create: {
              shopName: data.shopName,
              gstin: data.gstin || null,
              phone: data.phone,
              city: data.city,
              state: data.state,
              pincode: data.pincode || null,
              addressLine: data.addressLine,
              inventoryType: data.inventoryType,
              // Trial shops go straight to their dashboard with full access (no approval wait)
              ...(trial && { status: 'APPROVED', ...trial, accessStatus: 'TRIAL_ACTIVE' }),
            },
          },
        }),
      },
      include: { vendor: true },
    });

    if (signup) {
      // Use the paid sign-up exactly once (guards against two registrations racing with the same payment)
      const used = await tx.vendorSignupPayment.updateMany({
        where: { id: signup.id, usedAt: null },
        data: { usedAt: new Date(), vendorId: user.vendor.id },
      });
      if (used.count !== 1) throw ApiError.conflict('This plan payment was already used to create a shop account — please log in');
      // Record the payment in the shop's billing and start its plan
      const payment = await tx.payment.create({
        data: {
          purpose: 'SUBSCRIPTION', userId: user.id, vendorId: user.vendor.id, planId: signup.planId,
          amount: signup.amount, currency: 'INR', status: 'PAID', paidAt: signup.paidAt,
          razorpayOrderId: signup.razorpayOrderId, razorpayPaymentId: signup.razorpayPaymentId,
        },
      });
      await activateSubscription(tx, user.vendor.id, signup.plan, payment.id);
    }

    if (trial) {
      // Selected plan = Free Trial, valid exactly 30 days from now
      await tx.subscription.create({
        data: { vendorId: user.vendor.id, planId: trialPlan.id, startDate: trial.trialStartedAt, endDate: trial.trialEndsAt },
      });
    }
    return user;
  });

  const access = created.vendor ? await resolveAccess(created.vendor) : null;
  return { token: signToken({ sub: created.id, role: created.role }), user: publicUser(created, access) };
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email }, include: { vendor: true } });
  // Same message for both cases so emails can't be enumerated
  if (!user || !(await comparePassword(password, user.password))) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('Account disabled. Contact support.');

  // A shop whose free trial has expired still gets a session — only so it can buy a plan on the Pricing page.
  // Every dashboard API refuses it (tenant middleware) and the app shows the "trial expired" screen.
  const access = user.vendor ? await resolveAccess(user.vendor) : null;
  return { token: signToken({ sub: user.id, role: user.role }), user: publicUser(user, access) };
}

export async function me(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { vendor: true } });
  if (!user) throw ApiError.notFound('User not found');
  const access = user.vendor ? await resolveAccess(user.vendor) : null;
  return publicUser(user, access);
}