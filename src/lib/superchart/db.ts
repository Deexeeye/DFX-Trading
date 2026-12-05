import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_SUPERCHART_PREFS,
  type DrawingTemplate,
  type IndicatorTemplate,
  type SuperchartAlert,
  type SuperchartDrawing,
  type SuperchartPreferences,
  type SuperchartSettingsTemplate,
  type SuperchartWatchlistGroup,
  type SuperchartWorkspaceLayout,
} from "@/components/dfx/superchart/types";
import { DEFAULT_WATCHLIST_CATALOG } from "@/components/dfx/backtest-live/types";

const PFX = "dfx_supercharts_v1";
const key = (userId: string | undefined, suffix: string) => `${PFX}_${userId || "guest"}_${suffix}`;

/* ---------------- LAYOUTS (Save / Rename / Duplicate / Delete / Load) ---------------- */
export async function loadLayouts(userId?: string): Promise<SuperchartWorkspaceLayout[]> {
  try {
    if (userId) {
      const { data, error } = await (supabase as any)
        .from("superchart_layouts")
        .select("*")
        .order("updated_at", { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped: SuperchartWorkspaceLayout[] = data.map((row: any) => ({
          id: row.id,
          name: row.name,
          symbol: row.symbol,
          timeframe: row.timeframe,
          chartType: row.chart_type,
          indicators: row.indicators ?? [],
          prefs: { ...DEFAULT_SUPERCHART_PREFS, ...(row.settings ?? {}), theme: row.theme || "dark" },
          compareSymbols: row.replay_state?.compareSymbols ?? [],
          replayIndex: row.replay_state?.replayIndex,
          replayDate: row.replay_state?.replayDate,
          updatedAt: row.updated_at,
        }));
        localStorage.setItem(key(userId, "layouts"), JSON.stringify(mapped));
        return mapped;
      }
    }
  } catch {
    // Fallback cleanly to localStorage if remote table hasn't been migrated yet
  }

  try {
    const raw = localStorage.getItem(key(userId, "layouts"));
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length > 0) return arr;
    }
  } catch {
    // ignore
  }

  return [
    {
      id: "default-layout",
      name: "Superchart 1",
      symbol: "BTCUSD",
      timeframe: "15m",
      chartType: "candlestick",
      indicators: [],
      prefs: DEFAULT_SUPERCHART_PREFS,
      compareSymbols: [],
      updatedAt: new Date().toISOString(),
    },
  ];
}

export async function saveLayout(layout: SuperchartWorkspaceLayout, userId?: string): Promise<void> {
  const updated = { ...layout, updatedAt: new Date().toISOString() };
  try {
    const existingRaw = localStorage.getItem(key(userId, "layouts"));
    const list: SuperchartWorkspaceLayout[] = existingRaw ? JSON.parse(existingRaw) : [];
    const idx = list.findIndex((x) => x.id === updated.id);
    if (idx >= 0) list[idx] = updated;
    else list.unshift(updated);
    localStorage.setItem(key(userId, "layouts"), JSON.stringify(list));
  } catch {
    // ignore
  }

  try {
    if (userId) {
      await (supabase as any).from("superchart_layouts").upsert({
        id: isUuid(updated.id) ? updated.id : undefined,
        user_id: userId,
        name: updated.name,
        symbol: updated.symbol,
        timeframe: updated.timeframe,
        chart_type: updated.chartType,
        theme: updated.prefs.theme,
        indicators: updated.indicators,
        settings: updated.prefs,
        replay_state: {
          compareSymbols: updated.compareSymbols,
          replayIndex: updated.replayIndex,
          replayDate: updated.replayDate,
        },
        updated_at: updated.updatedAt,
      });
    }
  } catch {
    // localStorage stays intact cleanly
  }
}

export async function deleteLayoutById(layoutId: string, userId?: string): Promise<void> {
  try {
    const raw = localStorage.getItem(key(userId, "layouts"));
    if (raw) {
      const list = (JSON.parse(raw) as SuperchartWorkspaceLayout[]).filter((x) => x.id !== layoutId);
      localStorage.setItem(key(userId, "layouts"), JSON.stringify(list));
    }
    if (userId && isUuid(layoutId)) {
      await (supabase as any).from("superchart_layouts").delete().eq("id", layoutId);
    }
  } catch {
    // ignore
  }
}

/* ---------------- DRAWINGS PERSISTENCE ---------------- */
export async function loadSuperchartDrawings(userId?: string): Promise<SuperchartDrawing[]> {
  try {
    if (userId) {
      const { data, error } = await (supabase as any).from("superchart_drawings").select("*");
      if (!error && Array.isArray(data)) {
        const mapped: SuperchartDrawing[] = data.map((r: any) => ({
          id: r.id,
          symbol: r.symbol,
          timeframe: r.timeframe,
          toolType: r.tool_type,
          anchors: r.anchors ?? [],
          style: r.style ?? {},
          locked: Boolean(r.locked),
          visible: r.visible !== false,
          createdAt: r.created_at,
        }));
        localStorage.setItem(key(userId, "drawings"), JSON.stringify(mapped));
        return mapped;
      }
    }
  } catch {
    // ignore
  }

  try {
    const raw = localStorage.getItem(key(userId, "drawings"));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export async function persistSuperchartDrawings(drawings: SuperchartDrawing[], userId?: string): Promise<void> {
  try {
    localStorage.setItem(key(userId, "drawings"), JSON.stringify(drawings));
  } catch {
    // ignore
  }
}

export async function upsertSingleDrawing(d: SuperchartDrawing, userId?: string): Promise<void> {
  try {
    if (userId) {
      await (supabase as any).from("superchart_drawings").upsert({
        id: isUuid(d.id) ? d.id : undefined,
        user_id: userId,
        symbol: d.symbol,
        timeframe: d.timeframe,
        tool_type: d.toolType,
        anchors: d.anchors,
        style: d.style,
        locked: d.locked,
        visible: d.visible,
        created_at: d.createdAt,
      });
    }
  } catch {
    // localStorage handled cleanly
  }
}

export async function deleteSingleDrawingDb(id: string, userId?: string): Promise<void> {
  try {
    if (userId && isUuid(id)) {
      await (supabase as any).from("superchart_drawings").delete().eq("id", id);
    }
  } catch {
    // ignore
  }
}

/* ---------------- WATCHLISTS (Multiple Named Watchlists) ---------------- */
export async function loadWatchlistGroups(userId?: string): Promise<SuperchartWatchlistGroup[]> {
  try {
    if (userId) {
      const { data, error } = await (supabase as any).from("superchart_watchlists").select("*");
      if (!error && Array.isArray(data) && data.length > 0) {
        const remote = data.map((r: any) => ({
          id: r.id,
          name: r.name,
          symbols: Array.isArray(r.symbols) ? r.symbols : [],
        }));
        return ensureForexWatchlistGroup(remote);
      }
    }
  } catch {
    // fallback below
  }

  try {
    const raw = localStorage.getItem(key(userId, "watchlists"));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return ensureForexWatchlistGroup(parsed);
    }
  } catch {
    // ignore
  }

  return [
    {
      id: "main-wl",
      name: "DFX Watchlist",
      symbols: DEFAULT_WATCHLIST_CATALOG.map((s) => s.symbol),
    },
    {
      id: "forex-wl",
      name: "Forex Majors",
      symbols: ["EURUSD", "GBPUSD", "USDCHF", "USDJPY", "AUDUSD", "USDCAD", "NZDUSD"],
    },
    {
      id: "crypto-wl",
      name: "Crypto Majors",
      symbols: ["BTCUSD", "ETHUSD", "SOLUSD"],
    },
  ];
}

function ensureForexWatchlistGroup(groups: SuperchartWatchlistGroup[]): SuperchartWatchlistGroup[] {
  const hasForexGroup = groups.some(
    (g) => g.id === "forex-wl" || g.name.toLowerCase().includes("forex"),
  );
  if (hasForexGroup) return groups;
  return [
    ...groups,
    {
      id: "forex-wl",
      name: "Forex Majors",
      symbols: ["EURUSD", "GBPUSD", "USDCHF", "USDJPY", "AUDUSD", "USDCAD", "NZDUSD"],
    },
  ];
}

export async function saveWatchlistGroups(groups: SuperchartWatchlistGroup[], userId?: string): Promise<void> {
  try {
    localStorage.setItem(key(userId, "watchlists"), JSON.stringify(groups));
    if (userId) {
      for (const g of groups) {
        await (supabase as any).from("superchart_watchlists").upsert({
          id: isUuid(g.id) ? g.id : undefined,
          user_id: userId,
          name: g.name,
          symbols: g.symbols,
        });
      }
    }
  } catch {
    // ignore
  }
}

/* ---------------- ALERTS & REAL EVALUATION ---------------- */
export async function loadAlerts(userId?: string): Promise<SuperchartAlert[]> {
  try {
    if (userId) {
      const { data, error } = await (supabase as any)
        .from("superchart_alerts")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        return data.map((r: any): SuperchartAlert => ({
          id: r.id,
          symbol: r.symbol,
          condition: r.condition,
          targetValue: Number(r.target_value),
          ...(r.indicator_id != null ? { indicatorId: r.indicator_id } : {}),
          ...(r.expires_at != null ? { expiresAt: r.expires_at } : {}),
          status: r.status,
          ...(r.triggered_at != null ? { triggeredAt: r.triggered_at } : {}),
          ...(r.trigger_price != null ? { triggerPrice: Number(r.trigger_price) } : {}),
          ...(r.note != null ? { note: r.note } : {}),
          createdAt: r.created_at,
        }));
      }
    }
  } catch {
    // fallback below
  }

  try {
    const raw = localStorage.getItem(key(userId, "alerts"));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export async function saveAlerts(alerts: SuperchartAlert[], userId?: string): Promise<void> {
  try {
    localStorage.setItem(key(userId, "alerts"), JSON.stringify(alerts));
  } catch {
    // ignore
  }
}

export async function upsertAlertDb(alert: SuperchartAlert, userId?: string): Promise<void> {
  try {
    if (userId) {
      await (supabase as any).from("superchart_alerts").upsert({
        id: isUuid(alert.id) ? alert.id : undefined,
        user_id: userId,
        symbol: alert.symbol,
        condition: alert.condition,
        target_value: alert.targetValue,
        indicator_id: alert.indicatorId,
        expires_at: alert.expiresAt,
        status: alert.status,
        triggered_at: alert.triggeredAt,
        trigger_price: alert.triggerPrice,
        note: alert.note,
      });
    }
  } catch {
    // ignore
  }
}

/* ---------------- INDICATOR & DRAWING TEMPLATES ---------------- */
export function loadIndicatorTemplates(userId?: string): IndicatorTemplate[] {
  try {
    const raw = localStorage.getItem(key(userId, "ind_templates"));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function saveIndicatorTemplates(templates: IndicatorTemplate[], userId?: string): void {
  try {
    localStorage.setItem(key(userId, "ind_templates"), JSON.stringify(templates));
  } catch {
    // ignore
  }
}

export function loadDrawingTemplates(userId?: string): DrawingTemplate[] {
  try {
    const raw = localStorage.getItem(key(userId, "draw_templates"));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function saveDrawingTemplates(templates: DrawingTemplate[], userId?: string): void {
  try {
    localStorage.setItem(key(userId, "draw_templates"), JSON.stringify(templates));
  } catch {
    // ignore
  }
}

export function loadRecentSymbols(userId?: string): string[] {
  try {
    const raw = localStorage.getItem(key(userId, "recent_syms"));
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return ["BTCUSD", "XAUUSD", "EURUSD", "NAS100"];
}

export function recordRecentSymbol(symbol: string, userId?: string): string[] {
  const prev = loadRecentSymbols(userId).filter((s) => s !== symbol);
  const next = [symbol, ...prev].slice(0, 8);
  try {
    localStorage.setItem(key(userId, "recent_syms"), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadChartPrefs(userId?: string): SuperchartPreferences {
  try {
    const raw = localStorage.getItem(key(userId, "chart_prefs"));
    if (raw) {
      return { ...DEFAULT_SUPERCHART_PREFS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_SUPERCHART_PREFS };
}

export function saveChartPrefs(prefs: SuperchartPreferences, userId?: string): void {
  try {
    localStorage.setItem(key(userId, "chart_prefs"), JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadChartTemplates(userId?: string): SuperchartSettingsTemplate[] {
  try {
    const raw = localStorage.getItem(key(userId, "chart_templates"));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveChartTemplates(templates: SuperchartSettingsTemplate[], userId?: string): void {
  try {
    localStorage.setItem(key(userId, "chart_templates"), JSON.stringify(templates));
  } catch {
    // ignore
  }
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}
