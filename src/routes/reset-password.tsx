import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/dfx/Logo";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — DFX" },
      { name: "description", content: "Choose a new password for your DFX account." },
      { property: "og:title", content: "Set a new password — DFX" },
      { property: "og:description", content: "Choose a new password for your DFX account." },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated");
    navigate({ to: "/dashboard" });
  }
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Logo />
        <h1>Set a new password</h1>
        <p className="sub">Pick something strong you haven't used before.</p>
        <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
          <div className="field">
            <label>New password</label>
            <input
              className="dfx-input"
              type="password"
              minLength={6}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
            />
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? "Saving…" : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}
