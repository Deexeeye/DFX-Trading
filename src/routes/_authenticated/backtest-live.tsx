import { createFileRoute } from "@tanstack/react-router";
import { DashShell } from "@/components/dfx/DashShell";
import { BacktestLiveWorkspace } from "@/components/dfx/backtest-live/BacktestLiveWorkspace";

export const Route = createFileRoute("/_authenticated/backtest-live")({
  head: () => ({
    meta: [
      { title: "Backtest Live — DFX Trading" },
      {
        name: "description",
        content:
          "DFX Trading Supercharts workspace with 100% free Bar Replay, interactive drawing tools, watchlist, and virtual trade execution.",
      },
    ],
    links: [{ rel: "icon", href: "/backtest-live-icon.svg", type: "image/svg+xml" }],
  }),
  component: BacktestLiveRoute,
});

function BacktestLiveRoute() {
  return (
    <DashShell
      title="Backtest Live"
      subtitle="Free historical Bar Replay, multi-timeframe Supercharts, and virtual execution."
    >
      {/* 100% Free inside DFX — never wrapped in ProGate */}
      <BacktestLiveWorkspace />
    </DashShell>
  );
}
