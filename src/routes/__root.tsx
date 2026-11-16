import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 text-ink">
      <div className="max-w-md w-full rounded-card border border-line bg-surface p-8 sm:p-10 shadow-card text-center">
        <span className="inline-flex items-center justify-center size-12 rounded-control border border-accent/20 bg-accent-tint text-accent font-mono text-base font-bold mb-2">
          404
        </span>
        <h2 className="mt-2 text-lg font-display font-bold text-ink">Page not found</h2>
        <p className="mt-2 text-xs text-ink-2 leading-relaxed">
          The requested route does not exist or has been relocated to another workspace view.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-control bg-accent px-5 py-2 text-xs font-semibold text-white shadow-btn transition-all hover:opacity-95 active:scale-[0.97]"
          >
            Go to Workspace Home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 py-12 text-ink">
      <div className="max-w-lg w-full rounded-card border border-red/30 bg-surface p-8 sm:p-10 shadow-card text-center">
        <div className="mx-auto flex size-11 items-center justify-center rounded-control border border-red/30 bg-red-tint text-red mb-3">
          <span className="font-mono text-lg font-bold">!</span>
        </div>
        <h1 className="text-base font-display font-bold tracking-tight text-ink">
          View encountered an execution error
        </h1>
        <p className="mt-2 text-xs text-ink-2 leading-relaxed">
          An unexpected exception occurred during route rendering. You can re-attempt execution or return to the workspace.
        </p>
        {Boolean(error) && (
          <div className="mt-4 max-h-48 overflow-auto rounded-control border border-red/25 bg-red-tint/30 p-3.5 text-left font-mono text-[11px] text-red whitespace-pre-wrap leading-relaxed shadow-hairline">
            {error instanceof Error ? `${error.name}: ${error.message}` : String(error)}
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-control bg-accent px-5 py-2 text-xs font-semibold text-white shadow-btn transition-all hover:opacity-95 cursor-pointer active:scale-[0.97]"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-control border border-line bg-canvas hover:bg-hover px-5 py-2 text-xs font-semibold text-ink shadow-btn transition-all"
          >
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
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "author", content: "Sentry DPIA" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/svg+xml", href: "/safe-shield-blue-circle-20605.svg" },
      { rel: "alternate icon", href: "/favicon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap",
      },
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
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster position="bottom-right" richColors />
    </QueryClientProvider>
  );
}
