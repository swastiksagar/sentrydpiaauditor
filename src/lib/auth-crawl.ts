/** Shared (client + server safe) types for crawling sites behind a sign-in. */

export type CrawlAuth =
  | { kind: "none" }
  | { kind: "session"; loginUrl?: string }
  | { kind: "form"; loginUrl?: string; username: string; password: string; successText?: string }
  | { kind: "basic"; loginUrl?: string; username: string; password: string }
  | { kind: "header"; headerName: string; headerValue: string }
  | { kind: "cookie"; cookie: string };

export type CrawledPage = {
  url: string;
  title: string;
  chars: number;
  authenticated?: boolean;
  loginWall?: boolean;
  /** Short explanation when a page was found but held little or no readable text. */
  note?: string;
};

export type SkippedPage = { url: string; reason: string };

export type LoginStatus = "signed_in" | "failed" | "not_required";

export type CrawlResult = {
  site: string;
  pages: CrawledPage[];
  text: string;
  loginWallOnly?: boolean;
  loginStatus?: LoginStatus;
  /** Addresses that were discovered but could not be read, with the reason. */
  skipped?: SkippedPage[];
  /** Total number of same-site addresses discovered during the scan. */
  discovered?: number;
  /** Addresses still queued when the page ceiling or time budget was reached. */
  pending?: string[];
};

export const AUTH_KINDS: { id: CrawlAuth["kind"]; label: string; hint: string }[] = [
  {
    id: "session",
    label: "Sign in myself",
    hint: "Opens the app's login screen so you can sign in yourself.",
  },
  {
    id: "basic",
    label: "Basic authentication",
    hint: "The browser-style username and password pop-up.",
  },
  {
    id: "cookie",
    label: "Session cookie",
    hint: "Paste cookies in any format — a cookie string, Set-Cookie lines, or a JSON export from a cookie extension.",
  },
];

export function describeAuthFailure() {
  return "The sign-in did not succeed — check the username and password, or paste a session cookie instead.";
}
