import { createServerFn } from "@tanstack/react-start";
import { checkHeaders, type ScanResult, type HeaderResult, type InfoDisclosureResult, type Grade } from "@trustyourwebsite/security-headers";

export interface SecurityHeadersAuditResponse {
  url: string;
  grade: Grade;
  score: number;
  headers: HeaderResult[];
  infoDisclosure: InfoDisclosureResult[];
  tlsVersion: string | null;
  wafBlocked: boolean;
  wafVendor: string | null;
  timestamp: string;
  error?: string;
}

export const auditSecurityHeaders = createServerFn({ method: "POST" })
  .validator((data: { url: string; timeout?: number }) => data)
  .handler(async ({ data }): Promise<SecurityHeadersAuditResponse> => {
    let target = data.url?.trim() ?? "";
    if (!target) {
      throw new Error("Target URL is required for security headers scan");
    }

    if (!target.startsWith("http://") && !target.startsWith("https://")) {
      target = `https://${target}`;
    }

    try {
      const result: ScanResult = await checkHeaders(target, {
        followRedirects: true,
        timeout: data.timeout ?? 12000,
        maxRedirects: 5,
      });

      return {
        url: result.url,
        grade: result.grade,
        score: result.score,
        headers: result.headers,
        infoDisclosure: result.infoDisclosure,
        tlsVersion: result.tlsVersion,
        wafBlocked: result.wafBlocked,
        wafVendor: result.wafVendor,
        timestamp: result.timestamp,
      };
    } catch (err: any) {
      // In case of network / resolution error, return fallback response with error
      return {
        url: target,
        grade: "F",
        score: 0,
        headers: [],
        infoDisclosure: [],
        tlsVersion: null,
        wafBlocked: false,
        wafVendor: null,
        timestamp: new Date().toISOString(),
        error: err?.message || "Failed to inspect security headers",
      };
    }
  });
