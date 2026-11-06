// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Lock, ArrowLeft, Zap, BarChart3, BookOpen, ShieldCheck, Sparkles } from "lucide-react";

interface UpgradeLockScreenProps {
  featureName?: string;
  title?: ReactNode;
  description?: string;
  buttonText?: string;
}

export function UpgradeLockScreen({
  featureName,
  title,
  description = "Your 7-day trial has ended. Upgrade to unlock all features and continue tracking your trading journey.",
  buttonText = "Upgrade to Pro",
}: UpgradeLockScreenProps) {
  const displayTitle =
    title ||
    (featureName ? (
      <>
        {featureName} is a <span className="grad-accent">Pro Feature</span>
      </>
    ) : (
      <>
        Your <span className="grad-accent">7-day trial</span> has ended
      </>
    ));

  return (
    <div className="upgrade-lock-container">
      <div className="upgrade-lock-card">
        {/* 1. Centered lock icon inside rounded square with brand glow */}
        <div className="upgrade-lock-icon-box" aria-hidden="true">
          <Lock size={28} strokeWidth={2.2} />
        </div>

        {/* 2. Heading */}
        <h2 className="upgrade-lock-title">{displayTitle}</h2>

        {/* 3. Description */}
        <p className="upgrade-lock-desc">{description}</p>

        {/* 4. Four feature cards in a 2-column grid */}
        <div className="upgrade-features-grid">
          <div className="upgrade-feature-item">
            <div className="upgrade-feature-icon-wrap">
              <Zap size={20} />
            </div>
            <div>
              <div className="upgrade-feature-name">Unlimited Trades</div>
              <div className="upgrade-feature-sub">Log trades across all accounts without daily limits</div>
            </div>
          </div>

          <div className="upgrade-feature-item">
            <div className="upgrade-feature-icon-wrap">
              <BarChart3 size={20} />
            </div>
            <div>
              <div className="upgrade-feature-name">Full Analytics</div>
              <div className="upgrade-feature-sub">Deep metrics, win rates, profit factor & equity curves</div>
            </div>
          </div>

          <div className="upgrade-feature-item">
            <div className="upgrade-feature-icon-wrap">
              <BookOpen size={20} />
            </div>
            <div>
              <div className="upgrade-feature-name">Trading Journals</div>
              <div className="upgrade-feature-sub">Daily routines, psychological mood logs & A+ playbooks</div>
            </div>
          </div>

          <div className="upgrade-feature-item">
            <div className="upgrade-feature-icon-wrap">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="upgrade-feature-name">Priority Support</div>
              <div className="upgrade-feature-sub">Fast dedicated assistance from trading specialists</div>
            </div>
          </div>
        </div>

        {/* 5. Prominent full-width gradient Upgrade to Pro button */}
        <Link to="/pricing" className="upgrade-primary-btn">
          <Sparkles size={18} />
          <span>{buttonText}</span>
        </Link>

        {/* 6. Back to Dashboard link */}
        <Link to="/dashboard" className="upgrade-back-link">
          <ArrowLeft size={15} />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    </div>
  );
}

export default UpgradeLockScreen;
