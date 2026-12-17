import { prisma } from '../config/prisma.js';
import { accessBlockedError, resolveAccess } from '../subscriptions/access.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Resolves the logged-in vendor's shop and attaches req.vendorId / req.vendor.
 * Every vendor-scoped query MUST use req.vendorId — never a vendorId from the body.
 * Use { requireApproved: false } for routes a pending vendor may still access (e.g. own profile).
 * Use { allowExpired: true } for routes a shop whose free trial / plan has run out still needs (buying a plan).
 * The trial check runs on the server for every request, so refreshing the page or logging in again can't skip it.
 */
export const attachTenant = ({ requireApproved = true, allowExpired = false } = {}) => async (req, _res, next) => {
  try {
    const vendor = await prisma.vendor.findUnique({ where: { userId: req.user.id } });
    if (!vendor) return next(ApiError.forbidden('No shop linked to this account'));
    if (requireApproved && vendor.status !== 'APPROVED') {
      return next(ApiError.forbidden(`Shop is ${vendor.status.toLowerCase()}. Wait for admin approval.`));
    }
    if (vendor.trialStartedAt) {
      const access = await resolveAccess(vendor);
      req.access = access;
      if (access.blocked && !allowExpired) return next(accessBlockedError(access));
    }
    req.vendor = vendor;
    req.vendorId = vendor.id;
    next();
  } catch (err) {
    next(err);
  }
};