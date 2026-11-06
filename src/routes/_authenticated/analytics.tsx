import { createFileRoute } from "@tanstack/react-router";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { useRows } from "@/lib/data";
import { AnalyticsDashboard } from "@/components/dfx/analytics/AnalyticsDashboard";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics Center — DFX Trading" },
      { name: "description", content: "Deep performance intelligence, behavioral insights, and execution telemetry." },
    ],
  }),
  component: Analytics,
});

function Analytics() {
  const { data: trades = [] } = useRows("trades");
  const { data: accounts = [] } = useRows("accounts");
  const { data: journals = [] } = useRows("daily_journals");

  return (
    <DashShell
      title="Analytics Center"
      subtitle="Comprehensive performance analysis, behavioral insights, and execution telemetry."
    >
      <ProGate featureName="Analytics">
        <AnalyticsDashboard
          trades={trades}
          accounts={accounts}
          journals={journals}
        />
      </ProGate>
    </DashShell>
  );
}
