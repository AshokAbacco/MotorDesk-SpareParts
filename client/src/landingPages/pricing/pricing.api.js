// client/src/landingPages/pricing/pricing.api.js
import api from '../../shared/axiosInstance.js';

/** { plans, trialPlan, paymentsEnabled } — Urban / Rural sign-up plans + the 30-day Free Trial */
export const getSignupPlans = () => api.get('/onboarding/plans');
/** Payment form → Razorpay checkout data (nothing is saved yet) */
export const startSignupPayment = (form) => api.post('/onboarding/checkout', form);
/** After Razorpay success → saves the paid details, returns { signupId, ...prefill } */
export const verifySignupPayment = (response) => api.post('/onboarding/verify', response);
/** Paid details to prefill the register form */
export const getPaidSignup = (id) => api.get(`/onboarding/signup/${id}`);

// Logged-in shop (free trial running or expired) upgrading to a paid plan — same shop, same data
/** → { payment } to open in Razorpay; the plan activates only after the payment is verified */
export const startUpgrade = (planId) => api.post('/subscriptions/subscribe', { planId });
export const verifyUpgrade = (response) => api.post('/payments/razorpay/verify', response);
export const cancelUpgrade = (paymentId) => api.post(`/payments/${paymentId}/cancel`);