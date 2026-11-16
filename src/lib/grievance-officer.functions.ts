import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface RealGrievanceOfficerResult {
  grievanceOfficerName: string | null;
  contactEmail: string | null;
  phone: string | null;
  address: string | null;
  slaDays: number | null;
  sourceUrl: string | null;
  snippet: string | null;
  confidence: number;
}

export const fetchRealGrievanceDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { assessmentId: string; url?: string | undefined }) => data)
  .handler(async ({ data, context }): Promise<RealGrievanceOfficerResult> => {
    const supabase = context.supabase;

    // 1. Gather all local evidence from the assessment and documents table
    const [assessmentRes, docsRes, answersRes] = await Promise.all([
      supabase.from("assessments").select("title, description, purpose").eq("id", data.assessmentId).maybeSingle(),
      supabase.from("documents").select("file_name, source_url").eq("assessment_id", data.assessmentId),
      supabase.from("assessment_answers").select("question_id, answer, notes").eq("assessment_id", data.assessmentId),
    ]);

    const assessment = assessmentRes.data;
    const docs = docsRes.data ?? [];
    const answers = answersRes.data ?? [];

    let primaryUrl = data.url?.trim() || "";
    if (!primaryUrl) {
      const docWithUrl = docs.find((d: any) => d.source_url && /^https?:\/\//i.test(d.source_url));
      if (docWithUrl?.source_url) {
        primaryUrl = docWithUrl.source_url;
      } else if (assessment?.title && /\.[a-z]{2,}/i.test(assessment.title)) {
        primaryUrl = assessment.title.trim();
      }
    }

    if (primaryUrl && !primaryUrl.startsWith("http://") && !primaryUrl.startsWith("https://")) {
      primaryUrl = `https://${primaryUrl}`;
    }

    // 2. Check if answers already contain extracted grievance details
    let combinedText = [
      assessment?.title ?? "",
      assessment?.description ?? "",
      assessment?.purpose ?? "",
      ...answers.map((a: any) => `${a.answer ?? ""} ${a.notes ?? ""}`),
      ...docs.map((d: any) => `${d.file_name ?? ""} ${d.source_url ?? ""}`),
    ].join("\n\n");

    // 3. If primary URL is present, attempt live fetch of statutory policy endpoints
    let liveSnippet = "";
    let matchedSourceUrl = primaryUrl;

    if (primaryUrl) {
      try {
        const u = new URL(primaryUrl);
        const origin = u.origin;
        const candidates = [
          primaryUrl,
          `${origin}/grievance`,
          `${origin}/grievance-officer`,
          `${origin}/grievance-redressal`,
          `${origin}/privacy`,
          `${origin}/privacy-policy`,
          `${origin}/terms`,
          `${origin}/contact-us`,
          `${origin}/legal`,
        ];

        // Deduplicate
        const uniqueUrls = Array.from(new Set(candidates));

        for (const candidate of uniqueUrls) {
          try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 6000);
            const resp = await fetch(candidate, {
              headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                Accept: "text/html,application/xhtml+xml,text/plain",
              },
              signal: controller.signal,
              redirect: "follow",
            });
            clearTimeout(timeout);

            if (resp.ok) {
              const text = await resp.text();
              // Strip HTML tags for clean regex scanning
              const clean = text
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
                .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ");

              // Check if page contains relevant grievance / DPO terms
              if (/grievance|nodal\s+officer|data\s+protection\s+officer|dpo\b/i.test(clean)) {
                combinedText += `\n\n--- Content from ${candidate} ---\n` + clean;
                matchedSourceUrl = candidate;
                break;
              }
            }
          } catch {
            // continue next candidate
          }
        }
      } catch {
        // ignore invalid url
      }
    }

    // 4. Precision Extraction
    let officerName: string | null = null;
    let contactEmail: string | null = null;
    let phone: string | null = null;
    let address: string | null = null;
    let slaDays: number | null = null;

    // Email extraction around grievance / DPO / privacy / contact us
    const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
    const allEmails = Array.from(combinedText.matchAll(emailRegex))
      .map((m) => m[1]?.trim().replace(/[.,;:)\]}>]+$/, ""))
      .filter((e): e is string => {
        if (!e) return false;
        const lower = e.toLowerCase();
        return (
          !lower.endsWith(".png") &&
          !lower.endsWith(".jpg") &&
          !lower.endsWith(".jpeg") &&
          !lower.endsWith(".svg") &&
          !lower.endsWith(".webp") &&
          !lower.endsWith(".gif")
        );
      });

    const uniqueEmails = Array.from(new Set(allEmails));

    // Check context near grievance or DPO mentions
    const grievanceContextMatch = combinedText.match(
      /(?:grievance(?:\s+redressal)?(?:\s+officer)?|nodal\s+officer|data\s+protection\s+officer|dpo)[\s\S]{0,300}?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    );
    const contextualEmail = grievanceContextMatch?.[1]?.trim().replace(/[.,;:)\]}>]+$/, "");

    if (contextualEmail && uniqueEmails.includes(contextualEmail)) {
      contactEmail = contextualEmail;
      liveSnippet = grievanceContextMatch?.[0]?.slice(0, 250) || "";
    } else {
      // Priority 1: privacy / grievance / compliance email
      const prioEmail = uniqueEmails.find((e) =>
        /grievance|nodal|dpo|privacy|compliance|legal|dataprotection/i.test(e),
      );
      if (prioEmail) {
        contactEmail = prioEmail;
      } else {
        // Priority 2: Contact us or support email from crawled pages
        const contactEmailMatch = uniqueEmails.find((e) =>
          /contact|support|info|hello|help|service|care|feedback|enquir/i.test(e),
        );
        if (contactEmailMatch) {
          contactEmail = contactEmailMatch;
        } else if (uniqueEmails[0]) {
          contactEmail = uniqueEmails[0];
        }
      }
    }

    // Officer Name extraction: "Name: <Name>", "Grievance Officer: <Name>", "Mr./Ms./Adv. <Name>"
    const nameMatch1 = combinedText.match(
      /(?:grievance(?:\s+redressal)?\s+officer|nodal\s+officer|data\s+protection\s+officer)\s*(?:is|:|-)?\s*(?:Mr\.|Ms\.|Mrs\.|Dr\.|Adv\.)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})/i,
    );

    const nameMatch2 = combinedText.match(
      /(?:name(?:\s+of\s+the\s+(?:grievance\s+)?officer)?)\s*[:\-]\s*(?:Mr\.|Ms\.|Mrs\.|Dr\.|Adv\.)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})/i,
    );

    const titlePrefixMatch = combinedText.match(
      /\b(Adv\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b(?=[\s\S]{0,100}(?:grievance|redressal|officer|dpo))/i,
    );

    if (nameMatch1?.[1] && !/email|address|phone|department|team|contact/i.test(nameMatch1[1])) {
      officerName = nameMatch1[1].trim();
    } else if (nameMatch2?.[1] && !/email|address|phone|department|team|contact/i.test(nameMatch2[1])) {
      officerName = nameMatch2[1].trim();
    } else if (titlePrefixMatch) {
      officerName = `${titlePrefixMatch[1]} ${titlePrefixMatch[2]}`.trim();
    } else {
      officerName = 'No mention of "grievance officer"';
    }

    // Phone extraction around grievance context
    const phoneMatch = combinedText.match(
      /(?:grievance|nodal|officer|dpo)[\s\S]{0,200}?(?:\+91[-\s]?)?([6-9]\d{9}|\d{3,5}[-\s]?\d{6,8})/i,
    );
    if (phoneMatch?.[1]) {
      phone = phoneMatch[1].replace(/\s+/g, "");
      if (!phone.startsWith("+91") && phone.length === 10) {
        phone = `+91 ${phone}`;
      }
    }

    // SLA Days (DPDPA Section 13 usually mandates 30 days or 72 hours / 7 days)
    const slaMatch = combinedText.match(
      /(?:respond|resolved?|turnaround|sla|within)\s*(?:of)?\s*(\d{1,2})\s*(?:working\s*)?(?:days|hours)/i,
    );
    if (slaMatch?.[1]) {
      const num = parseInt(slaMatch[1], 10);
      slaDays = num <= 90 ? num : 30;
    }

    const confidence = officerName && contactEmail ? 95 : contactEmail ? 85 : officerName ? 70 : 40;

    return {
      grievanceOfficerName: officerName,
      contactEmail,
      phone,
      address,
      slaDays: slaDays || 30,
      sourceUrl: matchedSourceUrl,
      snippet: liveSnippet || null,
      confidence,
    };
  });
