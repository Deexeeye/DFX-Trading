import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/dfx/Logo";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [
      { title: "Signing you in — DFX Trading Journal" },
      { name: "description", content: "Completing your DFX sign-in." },
    ],
  }),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let done = false;

    // If the provider returned an error, show it instead of waiting.
    const params = new URLSearchParams(window.location.search || window.location.hash.slice(1));
    const providerError = params.get("error_description") || params.get("error");
    if (providerError) {
      setError(
        /exchange external code/i.test(providerError)
          ? "Google sign-in couldn't be completed. Please try again, or use email and password."
          : providerError,
      );
      return;
    }

    // Supabase parses the OAuth tokens from the URL hash automatically.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (done) return;
      if (session) {
        done = true;
        navigate({ to: "/dashboard", replace: true });
      } else if (event === "SIGNED_OUT") {
        setError("Sign-in could not be completed. Please try again.");
      }
    });

    // If code parameter is present (PKCE flow), exchange code for session.
    const searchParams = new URLSearchParams(window.location.search);
    const code = searchParams.get("code");
    if (code) {
      supabase.auth.exchangeCodeForSession(code).then(({ data: exData, error: exErr }) => {
        if (done) return;
        if (exErr) {
          console.error("Exchange code error:", exErr);
          setError(exErr.message);
        } else if (exData.session) {
          done = true;
          navigate({ to: "/dashboard", replace: true });
        }
      });
    }

    // If the session is already present (e.g. code exchange finished or stored), go straight in.
    supabase.auth.getSession().then(({ data: s }) => {
      if (!done && s.session) {
        done = true;
        navigate({ to: "/dashboard", replace: true });
      }
    });

    // Safety net: if nothing happened after 10s, send back to sign in.
    const timer = setTimeout(() => {
      if (!done) navigate({ to: "/auth", replace: true });
    }, 10000);

    return () => {
      data.subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, [navigate]);

  return (
    <div className="auth-wrap">
      <div className="auth-card" style={{ textAlign: "center" }}>
        <Logo />
        {error ? (
          <>
            <p className="muted" style={{ marginTop: 16 }}>
              {error}
            </p>
            <button
              className="btn btn-primary btn-block"
              style={{ marginTop: 16 }}
              onClick={() => navigate({ to: "/auth" })}
            >
              Back to sign in
            </button>
          </>
        ) : (
          <p className="muted" style={{ marginTop: 16 }}>
            Signing you in…
          </p>
        )}
      </div>
    </div>
  );
}
