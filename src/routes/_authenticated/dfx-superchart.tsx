import { Suspense, lazy, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { DashShell } from "@/components/dfx/DashShell";

const LazySuperchartWorkspace = lazy(() =>
  import("@/components/dfx/superchart/SuperchartWorkspace").then((m) => ({
    default: m.SuperchartWorkspace,
  })),
);

export const Route = createFileRoute("/_authenticated/dfx-superchart")({
  head: () => ({
    meta: [
      { title: "DFX Superchart — Professional Charting Terminal" },
      {
        name: "description",
        content:
          "DFX Superchart independent institutional charting platform with TradingView-style UI, 80+ drawing tools, 25+ technical indicators, bar replay, and strategy testing.",
      },
    ],
  }),
  component: DfxSuperchartRoute,
});

function DfxSuperchartRoute() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <DashShell
      title="DFX Superchart"
      subtitle="Multi-asset Supercharts with 25+ indicators, full drawing tools, Strategy Tester, and Bar Replay."
    >
      {mounted ? (
        <Suspense
          fallback={
            <div
              style={{
                height: "calc(100vh - 110px)",
                minHeight: 540,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "#131722",
                color: "#D1D4DC",
                borderRadius: 8,
                border: "1px solid #2A2E39",
                fontSize: 13,
              }}
            >
              Initializing DFX Superchart Workspace...
            </div>
          }
        >
          <LazySuperchartWorkspace />
        </Suspense>
      ) : (
        <div
          style={{
            height: "calc(100vh - 110px)",
            minHeight: 540,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#131722",
            color: "#D1D4DC",
            borderRadius: 8,
            border: "1px solid #2A2E39",
            fontSize: 13,
          }}
        >
          Loading DFX Superchart...
        </div>
      )}
    </DashShell>
  );
}
