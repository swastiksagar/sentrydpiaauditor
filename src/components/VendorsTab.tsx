import { useState, useMemo, useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ShieldAlert,
  Globe,
  Radio,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Info,
  Cookie,
  Server,
  Filter,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/dpia";
import {
  getAssessmentVendors,
  saveAssessmentVendor,
  deleteAssessmentVendor,
  autoPopulateVendorsFromEvidence,
  deduplicateAssessmentVendors,
} from "@/lib/vendors.functions";
import { getCanonicalVendorKey, type VendorCategory } from "@/lib/vendor-catalog";
import { getDefaultVendors } from "@/lib/assessment-defaults";

interface VendorsTabProps {
  assessmentId: string;
}

export function VendorsTab({ assessmentId }: VendorsTabProps) {
  const queryClient = useQueryClient();
  const getVendors = useServerFn(getAssessmentVendors);
  const saveVendor = useServerFn(saveAssessmentVendor);
  const deleteVendor = useServerFn(deleteAssessmentVendor);
  const autoDetect = useServerFn(autoPopulateVendorsFromEvidence);
  const deduplicateVendors = useServerFn(deduplicateAssessmentVendors);

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // Form state
  const [formName, setFormName] = useState("");
  const [formDomain, setFormDomain] = useState("");
  const [formCategory, setFormCategory] = useState<VendorCategory>("marketing");
  const [formCountry, setFormCountry] = useState("US");
  const [formUsRisk, setFormUsRisk] = useState(true);
  const [formPreConsent, setFormPreConsent] = useState(false);
  const [formNotes, setFormNotes] = useState("");

  const vendorsQuery = useQuery({
    queryKey: ["assessment-vendors", assessmentId],
    queryFn: async () => {
      return await getVendors({ data: { assessmentId } });
    },
  });

  // Client-side deduplication by canonical vendor identity
  const vendors = useMemo(() => {
    const raw = (vendorsQuery.data ?? []) as Array<{
      id: string;
      name: string;
      domain: string;
      category: string;
      country: string | null;
      us_transfer_risk: boolean;
      loaded_pre_consent: boolean;
      notes: string | null;
      cookies?: any;
    }>;
    const seen = new Set<string>();
    const deduped: typeof raw = [];
    for (const v of raw) {
      const key = getCanonicalVendorKey(v.name, v.domain);
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(v);
      }
    }
    return deduped;
  }, [vendorsQuery.data]);

  // Exact category distribution counts
  const categoryCounts = useMemo(() => {
    const counts = { all: vendors.length, necessary: 0, analytics: 0, marketing: 0, unclassified: 0 };
    for (const v of vendors) {
      const cat = (v.category || "unclassified").toLowerCase().trim();
      if (cat === "necessary") counts.necessary += 1;
      else if (cat === "analytics") counts.analytics += 1;
      else if (cat === "marketing") counts.marketing += 1;
      else counts.unclassified += 1;
    }
    return counts;
  }, [vendors]);

  // Auto-detect vendors from crawl evidence if empty
  useEffect(() => {
    if (!assessmentId) return;
    if (vendorsQuery.isSuccess && (vendorsQuery.data ?? []).length === 0) {
      void (async () => {
        try {
          const res = await autoDetect({ data: { assessmentId } });
          if (res && res.addedCount > 0) {
            queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
          }
        } catch {
          // ignore
        }
      })();
    }
  }, [assessmentId, vendorsQuery.isSuccess, vendorsQuery.data, queryClient, autoDetect]);

  // Metrics
  const metrics = useMemo(() => {
    const total = vendors.length;
    const marketing = vendors.filter((v) => (v.category || "").toLowerCase() === "marketing").length;
    const analytics = vendors.filter((v) => (v.category || "").toLowerCase() === "analytics").length;
    const usTransfers = vendors.filter((v) => v.us_transfer_risk || (v.country ?? "US").toUpperCase() === "US").length;
    const preConsentViolations = vendors.filter((v) => v.loaded_pre_consent).length;

    return { total, marketing, analytics, usTransfers, preConsentViolations };
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      const vCat = (v.category || "unclassified").toLowerCase().trim();
      const matchCat = categoryFilter === "all" || vCat === categoryFilter.toLowerCase().trim();
      const matchSearch =
        !searchQuery.trim() ||
        v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (v.notes ?? "").toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [vendors, categoryFilter, searchQuery]);

  const deduplicateMutation = useMutation({
    mutationFn: async () => {
      return await deduplicateVendors({ data: { assessmentId } });
    },
    onSuccess: (res) => {
      if (res.removedCount > 0) {
        toast.success(`Cleaned ${res.removedCount} duplicate vendor record(s) from database`);
      } else {
        toast.info("Vendor inventory is already fully deduplicated.");
      }
      queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const detectMutation = useMutation({
    mutationFn: async () => {
      return await autoDetect({ data: { assessmentId } });
    },
    onSuccess: (res) => {
      if (res.addedCount > 0) {
        toast.success(`Discovered & logged ${res.addedCount} third-party vendor(s)!`);
      } else {
        toast.info(res.message || "No new third-party vendors detected in current evidence.");
      }
      queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["activity", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!formName.trim() || !formDomain.trim()) {
        throw new Error("Vendor name and domain are required");
      }
      return await saveVendor({
        data: {
          assessmentId,
          name: formName.trim(),
          domain: formDomain.trim(),
          category: formCategory,
          country: formCountry,
          us_transfer_risk: formUsRisk,
          loaded_pre_consent: formPreConsent,
          notes: formNotes.trim(),
        },
      });
    },
    onSuccess: () => {
      toast.success("Vendor added to inventory");
      setIsAdding(false);
      setFormName("");
      setFormDomain("");
      setFormNotes("");
      queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({
      vendorId,
      newCategory,
    }: {
      vendorId: string;
      newCategory: VendorCategory;
    }) => {
      const v = vendors.find((item) => item.id === vendorId);
      if (!v) return;
      return await saveVendor({
        data: {
          id: v.id,
          assessmentId,
          name: v.name,
          domain: v.domain,
          category: newCategory,
          country: v.country ?? "US",
          us_transfer_risk: v.us_transfer_risk,
          loaded_pre_consent: v.loaded_pre_consent,
          notes: v.notes ?? "",
        },
      });
    },
    onSuccess: () => {
      toast.success("Category updated");
      queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateNotesMutation = useMutation({
    mutationFn: async ({
      vendorId,
      newNotes,
    }: {
      vendorId: string;
      newNotes: string;
    }) => {
      const v = vendors.find((item) => item.id === vendorId);
      if (!v) return;
      return await saveVendor({
        data: {
          id: v.id,
          assessmentId,
          name: v.name,
          domain: v.domain,
          category: (v.category as VendorCategory) || "necessary",
          country: v.country ?? "US",
          us_transfer_risk: v.us_transfer_risk,
          loaded_pre_consent: v.loaded_pre_consent,
          notes: newNotes.trim(),
        },
      });
    },
    onSuccess: () => {
      toast.success("Vendor notes updated");
      queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (vendorId: string) => {
      return await deleteVendor({ data: { vendorId } });
    },
    onSuccess: () => {
      toast.success("Vendor removed");
      queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function exportCsv() {
    if (vendors.length === 0) {
      toast.info("No vendors to export");
      return;
    }
    const headers = [
      "Vendor Name",
      "Domain",
      "Category",
      "Country",
      "US Transfer Risk",
      "Loaded Pre-Consent",
      "Notes",
    ];
    const rows = vendors.map((v) => [
      `"${v.name.replace(/"/g, '""')}"`,
      `"${v.domain.replace(/"/g, '""')}"`,
      `"${v.category}"`,
      `"${v.country ?? "US"}"`,
      v.us_transfer_risk ? "YES" : "NO",
      v.loaded_pre_consent ? "YES" : "NO",
      `"${(v.notes ?? "").replace(/"/g, '""')}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    downloadBlob(
      new Blob([csvContent], { type: "text/csv;charset=utf-8;" }),
      `vendors-inventory-${assessmentId.slice(0, 8)}.csv`,
    );
    toast.success("Exported CSV");
  }

  return (
    <div className="space-y-6">
      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Total Third Parties</span>
            <Server className="size-3.5 text-accent" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-ink tabular-nums">{metrics.total}</div>
          <span className="text-[11px] text-ink-3">Connected external domains</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Marketing Trackers</span>
            <Radio className="size-3.5 text-orange" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-orange tabular-nums">{metrics.marketing}</div>
          <span className="text-[11px] text-ink-3">Ad pixels & retargeting tags</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">US Transfer Risk</span>
            <ShieldAlert className="size-3.5 text-red" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-red tabular-nums">{metrics.usTransfers}</div>
          <span className="text-[11px] text-ink-3">Requires TIA or DPF validation</span>
        </div>

        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
              Pre-Consent Violations
            </span>
            <AlertTriangle className="size-3.5 text-red" />
          </div>
          <div className="mt-2 text-2xl font-mono font-semibold text-red tabular-nums">{metrics.preConsentViolations}</div>
          <span className="text-[11px] text-ink-3">Loaded prior to user consent</span>
        </div>
      </div>

      {/* Action / Search Bar */}
      <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-ink-3" />
            <input
              type="text"
              placeholder="Search vendor or domain…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 w-44 sm:w-56 rounded-control border border-line bg-canvas pl-8 pr-3 text-xs text-ink placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-accent shadow-hairline"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
            {(
              [
                { id: "all", label: `All (${categoryCounts.all})` },
                { id: "necessary", label: `Necessary (${categoryCounts.necessary})` },
                { id: "analytics", label: `Analytics (${categoryCounts.analytics})` },
                { id: "marketing", label: `Marketing (${categoryCounts.marketing})` },
                { id: "unclassified", label: `Unclassified (${categoryCounts.unclassified})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setCategoryFilter(item.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                  categoryFilter === item.id
                    ? "bg-surface text-ink font-semibold shadow-btn border border-line"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={deduplicateMutation.isPending}
            onClick={() => deduplicateMutation.mutate()}
            className="rounded-control shadow-btn text-xs active:scale-[0.97]"
            title="Clean and merge duplicate vendor entries in inventory"
          >
            <Sparkles className={`size-3 text-accent ${deduplicateMutation.isPending ? "animate-spin" : ""}`} />
            Deduplicate
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={detectMutation.isPending}
            onClick={() => detectMutation.mutate()}
            className="rounded-control shadow-btn text-xs active:scale-[0.97]"
          >
            <RefreshCw className={`size-3 ${detectMutation.isPending ? "animate-spin" : ""}`} />
            Scan Website & Detect
          </Button>

          <Button variant="outline" size="sm" onClick={exportCsv} className="rounded-control shadow-btn text-xs active:scale-[0.97]">
            <FileSpreadsheet className="size-3" />
            Export CSV
          </Button>

          <Button size="sm" onClick={() => setIsAdding(true)} className="rounded-control shadow-btn text-xs active:scale-[0.97]">
            <Plus className="size-3" />
            Add Vendor
          </Button>
        </div>
      </div>

      {/* Add Vendor Form */}
      {isAdding && (
        <div className="rounded-card border border-accent/30 bg-accent-tint/10 p-5 space-y-4 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-ink flex items-center gap-2">
              <Plus className="size-3.5 text-accent" />
              Add Third-Party Vendor or Sub-processor
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsAdding(false)}
            >
              <X className="size-3.5 mr-1" />
              Cancel
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3">Vendor Name *</label>
              <input
                type="text"
                placeholder="e.g. Mixpanel, Hotjar, Stripe"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="mt-1 h-9 w-full rounded-control border border-line bg-surface px-3 text-xs font-medium text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline"
              />
            </div>

            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3">Endpoint / Domain *</label>
              <input
                type="text"
                placeholder="e.g. api.mixpanel.com"
                value={formDomain}
                onChange={(e) => setFormDomain(e.target.value)}
                className="mt-1 h-9 w-full rounded-control border border-line bg-surface px-3 text-xs font-medium text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline"
              />
            </div>

            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3">Category</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as VendorCategory)}
                className="mt-1 h-9 w-full rounded-control border border-line bg-surface px-3 text-xs font-medium text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline cursor-pointer"
              >
                <option value="necessary">Necessary</option>
                <option value="analytics">Analytics</option>
                <option value="marketing">Marketing / Tracker</option>
                <option value="unclassified">Unclassified</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3">Country Origin (ISO)</label>
              <input
                type="text"
                value={formCountry}
                onChange={(e) => {
                  setFormCountry(e.target.value);
                  setFormUsRisk(e.target.value.toUpperCase() === "US");
                }}
                className="mt-1 h-9 w-full rounded-control border border-line bg-surface px-3 text-xs font-medium text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline"
              />
            </div>

            <div className="flex items-center gap-4 pt-5">
              <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={formUsRisk}
                  onChange={(e) => setFormUsRisk(e.target.checked)}
                  className="size-3.5 rounded accent-accent"
                />
                US Transfer Risk
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={formPreConsent}
                  onChange={(e) => setFormPreConsent(e.target.checked)}
                  className="size-3.5 rounded accent-accent"
                />
                Fires Pre-Consent
              </label>
            </div>

            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3">Notes / Purpose</label>
              <input
                type="text"
                placeholder="Product usage telemetry, payment processing, etc."
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="mt-1 h-9 w-full rounded-control border border-line bg-surface px-3 text-xs font-medium text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent/20 shadow-hairline"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="outline" size="sm" className="shadow-btn" onClick={() => setIsAdding(false)}>
              <X className="size-3.5 mr-1" />
              Cancel
            </Button>
            <Button
              size="sm"
              className="shadow-btn px-5"
              disabled={saveMutation.isPending || !formName.trim() || !formDomain.trim()}
              onClick={() => saveMutation.mutate()}
            >
              <Plus className="size-3.5 mr-1" />
              {saveMutation.isPending ? "Saving…" : "Save Vendor"}
            </Button>
          </div>
        </div>
      )}

      {/* Vendors Data Table */}
      <div className="rounded-card border border-line bg-surface overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-canvas/60 text-[10.5px] font-mono uppercase tracking-wider text-ink-3">
              <tr>
                <th className="px-4 py-3">Vendor / Service</th>
                <th className="px-4 py-3">Domain</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Transfer Risk</th>
                <th className="px-4 py-3">Consent Status</th>
                <th className="px-4 py-3 min-w-[320px]">Purpose & Assessor Notes</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredVendors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-ink-3">
                    {searchQuery || categoryFilter !== "all"
                      ? "No vendors match your search filters."
                      : "No third-party vendors or trackers recorded yet. Click 'Scan Website & Detect' or 'Add Vendor'."}
                  </td>
                </tr>
              ) : (
                filteredVendors.map((vendor) => {
                  const isUs =
                    (vendor.country ?? "US").toUpperCase() === "US" || vendor.us_transfer_risk;
                  return (
                    <tr key={vendor.id} className="hover:bg-hover/40 transition-colors">
                      <td className="px-4 py-3 font-semibold text-ink">{vendor.name}</td>

                      <td className="px-4 py-3 font-mono text-[11px] text-ink-3">
                        {vendor.domain}
                      </td>

                      <td className="px-4 py-3">
                        <select
                          value={vendor.category}
                          onChange={(e) =>
                            updateCategoryMutation.mutate({
                              vendorId: vendor.id,
                              newCategory: e.target.value as VendorCategory,
                            })
                          }
                          className={`rounded-chip border px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-surface cursor-pointer focus:outline-none ${
                            vendor.category === "marketing"
                              ? "border-orange/30 text-orange bg-orange-tint/10"
                              : vendor.category === "analytics"
                                ? "border-accent/30 text-accent bg-accent-tint/10"
                                : vendor.category === "necessary"
                                  ? "border-green/30 text-green bg-green-tint/10"
                                  : "border-line text-ink-3"
                          }`}
                        >
                          <option value="necessary">Necessary</option>
                          <option value="analytics">Analytics</option>
                          <option value="marketing">Marketing</option>
                          <option value="unclassified">Unclassified</option>
                        </select>
                      </td>

                      <td className="px-4 py-3 font-mono text-[11px] text-ink">
                        {vendor.country ?? "US"}
                      </td>

                      <td className="px-4 py-3">
                        {isUs ? (
                          <span className="inline-flex items-center gap-1 rounded-chip bg-red-tint/30 border border-red/30 px-2 py-0.5 text-[10px] font-mono font-bold text-red">
                            <ShieldAlert className="size-3" />
                            US (Schrems II)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-green font-medium">
                            <CheckCircle2 className="size-3 text-green" />
                            Adequate
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {vendor.loaded_pre_consent ? (
                          <span className="inline-flex items-center gap-1 rounded-chip bg-red-tint/30 border border-red/30 px-2 py-0.5 text-[10px] font-mono font-bold text-red">
                            <AlertTriangle className="size-3" />
                            Pre-Consent
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
                            Standard
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 min-w-[320px]">
                        <textarea
                          rows={2}
                          key={`notes-${vendor.id}-${vendor.notes}`}
                          defaultValue={vendor.notes || ""}
                          placeholder="Document purpose, personal data collected, or DPA reference…"
                          onBlur={(e) => {
                            if (e.target.value.trim() !== (vendor.notes ?? "")) {
                              updateNotesMutation.mutate({
                                vendorId: vendor.id,
                                newNotes: e.target.value,
                              });
                            }
                          }}
                          className="w-full rounded-control border border-line bg-canvas/40 px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 leading-relaxed focus:outline-none focus:ring-1 focus:ring-accent shadow-hairline hover:border-line-strong transition-colors resize-y font-mono"
                        />
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Remove ${vendor.name} from inventory?`)) {
                              deleteMutation.mutate(vendor.id);
                            }
                          }}
                          className="inline-flex size-7 items-center justify-center rounded-control border border-transparent text-ink-3 hover:border-red/30 hover:bg-red-tint/20 hover:text-red transition-all cursor-pointer shadow-hairline"
                          title="Remove vendor"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
