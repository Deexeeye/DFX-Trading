import { createFileRoute } from "@tanstack/react-router";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { BacktestingPage } from "@/components/dfx/backtesting/BacktestingPage";

export const Route = createFileRoute("/_authenticated/backtesting")({
  head: () => ({
    meta: [
      { title: "Backtested Trades — DFX Trading" },
      { name: "description", content: "Review every backtested trade with full execution context." },
    ],
  }),
  component: BacktestingRoute,
});

function BacktestingRoute() {
  return (
    <DashShell
      title="Backtested Trades"
      subtitle="Review every backtested trade with full execution context."
    >
      <ProGate featureName="Backtesting">
        <BacktestingPage />
      </ProGate>
    </DashShell>
  );
}
