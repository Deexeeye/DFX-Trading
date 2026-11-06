// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { ReactNode } from "react";
import { useSubscription } from "@/lib/subscription";
import { UpgradeLockScreen } from "./UpgradeLockScreen";
import { isFreePromotionActive } from "@/lib/promotional-config";

interface ProGateProps {
  children: ReactNode;
  featureName?: string;
  description?: string;
}

export function ProGate({
  children,
  featureName,
  description = "Your 7-day trial has ended. Upgrade to unlock all features and continue tracking your trading journey.",
}: ProGateProps) {
  // Always call hooks at the top — React Rules of Hooks must never be violated.
  const isPromo = isFreePromotionActive();
  const { isPro, isExpired, isLoading } = useSubscription();

  // During free promotional period, never lock out features
  if (isPromo) return <>{children}</>;

  // Loading or has active Pro access — show page normally
  if (isLoading || isPro || !isExpired) {
    return <>{children}</>;
  }

  // Locked state: just the centred lock card — DashShell already shows the red banner via TrialBanner
  return (
    <UpgradeLockScreen
      {...(featureName !== undefined ? { featureName } : {})}
      description={description}
    />
  );
}

export default ProGate;
