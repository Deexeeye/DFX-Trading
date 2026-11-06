// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

/**
 * Central promotional configuration.
 *
 * RESTORATION INSTRUCTIONS (February 2, 2027 or upon explicit approval):
 * To restore the original subscription, pricing, discount, and trial system:
 * Set `FREE_ACCESS_PROMOTION_ACTIVE: false` below.
 * All original pricing cards, trial banners, upgrade prompts, plan gates,
 * and coupon discounts will immediately reactivate without any data loss.
 *
 * DO NOT automatically change this to false without explicit approval from
 * the project owner.
 */
export const PROMOTIONAL_CONFIG = {
  /**
   * Master switch for the 3-month free access promotion.
   * When true:
   *  - DFX Trading is presented as a completely free platform.
   *  - 7-day trial presentation, countdowns, and expiration warnings are removed.
   *  - Trial-expiration restrictions are disabled (all users get unrestricted access).
   *  - All subscription pricing, monthly/yearly plans, pricing cards, discount codes,
   *    and upgrade CTAs are hidden.
   *  - No credit card or payment information is required.
   */
  FREE_ACCESS_PROMOTION_ACTIVE: true,

  /**
   * Promotional period metadata for display / audit.
   */
  PROMOTION_NAME: "DFX Trading 3-Month Free Access",
  PROMOTION_START: "November 2, 2026",
  PROMOTION_END: "February 2, 2027",

  /**
   * Public-facing messaging during the free access promotion.
   */
  FREE_ACCESS_HEADLINE: "DFX Trading is completely free.",
  FREE_ACCESS_SUBTITLE:
    "Enjoy full, unrestricted access to every trading tool, journal, and analytics feature with no subscription required.",
} as const;

/**
 * Returns true if the 3-month free access promotion is active.
 */
export function isFreePromotionActive(): boolean {
  return PROMOTIONAL_CONFIG.FREE_ACCESS_PROMOTION_ACTIVE;
}

