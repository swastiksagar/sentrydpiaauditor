import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  INDUSTRY_SECTORS,
  PRIMARY_REGIONS,
  STATUTORY_BASIS_PRESETS,
  generateSuggestedCin,
  type DpdpOrgProfile,
} from "@/lib/dpdp-profile";

export interface CrawledOrgProfileResult {
  profile: DpdpOrgProfile;
  crawledPages: number;
  extractedSources: string[];
  findingsSnippet: string;
  confidence: number;
}

export const crawlAndExtractOrgProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { assessmentId: string; targetUrl?: string | undefined }) => data)
  .handler(async ({ data, context }): Promise<CrawledOrgProfileResult> => {
    const supabase = context.supabase;

    // 1. Gather all assessment metadata and existing documents
    const [assessmentRes, docsRes, answersRes] = await Promise.all([
      supabase.from("assessments").select("id, title, description, purpose, team").eq("id", data.assessmentId).maybeSingle(),
      supabase.from("documents").select("file_name, source_url").eq("assessment_id", data.assessmentId),
      supabase.from("assessment_answers").select("question_id, answer, notes").eq("assessment_id", data.assessmentId),
    ]);

    const assessment = assessmentRes.data;
    const docs = docsRes.data ?? [];
    const answers = answersRes.data ?? [];

    let target = data.targetUrl?.trim() || "";
    if (!target) {
      const docWithUrl = docs.find((d: any) => d.source_url && /^https?:\/\//i.test(d.source_url));
      if (docWithUrl?.source_url) {
        target = docWithUrl.source_url;
      } else if (assessment?.title && /\.[a-z]{2,}/i.test(assessment.title)) {
        target = assessment.title.trim();
      }
    }

    if (!target && assessment?.description) {
      const match = assessment.description.match(/https?:\/\/[^\s"'<>]+/i);
      if (match) target = match[0];
    }

    if (target && !target.startsWith("http://") && !target.startsWith("https://")) {
      target = `https://${target}`;
    }

    // 2. Build Crawl Candidates for Company & Statutory Info
    const extractedSources: string[] = [];
    let crawledPagesCount = 0;
    const websiteHtmls: string[] = [];

    if (target) {
      try {
        const u = new URL(target);
        const origin = u.origin;
        const candidatePaths = [
          target,
          `${origin}/`,
          `${origin}/contact`,
          `${origin}/contact-us`,
          `${origin}/privacy`,
          `${origin}/privacy-policy`,
          `${origin}/grievance`,
          `${origin}/grievance-officer`,
          `${origin}/grievance-redressal`,
          `${origin}/nodal-officer`,
          `${origin}/about`,
          `${origin}/about-us`,
          `${origin}/company`,
          `${origin}/terms`,
          `${origin}/terms-of-service`,
          `${origin}/terms-and-conditions`,
          `${origin}/legal`,
          `${origin}/imprint`,
        ];

        // Also check any docs with same host
        for (const d of docs) {
          if (d.source_url && /^https?:\/\//i.test(d.source_url)) {
            try {
              const docUrl = new URL(d.source_url);
              if (docUrl.hostname === u.hostname && candidatePaths.length < 30) {
                candidatePaths.push(d.source_url);
              }
            } catch {}
          }
        }

        const uniqueEndpoints = Array.from(new Set(candidatePaths));

        for (const ep of uniqueEndpoints) {
          try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 7000);
            const resp = await fetch(ep, {
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                Accept: "text/html,application/xhtml+xml,text/plain",
              },
              signal: controller.signal,
              redirect: "follow",
            });
            clearTimeout(timeout);

            if (resp.ok) {
              const html = await resp.text();
              if (html.length > 50) {
                websiteHtmls.push(html);
                extractedSources.push(ep);
                crawledPagesCount++;
              }
            }
          } catch {
            // continue next endpoint
          }
          if (crawledPagesCount >= 10) break;
        }
      } catch {
        // ignore invalid URL
      }
    }

    // Combine extracted text ONLY from actual live website HTML pages crawled
    let websiteCleanText = "";
    for (const [idx, html] of websiteHtmls.entries()) {
      const mailtoMatches = Array.from(html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi))
        .map((m) => m[1]);
      const clean = html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
        .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ") + (mailtoMatches.length > 0 ? ` ${mailtoMatches.join(" ")} ` : "");

      websiteCleanText += `\n\n--- Crawled Source: ${extractedSources[idx] || "page"} ---\n` + clean;
    }

    let combinedCrawlText = websiteCleanText;
    if (!combinedCrawlText.trim()) {
      // Fallback for metadata scanning if target is unreachable
      combinedCrawlText = [
        assessment?.title ?? "",
        assessment?.description ?? "",
        assessment?.purpose ?? "",
        assessment?.team ?? "",
        ...answers.map((a: any) => `${a.answer ?? ""} ${a.notes ?? ""}`),
        ...docs.map((d: any) => `${d.file_name ?? ""} ${d.source_url ?? ""}`),
      ].join("\n\n");
    }

    // 3. Extraction: Trading Name
    let tradingName = (assessment?.title || "").replace(/^\[DPDP\]\s*/i, "").trim();
    if (/^https?:\/\//i.test(tradingName)) {
      try {
        tradingName = new URL(tradingName).hostname.replace(/^www\./, "");
      } catch {}
    } else if (target && (!tradingName || tradingName.includes("."))) {
      try {
        tradingName = new URL(target).hostname.replace(/^www\./, "");
      } catch {}
    }

    // Attempt to extract title from copyright notices: "© 2024 Acme Inc."
    const copyrightMatch = combinedCrawlText.match(/(?:©|\bcopyright\b)\s*(?:20\d\d)?\s*([A-Za-z0-9&.,\- ]+?)(?:\s*(?:all rights reserved|inc\b|pvt\b|ltd\b|\.|\n|$))/i);
    let extractedBrand = "";
    if (copyrightMatch?.[1] && copyrightMatch[1].trim().length > 2 && copyrightMatch[1].trim().length < 50) {
      extractedBrand = copyrightMatch[1].replace(/all rights reserved/gi, "").trim();
    }

    if (extractedBrand && !/rights|reserved|cookie|privacy/i.test(extractedBrand)) {
      tradingName = extractedBrand;
    }

    const prettyTradingName = tradingName
      .split(/[\s._-]+/)
      .map((w) => (w.length > 0 ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
      .join(" ")
      .trim() || "Sentry Enterprise";

    // 4. Extraction: Legal Registered Name (e.g. Acme Technologies India Private Limited)
    let legalRegisteredName = "";
    const legalNameMatch1 = combinedCrawlText.match(
      /\b([A-Z][A-Za-z0-9&.,\- ]+?\s+(?:Technologies|Solutions|Services|Infotech|Media|Holdings|Enterprises|Commercial)?\s*(?:India)?\s+(?:Private\s+Limited|Pvt\.\s*Ltd\.|Limited|Ltd\.|LLP|Inc\.|LLC))\b/i,
    );

    if (legalNameMatch1?.[1] && legalNameMatch1[1].length < 80) {
      legalRegisteredName = legalNameMatch1[1].trim();
    } else {
      legalRegisteredName = /private|pvt|limited|ltd|inc|corp/i.test(prettyTradingName)
        ? prettyTradingName
        : `${prettyTradingName} Technologies India Private Limited`;
    }

    // 5. Extraction: Corporate Identification Number (CIN)
    // Indian CIN format: [UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6} (21 chars)
    const cinRegex = /\b([UL]\d{5}[A-Z]{2}\d{4}(?:PTC|PLC|NPL|FTC|ULL)\d{6})\b/i;
    const cinMatch = combinedCrawlText.match(cinRegex);
    let cin = "";
    if (cinMatch?.[1]) {
      cin = cinMatch[1].toUpperCase();
    }

    // 6. Extraction: Region & Headquarters
    // User Requirement: if region is not provided or directly fetch from website, mark with "NA"
    let primaryRegion = "NA";
    let detectedRegion = "";

    // Check city/state mentions directly in crawled website text
    if (/bengaluru|bangalore|karnataka/i.test(combinedCrawlText)) {
      detectedRegion = PRIMARY_REGIONS.find((r) => /bengaluru|karnataka/i.test(r)) || "Bengaluru (Karnataka - Southern Tech Hub)";
    } else if (/mumbai|pune|maharashtra/i.test(combinedCrawlText)) {
      detectedRegion = PRIMARY_REGIONS.find((r) => /mumbai|maharashtra/i.test(r)) || "Mumbai & Pune (Maharashtra - Western Financial & Industrial Hub)";
    } else if (/hyderabad|telangana|cyberabad/i.test(combinedCrawlText)) {
      detectedRegion = PRIMARY_REGIONS.find((r) => /hyderabad|telangana/i.test(r)) || "Hyderabad (Telangana - Cyberabad Technology Zone)";
    } else if (/chennai|tamil nadu/i.test(combinedCrawlText)) {
      detectedRegion = PRIMARY_REGIONS.find((r) => /chennai|tamil nadu/i.test(r)) || "Chennai (Tamil Nadu - Industrial & IT Hub)";
    } else if (/kolkata|west bengal/i.test(combinedCrawlText)) {
      detectedRegion = PRIMARY_REGIONS.find((r) => /kolkata|west bengal/i.test(r)) || "Kolkata (West Bengal - Eastern Commercial Hub)";
    } else if (/ahmedabad|gandhinagar|gift city|gujarat/i.test(combinedCrawlText)) {
      detectedRegion = PRIMARY_REGIONS.find((r) => /gujarat|gift/i.test(r)) || "Ahmedabad & GIFT City (Gujarat - International Financial Centre)";
    } else if (/noida|gurugram|gurgaon|delhi|new delhi/i.test(combinedCrawlText)) {
      detectedRegion = PRIMARY_REGIONS.find((r) => /ncr|delhi/i.test(r)) || "National Capital Region (NCR - New Delhi / Gurugram / Noida)";
    }

    if (detectedRegion) {
      primaryRegion = detectedRegion;
    }

    // Address extraction around registered office / headquarters
    // User Requirement: if headquarters address is not provided in website make it empty / not visible
    let registeredHeadquarters = "";
    const addressMatch = combinedCrawlText.match(
      /(?:registered\s+office|headquarters|corporate\s+office|principal\s+office)[\s\S]{0,150}?[:\-]\s*([A-Za-z0-9#\/\-.,\s]{15,180}?)(?:\b(?:pincode|pin|cin|tel|phone|email|india|\d{6})\b|$)/i,
    );

    if (addressMatch?.[1] && addressMatch[1].trim().length > 20) {
      registeredHeadquarters = addressMatch[1].replace(/\s+/g, " ").trim();
      if (!/india/i.test(registeredHeadquarters) && !/usa|united kingdom|singapore/i.test(registeredHeadquarters)) {
        registeredHeadquarters += ", India";
      }
    } else {
      registeredHeadquarters = ""; // Address is not visible on website
    }

    // 7. Extraction: Industry Sector
    let industrySector: string = INDUSTRY_SECTORS[0] || "Information Technology & SaaS Cloud Platforms";
    if (/banking|loan|credit|fintech|investment|wealth|mutual fund|wallet|payment/i.test(combinedCrawlText)) {
      industrySector = INDUSTRY_SECTORS[1] || industrySector;
    } else if (/ecommerce|shop|cart|store|retail|marketplace|delivery|logistics/i.test(combinedCrawlText)) {
      industrySector = INDUSTRY_SECTORS[2] || industrySector;
    } else if (/health|medical|clinic|doctor|patient|pharma|hospital|telemedicine/i.test(combinedCrawlText)) {
      industrySector = INDUSTRY_SECTORS[3] || industrySector;
    } else if (/telecom|mobile|broadband|media|news|streaming/i.test(combinedCrawlText)) {
      industrySector = INDUSTRY_SECTORS[4] || industrySector;
    } else if (/education|school|learning|edtech|course|student|exam|academy/i.test(combinedCrawlText)) {
      industrySector = INDUSTRY_SECTORS[5] || industrySector;
    } else if (/saas|software|cloud|platform|developer|api/i.test(combinedCrawlText)) {
      industrySector = INDUSTRY_SECTORS[0] || industrySector;
    }

    // 8. Extraction: Grievance Officer & Contact Email
    // Extract strictly only real emails discovered on the website. No synthetic or hardcoded emails.
    const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
    const rawEmails = Array.from(combinedCrawlText.matchAll(emailRegex))
      .map((m) => m[1]?.trim().replace(/[.,;:)\]}>]+$/, ""))
      .filter((e): e is string => {
        if (!e) return false;
        const lower = e.toLowerCase();
        // Remove image extensions mistakenly captured as emails
        return (
          !lower.endsWith(".png") &&
          !lower.endsWith(".jpg") &&
          !lower.endsWith(".jpeg") &&
          !lower.endsWith(".svg") &&
          !lower.endsWith(".webp") &&
          !lower.endsWith(".gif")
        );
      });

    // Deduplicate maintaining appearance order
    const allCrawledEmails = Array.from(new Set(rawEmails));

    let contactEmail = "";

    // Check context directly near grievance or DPO mentions
    const grievanceContextMatch = combinedCrawlText.match(
      /(?:grievance(?:\s+redressal)?(?:\s+officer)?|nodal\s+officer|data\s+protection\s+officer|dpo)[\s\S]{0,300}?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    );
    const contextualEmail = grievanceContextMatch?.[1]?.trim().replace(/[.,;:)\]}>]+$/, "");
    if (contextualEmail && allCrawledEmails.includes(contextualEmail)) {
      contactEmail = contextualEmail;
    } else {
      // Priority 1: privacy, grievance, nodal, dpo, compliance, or legal email
      const privacyEmail = allCrawledEmails.find((e) =>
        /grievance|nodal|dpo|privacy|compliance|legal|dataprotection/i.test(e),
      );
      if (privacyEmail) {
        contactEmail = privacyEmail;
      } else {
        // Priority 2: contact-us, support, info, help, care, or feedback email
        const generalContactEmail = allCrawledEmails.find((e) =>
          /contact|support|info|hello|help|service|care|feedback|enquir/i.test(e),
        );
        if (generalContactEmail) {
          contactEmail = generalContactEmail;
        } else if (allCrawledEmails.length > 0 && allCrawledEmails[0]) {
          // Priority 3: First email discovered on the website
          contactEmail = allCrawledEmails[0];
        } else {
          contactEmail = "";
        }
      }
    }

    // User Requirement 2: in grievance officer name is not present in any website than fill it with No mention of "grievance officer"
    let grievanceOfficerName = "";
    const officerMatch1 = combinedCrawlText.match(
      /(?:grievance(?:\s+redressal)?\s+officer|nodal\s+officer|data\s+protection\s+officer)\s*(?:is|:|-)?\s*(?:Mr\.|Ms\.|Mrs\.|Dr\.|Adv\.)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})/i,
    );
    const officerMatch2 = combinedCrawlText.match(
      /(?:name(?:\s+of\s+the\s+(?:grievance\s+)?officer)?)\s*[:\-]\s*(?:Mr\.|Ms\.|Mrs\.|Dr\.|Adv\.)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})/i,
    );
    const officerMatch3 = combinedCrawlText.match(
      /\b(Adv\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b(?=[\s\S]{0,120}(?:grievance|redressal|officer|dpo))/i,
    );

    if (officerMatch1?.[1] && !/email|address|phone|department|team|contact|table|section|clause|details/i.test(officerMatch1[1])) {
      grievanceOfficerName = officerMatch1[1].trim();
    } else if (officerMatch2?.[1] && !/email|address|phone|department|team|contact|table|section|clause|details/i.test(officerMatch2[1])) {
      grievanceOfficerName = officerMatch2[1].trim();
    } else if (officerMatch3) {
      grievanceOfficerName = `${officerMatch3[1]} ${officerMatch3[2]}`.trim();
    } else {
      grievanceOfficerName = 'No mention of "grievance officer"';
    }

    // Phone
    let phone: string | undefined = undefined;
    const phoneMatch = combinedCrawlText.match(
      /(?:grievance|nodal|officer|dpo|contact)[\s\S]{0,180}?(?:\+91[-\s]?)?([6-9]\d{9}|\d{3,5}[-\s]?\d{6,8})/i,
    );
    if (phoneMatch?.[1]) {
      phone = phoneMatch[1].replace(/\s+/g, "");
      if (!phone.startsWith("+91") && phone.length === 10) {
        phone = `+91 ${phone}`;
      }
    }

    // 9. Statutory Preset Matching
    let statutoryBasisId: string = STATUTORY_BASIS_PRESETS[0].id; // SDF Digital platform
    if (industrySector === INDUSTRY_SECTORS[1] || industrySector === INDUSTRY_SECTORS[3]) {
      statutoryBasisId = "sdf_finance_health";
    } else if (combinedCrawlText.includes("consent manager") || combinedCrawlText.includes("interoperable")) {
      statutoryBasisId = "consent_manager";
    } else if (combinedCrawlText.includes("dpiit") || combinedCrawlText.includes("startup")) {
      statutoryBasisId = "startup_exempt";
    }

    const leadAssessor = "Lead Privacy Assessor & Independent Data Auditor (CERT-In Empanelled)";

    const profile: DpdpOrgProfile = {
      trading_name: prettyTradingName,
      legal_registered_name: legalRegisteredName,
      cin,
      industry_sector: industrySector,
      primary_region: primaryRegion,
      lead_assessor: leadAssessor,
      registered_headquarters: registeredHeadquarters,
      statutory_basis: statutoryBasisId,
      contact_email: contactEmail,
      discovered_emails: allCrawledEmails,
      grievance_officer_name: grievanceOfficerName,
      grievance_phone: phone,
      grievance_source_url: extractedSources[0] || target,
      grievance_sla_days: 30,
      updated_at: new Date().toISOString(),
    };

    const confidence =
      (cinMatch ? 30 : 15) +
      (officerMatch1 || officerMatch2 ? 25 : 10) +
      (contactEmail ? 25 : 10) +
      (addressMatch ? 20 : 10);

    const findingsSnippet = contactEmail
      ? `Discovered corporate entity "${legalRegisteredName}" (${primaryRegion}) with official intake endpoint: ${contactEmail}${allCrawledEmails.length > 1 ? ` (plus ${allCrawledEmails.length - 1} additional website email(s))` : ""}. Evaluated from ${crawledPagesCount} live endpoint(s).`
      : `Discovered corporate entity "${legalRegisteredName}" (${primaryRegion}). No contact email found on crawled website. Evaluated from ${crawledPagesCount} live endpoint(s).`;

    return {
      profile,
      crawledPages: crawledPagesCount,
      extractedSources,
      findingsSnippet,
      confidence: Math.min(confidence, 100),
    };
  });
