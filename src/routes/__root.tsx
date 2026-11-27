import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ThemeProvider, useTheme } from "../lib/theme";

function NotFoundComponent() {
  return (
    <div className="auth-wrap">
      <div style={{ textAlign: "center" }}>
        <h1 className="grad" style={{ fontSize: 72, fontWeight: 700 }}>
          404
        </h1>
        <p className="muted" style={{ margin: "12px 0 24px" }}>
          This page doesn't exist or has been moved.
        </p>
        <Link to="/" className="btn btn-primary">
          Go home
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="auth-wrap">
      <div style={{ textAlign: "center", maxWidth: 420 }}>
        <h1 style={{ fontSize: 22 }}>This page didn't load</h1>
        <p className="muted" style={{ margin: "10px 0 24px" }}>
          Something went wrong. Try refreshing or head back home.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button
            className="btn btn-primary"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </button>
          <a href="/" className="btn btn-ghost">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover",
      },
      { title: "DFX Trading Journal — Trading Intelligence" },
      { name: "application-name", content: "DFX Trading" },
      { name: "apple-mobile-web-app-title", content: "DFX Trading" },
      { name: "theme-color", content: "#FF3D00" },
      {
        name: "description",
        content:
          "DFX Trading is the trading journal and analytics platform for traders who review their work.",
      },
      { property: "og:site_name", content: "DFX Trading" },
      { property: "og:title", content: "DFX Trading Journal — Trading Intelligence" },
      {
        property: "og:description",
        content: "Journal, analyze, and improve your trading in one command center.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://dfxtrading.vercel.app/" },
      { property: "og:image", content: "https://dfxtrading.vercel.app/icon-512x512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "DFX Trading Journal — Trading Intelligence" },
      { name: "twitter:image", content: "https://dfxtrading.vercel.app/icon-512x512.png" },
      {
        name: "google-site-verification",
        content: "qz2Fvn3ofcaiZfT6dyKHumdSRoTJfZXOh9GgFJ3E-nM",
      },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { rel: "icon", href: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "shortcut icon", href: "/favicon.ico" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("dfx-theme")||"light";document.documentElement.setAttribute("data-theme",t);if(t==="dark"){document.documentElement.classList.add("dark");document.documentElement.classList.remove("light")}else{document.documentElement.classList.add("light");document.documentElement.classList.remove("dark")}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootContent() {
  const { theme } = useTheme();
  return (
    <>
      <div className="bg-grid" />
      <div className="glow-orb a" />
      <div className="glow-orb b" />
      <Outlet />
      <Toaster theme={theme === "dark" ? "dark" : "light"} />
    </>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <RootContent />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
