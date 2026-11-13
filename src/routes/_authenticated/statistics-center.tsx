import { createFileRoute } from "@tanstack/react-router";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { StatsCenterPage } from "@/components/dfx/backtesting/StatsCenterPage";

export const Route = createFileRoute("/_authenticated/statistics-center")({
  head: () => ({
    meta: [
      { title: "Statistics Center — DFX Trading" },
      { name: "description", content: "Dive into your backtesting performance metrics and analytics." },
    ],
  }),
  component: StatisticsCenterRoute,
});

function StatisticsCenterRoute() {
  return (
    <DashShell
      title="Statistics Center"
      subtitle="Dive into your backtesting performance metrics and analytics."
    >
      <ProGate featureName="Statistics Center">
        <StatsCenterPage />
      </ProGate>
    </DashShell>
  );
}

