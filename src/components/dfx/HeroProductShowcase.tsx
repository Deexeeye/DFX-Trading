// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { useState, useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "motion/react";
import { isFreePromotionActive } from "@/lib/promotional-config";
import {
  LayoutGrid,
  BookOpen,
  Receipt,
  Briefcase,
  BarChart3,
  Calculator,
  Clock,
  ChevronRight,
  TrendingUp,
  Award,
  Target,
  Check,
  Flame,
  ArrowRight,
  Calendar as CalendarIcon,
} from "lucide-react";
import { LogoMark } from "./Logo";
import "./hero-showcase.css";

// Animated counter component for counting up from 0 to target value
function CountUp({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  duration = 1200,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
}) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let startTimestamp: number | null = null;
    let animId: number;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      // Ease out cubic
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(easedProgress * value);

      if (progress < 1) {
        animId = requestAnimationFrame(step);
      } else {
        setDisplayValue(value);
      }
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [value, duration]);

  const formatted =
    decimals > 0
      ? displayValue.toLocaleString("en-US", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : Math.round(displayValue).toLocaleString("en-US");

  return (
    <span>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

// Marquee items
const MARQUEE_ITEMS = [
  "Consistency",
  "Reflection",
  "Process",
  "Mastery",
  "Patience",
  "Discipline",
  "Clarity",
  "Edge",
];

export function HeroProductShowcase() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mockupRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  // Mouse tilt motion values
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Mouse spring smoothing
  const springConfig = { stiffness: 120, damping: 20 };
  const smoothMouseX = useSpring(mouseX, springConfig);
  const smoothMouseY = useSpring(mouseY, springConfig);

  // 3D rotation ±6 degrees
  const rotateX = useTransform(smoothMouseY, [-0.5, 0.5], [6, -6]);
  const rotateY = useTransform(smoothMouseX, [-0.5, 0.5], [-6, 6]);

  // Parallax offsets for floating cards
  const floatParallaxX = useTransform(smoothMouseX, [-0.5, 0.5], [-18, 18]);
  const floatParallaxY = useTransform(smoothMouseY, [-0.5, 0.5], [-18, 18]);

  const [activeFilter, setActiveFilter] = useState<"30" | "60" | "90" | "all">("30");
  const [selectedDay, setSelectedDay] = useState<number>(24);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  // User activity takeover state: pauses virtual pointer when user moves mouse, restarts after 3 seconds
  const [userActive, setUserActive] = useState(false);
  const userInactivityTimer = useRef<NodeJS.Timeout | null>(null);

  // Simulated synchronized hover states for virtual mouse pointer loop
  const [simState, setSimState] = useState({
    statHover: false,
    chartHover: false,
    calendarClick: false,
    calendarRipple: false,
    sidebarHover: false,
  });

  // Detect touch devices
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsTouchDevice(
        "ontouchstart" in window ||
          navigator.maxTouchPoints > 0 ||
          window.matchMedia("(pointer: coarse)").matches,
      );
    }
  }, []);

  // Synchronized video demo loop timer (11.2s total loop)
  useEffect(() => {
    if (userActive || prefersReducedMotion || isTouchDevice) {
      setSimState({
        statHover: false,
        chartHover: false,
        calendarClick: false,
        calendarRipple: false,
        sidebarHover: false,
      });
      return;
    }

    const loopDurationMs = 11200;
    let startTime = performance.now();
    let frameId: number;

    const tick = (now: number) => {
      const elapsed = (now - startTime) % loopDurationMs;
      const t = elapsed / 1000; // in seconds

      // Stop 1: Hover Stat Card 1 (t: 1.4s to 2.4s, pause 1.0s)
      const statHover = t >= 1.4 && t < 2.4;

      // Stop 2: Move to Chart and show tooltip (t: 3.8s to 4.8s, pause 1.0s)
      const chartHover = t >= 3.8 && t < 4.8;

      // Stop 3: Click Calendar Day 24 (t: 6.2s to 7.4s, ripple at 6.3s-6.9s)
      const calendarClick = t >= 6.2 && t < 7.4;
      const calendarRipple = t >= 6.25 && t < 6.85;

      // Stop 4: Hover Sidebar item Daily Journal (t: 8.8s to 9.8s, pause 1.0s)
      const sidebarHover = t >= 8.8 && t < 9.8;

      setSimState({
        statHover,
        chartHover,
        calendarClick,
        calendarRipple,
        sidebarHover,
      });

      if (calendarClick) {
        setSelectedDay(24);
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [userActive, prefersReducedMotion, isTouchDevice]);

  // Handle user mouse movement over the showcase section
  const handleUserActivity = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!prefersReducedMotion && !isTouchDevice && mockupRef.current) {
      const rect = mockupRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const relX = x / rect.width - 0.5;
      const relY = y / rect.height - 0.5;

      mouseX.set(relX);
      mouseY.set(relY);

      mockupRef.current.style.setProperty("--spot-x", `${x}px`);
      mockupRef.current.style.setProperty("--spot-y", `${y}px`);
      mockupRef.current.style.setProperty("--spot-opacity", "1");
    }

    if (prefersReducedMotion) return;

    // Pause virtual pointer and hand control to user
    setUserActive(true);

    if (userInactivityTimer.current) {
      clearTimeout(userInactivityTimer.current);
    }

    // Restart loop after 3 seconds of no movement
    userInactivityTimer.current = setTimeout(() => {
      setUserActive(false);
    }, 3000);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    if (mockupRef.current) {
      mockupRef.current.style.setProperty("--spot-opacity", "0");
    }
  };

  const cubicEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

  // Stagger animation: Cards fade and slide up one after another (0.4s each, 0.1s apart)
  const containerVariants = {
    hidden: { opacity: 0, y: 30, scale: 0.98 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.7,
        ease: cubicEase,
        when: "beforeChildren" as const,
      },
    },
  };

  const cardFadeSlide = {
    hidden: { opacity: 0, y: 18 },
    visible: (customIndex: number = 0) => ({
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.4,
        delay: customIndex * 0.1,
        ease: cubicEase,
      },
    }),
  };

  const floatingVariants = {
    hidden: { opacity: 0, scale: 0.8 },
    visible: (delay: number = 0) => ({
      opacity: 1,
      scale: 1,
      transition: {
        delay: 0.5 + delay,
        duration: 0.6,
        ease: cubicEase,
      },
    }),
  };

  // Calendar days data
  const calendarDays = [
    { day: 1, val: "+$420", trades: "3 trades", type: "pos" },
    { day: 2, val: "-$140", trades: "1 trade", type: "neg" },
    { day: 3, val: "+$890", trades: "4 trades", type: "pos" },
    { day: 4, val: "+$310", trades: "2 trades", type: "pos" },
    { day: 5, val: "-$80", trades: "1 trade", type: "neg" },
    { day: 6, val: "—", trades: "Weekend", type: "empty" },
    { day: 7, val: "—", trades: "Weekend", type: "empty" },

    { day: 8, val: "+$1,240", trades: "5 trades", type: "pos" },
    { day: 9, val: "+$650", trades: "3 trades", type: "pos" },
    { day: 10, val: "-$210", trades: "2 trades", type: "neg" },
    { day: 11, val: "+$480", trades: "3 trades", type: "pos" },
    { day: 12, val: "+$920", trades: "4 trades", type: "pos" },
    { day: 13, val: "—", trades: "Weekend", type: "empty" },
    { day: 14, val: "—", trades: "Weekend", type: "empty" },

    { day: 15, val: "+$750", trades: "3 trades", type: "pos" },
    { day: 16, val: "-$350", trades: "2 trades", type: "neg" },
    { day: 17, val: "+$1,890", trades: "6 trades", type: "pos" },
    { day: 18, val: "+$430", trades: "2 trades", type: "pos" },
    { day: 19, val: "-$120", trades: "1 trade", type: "neg" },
    { day: 20, val: "—", trades: "Weekend", type: "empty" },
    { day: 21, val: "—", trades: "Weekend", type: "empty" },

    { day: 22, val: "+$1,120", trades: "4 trades", type: "pos" },
    { day: 23, val: "+$840", trades: "3 trades", type: "pos" },
    { day: 24, val: "+$1,420", trades: "4 trades", type: "pos" },
    { day: 25, val: "+$950", trades: "3 trades", type: "pos" },
    { day: 26, val: "-$160", trades: "1 trade", type: "neg" },
    { day: 27, val: "—", trades: "Weekend", type: "empty" },
    { day: 28, val: "—", trades: "Weekend", type: "empty" },
  ];

  return (
    <section className="dfx-showcase-section" ref={containerRef}>
      {/* 1. Section background with faint grid & 2 drifting glow blobs */}
      <div className="dfx-showcase-grid-bg" aria-hidden="true" />
      <div className="dfx-glow-blob dfx-glow-blob-left" aria-hidden="true" />
      <div className="dfx-glow-blob dfx-glow-blob-right" aria-hidden="true" />

      {/* Above Mockup: Main CTA button & Subline */}
      <div className="wrap">
        <div className="dfx-showcase-cta-group">
          <Link to="/auth" search={{ mode: "signup" }} className="dfx-cta-main-btn">
            <span>{isFreePromotionActive() ? "Get Started Free" : "Start Free 14-Day Trial"}</span>
            <span className="dfx-cta-arrow">
              <ArrowRight size={18} />
            </span>
          </Link>
          <div className="dfx-cta-subline">
            <span className="check-icon">✓</span>
            <span>
              {isFreePromotionActive()
                ? "No credit card required · 100% Free Access"
                : "No credit card required · Free trial"}
            </span>
          </div>
        </div>
      </div>

      {/* 2. 3D Perspective Wrap & Browser Mockup Centerpiece */}
      <div
        className="dfx-mockup-perspective-wrap"
        onMouseMove={handleUserActivity}
        onMouseLeave={handleMouseLeave}
      >
        <motion.div
          className="dfx-mockup-stage"
          style={
            !isTouchDevice && !prefersReducedMotion
              ? {
                  rotateX,
                  rotateY,
                  transformStyle: "preserve-3d",
                }
              : {}
          }
        >
          {/* Floating Elements (Edge Score, Win Streak, Toast) */}
          <motion.div
            className="dfx-floating-el dfx-float-edge-card bob-loop-1"
            custom={0}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
            style={
              !isTouchDevice && !prefersReducedMotion
                ? {
                    x: floatParallaxX,
                    y: floatParallaxY,
                  }
                : {}
            }
          >
            <div className="dfx-edge-circle-ring">
              <svg width="48" height="48" viewBox="0 0 48 48">
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="4"
                  opacity="0.5"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  fill="none"
                  stroke="url(#edgeProgressGrad)"
                  strokeWidth="4"
                  strokeDasharray="125.6"
                  strokeDashoffset="26.4"
                  strokeLinecap="round"
                  transform="rotate(-90 24 24)"
                />
                <defs>
                  <linearGradient id="edgeProgressGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="var(--flame-1)" />
                    <stop offset="100%" stopColor="var(--flame-3)" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="dfx-edge-percent-text">79%</div>
            </div>
            <div className="dfx-float-edge-info">
              <div className="dfx-float-edge-label">Edge Quality</div>
              <div className="dfx-float-edge-sub">Top 5% Discipline</div>
            </div>
          </motion.div>

          {/* Top-Right Floating Pill: Live Streak */}
          <motion.div
            className="dfx-floating-el dfx-float-stat-pill bob-loop-2"
            custom={0.2}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
            style={
              !isTouchDevice && !prefersReducedMotion
                ? {
                    x: floatParallaxX,
                    y: floatParallaxY,
                  }
                : {}
            }
          >
            <span className="dfx-flame-pulse-dot" />
            <span>🔥 6 Win Streak · +4.8R</span>
          </motion.div>

          {/* Bottom-Right Floating Toast: Trade Logged EURUSD */}
          <motion.div
            className="dfx-floating-el dfx-float-toast bob-loop-3"
            custom={0.4}
            variants={floatingVariants}
            initial="hidden"
            animate="visible"
            style={
              !isTouchDevice && !prefersReducedMotion
                ? {
                    x: floatParallaxX,
                    y: floatParallaxY,
                  }
                : {}
            }
          >
            <div className="dfx-toast-check-circle">
              <Check size={18} strokeWidth={2.8} />
            </div>
            <div className="dfx-toast-content">
              <div className="dfx-toast-label">JUST NOW</div>
              <div className="dfx-toast-title">Trade logged · EURUSD</div>
              <div className="dfx-toast-sub">+$840.00 (1:3.2 Risk:Reward)</div>
            </div>
          </motion.div>

          {/* Browser Window Mockup Shell */}
          <motion.div
            className="dfx-browser-window"
            ref={mockupRef}
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {/* Top Browser Bar */}
            <div className="dfx-browser-topbar">
              <div className="dfx-traffic-lights">
                <span className="dfx-traffic-dot dfx-traffic-red" />
                <span className="dfx-traffic-dot dfx-traffic-yellow" />
                <span className="dfx-traffic-dot dfx-traffic-green" />
              </div>

              <div className="dfx-url-bar">
                <span className="dfx-url-dot" />
                <span>app.dfxtrading.com / dashboard</span>
              </div>

              <div className="dfx-topbar-actions">
                <LayoutGrid size={15} />
              </div>
            </div>

            {/* Mockup Inside Body (Sidebar + Main Panel) */}
            <div className="dfx-mockup-body" style={{ position: "relative" }}>
              {/* Virtual Mouse Pointer: Arrow cursor in brand color with soft glow moving on 10–12s loop */}
              {!prefersReducedMotion && !isTouchDevice && (
                <motion.div
                  className="dfx-virtual-pointer"
                  style={{ pointerEvents: "none" }}
                  animate={
                    !userActive
                      ? {
                          // Coordinates within the mockup body:
                          // 1. Initial Start (340, 130)
                          // 2. Hover Stat Card 1 (310, 240) -> Pause 1.0s
                          // 3. Move to Equity Chart peak (530, 360) -> Pause 1.0s
                          // 4. Click Calendar Day 24 (480, 540) -> Ripple & Pause 1.2s
                          // 5. Hover Sidebar item Daily Journal (95, 205) -> Pause 1.0s
                          // 6. Return smoothly to Start (340, 130)
                          x: [340, 310, 310, 530, 530, 480, 480, 95, 95, 340],
                          y: [130, 240, 240, 360, 360, 540, 540, 205, 205, 130],
                          opacity: [0.95, 1, 1, 1, 1, 1, 1, 1, 1, 0.95],
                          scale: [1, 1, 1.04, 1, 1, 0.92, 1, 1, 1, 1],
                        }
                      : { opacity: 0 }
                  }
                  transition={{
                    duration: 11.2,
                    repeat: Infinity,
                    ease: [0.25, 1, 0.5, 1], // Natural hand easing curve
                    times: [
                      0, // Start (340, 130)
                      0.125, // Arrive at Stat Card 1 (~1.4s)
                      0.214, // Pause at Stat Card 1 (~2.4s)
                      0.339, // Arrive at Equity Chart (~3.8s)
                      0.428, // Pause at Equity Chart (~4.8s)
                      0.553, // Arrive at Calendar Day 24 (~6.2s)
                      0.66, // Click and Pause at Calendar Day (~7.4s)
                      0.785, // Arrive at Sidebar Item (~8.8s)
                      0.875, // Pause at Sidebar Item (~9.8s)
                      1.0, // Return to Start (~11.2s)
                    ],
                  }}
                >
                  <svg
                    width="26"
                    height="26"
                    viewBox="0 0 28 28"
                    fill="none"
                    className="dfx-virtual-cursor-svg"
                  >
                    <defs>
                      <linearGradient id="vCursorGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#FF7A18" />
                        <stop offset="50%" stopColor="#FF3D00" />
                        <stop offset="100%" stopColor="#FF006E" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M2 2 L2 21 L7 16 L12 26 L15.5 24.5 L10.5 14.5 L18 14.5 Z"
                      fill="url(#vCursorGrad)"
                      stroke="#ffffff"
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                    />
                  </svg>

                  {/* Click Ripple Effect at Stop */}
                  {simState.calendarRipple && <div className="dfx-virtual-pointer-ripple" />}
                </motion.div>
              )}

              {/* Left Sidebar (~220px) */}
              <aside className="dfx-mockup-sidebar">
                <div className="dfx-sidebar-top">
                  {/* Clickable Logo linking to home */}
                  <a href="https://dfxtrading.vercel.app/" className="dfx-sidebar-brand logo">
                    <LogoMark size={24} />
                    <span>DFX Trading</span>
                  </a>

                  {/* Navigation Items (Grouped Menu Items) */}
                  <div className="dfx-sidebar-menu">
                    <div className="dfx-sidebar-label">MAIN</div>

                    <div className="dfx-sidebar-item active">
                      <div className="dfx-sidebar-item-left">
                        <LayoutGrid size={16} />
                        <span>Dashboard</span>
                      </div>
                      <ChevronRight size={14} className="chevron-icon" />
                    </div>

                    {/* Daily Journal item highlighted by virtual mouse pointer during Stop 4 */}
                    <div
                      className={`dfx-sidebar-item ${simState.sidebarHover ? "sim-hovered" : ""}`}
                    >
                      <div className="dfx-sidebar-item-left">
                        <BookOpen size={16} />
                        <span>Daily Journal</span>
                      </div>
                    </div>

                    <div className="dfx-sidebar-item">
                      <div className="dfx-sidebar-item-left">
                        <Receipt size={16} />
                        <span>Trading Journal</span>
                      </div>
                    </div>

                    <div className="dfx-sidebar-item">
                      <div className="dfx-sidebar-item-left">
                        <Briefcase size={16} />
                        <span>My Portfolio</span>
                      </div>
                    </div>

                    <div className="dfx-sidebar-item">
                      <div className="dfx-sidebar-item-left">
                        <BarChart3 size={16} />
                        <span>Analytics</span>
                      </div>
                    </div>

                    <div className="dfx-sidebar-label">TOOLS</div>

                    <div className="dfx-sidebar-item">
                      <div className="dfx-sidebar-item-left">
                        <Calculator size={16} />
                        <span>Calculator</span>
                      </div>
                    </div>

                    <div className="dfx-sidebar-item">
                      <div className="dfx-sidebar-item-left">
                        <Clock size={16} />
                        <span>Calendar</span>
                      </div>
                    </div>

                    <div className="dfx-sidebar-label">PAYOUTS</div>

                    <div className="dfx-sidebar-item">
                      <div className="dfx-sidebar-item-left">
                        <Award size={16} />
                        <span>Prop Sync</span>
                      </div>
                      <span className="dfx-sidebar-badge">SOON</span>
                    </div>
                  </div>
                </div>

                {/* Bottom User Avatar Row */}
                <div className="dfx-sidebar-user">
                  <div className="dfx-user-avatar">
                    <span>D</span>
                    <span className="dfx-user-status-dot" />
                  </div>
                  <div className="dfx-user-meta">
                    <span className="dfx-user-name">Demo Account</span>
                    <span className="dfx-user-role">Pro Trader Plan</span>
                  </div>
                </div>
              </aside>

              {/* Main Dashboard Area */}
              <main className="dfx-mockup-main">
                {/* Header Card (Fade & Slide Up - 0.4s each, 0.1s apart) */}
                <motion.div
                  variants={cardFadeSlide}
                  custom={0}
                  className="dfx-dash-header-card"
                >
                  <div>
                    <div className="dfx-dash-header-title">Live Trading Command Center</div>
                    <div className="dfx-dash-header-sub">
                      Real-time metrics, risk curve &amp; journal review
                    </div>
                  </div>
                  <div className="dfx-glowing-pill-stat">
                    <Flame size={15} />
                    <span>+$14,820.50 Net</span>
                  </div>
                </motion.div>

                {/* Welcome Card (Fade & Slide Up - delay 0.1s) */}
                <motion.div
                  variants={cardFadeSlide}
                  custom={1}
                  className="dfx-welcome-card"
                >
                  <span className="dfx-overview-tag">OVERVIEW</span>
                  <h3 className="dfx-welcome-heading">Welcome back, Demo 👋</h3>
                  <p className="dfx-welcome-sub">
                    Your risk discipline is up +18.4% this month. 4 setups logged today with zero
                    rule violations.
                  </p>
                </motion.div>

                {/* 4 Stat Cards in a Row (Fade & Slide Up - delays 0.2s, 0.3s, 0.4s, 0.5s) */}
                <div className="dfx-mockup-stat-grid">
                  {/* Card 1: Flame Tint - Hovered by virtual mouse pointer during Stop 1 */}
                  <motion.div
                    variants={cardFadeSlide}
                    custom={2}
                    className={`dfx-mockup-stat-card card-tint-1 ${
                      simState.statHover ? "sim-hovered" : ""
                    }`}
                  >
                    <div className="dfx-mockup-stat-top">
                      <div className="dfx-stat-icon-square flame">
                        <TrendingUp size={18} />
                      </div>
                      <span className="stat-badge">+14.2%</span>
                    </div>
                    <div className="dfx-mockup-stat-val">
                      <CountUp value={24580} prefix="$" duration={1200} />
                    </div>
                    <div className="dfx-mockup-stat-lbl">Total Net Profit</div>
                  </motion.div>

                  {/* Card 2: Tech Blue/Purple Tint */}
                  <motion.div
                    variants={cardFadeSlide}
                    custom={3}
                    className="dfx-mockup-stat-card card-tint-2"
                  >
                    <div className="dfx-mockup-stat-top">
                      <div className="dfx-stat-icon-square tech">
                        <Target size={18} />
                      </div>
                      <span className="stat-badge">Top 5%</span>
                    </div>
                    <div className="dfx-mockup-stat-val">
                      <CountUp value={68.4} suffix="%" decimals={1} duration={1200} />
                    </div>
                    <div className="dfx-mockup-stat-lbl">Win Rate (30d)</div>
                  </motion.div>

                  {/* Card 3: Win Emerald Tint */}
                  <motion.div
                    variants={cardFadeSlide}
                    custom={4}
                    className="dfx-mockup-stat-card card-tint-3"
                  >
                    <div className="dfx-mockup-stat-top">
                      <div className="dfx-stat-icon-square win">
                        <Award size={18} />
                      </div>
                      <span className="stat-badge">2.4R</span>
                    </div>
                    <div className="dfx-mockup-stat-val">
                      1:<CountUp value={2.4} decimals={1} duration={1200} />
                    </div>
                    <div className="dfx-mockup-stat-lbl">Avg Risk:Reward</div>
                  </motion.div>

                  {/* Card 4: Flame Pink Tint */}
                  <motion.div
                    variants={cardFadeSlide}
                    custom={5}
                    className="dfx-mockup-stat-card card-tint-4"
                  >
                    <div className="dfx-mockup-stat-top">
                      <div className="dfx-stat-icon-square pink">
                        <BookOpen size={18} />
                      </div>
                      <span className="stat-badge">Active</span>
                    </div>
                    <div className="dfx-mockup-stat-val">
                      <CountUp value={142} suffix=" Trades" duration={1200} />
                    </div>
                    <div className="dfx-mockup-stat-lbl">Executed Orders</div>
                  </motion.div>
                </div>

                {/* Equity Curve Chart: Chart lines draw from left to right, tooltip appears when hovered */}
                <motion.div
                  variants={cardFadeSlide}
                  custom={6}
                  className="dfx-mockup-chart-card"
                >
                  <div className="dfx-mockup-chart-head">
                    <div>
                      <div className="dfx-mockup-chart-title">Net Cumulative Equity</div>
                      <div className="dfx-mockup-chart-sub">
                        Daily portfolio growth across 28 logged sessions
                      </div>
                    </div>
                    <div className="dfx-mockup-chart-badge stat-pos mono">+$14,820.50 (+24.8%)</div>
                  </div>
                  <div className="dfx-mockup-chart-svg-wrap">
                    <svg viewBox="0 0 760 110" className="dfx-equity-svg">
                      <defs>
                        <linearGradient id="equityAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ff7a18" stopOpacity="0.28" />
                          <stop offset="70%" stopColor="#ff3d00" stopOpacity="0.08" />
                          <stop offset="100%" stopColor="#ff006e" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="equityStrokeGrad" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#ff7a18" />
                          <stop offset="50%" stopColor="#ff3d00" />
                          <stop offset="100%" stopColor="#ff006e" />
                        </linearGradient>
                      </defs>

                      {/* Horizontal Grid lines */}
                      <line x1="0" y1="20" x2="760" y2="20" stroke="var(--border)" strokeDasharray="3 3" opacity="0.4" />
                      <line x1="0" y1="60" x2="760" y2="60" stroke="var(--border)" strokeDasharray="3 3" opacity="0.4" />
                      <line x1="0" y1="100" x2="760" y2="100" stroke="var(--border)" strokeDasharray="3 3" opacity="0.4" />

                      {/* Shaded Area under Curve */}
                      <path
                        d="M 10 95 Q 120 85 220 72 T 420 54 T 540 32 T 660 22 L 750 14 L 750 105 L 10 105 Z"
                        fill="url(#equityAreaGrad)"
                        className="dfx-chart-area-path"
                      />

                      {/* Animated Drawing Line from Left to Right */}
                      <path
                        d="M 10 95 Q 120 85 220 72 T 420 54 T 540 32 T 660 22 L 750 14"
                        fill="none"
                        stroke="url(#equityStrokeGrad)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        className="dfx-chart-line-path"
                      />

                      {/* Tooltip & active point when virtual pointer or user hovers the chart */}
                      {simState.chartHover && (
                        <g>
                          <circle
                            cx="540"
                            cy="32"
                            r="6"
                            fill="#ff3d00"
                            stroke="#ffffff"
                            strokeWidth="2.5"
                            className="dfx-chart-dot-pulse"
                          />
                          <foreignObject x="460" y="0" width="160" height="42">
                            <div className="dfx-chart-tooltip">
                              <span className="dfx-chart-tt-date">Oct 24 · Session 24</span>
                              <span className="dfx-chart-tt-val">+$14,820.50 (+24.8%)</span>
                            </div>
                          </foreignObject>
                        </g>
                      )}
                    </svg>
                  </div>
                </motion.div>

                {/* Filter Pill Bar (Fade & Slide Up - delay 0.7s) */}
                <motion.div
                  variants={cardFadeSlide}
                  custom={7}
                  className="dfx-filter-bar"
                >
                  <div className="dfx-filter-pills-left">
                    <button
                      type="button"
                      className={`dfx-mock-pill ${activeFilter === "30" ? "active" : ""}`}
                      onClick={() => setActiveFilter("30")}
                    >
                      30 days
                    </button>
                    <button
                      type="button"
                      className={`dfx-mock-pill ${activeFilter === "60" ? "active" : ""}`}
                      onClick={() => setActiveFilter("60")}
                    >
                      60 days
                    </button>
                    <button
                      type="button"
                      className={`dfx-mock-pill ${activeFilter === "90" ? "active" : ""}`}
                      onClick={() => setActiveFilter("90")}
                    >
                      90 days
                    </button>
                    <button
                      type="button"
                      className={`dfx-mock-pill ${activeFilter === "all" ? "active" : ""}`}
                      onClick={() => setActiveFilter("all")}
                    >
                      All
                    </button>
                  </div>
                  <button type="button" className="dfx-mock-pill-today">
                    <CalendarIcon size={13} />
                    <span>Today</span>
                  </button>
                </motion.div>

                {/* Lower Section: Calendar Grid & By-Week Column */}
                <div className="dfx-mockup-dash-lower">
                  {/* Calendar Grid: Calendar cells fade in one by one */}
                  <motion.div
                    variants={cardFadeSlide}
                    custom={8}
                    className="dfx-cal-card"
                  >
                    <div className="dfx-cal-head">
                      <span className="dfx-cal-month-title">October 2026</span>
                      <span className="dfx-cal-badge">28 Sessions Logged</span>
                    </div>

                    <div className="dfx-cal-weekdays">
                      <div className="dfx-cal-weekday">Mon</div>
                      <div className="dfx-cal-weekday">Tue</div>
                      <div className="dfx-cal-weekday">Wed</div>
                      <div className="dfx-cal-weekday">Thu</div>
                      <div className="dfx-cal-weekday">Fri</div>
                      <div className="dfx-cal-weekday">Sat</div>
                      <div className="dfx-cal-weekday">Sun</div>
                    </div>

                    <div className="dfx-cal-grid-cells">
                      {calendarDays.map((c, i) => (
                        <div
                          key={c.day}
                          style={{ ["--cell-idx" as string]: i }}
                          className={`dfx-cal-cell ${
                            c.type === "pos"
                              ? "is-pos"
                              : c.type === "neg"
                                ? "is-neg"
                                : ""
                          } ${selectedDay === c.day ? "is-selected" : ""} ${
                            simState.calendarClick && c.day === 24 ? "sim-selected" : ""
                          }`}
                          onClick={() => setSelectedDay(c.day)}
                        >
                          <div className="dfx-cal-cell-num">{c.day}</div>
                          <div className="dfx-cal-cell-val">{c.val}</div>
                          <div className="dfx-cal-cell-trades">{c.trades}</div>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* By-Week Column & Day Details */}
                  <div className="dfx-breakdown-col">
                    {/* By-Week Column (Fade & Slide Up - delay 0.9s) */}
                    <motion.div
                      variants={cardFadeSlide}
                      custom={9}
                      className="dfx-week-card"
                    >
                      <div className="dfx-week-card-head">
                        <span className="dfx-week-card-title">By Week</span>
                        <span className="stat-badge mono">+$15,220</span>
                      </div>
                      <div className="dfx-week-list">
                        <div className="dfx-week-row accent-win">
                          <span>Week 1 (Days 1–7)</span>
                          <span className="dfx-week-pnl stat-pos">+$3,450.00</span>
                        </div>
                        <div className="dfx-week-row accent-flame">
                          <span>Week 2 (Days 8–14)</span>
                          <span className="dfx-week-pnl stat-pos">+$5,120.00</span>
                        </div>
                        <div className="dfx-week-row accent-loss">
                          <span>Week 3 (Days 15–21)</span>
                          <span className="dfx-week-pnl stat-neg">-$320.00</span>
                        </div>
                        <div className="dfx-week-row accent-tech">
                          <span>Week 4 (Days 22–28)</span>
                          <span className="dfx-week-pnl stat-pos">+$6,970.00</span>
                        </div>
                      </div>
                    </motion.div>

                    {/* Day Details Card (Fade & Slide Up - delay 1.0s) */}
                    <motion.div
                      variants={cardFadeSlide}
                      custom={10}
                      className="dfx-day-details-card"
                    >
                      <div className="dfx-day-details-head">
                        <span className="dfx-day-title">Day {selectedDay} · Setups</span>
                        <span className="stat-badge mono stat-pos">+$1,420.00</span>
                      </div>
                      <div className="dfx-day-trades-list">
                        <div className="dfx-day-trade-item">
                          <span className="dfx-day-trade-symbol">EURUSD Long</span>
                          <span className="stat-pos mono">+$840.00 (3.2R)</span>
                        </div>
                        <div className="dfx-day-trade-item">
                          <span className="dfx-day-trade-symbol">XAUUSD Scalp</span>
                          <span className="stat-pos mono">+$410.00 (2.0R)</span>
                        </div>
                        <div className="dfx-day-trade-item">
                          <span className="dfx-day-trade-symbol">GBPUSD Short</span>
                          <span className="stat-pos mono">+$170.00 (1.4R)</span>
                        </div>
                      </div>
                    </motion.div>
                  </div>
                </div>
              </main>
            </div>

            {/* Bottom Gradient Fade Mask */}
            <div className="dfx-mockup-fade-overlay" aria-hidden="true" />
          </motion.div>
        </motion.div>
      </div>

      {/* Infinite Marquee Strip Under Mockup */}
      <div className="dfx-marquee-container" aria-label="Core Trading Values">
        <div className="dfx-marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, index) => (
            <div
              key={`${item}-${index}`}
              style={{ display: "inline-flex", alignItems: "center", gap: 16 }}
            >
              <div className="dfx-marquee-chip">
                <span className="dfx-marquee-dot" />
                <span>{item}</span>
              </div>
              <span className="dfx-marquee-sep">/</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default HeroProductShowcase;
