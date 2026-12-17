// client/src/shared/utils/planAccess.js
// Free-trial helpers. The server decides access (user.vendor.access); these only keep the countdown live in the browser.

const DAY_MS = 24 * 60 * 60 * 1000;
export const TRIAL_REMINDER_DAYS = 5;
export const TRIAL_EXPIRED_MESSAGE = 'Your 30-day free trial has expired. To continue using MotorDesk, please choose a subscription plan.';

/** { onTrial, expired, daysLeft, showReminder, message } for user.vendor.access (null = shop without a trial) */
export function trialState(access, now = Date.now()) {
  if (!access?.status) return { onTrial: false, expired: false, daysLeft: 0, showReminder: false, message: null };
  const msLeft = access.trialEndsAt ? new Date(access.trialEndsAt).getTime() - now : 0;
  const onTrial = access.status === 'TRIAL_ACTIVE' && msLeft > 0;
  // Trial ran out while the page was open → treat as expired right away (the server blocks it too)
  const expired = Boolean(access.blocked) || (access.status === 'TRIAL_ACTIVE' && msLeft <= 0);
  const daysLeft = onTrial ? Math.max(1, Math.ceil(msLeft / DAY_MS)) : 0;
  return {
    onTrial,
    expired,
    daysLeft,
    showReminder: onTrial && msLeft <= TRIAL_REMINDER_DAYS * DAY_MS,
    message: expired ? access.message || TRIAL_EXPIRED_MESSAGE : null,
  };
}