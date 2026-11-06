import { createFileRoute } from "@tanstack/react-router";
import { DashShell } from "@/components/dfx/DashShell";
import { ProGate } from "@/components/dfx/ProGate";
import { EconomicCalendar } from "@/components/dfx/calendar/EconomicCalendar";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({
    meta: [
      { title: "Economic Calendar — DFX" },
      { name: "description", content: "Focus on the events that can move your sessions and liquidity." },
    ],
  }),
  component: Cal,
});

function Cal() {
  return (
    <DashShell
      title="Economic Calendar"
      subtitle="Focus on the events that can move your sessions and liquidity."
    >
      <ProGate featureName="Economic Calendar">
        <EconomicCalendar />
      </ProGate>
    </DashShell>
  );
}
