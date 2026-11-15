import React from "react";
import "./antigravity-sections.css";

// ============================================================================
// Custom Minimalist 1.5px Charcoal Line-Art Vector Illustrations
// ============================================================================

/** 1. Dashboard: Minimalist browser window, traffic-light dots, 3 metric blocks, dashed rising chart */
export function DashboardIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Browser window frame */}
      <rect x="22" y="14" width="156" height="92" rx="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Header bar divider */}
      <line x1="22" y1="32" x2="178" y2="32" stroke="#E5E7EB" strokeWidth="1" />
      {/* Traffic light dots */}
      <circle cx="32" cy="23" r="2.5" fill="#EF4444" />
      <circle cx="40" cy="23" r="2.5" fill="#F59E0B" />
      <circle cx="48" cy="23" r="2.5" fill="#10B981" />
      {/* 3 Metric blocks */}
      <rect x="30" y="38" width="40" height="15" rx="3" fill="#F9FAFB" stroke="#E5E7EB" strokeWidth="1" />
      <line x1="36" y1="45" x2="52" y2="45" stroke="#9CA3AF" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="56" y1="45" x2="64" y2="45" stroke="#10B981" strokeWidth="1.5" strokeLinecap="round" />

      <rect x="76" y="38" width="40" height="15" rx="3" fill="#F9FAFB" stroke="#E5E7EB" strokeWidth="1" />
      <line x1="82" y1="45" x2="98" y2="45" stroke="#9CA3AF" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="102" y1="45" x2="110" y2="45" stroke="#1F2937" strokeWidth="1.5" strokeLinecap="round" />

      <rect x="122" y="38" width="48" height="15" rx="3" fill="#F9FAFB" stroke="#E5E7EB" strokeWidth="1" />
      <line x1="128" y1="45" x2="148" y2="45" stroke="#9CA3AF" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="152" y1="45" x2="164" y2="45" stroke="#2563EB" strokeWidth="1.5" strokeLinecap="round" />

      {/* Subtle chart gridlines */}
      <line x1="30" y1="70" x2="170" y2="70" stroke="#F3F4F6" strokeWidth="1" strokeDasharray="2 2" />
      <line x1="30" y1="88" x2="170" y2="88" stroke="#F3F4F6" strokeWidth="1" strokeDasharray="2 2" />

      {/* Soft area under chart */}
      <path d="M32 94 L62 86 L96 74 L130 78 L162 58 L168 62 L168 98 L32 98 Z" fill="#EEF2FF" opacity="0.65" />

      {/* Dashed rising line chart */}
      <path
        d="M32 94 L62 86 L96 74 L130 78 L162 58"
        stroke="#1F2937"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Circular nodes */}
      <circle cx="32" cy="94" r="2.5" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      <circle cx="62" cy="86" r="2.5" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      <circle cx="96" cy="74" r="2.5" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      <circle cx="130" cy="78" r="2.5" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      <circle cx="162" cy="58" r="3.5" fill="#10B981" stroke="#1F2937" strokeWidth="1.5" />
    </svg>
  );
}

/** 2. Daily Journal: Vertical document sheet, horizontal text lines, circular checkmark badge */
export function DailyJournalIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Document sheet */}
      <rect x="58" y="14" width="84" height="92" rx="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Folded top-right corner */}
      <path d="M126 14 L142 30 L126 30 Z" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Title bar */}
      <line x1="70" y1="26" x2="108" y2="26" stroke="#1F2937" strokeWidth="2.5" strokeLinecap="round" />
      {/* Date badge */}
      <rect x="70" y="34" width="34" height="7" rx="2" fill="#DCFCE7" />
      <line x1="74" y1="37.5" x2="98" y2="37.5" stroke="#16A34A" strokeWidth="1" strokeLinecap="round" />
      {/* Horizontal lines */}
      <line x1="70" y1="48" x2="130" y2="48" stroke="#4B5563" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="70" y1="56" x2="124" y2="56" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="70" y1="64" x2="130" y2="64" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="70" y1="72" x2="114" y2="72" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      {/* Circular checkmark badge at bottom */}
      <circle cx="100" cy="88" r="9" fill="#10B981" stroke="#1F2937" strokeWidth="1.5" />
      <path d="M96 88 L99 91 L105 85" stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 3. Trading Journal: Screen frame with green & coral-red candlestick bars */
export function TradingJournalIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Screen frame */}
      <rect x="22" y="14" width="156" height="92" rx="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Header bar */}
      <line x1="22" y1="28" x2="178" y2="28" stroke="#E5E7EB" strokeWidth="1" />
      <line x1="32" y1="21" x2="58" y2="21" stroke="#1F2937" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="168" cy="21" r="2.5" fill="#EF4444" />
      {/* Chart grid background */}
      <line x1="24" y1="50" x2="176" y2="50" stroke="#F3F4F6" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="24" y1="74" x2="176" y2="74" stroke="#F3F4F6" strokeWidth="1" strokeDasharray="3 3" />

      {/* Candlestick 1: Green Bullish */}
      <line x1="46" y1="38" x2="46" y2="52" stroke="#1F2937" strokeWidth="1.2" />
      <line x1="46" y1="74" x2="46" y2="86" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="40" y="52" width="12" height="22" rx="1.5" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />

      {/* Candlestick 2: Coral-Red Bearish */}
      <line x1="72" y1="46" x2="72" y2="58" stroke="#1F2937" strokeWidth="1.2" />
      <line x1="72" y1="78" x2="72" y2="90" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="66" y="58" width="12" height="20" rx="1.5" fill="#EF4444" stroke="#1F2937" strokeWidth="1.2" />

      {/* Candlestick 3: Green Bullish */}
      <line x1="98" y1="36" x2="98" y2="44" stroke="#1F2937" strokeWidth="1.2" />
      <line x1="98" y1="68" x2="98" y2="80" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="92" y="44" width="12" height="24" rx="1.5" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />

      {/* Candlestick 4: Green Strong Bullish */}
      <line x1="124" y1="32" x2="124" y2="38" stroke="#1F2937" strokeWidth="1.2" />
      <line x1="124" y1="64" x2="124" y2="76" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="120" y="38" width="12" height="26" rx="1.5" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />

      {/* Candlestick 5: Coral-Red Bearish */}
      <line x1="150" y1="42" x2="150" y2="48" stroke="#1F2937" strokeWidth="1.2" />
      <line x1="150" y1="66" x2="150" y2="78" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="144" y="48" width="12" height="18" rx="1.5" fill="#EF4444" stroke="#1F2937" strokeWidth="1.2" />
    </svg>
  );
}

/** 4. My Portfolio: Line-art pie chart next to 4 horizontal stacked progress bars */
export function PortfolioIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Left side: Pie chart */}
      <circle cx="62" cy="60" r="32" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Sky-blue pie slice (approx 40%) */}
      <path d="M62 60 L62 28 A32 32 0 0 1 94 60 Z" fill="#BAE6FD" stroke="#1F2937" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Emerald slice (approx 35%) */}
      <path d="M62 60 L94 60 A32 32 0 0 1 42 85 Z" fill="#BBF7D0" stroke="#1F2937" strokeWidth="1.5" strokeLinejoin="round" />
      {/* White slice with charcoal border */}
      <path d="M62 60 L42 85 A32 32 0 0 1 62 28 Z" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Donut hole with blue center dot */}
      <circle cx="62" cy="60" r="14" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      <circle cx="62" cy="60" r="3" fill="#2563EB" />

      {/* Right side: 4 horizontal stacked progress bars */}
      <rect x="112" y="32" width="66" height="9" rx="4.5" fill="#F3F4F6" stroke="#E5E7EB" strokeWidth="1" />
      <rect x="112" y="32" width="52" height="9" rx="4.5" fill="#38BDF8" stroke="#1F2937" strokeWidth="1.2" />

      <rect x="112" y="46" width="66" height="9" rx="4.5" fill="#F3F4F6" stroke="#E5E7EB" strokeWidth="1" />
      <rect x="112" y="46" width="40" height="9" rx="4.5" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />

      <rect x="112" y="60" width="66" height="9" rx="4.5" fill="#F3F4F6" stroke="#E5E7EB" strokeWidth="1" />
      <rect x="112" y="60" width="28" height="9" rx="4.5" fill="#F59E0B" stroke="#1F2937" strokeWidth="1.2" />

      <rect x="112" y="74" width="66" height="9" rx="4.5" fill="#F3F4F6" stroke="#E5E7EB" strokeWidth="1" />
      <rect x="112" y="74" width="46" height="9" rx="4.5" fill="#818CF8" stroke="#1F2937" strokeWidth="1.2" />
    </svg>
  );
}

/** 5. Notebook: Two side-by-side vertical note cards with bulleted and lined rows */
export function NotebookIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Left note card with bulleted rows */}
      <rect x="36" y="16" width="58" height="88" rx="5" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      <line x1="46" y1="28" x2="68" y2="28" stroke="#1F2937" strokeWidth="2.2" strokeLinecap="round" />

      <circle cx="48" cy="40" r="2" fill="#2563EB" stroke="#1F2937" strokeWidth="1" />
      <line x1="56" y1="40" x2="82" y2="40" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" />

      <circle cx="48" cy="52" r="2" fill="#10B981" stroke="#1F2937" strokeWidth="1" />
      <line x1="56" y1="52" x2="84" y2="52" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" />

      <circle cx="48" cy="64" r="2" fill="#F59E0B" stroke="#1F2937" strokeWidth="1" />
      <line x1="56" y1="64" x2="80" y2="64" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" />

      <circle cx="48" cy="76" r="2" fill="#EF4444" stroke="#1F2937" strokeWidth="1" />
      <line x1="56" y1="76" x2="78" y2="76" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" />

      {/* Right note card with lined rows & bookmark tag */}
      <rect x="106" y="16" width="58" height="88" rx="5" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Amber bookmark tag */}
      <path d="M142 16 L154 16 L154 30 L148 26 L142 30 Z" fill="#F59E0B" stroke="#1F2937" strokeWidth="1.2" />
      <line x1="116" y1="28" x2="136" y2="28" stroke="#1F2937" strokeWidth="2.2" strokeLinecap="round" />

      <line x1="116" y1="40" x2="152" y2="40" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="116" y1="50" x2="152" y2="50" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="116" y1="60" x2="148" y2="60" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="116" y1="70" x2="152" y2="70" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="116" y1="80" x2="140" y2="80" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 6. Analytics: X/Y axis bar chart with 4 vertical bars and hovering magnifying glass */
export function AnalyticsIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* X/Y Axis */}
      <line x1="36" y1="20" x2="36" y2="94" stroke="#1F2937" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="36" y1="94" x2="164" y2="94" stroke="#1F2937" strokeWidth="1.5" strokeLinecap="round" />

      {/* Axis markers */}
      <line x1="32" y1="40" x2="36" y2="40" stroke="#1F2937" strokeWidth="1.2" />
      <line x1="32" y1="66" x2="36" y2="66" stroke="#1F2937" strokeWidth="1.2" />

      {/* 4 Vertical bars */}
      <rect x="48" y="64" width="16" height="30" rx="2" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="74" y="48" width="16" height="46" rx="2" fill="#BAE6FD" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="100" y="36" width="16" height="58" rx="2" fill="#BBF7D0" stroke="#1F2937" strokeWidth="1.2" />
      <rect x="126" y="24" width="16" height="70" rx="2" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />

      {/* Hovering magnifying glass over top right bar */}
      <circle cx="146" cy="34" r="14" fill="#FFFFFF" fillOpacity="0.85" stroke="#1F2937" strokeWidth="1.5" />
      <circle cx="146" cy="34" r="2" fill="#2563EB" />
      <line x1="140" y1="34" x2="152" y2="34" stroke="#2563EB" strokeWidth="1" strokeDasharray="1 1" />
      <line x1="156" y1="44" x2="168" y2="56" stroke="#1F2937" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** 7. Position Calculator: Line-art calculator displaying RISK 1.0% with 3x4 grid buttons */
export function CalculatorIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Calculator Body */}
      <rect x="64" y="12" width="72" height="96" rx="7" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Screen */}
      <rect x="72" y="20" width="56" height="22" rx="4" fill="#1F2937" stroke="#1F2937" strokeWidth="1" />
      <text x="76" y="29" fill="#9CA3AF" fontSize="6" fontFamily="sans-serif" fontWeight="600">FX LOT</text>
      <text x="124" y="38" fill="#10B981" fontSize="9.5" fontFamily="monospace" fontWeight="700" textAnchor="end">
        RISK 1.0%
      </text>

      {/* 3x4 Circular Button Grid */}
      <circle cx="79" cy="52" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="100" cy="52" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="121" cy="52" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />

      <circle cx="79" cy="65" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="100" cy="65" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="121" cy="65" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />

      <circle cx="79" cy="78" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="100" cy="78" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="121" cy="78" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />

      <circle cx="79" cy="91" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="100" cy="91" r="4" fill="#F3F4F6" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="121" cy="91" r="4" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />
    </svg>
  );
}

/** 8. Economic Calendar: Minimalist calendar grid with 2 highlighted date dots (emerald green & amber) */
export function CalendarIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Calendar body */}
      <rect x="54" y="14" width="92" height="92" rx="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Header tab */}
      <path
        d="M54 22 C54 17.6 57.6 14 62 14 L138 14 C142.4 14 146 17.6 146 22 L146 34 L54 34 Z"
        fill="#F3F4F6"
        stroke="#1F2937"
        strokeWidth="1.5"
      />
      {/* Binder loops */}
      <rect x="74" y="10" width="6" height="8" rx="2" fill="#1F2937" />
      <rect x="120" y="10" width="6" height="8" rx="2" fill="#1F2937" />
      <line x1="88" y1="24" x2="112" y2="24" stroke="#1F2937" strokeWidth="2" strokeLinecap="round" />

      {/* Grid of date dots/squares */}
      <circle cx="68" cy="46" r="3" fill="#E5E7EB" />
      <circle cx="82" cy="46" r="3" fill="#E5E7EB" />
      <circle cx="96" cy="46" r="3" fill="#E5E7EB" />
      <circle cx="110" cy="46" r="3" fill="#E5E7EB" />
      <circle cx="124" cy="46" r="3" fill="#E5E7EB" />

      <circle cx="68" cy="60" r="3" fill="#E5E7EB" />
      {/* Highlighted Emerald Green Date Dot */}
      <circle cx="82" cy="60" r="5" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />
      <circle cx="96" cy="60" r="3" fill="#E5E7EB" />
      <circle cx="110" cy="60" r="3" fill="#E5E7EB" />
      <circle cx="124" cy="60" r="3" fill="#E5E7EB" />

      <circle cx="68" cy="74" r="3" fill="#E5E7EB" />
      <circle cx="82" cy="74" r="3" fill="#E5E7EB" />
      <circle cx="96" cy="74" r="3" fill="#E5E7EB" />
      <circle cx="110" cy="74" r="3" fill="#E5E7EB" />
      {/* Highlighted Amber Date Dot */}
      <circle cx="124" cy="74" r="5" fill="#F59E0B" stroke="#1F2937" strokeWidth="1.2" />

      <circle cx="68" cy="88" r="3" fill="#E5E7EB" />
      <circle cx="82" cy="88" r="3" fill="#E5E7EB" />
      <circle cx="96" cy="88" r="3" fill="#E5E7EB" />
      <circle cx="110" cy="88" r="3" fill="#E5E7EB" />
      <circle cx="124" cy="88" r="3" fill="#E5E7EB" />
    </svg>
  );
}

/** 9. Coupons: Perforated ticket stub showing 25% on the left and two dots on the right */
export function CouponsIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Perforated ticket body with notches */}
      <path
        d="M36 28 L110 28 A8 8 0 0 1 126 28 L164 28 C167.3 28 170 30.7 170 34 L170 86 C170 89.3 167.3 92 164 92 L126 92 A8 8 0 0 1 110 92 L36 92 C32.7 92 30 89.3 30 86 L30 34 C30 30.7 32.7 28 36 28 Z"
        fill="#FFFFFF"
        stroke="#1F2937"
        strokeWidth="1.5"
      />
      {/* Dashed vertical perforation */}
      <line x1="118" y1="28" x2="118" y2="92" stroke="#1F2937" strokeWidth="1.5" strokeDasharray="3 3" />

      {/* Left side: 25% text */}
      <text x="74" y="64" fill="#1F2937" fontSize="26" fontWeight="800" fontFamily="sans-serif" textAnchor="middle">
        25%
      </text>
      <text x="74" y="78" fill="#6B7280" fontSize="8" fontWeight="700" letterSpacing="1" fontFamily="sans-serif" textAnchor="middle">
        OFF PLAN
      </text>

      {/* Right side: two neat dots and accent star */}
      <circle cx="144" cy="46" r="4.5" fill="#1F2937" stroke="#1F2937" strokeWidth="1" />
      <circle cx="144" cy="74" r="4.5" fill="#F59E0B" stroke="#1F2937" strokeWidth="1" />
      <path d="M144 56 L145.5 59.5 L149 60 L146.5 62.5 L147 66 L144 64 L141 66 L141.5 62.5 L139 60 L142.5 59.5 Z" fill="#2563EB" />
    </svg>
  );
}

/** 10. Payout Dashboard: Browser card with red/yellow dots, $ 12,480, dashed trendline, upward arrow */
export function PayoutDashboardIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Browser card */}
      <rect x="28" y="16" width="144" height="88" rx="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      {/* Header with red & yellow dots */}
      <line x1="28" y1="34" x2="172" y2="34" stroke="#E5E7EB" strokeWidth="1" />
      <circle cx="40" cy="25" r="2.5" fill="#EF4444" />
      <circle cx="48" cy="25" r="2.5" fill="#F59E0B" />

      {/* Metric header & amount */}
      <text x="40" y="48" fill="#6B7280" fontSize="8" fontWeight="600" fontFamily="sans-serif">
        NET PAYOUT CLEARED
      </text>
      <text x="40" y="69" fill="#111827" fontSize="21" fontWeight="800" fontFamily="sans-serif">
        $ 12,480
      </text>

      {/* Dashed upward trendline */}
      <path
        d="M40 88 L72 82 L106 74 L142 66 L158 52"
        stroke="#1F2937"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Protruding Upward Arrow in top-right corner */}
      <circle cx="162" cy="18" r="11" fill="#10B981" stroke="#1F2937" strokeWidth="1.5" />
      <path d="M158 22 L166 14 M166 14 L160 14 M166 14 L166 20" stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 11. Payout Journal: Ledger table with $ coin icon at top center and two columns of horizontal transaction lines */
export function PayoutJournalIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Ledger table */}
      <rect x="28" y="16" width="144" height="88" rx="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />

      {/* Coin icon at top center */}
      <circle cx="100" cy="28" r="9" fill="#38BDF8" stroke="#1F2937" strokeWidth="1.5" />
      <text x="100" y="32" fill="#FFFFFF" fontSize="11" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">
        $
      </text>

      {/* Header divider line */}
      <line x1="28" y1="42" x2="172" y2="42" stroke="#E5E7EB" strokeWidth="1" />
      {/* Vertical column divider */}
      <line x1="95" y1="42" x2="95" y2="104" stroke="#E5E7EB" strokeWidth="1" strokeDasharray="2 2" />

      {/* Two columns of transaction lines */}
      <line x1="40" y1="54" x2="80" y2="54" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="106" cy="54" r="2.5" fill="#10B981" />
      <line x1="114" y1="54" x2="160" y2="54" stroke="#111827" strokeWidth="1.5" strokeLinecap="round" />

      <line x1="40" y1="68" x2="72" y2="68" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="106" cy="68" r="2.5" fill="#10B981" />
      <line x1="114" y1="68" x2="152" y2="68" stroke="#111827" strokeWidth="1.5" strokeLinecap="round" />

      <line x1="40" y1="82" x2="86" y2="82" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="106" cy="82" r="2.5" fill="#10B981" />
      <line x1="114" y1="82" x2="158" y2="82" stroke="#111827" strokeWidth="1.5" strokeLinecap="round" />

      <line x1="40" y1="96" x2="68" y2="96" stroke="#9CA3AF" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="106" cy="96" r="2.5" fill="#10B981" />
      <line x1="114" y1="96" x2="148" y2="96" stroke="#111827" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 12. Backtesting Simulator: Clock face with dashed counterclockwise arrow arching over the top, jagged chart line intersecting bottom */
export function BacktestingIllustration() {
  return (
    <svg viewBox="0 0 200 120" className="dfx-ag-svg" fill="none" aria-hidden="true">
      {/* Clock face */}
      <circle cx="100" cy="56" r="30" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.5" />
      <circle cx="100" cy="56" r="2.5" fill="#1F2937" />

      {/* Clock hands */}
      <line x1="100" y1="56" x2="100" y2="38" stroke="#1F2937" strokeWidth="2" strokeLinecap="round" />
      <line x1="100" y1="56" x2="114" y2="56" stroke="#1F2937" strokeWidth="1.5" strokeLinecap="round" />

      {/* Clock ticks at 12, 3, 6, 9 */}
      <line x1="100" y1="28" x2="100" y2="32" stroke="#9CA3AF" strokeWidth="1.5" />
      <line x1="128" y1="56" x2="124" y2="56" stroke="#9CA3AF" strokeWidth="1.5" />
      <line x1="100" y1="84" x2="100" y2="80" stroke="#9CA3AF" strokeWidth="1.5" />
      <line x1="72" y1="56" x2="76" y2="56" stroke="#9CA3AF" strokeWidth="1.5" />

      {/* Dashed counterclockwise arrow arching over top */}
      <path d="M72 40 A36 36 0 0 1 128 40" stroke="#6366F1" strokeWidth="1.75" strokeDasharray="3 3" fill="none" />
      <path d="M68 36 L72 43 L78 39" fill="#6366F1" stroke="#1F2937" strokeWidth="1" strokeLinejoin="round" />

      {/* Jagged price chart line intersecting bottom */}
      <path
        d="M44 94 L68 84 L88 92 L108 78 L128 84 L154 66"
        stroke="#10B981"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="154" cy="66" r="3" fill="#10B981" stroke="#1F2937" strokeWidth="1.2" />
    </svg>
  );
}

// ============================================================================
// Main Antigravity Landing Page Sections Component
// ============================================================================

export function AntigravityLandingSections() {
  return (
    <div className="dfx-ag-root">
      {/* ----------------------------------------------------------------------
          SECTION 1: 6-Card Core Features Grid (3 cols × 2 rows)
          Placed immediately below the "Everything a serious trader needs, in one place" header
          ---------------------------------------------------------------------- */}
      <section id="features" className="dfx-ag-section bg-white">
        <div className="dfx-ag-wrap">
          <div className="dfx-ag-header">
            <div className="dfx-ag-eyebrow">
              <span className="dfx-ag-eyebrow-dot" />
              <span className="dfx-ag-eyebrow-text">Platform</span>
            </div>
            <h2 className="dfx-ag-title">Everything a serious trader needs, in one place</h2>
            <p className="dfx-ag-subtitle">Six tools, one dataset. No spreadsheets, no context switching.</p>
          </div>

          <div className="dfx-ag-grid-6">
            {/* 1. Dashboard */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-lavender">
                <DashboardIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Dashboard</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Real-time overview of trading activity</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Key performance metrics at a glance</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Central hub for all features</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 2. Daily Journal */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-sage">
                <DailyJournalIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Daily Journal</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Track mindset and routines</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Reflect on trading behavior</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Build consistency and discipline</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 3. Trading Journal */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-coral">
                <TradingJournalIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Trading Journal</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Log entries, exits, and risk</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Add notes, strategies, and screenshots</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Review and improve trade execution</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 4. My Portfolio */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-sky">
                <PortfolioIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">My Portfolio</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Monitor account performance</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Track profit and loss</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Manage capital allocation</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 5. Notebook */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-lavender">
                <NotebookIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Notebook</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Store strategies and trading rules</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Document lessons and ideas</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Organize knowledge in one place</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 6. Analytics */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-sage">
                <AnalyticsIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Analytics</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Win rate and performance metrics</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Strategy breakdown and comparison</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Identify strengths and weaknesses</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          SECTION 2: 3-Card Trading Tools Section
          Background: Subtle off-white (#F9FAFB) with top and bottom 1px borders
          ---------------------------------------------------------------------- */}
      <section id="tools" className="dfx-ag-section bg-offwhite">
        <div className="dfx-ag-wrap">
          <div className="dfx-ag-header">
            <div className="dfx-ag-eyebrow">
              <span className="dfx-ag-eyebrow-dot" />
              <span className="dfx-ag-eyebrow-text">Trading Tools</span>
            </div>
            <h2 className="dfx-ag-title">Sharper execution, every session.</h2>
            <p className="dfx-ag-subtitle">Precise calculations, real-time macro awareness, and platform perks at your fingertips.</p>
          </div>

          <div className="dfx-ag-grid-3">
            {/* 1. Position Calculator */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-lavender">
                <CalculatorIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Position Calculator</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Calculate lot size and risk instantly</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Maintain consistent risk management</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 2. Economic Calendar */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-sage">
                <CalendarIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Economic Calendar</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Stay updated with major market events</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Plan trades around key releases</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 3. Coupons */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-sand">
                <CouponsIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Coupons</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Access platform offers and benefits</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Exclusive partner discounts</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          SECTION 3: 2-Card Payout System Section
          Background: Pure white (#FFFFFF)
          ---------------------------------------------------------------------- */}
      <section id="payouts" className="dfx-ag-section bg-white">
        <div className="dfx-ag-wrap">
          <div className="dfx-ag-header">
            <div className="dfx-ag-eyebrow">
              <span className="dfx-ag-eyebrow-dot" />
              <span className="dfx-ag-eyebrow-text">Payout System</span>
            </div>
            <h2 className="dfx-ag-title">Track every dollar earned.</h2>
            <p className="dfx-ag-subtitle">Complete transparency on payouts, profit splits, and verified withdrawals across prop firms.</p>
          </div>

          <div className="dfx-ag-grid-2">
            {/* 1. Payout Dashboard */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-sage">
                <PayoutDashboardIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Payout Dashboard</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Track earnings and withdrawals</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Monitor payout performance</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* 2. Payout Journal */}
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-sky">
                <PayoutJournalIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Payout Journal</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Record payout history</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Maintain financial clarity</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          SECTION 4: 1-Card Coming Soon Section
          Background: Subtle off-white (#F9FAFB) with top and bottom 1px borders
          ---------------------------------------------------------------------- */}
      <section id="coming-soon" className="dfx-ag-section bg-offwhite">
        <div className="dfx-ag-wrap">
          <div className="dfx-ag-header">
            <div className="dfx-ag-eyebrow">
              <span className="dfx-ag-eyebrow-dot" />
              <span className="dfx-ag-eyebrow-text">Coming Soon</span>
            </div>
            <h2 className="dfx-ag-title">On the horizon.</h2>
            <p className="dfx-ag-subtitle">We are constantly engineering new capabilities to expand your edge.</p>
          </div>

          <div className="dfx-ag-grid-1">
            <div className="dfx-ag-card">
              <div className="dfx-ag-ill-box border-lavender">
                <span className="dfx-ag-soon-badge">SOON</span>
                <BacktestingIllustration />
              </div>
              <div className="dfx-ag-card-body">
                <h3 className="dfx-ag-card-title">Backtesting Simulator</h3>
                <ul className="dfx-ag-bullets">
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Test strategies using historical data</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Validate ideas before live trading</span>
                  </li>
                  <li className="dfx-ag-bullet-item">
                    <span className="dfx-ag-bullet-dash">—</span>
                    <span>Improve confidence and accuracy</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------------
          SECTION 5: Why Traders Choose DFX Antigravity (Benefits Bar + 3-Step Process)
          ---------------------------------------------------------------------- */}
      {/* Part A — Key Benefits Strip (White background) */}
      <section id="why-us" className="dfx-ag-section bg-white" style={{ paddingBottom: 54 }}>
        <div className="dfx-ag-wrap">
          <div className="dfx-ag-header">
            <div className="dfx-ag-eyebrow">
              <span className="dfx-ag-eyebrow-dot" />
              <span className="dfx-ag-eyebrow-text">Key Benefits</span>
            </div>
            <h2 className="dfx-ag-title">Why traders choose DFX Antigravity.</h2>
            <p className="dfx-ag-subtitle">Engineered specifically for disciplined traders who demand clean, structured execution.</p>
          </div>

          {/* 5-Column Segmented Key Benefits Bar */}
          <div className="dfx-ag-benefits-bar">
            <div className="dfx-ag-benefit-col">
              <span className="dfx-ag-benefit-dot" />
              <span className="dfx-ag-benefit-text">All-in-one trading system</span>
            </div>
            <div className="dfx-ag-benefit-col">
              <span className="dfx-ag-benefit-dot" />
              <span className="dfx-ag-benefit-text">Data-driven performance</span>
            </div>
            <div className="dfx-ag-benefit-col">
              <span className="dfx-ag-benefit-dot" />
              <span className="dfx-ag-benefit-text">Clean intuitive interface</span>
            </div>
            <div className="dfx-ag-benefit-col">
              <span className="dfx-ag-benefit-dot" />
              <span className="dfx-ag-benefit-text">Scalable for teams</span>
            </div>
            <div className="dfx-ag-benefit-col">
              <span className="dfx-ag-benefit-dot" />
              <span className="dfx-ag-benefit-text">Secure cloud access</span>
            </div>
          </div>
        </div>
      </section>

      {/* Part B — How It Works (Subtle faint grid background) */}
      <section id="steps" className="dfx-ag-section bg-grid-pattern">
        <div className="dfx-ag-wrap">
          <div className="dfx-ag-header">
            <div className="dfx-ag-eyebrow">
              <span className="dfx-ag-eyebrow-dot" />
              <span className="dfx-ag-eyebrow-text">How It Works</span>
            </div>
            <h2 className="dfx-ag-title">Three steps to consistency.</h2>
            <p className="dfx-ag-subtitle">A simple, repeatable cycle that turns raw trade executions into compounding proficiency.</p>
          </div>

          <div className="dfx-ag-steps-grid">
            {/* Step 1 */}
            <div className="dfx-ag-step-card">
              <span className="dfx-ag-step-watermark" aria-hidden="true">01</span>
              <div className="dfx-ag-step-top">
                <div className="dfx-ag-step-badge">
                  <span className="dfx-ag-step-badge-dot" />
                  <span>STEP 01</span>
                </div>
                <div className="dfx-ag-step-icon-btn" aria-hidden="true">↗</div>
              </div>
              <div className="dfx-ag-step-body">
                <h3 className="dfx-ag-step-title">Track Your Activity</h3>
                <p className="dfx-ag-step-desc">Log trades, routines, and strategies in one structured place.</p>
              </div>
              <div className="dfx-ag-step-footer">
                <span className="dfx-ag-step-next">next →</span>
              </div>
            </div>

            {/* Step 2 */}
            <div className="dfx-ag-step-card">
              <span className="dfx-ag-step-watermark" aria-hidden="true">02</span>
              <div className="dfx-ag-step-top">
                <div className="dfx-ag-step-badge">
                  <span className="dfx-ag-step-badge-dot" />
                  <span>STEP 02</span>
                </div>
                <div className="dfx-ag-step-icon-btn" aria-hidden="true">↗</div>
              </div>
              <div className="dfx-ag-step-body">
                <h3 className="dfx-ag-step-title">Analyze Your Data</h3>
                <p className="dfx-ag-step-desc">Use dashboards and analytics to surface what actually works.</p>
              </div>
              <div className="dfx-ag-step-footer">
                <span className="dfx-ag-step-next">next →</span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="dfx-ag-step-card">
              <span className="dfx-ag-step-watermark" aria-hidden="true">03</span>
              <div className="dfx-ag-step-top">
                <div className="dfx-ag-step-badge">
                  <span className="dfx-ag-step-badge-dot" />
                  <span>STEP 03</span>
                </div>
                <div className="dfx-ag-step-icon-btn" aria-hidden="true">↗</div>
              </div>
              <div className="dfx-ag-step-body">
                <h3 className="dfx-ag-step-title">Improve Performance</h3>
                <p className="dfx-ag-step-desc">Refine your edge with measurable, repeatable feedback loops.</p>
              </div>
              <div className="dfx-ag-step-footer">
                {/* No "next" text for step 3 */}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
