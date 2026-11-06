// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { Link } from "@tanstack/react-router";
import { Sparkles, Clock, AlertTriangle, X } from "lucide-react";
import { useState } from "react";
import { useSubscription } from "@/lib/subscription";
import { isFreePromotionActive } from "@/lib/promotional-config";

export function TrialBanner() {
  // Always call hooks at the top — React Rules of Hooks must never be violated.
  const isPromo = isFreePromotionActive();
  const { isPaid, isExpired, daysRemaining, isLoading } = useSubscription();
  const [dismissed, setDismissed] = useState(false);

  // Free promotional access: hide all trial banners, countdowns, and expiration warnings
  if (isPromo) return null;

  // If user data is loading or user has paid active subscription, no trial banner needed
  if (isLoading || isPaid) return null;

  // 1. Expired Trial Banner (Red banner matching specification)
  if (isExpired) {
    return (
      <div className="trial-expired-banner" role="alert">
        <div className="trial-banner-left">
          <AlertTriangle size={17} className="trial-banner-warning-icon" />
          <span className="trial-expired-text">
            Your free trial has ended. Upgrade now to continue using all features.
          </span>
        </div>
        <Link to="/pricing" className="trial-expired-btn">
          Upgrade Now
        </Link>
      </div>
    );
  }

  // 2. Active Trial Banner (Vibrant DFX gradient bar with live calendar countdown)
  if (dismissed) return null;

  return (
    <div className="portfolio-trial-banner" role="status">
      <div className="portfolio-trial-left">
        <div className="portfolio-trial-icons" aria-hidden="true">
          <Sparkles size={16} />
          <Clock size={16} />
        </div>
        <span className="portfolio-trial-text">
          Free Trial — {daysRemaining} {daysRemaining === 1 ? "day" : "days"} remaining.{" "}
          <Link to="/pricing" className="portfolio-trial-link">
            Upgrade for unlimited access
          </Link>
        </span>
      </div>
      <button
        type="button"
        className="portfolio-trial-close"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss trial banner"
      >
        <X size={16} />
      </button>
    </div>
  );
}
