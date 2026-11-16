import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  parseCrawlVendors,
  getCanonicalVendorKey,
  type DetectedVendor,
  type VendorCategory,
} from "@/lib/vendor-catalog";

async function extractVendorsFromEvidence(
  supabase: any,
  assessmentId: string,
): Promise<DetectedVendor[]> {
  // Check documents (crawled page text and URLs)
  const { data: docs } = await supabase
    .from("documents")
    .select("source_url, file_name")
    .eq("assessment_id", assessmentId);

  // Check assessment metadata
  const { data: asmt } = await supabase
    .from("assessments")
    .select("title, description, purpose")
    .eq("id", assessmentId)
    .maybeSingle();

  // Check monitors and snapshots
  const { data: monitor } = await supabase
    .from("monitors")
    .select("url")
    .eq("assessment_id", assessmentId)
    .maybeSingle();

  const { data: snapshots } = await supabase
    .from("monitor_snapshots")
    .select("hosts, cookies")
    .eq("assessment_id", assessmentId)
    .order("created_at", { ascending: false })
    .limit(1);

  const combinedText = [
    asmt?.title ?? "",
    asmt?.description ?? "",
    asmt?.purpose ?? "",
    ...(docs ?? []).map((d: any) => `${d.source_url ?? ""} ${d.file_name ?? ""}`),
  ].join("\n\n");

  const primaryDomain =
    monitor?.url || (docs?.[0]?.source_url as string | undefined) || asmt?.title || "";

  const { parseTechnicalEvidence } = await import("@/lib/dpia-precision-engine");
  const ev = parseTechnicalEvidence(combinedText, primaryDomain || "Target");

  const latestSnapshot = snapshots?.[0];
  const snapshotHosts: string[] = (latestSnapshot?.hosts as string[]) ?? [];
  const snapshotCookies: string[] = (latestSnapshot?.cookies as string[]) ?? [];

  const allHosts = Array.from(
    new Set([
      ...ev.thirdPartyHosts.map((h) => h.host),
      ...snapshotHosts,
    ]),
  );

  const allCookies = [
    ...ev.cookies.map((c) => ({ name: c.name })),
    ...snapshotCookies.map((c) => ({ name: c.split("=")[0]?.trim() || c })),
  ];

  const detected: DetectedVendor[] = parseCrawlVendors({
    hosts: allHosts,
    cookies: allCookies,
    primaryDomain: ev.primaryUrl || primaryDomain,
    loadedPreConsentDefault: true,
  });

  return detected;
}

export const getAssessmentVendors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: vendors, error } = await context.supabase
      .from("assessment_vendors")
      .select("*")
      .eq("assessment_id", data.assessmentId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    if (!vendors || vendors.length === 0) {
      // Extract real vendors from crawled documents, monitor snapshots, and assessment text
      const detected = await extractVendorsFromEvidence(context.supabase, data.assessmentId);

      if (detected.length > 0) {
        const toInsert = detected.map((d, idx) => ({
          id: `vnd-${data.assessmentId.slice(0, 8)}-${idx + 1}-${d.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8)}`,
          created_at: new Date().toISOString(),
          assessment_id: data.assessmentId,
          owner_id: context.userId,
          name: d.name,
          domain: d.domain,
          category: d.category,
          country: d.country,
          us_transfer_risk: d.us_transfer_risk,
          loaded_pre_consent: d.loaded_pre_consent,
          cookies: JSON.parse(JSON.stringify(d.cookies)),
          notes: d.notes,
        }));
        const { data: inserted, error: insertError } = await context.supabase
          .from("assessment_vendors")
          .insert(toInsert)
          .select();
        if (!insertError && inserted && inserted.length > 0) {
          return inserted;
        }
        return toInsert;
      }

      return [];
    }

    return vendors;
  });

export const saveAssessmentVendor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      id?: string;
      assessmentId: string;
      name: string;
      domain: string;
      category: VendorCategory;
      country?: string;
      us_transfer_risk?: boolean;
      loaded_pre_consent?: boolean;
      cookies?: Array<{ name: string; domain?: string; path?: string }>;
      notes?: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const payload = {
      assessment_id: data.assessmentId,
      owner_id: context.userId,
      name: data.name.trim(),
      domain: data.domain.trim(),
      category: data.category,
      country: (data.country || "US").toUpperCase(),
      us_transfer_risk: data.us_transfer_risk ?? data.country === "US",
      loaded_pre_consent: data.loaded_pre_consent ?? false,
      cookies: JSON.parse(JSON.stringify(data.cookies ?? [])),
      notes: data.notes || null,
    };

    if (data.id) {
      const { data: updated, error } = await context.supabase
        .from("assessment_vendors")
        .update(payload)
        .eq("id", data.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return updated;
    } else {
      const { data: created, error } = await context.supabase
        .from("assessment_vendors")
        .insert(payload)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return created;
    }
  });

export const deleteAssessmentVendor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { vendorId: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("assessment_vendors")
      .delete()
      .eq("id", data.vendorId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const autoPopulateVendorsFromEvidence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { assessmentId } = data;

    // Detect vendors across all crawl documents, monitor snapshots and assessment evidence
    const detected: DetectedVendor[] = await extractVendorsFromEvidence(
      context.supabase,
      assessmentId,
    );

    if (detected.length === 0) {
      return { addedCount: 0, message: "No third-party hosts found in website scan" };
    }

    // Get existing vendors to avoid duplicate domains/names
    const { data: existing } = await context.supabase
      .from("assessment_vendors")
      .select("name, domain")
      .eq("assessment_id", assessmentId);

    const existingKeys = new Set(
      (existing ?? []).map((e) => getCanonicalVendorKey(e.name, e.domain)),
    );

    const toInsert = detected
      .filter((d) => !existingKeys.has(getCanonicalVendorKey(d.name, d.domain)))
      .map((d) => ({
        assessment_id: assessmentId,
        owner_id: context.userId,
        name: d.name,
        domain: d.domain,
        category: d.category,
        country: d.country,
        us_transfer_risk: d.us_transfer_risk,
        loaded_pre_consent: d.loaded_pre_consent,
        cookies: JSON.parse(JSON.stringify(d.cookies)),
        notes: d.notes,
      }));

    if (toInsert.length > 0) {
      const { error } = await context.supabase.from("assessment_vendors").insert(toInsert);
      if (error) throw new Error(error.message);

      await context.supabase.from("activity_log").insert({
        assessment_id: assessmentId,
        owner_id: context.userId,
        action: `Detected ${toInsert.length} third-party vendor(s)`,
        detail:
          toInsert
            .map((v) => v.name)
            .slice(0, 5)
            .join(", ") + (toInsert.length > 5 ? "…" : ""),
      });
    }

    return { addedCount: toInsert.length, totalDetected: detected.length };
  });

export const deduplicateAssessmentVendors = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { assessmentId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("assessment_vendors")
      .select("*")
      .eq("assessment_id", data.assessmentId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    if (!rows || rows.length <= 1) return { removedCount: 0 };

    const seen = new Map<string, string>(); // canonicalKey -> first vendor id
    const idsToDelete: string[] = [];

    for (const v of rows) {
      const key = getCanonicalVendorKey(v.name, v.domain);
      if (seen.has(key)) {
        idsToDelete.push(v.id);
      } else {
        seen.set(key, v.id);
      }
    }

    if (idsToDelete.length > 0) {
      const { error: delErr } = await context.supabase
        .from("assessment_vendors")
        .delete()
        .in("id", idsToDelete);

      if (delErr) throw new Error(delErr.message);

      await context.supabase.from("activity_log").insert({
        assessment_id: data.assessmentId,
        owner_id: context.userId,
        action: `Cleaned ${idsToDelete.length} duplicate vendor entry(ies)`,
        detail: `Retained ${seen.size} unique vendor services`,
      });
    }

    return { removedCount: idsToDelete.length, retainedCount: seen.size };
  });
