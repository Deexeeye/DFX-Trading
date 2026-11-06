// DFX TRADING – 3 MONTH FREE ACCESS
// Promotional period: November 2, 2026 – February 2, 2027
// Temporarily hide pricing, discounts, trial information and checkout.
// IMPORTANT: Restore the original subscription and pricing system
// only after receiving explicit approval from the project owner.

import { useState } from "react";
import { isFreePromotionActive } from "@/lib/promotional-config";
import {
  HelpCircle,
  Mail,
  Copy,
  Check,
  ExternalLink,
  BookOpen,
  Receipt,
  CheckSquare,
  Moon,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

interface HelpSupportModalProps {
  onClose: () => void;
}

export function HelpSupportModal({ onClose }: HelpSupportModalProps) {
  const [copied, setCopied] = useState(false);

  const supportEmail = "support@dfxtrading.com";

  const handleCopy = () => {
    navigator.clipboard.writeText(supportEmail);
    setCopied(true);
    toast.success("Support email copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const FAQS = [
    {
      q: "How do I log my trades?",
      a: "Go to the Trading Journal tab and click 'Add Trade'. Fill in your instrument, lot size, direction, and checklist confirmations to calculate your trade grade automatically.",
      icon: Receipt,
    },
    {
      q: "How does the confirmation checklist work?",
      a: "Check each rule you confirmed before entering. 5/5 gives an A+ grade, 4/5 is A, 3/5 is B, and under 3/5 is C. You can also customize your 5 rules in Checklist Settings.",
      icon: CheckSquare,
    },
    {
      q: "How do I toggle Dark Mode / Light Mode?",
      a: "Click your account bar at the bottom of the sidebar and select Dark Mode or Light Mode. Your theme preference is saved automatically.",
      icon: Moon,
    },
    {
      q: "How do I organize daily thoughts and session plans?",
      a: "Use the Daily Journal tab to record market outlook, gratefulness, emotions, and session goals. Each day is tracked on the interactive calendar.",
      icon: BookOpen,
    },
  ];

  return (
    <div
      className="modal-back"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-label="Help & Support"
        style={{ maxWidth: 600 }}
      >
        <div className="modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: "var(--grad-flame)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
              }}
            >
              <HelpCircle size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 18 }}>Help & Support</h3>
              <p className="faint" style={{ margin: 0, fontSize: 12.5 }}>
                Assistance, documentation, and trading journal guides
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Direct Contact Banner */}
          <div
            className="panel"
            style={{
              padding: "16px 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              background: "linear-gradient(135deg, rgba(255, 122, 24, 0.08), rgba(0, 198, 255, 0.05))",
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 2 }}>
                Need personalized assistance?
              </div>
              <div className="faint" style={{ fontSize: 12.5 }}>
                Our team responds to trader inquiries within 24 hours.
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleCopy}
              >
                {copied ? <Check size={14} style={{ color: "var(--win)" }} /> : <Copy size={14} />}
                {copied ? "Copied" : "Copy Email"}
              </button>
              <a
                href={`mailto:${supportEmail}?subject=DFX%20Trading%20Journal%20Support`}
                className="btn btn-primary btn-sm"
              >
                <Mail size={14} /> Send Email
              </a>
            </div>
          </div>

          {/* FAQs */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "var(--text-2)",
                textTransform: "uppercase",
                letterSpacing: 0.8,
              }}
            >
              Frequently Asked Questions
            </div>

            {FAQS.map((faq, i) => {
              const Icon = faq.icon;
              return (
                <div
                  key={i}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontWeight: 600,
                      fontSize: 13.5,
                      marginBottom: 4,
                      color: "var(--text-1)",
                    }}
                  >
                    <Icon size={15} style={{ color: "var(--flame-1)", flexShrink: 0 }} />
                    <span>{faq.q}</span>
                  </div>
                  <p className="faint" style={{ fontSize: 12.5, lineHeight: 1.5, margin: 0, paddingLeft: 23 }}>
                    {faq.a}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Documentation & Links Footer */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              paddingTop: 8,
              borderTop: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", gap: 16 }}>
              <Link
                to="/privacy-policy"
                onClick={onClose}
                className="faint"
                style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 4 }}
              >
                Privacy Policy <ExternalLink size={12} />
              </Link>
              {!isFreePromotionActive() && (
                <Link
                  to="/pricing"
                  onClick={onClose}
                  className="faint"
                  style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 4 }}
                >
                  Plans & Pricing <ExternalLink size={12} />
                </Link>
              )}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
