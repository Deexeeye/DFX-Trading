import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Logo } from "@/components/dfx/Logo";

const search = z.object({ mode: z.enum(["login", "signup", "forgot"]).optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Sign in — DFX Trading" },
      {
        name: "description",
        content:
          "Sign in or create your DFX Trading account to start journaling and analyzing your trades.",
      },
      { property: "og:title", content: "Sign in — DFX Trading" },
      { property: "og:description", content: "Access your DFX Trading command center." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode: initial } = Route.useSearch();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">(initial ?? "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s) navigate({ to: "/dashboard", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/dashboard",
            data: { full_name: name },
          },
        });
        if (error) throw error;
        setSent("Check your inbox to confirm your email, then sign in.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (error) throw error;
        setSent("If an account exists, a reset link is on its way.");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    // Managed sign-in works on the built-in hosting; external hosts (e.g. Vercel) use the direct flow.
    if (/\.lovable\.(app|dev)$/.test(window.location.hostname)) {
      const r = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (r.error) toast.error(r.error.message);
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) {
      console.error(error);
      toast.error(error.message);
    }
  }

  const titles = {
    login: "Welcome back",
    signup: "Create your account",
    forgot: "Reset your password",
  };
  const subs = {
    login: "Sign in to your trading command center.",
    signup: "Start journaling every trade in minutes.",
    forgot: "We'll email you a secure reset link.",
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Logo />
        <h1>{titles[mode]}</h1>
        <p className="sub">{subs[mode]}</p>
        {sent ? (
          <div className="stack">
            <p className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>
              {sent}
            </p>
            <button
              className="btn btn-ghost"
              onClick={() => {
                setSent(null);
                setMode("login");
              }}
            >
              Back to sign in
            </button>
          </div>
        ) : (
          <>
            {mode !== "forgot" && (
              <>
                <button className="btn btn-ghost btn-block" onClick={google} type="button">
                  <svg width="16" height="16" viewBox="0 0 48 48">
                    <path
                      fill="#FFC107"
                      d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
                    />
                    <path
                      fill="#FF3D00"
                      d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
                    />
                    <path
                      fill="#4CAF50"
                      d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
                    />
                    <path
                      fill="#1976D2"
                      d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z"
                    />
                  </svg>
                  Continue with Google
                </button>
                <div className="divider">or</div>
              </>
            )}
            <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
              {mode === "signup" && (
                <div className="field">
                  <label>Full name</label>
                  <input
                    className="dfx-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="field">
                <label>Email</label>
                <input
                  className="dfx-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              {mode !== "forgot" && (
                <div className="field">
                  <label>Password</label>
                  <input
                    className="dfx-input"
                    type="password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              )}
              {mode === "login" && (
                <div style={{ textAlign: "right" }}>
                  <button type="button" className="link-btn" onClick={() => setMode("forgot")}>
                    Forgot password?
                  </button>
                </div>
              )}
              <button className="btn btn-primary btn-block" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : mode === "login"
                    ? "Sign in"
                    : mode === "signup"
                      ? "Create Your Account"
                      : "Send reset link"}
              </button>
            </form>
            <p className="muted" style={{ fontSize: 13.5, marginTop: 20, textAlign: "center" }}>
              {mode === "login" ? "New to DFX? " : "Already have an account? "}
              <button
                className="link-btn"
                onClick={() => setMode(mode === "login" ? "signup" : "login")}
              >
                {mode === "login" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </>
        )}
        <p style={{ textAlign: "center", marginTop: 18 }}>
          <Link to="/" className="faint" style={{ fontSize: 13 }}>
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}
