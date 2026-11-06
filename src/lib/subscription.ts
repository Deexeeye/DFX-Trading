// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "./data";
import { toast } from "sonner";
import { isFreePromotionActive } from "./promotional-config";

export interface SubscriptionInfo {
  isLoading: boolean;
  isPro: boolean;
  isPaid: boolean;
  isTrialActive: boolean;
  isExpired: boolean;
  daysRemaining: number;
  planName: string;
  trialStartDate: Date | null;
  trialEndDate: Date | null;
  upgrade: (plan?: string) => Promise<void>;
  setTestState: (state: "active_trial" | "expired" | "paid_pro", daysLeft?: number) => Promise<void>;
}

const TRIAL_DAYS = 7;
const TRIAL_STORAGE_KEY = "dfx_trial_override";

export function useSubscription(): SubscriptionInfo {
  const { data: me, isLoading: userLoading } = useUser();
  const qc = useQueryClient();
  const [testOverride, setTestOverride] = useState<string | null>(null);

  useEffect(() => {
    setTestOverride(localStorage.getItem(TRIAL_STORAGE_KEY));
    const handleStorage = () => setTestOverride(localStorage.getItem(TRIAL_STORAGE_KEY));
    window.addEventListener("dfx-subscription-change", handleStorage);
    return () => window.removeEventListener("dfx-subscription-change", handleStorage);
  }, []);

  const user = me?.user;
  const userMetadata = user?.user_metadata || {};

  // Check manual testing override first if present
  let overrideData: { status?: string; plan?: string; daysLeft?: number } | null = null;
  if (testOverride) {
    try {
      overrideData = JSON.parse(testOverride);
    } catch {
      overrideData = null;
    }
  }

  // 1. Paid subscription check
  const subStatus = overrideData?.status || userMetadata["subscription_status"] || "trialing";
  const planName = overrideData?.plan || userMetadata["subscription_plan"] || "Pro";
  const isPaid = subStatus === "active";

  // 2. Trial Dates calculation
  // Use persistent trial_start_date from metadata, falling back to account creation date
  const rawStartDate = userMetadata["trial_start_date"] || user?.created_at || new Date().toISOString();
  const trialStartDate = new Date(rawStartDate);
  const trialEndDate = new Date(trialStartDate.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

  const now = new Date();
  const msDiff = trialEndDate.getTime() - now.getTime();
  const calculatedDaysRemaining = Math.ceil(msDiff / (1000 * 60 * 60 * 24));

  // Determine days remaining & expiration
  let daysRemaining = Math.max(0, Math.min(TRIAL_DAYS, calculatedDaysRemaining));
  if (overrideData?.daysLeft !== undefined) {
    daysRemaining = overrideData.daysLeft;
  }

  let isExpired = false;
  let isTrialActive = false;

  if (isPaid) {
    isTrialActive = false;
    isExpired = false;
    daysRemaining = 0;
  } else if (daysRemaining > 0) {
    isTrialActive = true;
    isExpired = false;
  } else {
    isTrialActive = false;
    isExpired = true;
    daysRemaining = 0;
  }

  // Full Pro access is granted if paid OR within active 7-day trial
  const isPro = isPaid || isTrialActive;

  // Upgrade function: updates user metadata persistently in Supabase
  const upgrade = async (newPlan: string = "Pro") => {
    try {
      // Clear any test override
      localStorage.removeItem(TRIAL_STORAGE_KEY);
      window.dispatchEvent(new Event("dfx-subscription-change"));

      const { error } = await supabase.auth.updateUser({
        data: {
          subscription_status: "active",
          subscription_plan: newPlan,
          upgraded_at: new Date().toISOString(),
        },
      });

      if (error) throw error;

      await qc.invalidateQueries({ queryKey: ["me"] });
      window.dispatchEvent(new Event("dfx-subscription-change"));
      toast.success(`Upgraded to ${newPlan}! Pro features are now unlocked.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upgrade subscription";
      toast.error(msg);
      throw err;
    }
  };

  // Helper for testing different subscription states (active trial, expired trial, paid pro)
  const setTestState = async (
    state: "active_trial" | "expired" | "paid_pro",
    customDaysLeft: number = 7,
  ) => {
    if (state === "paid_pro") {
      const data = { status: "active", plan: "Pro", daysLeft: 0 };
      localStorage.setItem(TRIAL_STORAGE_KEY, JSON.stringify(data));
      await supabase.auth.updateUser({
        data: { subscription_status: "active", subscription_plan: "Pro" },
      });
      toast.success("Switched to Active Paid Pro Subscription");
    } else if (state === "expired") {
      const data = { status: "expired", plan: "Free Trial", daysLeft: 0 };
      localStorage.setItem(TRIAL_STORAGE_KEY, JSON.stringify(data));
      await supabase.auth.updateUser({
        data: { subscription_status: "expired" },
      });
      toast.error("Switched to Expired Free Trial (Pro Features Locked)");
    } else {
      const data = { status: "trialing", plan: "Free Trial", daysLeft: customDaysLeft };
      localStorage.setItem(TRIAL_STORAGE_KEY, JSON.stringify(data));
      await supabase.auth.updateUser({
        data: {
          subscription_status: "trialing",
          trial_start_date: new Date().toISOString(),
        },
      });
      toast.success(`Switched to Active Free Trial (${customDaysLeft} days remaining)`);
    }

    window.dispatchEvent(new Event("dfx-subscription-change"));
    await qc.invalidateQueries({ queryKey: ["me"] });
  };

  // DFX TRADING – 3 MONTH FREE ACCESS
  // Promotional period: November 2, 2026 – February 2, 2027
  // Temporarily hide pricing, discounts, trial information and checkout.
  // IMPORTANT: Restore the original subscription and pricing system
  // only after receiving explicit approval from the project owner.
  if (isFreePromotionActive()) {
    return {
      isLoading: userLoading,
      isPro: true, // Unlocks all features without trial restrictions
      isPaid: false,
      isTrialActive: false, // Suppress trial presentation
      isExpired: false, // Never lock out users
      daysRemaining: 0,
      planName: "Free Access",
      trialStartDate: null,
      trialEndDate: null,
      upgrade,
      setTestState,
    };
  }

  return {
    isLoading: userLoading,
    isPro,
    isPaid,
    isTrialActive,
    isExpired,
    daysRemaining,
    planName,
    trialStartDate,
    trialEndDate,
    upgrade,
    setTestState,
  };
}
