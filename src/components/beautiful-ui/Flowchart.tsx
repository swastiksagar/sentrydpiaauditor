"use client";

import { useEffect, useRef, useState, useLayoutEffect, type ReactNode } from "react";

/* ─────────────────────────────────────────────────────────
 * FLOWCHART — an agent workflow on a dotted editor canvas.
 * Step and Condition cards joined by measured bezier connectors.
 * Cards drag anywhere on the canvas; connectors follow smoothly.
 * Condition chips open floating dropdowns with gliding hover states.
 * ───────────────────────────────────────────────────────── */

export const PURPLE = "#9a5cff";
export const AMBER = "#f09a2f";
export const CYAN = "#06b6d4";
export const GREEN = "#10b981";
export const RED = "#ef4444";
export const BLUE = "#3b82f6";

export const mix = (hue: string, pct: number, base = "var(--surface)") =>
  `color-mix(in srgb, ${hue} ${pct}%, ${base})`;

/* ── layout constants ── */
const PAD_Y = 28;
const ROW_GAP = 68;
const PILL_OFFSET = 30; // kind pill + gap above a card

export type StepNode = {
  id: string;
  row: number;
  x: number; // 0–1 center of the node
  w: number;
  kind?: { label: string; hue: string };
  hue?: string;
  title?: string;
  caption?: string;
  icon?: ReactNode;
  condition?: boolean; // renders the condition chip rows
  conditionData?: {
    ifLabel?: string;
    sourceLabel?: string;
    prop1?: string;
    prop1Options?: string[];
    val1?: string;
    val1Options?: { name: string; tag?: string }[];
    andLabel?: string;
    prop2?: string;
    prop2Options?: string[];
    val2?: string;
    val2Options?: { name: string; tag?: string }[];
  };
};

export type Edge = {
  from: string;
  to: string;
  label?: string;
};

const DEFAULT_NODES: StepNode[] = [
  {
    id: "trigger",
    row: 0,
    x: 0.5,
    w: 320,
    kind: { label: "Ingestion Trigger", hue: PURPLE },
    hue: PURPLE,
    title: "Data Subjects Ingestion",
    caption: "Client requests, form inputs & telemetry",
  },
  {
    id: "cond",
    row: 1,
    x: 0.5,
    w: 380,
    kind: { label: "Privacy Gate (If / Else)", hue: AMBER },
    condition: true,
  },
];

const DEFAULT_EDGES: Edge[] = [{ from: "trigger", to: "cond" }];

/* estimated heights for the first paint; measured immediately after */
const EST_H: Record<string, number> = { trigger: 92, cond: 134 };

const DEFAULT_PROPERTIES = ["data_category", "consent_status", "jurisdiction", "destination"];
const DEFAULT_VALUES_1 = [
  { name: "Special Category (Art. 9)", tag: "High Risk" },
  { name: "Direct Telemetry", tag: "Standard" },
  { name: "Auth & Passwords", tag: "Critical" },
  { name: "Behavioral Analytics", tag: "Marketing" },
];
const DEFAULT_VALUES_2 = [
  { name: "Explicit Consent Required", tag: "GDPR Art. 7" },
  { name: "Standard Contractual Clauses", tag: "Cross-Border" },
  { name: "Legitimate Interests Assessment", tag: "Internal" },
  { name: "Pre-Consent Cookie Wall", tag: "Enforced" },
];

/* ── icons ── */
function Chevron() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-ink-3"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function Handle() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" className="shrink-0 cursor-grab text-ink-3/70">
      {[3, 8, 13].flatMap((y) => [
        <circle key={`l${y}`} cx="3" cy={y} r="1.1" fill="currentColor" />,
        <circle key={`r${y}`} cx="7.5" cy={y} r="1.1" fill="currentColor" />,
      ])}
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

/* ── dropdown menu — same pattern as the PromptBar model picker ── */
function Menu({
  items,
  value,
  width,
  align,
  onPick,
}: {
  items: { name: string; tag?: string }[];
  value: string;
  width: string;
  align: "left" | "right";
  onPick: (name: string) => void;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);

  const valueIndex = items.findIndex((item) => item.name === value);
  useLayoutEffect(() => {
    const row = rowRefs.current[hovered ?? valueIndex];
    if (row) setBox({ top: row.offsetTop, height: row.offsetHeight });
  }, [hovered, valueIndex]);

  return (
    <div
      onMouseLeave={() => setHovered(null)}
      className={`absolute bottom-full z-30 mb-1.5 rounded-[10px] border border-line bg-surface p-1 shadow-overlay ${width}
        ${align === "right" ? "right-0" : "left-0"}`}
      style={{
        animation: "pop-in 180ms cubic-bezier(0.23,1,0.32,1) both",
        transformOrigin: align === "right" ? "bottom right" : "bottom left",
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-1 rounded-[6px] bg-hover"
        style={{
          top: box?.top ?? 0,
          height: box?.height ?? 0,
          opacity: box && hovered !== null ? 1 : 0,
          transition:
            "top 220ms cubic-bezier(0.23,1,0.32,1), height 220ms cubic-bezier(0.23,1,0.32,1), opacity 150ms ease",
        }}
      />
      {items.map((item, i) => (
        <button
          key={item.name}
          type="button"
          ref={(el) => {
            rowRefs.current[i] = el;
          }}
          onMouseEnter={() => setHovered(i)}
          onClick={() => onPick(item.name)}
          className="relative z-10 flex h-7.5 w-full cursor-pointer items-center gap-2 rounded-[6px] px-2 text-left transition-colors"
        >
          <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] font-medium text-ink">
            {item.name}
          </span>
          {item.tag && (
            <span className="shrink-0 rounded-chip border border-line bg-field px-1.5 py-0.5 font-mono text-[10px] text-ink-3">
              {item.tag}
            </span>
          )}
          <span className={`shrink-0 text-accent ${item.name === value ? "" : "invisible"}`}>
            <CheckIcon />
          </span>
        </button>
      ))}
    </div>
  );
}

/* ── chips used inside the condition card ── */
function SourceChip({ label = "source" }: { label?: string }) {
  return (
    <span
      data-ui
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[6px] border border-line bg-surface px-1.5 font-mono text-[11px] font-semibold text-ink shadow-btn"
    >
      <span className="size-1.5 rounded-full bg-accent" />
      {label}
    </span>
  );
}

function SelectChip({
  id,
  value,
  dot,
  dotColor = AMBER,
  items,
  width,
  align = "left",
  open,
  onToggle,
  onPick,
}: {
  id: string;
  value: string;
  dot?: boolean;
  dotColor?: string;
  items: { name: string; tag?: string }[];
  width: string;
  align?: "left" | "right";
  open: boolean;
  onToggle: (id: string) => void;
  onPick: (id: string, name: string) => void;
}) {
  return (
    <span data-ui className="relative inline-flex min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onToggle(id)}
        className={`inline-flex h-6 min-w-0 cursor-pointer items-center gap-1 rounded-[6px] border border-line px-1.5
          font-mono text-[11px] font-medium text-ink transition-colors duration-100 shadow-hairline
          ${open ? "bg-hover-2 border-accent/40" : "bg-field hover:bg-hover-2"}`}
      >
        {dot && <span className="size-1.5 shrink-0 rounded-full" style={{ background: dotColor }} />}
        <span className="min-w-0 truncate">{value}</span>
        <Chevron />
      </button>
      {open && (
        <Menu
          items={items}
          value={value}
          width={width}
          align={align}
          onPick={(name) => onPick(id, name)}
        />
      )}
    </span>
  );
}

function ConditionBody({ node }: { node: StepNode }) {
  const cd = node.conditionData;
  const [values, setValues] = useState<Record<string, string>>({
    prop1: cd?.prop1 || "data_category",
    val1: cd?.val1 || "Special Category (Art. 9)",
    prop2: cd?.prop2 || "consent_status",
    val2: cd?.val2 || "Explicit Consent Required",
  });
  const [open, setOpen] = useState<string | null>(null);

  /* click anywhere else closes the menu */
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!(event.target as Element).closest("[data-ui]")) setOpen(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const toggle = (id: string) => setOpen((current) => (current === id ? null : id));
  const pick = (id: string, name: string) => {
    setValues((current) => ({ ...current, [id]: name }));
    setOpen(null);
  };

  const prop1List = (cd?.prop1Options || DEFAULT_PROPERTIES).map((name) => ({ name }));
  const val1List = cd?.val1Options || DEFAULT_VALUES_1;
  const prop2List = (cd?.prop2Options || DEFAULT_PROPERTIES).map((name) => ({ name }));
  const val2List = cd?.val2Options || DEFAULT_VALUES_2;

  const chip = (
    id: string,
    items: { name: string; tag?: string }[],
    width: string,
    extra?: { dot?: boolean; dotColor?: string; align?: "left" | "right" },
  ) => (
    <SelectChip
      id={id}
      value={values[id] ?? ""}
      items={items}
      width={width}
      open={open === id}
      onToggle={toggle}
      onPick={pick}
      {...extra}
    />
  );

  return (
    <div className="flex flex-col gap-2 px-3.5 py-3">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <Handle />
        <span className="w-5 font-mono text-[11px] font-bold text-ink-3">IF</span>
        <SourceChip label={cd?.sourceLabel || "flow"} />
        {chip("prop1", prop1List, "w-40")}
        <span className="font-mono text-[11px] text-ink-3">==</span>
        {chip("val1", val1List, "w-52", { dot: true, dotColor: AMBER, align: "right" })}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 pt-1 border-t border-line/60">
        <Handle />
        <span className="w-5 font-mono text-[11px] font-bold text-ink-3">AND</span>
        <SourceChip label={cd?.sourceLabel || "gate"} />
        {chip("prop2", prop2List, "w-40")}
        <span className="font-mono text-[11px] text-ink-3">==</span>
        {chip("val2", val2List, "w-56", { dot: true, dotColor: CYAN })}
      </div>
    </div>
  );
}

function StepBody({ node }: { node: StepNode }) {
  return (
    <div className="flex items-center gap-3 p-3">
      {node.icon ? (
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-[8px]"
          style={{
            background: mix(node.hue || PURPLE, 12),
            color: node.hue || PURPLE,
            boxShadow: `0 0 0 1px ${mix(node.hue || PURPLE, 20)}`,
          }}
        >
          {node.icon}
        </span>
      ) : null}
      <span className="min-w-0 text-left">
        <span className="block truncate font-mono text-[12.5px] font-bold leading-tight text-ink">
          {node.title}
        </span>
        <span className="mt-0.5 block truncate text-[11px] leading-snug text-ink-2">
          {node.caption}
        </span>
      </span>
    </div>
  );
}

/* ── the canvas ── */
export interface FlowchartProps {
  steps?: StepNode[];
  edges?: Edge[];
  selectedId?: string | null;
  onSelectNode?: (id: string | null) => void;
  className?: string;
}

export function Flowchart({
  steps = DEFAULT_NODES,
  edges = DEFAULT_EDGES,
  selectedId,
  onSelectNode,
  className = "",
}: FlowchartProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLElement>());
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>(EST_H);
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const [offsets, setOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const drag = useRef<{
    id: string;
    startX: number;
    startY: number;
    baseDx: number;
    baseDy: number;
    moved: boolean;
  } | null>(null);

  const selected = selectedId !== undefined ? selectedId : internalSelected;
  const setSelected = (id: string | null) => {
    setInternalSelected(id);
    onSelectNode?.(id);
  };

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const measure = () => {
      const cw = canvas.clientWidth;
      setWidth((prev) => (Math.abs(prev - cw) > 1 ? cw : prev));
      setHeights((prev) => {
        const next = { ...prev };
        let changed = false;
        nodeRefs.current.forEach((el, id) => {
          const h = el.offsetHeight;
          if (h && Math.abs(h - (next[id] ?? 0)) > 1) {
            next[id] = h;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    nodeRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  /* rows → y offsets from measured node heights */
  const rows = [...new Set(steps.map((n) => n.row))].sort((a, b) => a - b);
  const rowH = rows.map((r) =>
    Math.max(...steps.filter((n) => n.row === r).map((n) => heights[n.id] ?? 90)),
  );
  const rowY: number[] = [];
  rows.forEach((_, i) => {
    const prevY = rowY[i - 1] ?? PAD_Y;
    const prevH = rowH[i - 1] ?? 90;
    rowY[i] = i === 0 ? PAD_Y : prevY + prevH + ROW_GAP;
  });
  const lastRowIdx = Math.max(0, rows.length - 1);
  const canvasH = (rowY[lastRowIdx] ?? PAD_Y) + (rowH[lastRowIdx] ?? 90) + PAD_Y;

  const cw = width || 480;
  const place = (n: StepNode) => {
    const w = Math.min(n.w, cw * 0.92);
    const off = offsets[n.id];
    const rIdx = rows.indexOf(n.row);
    const rY = rIdx >= 0 ? (rowY[rIdx] ?? PAD_Y) : PAD_Y;
    return {
      w,
      cx: n.x * cw + (off?.dx ?? 0),
      top: rY + (off?.dy ?? 0),
    };
  };

  /* card anchor points (pills sit above the card, so offset the top) */
  const anchors = (n: StepNode) => {
    const { cx, top } = place(n);
    return {
      top: { x: cx, y: top + (n.kind ? PILL_OFFSET : 0) },
      bottom: { x: cx, y: top + (heights[n.id] ?? 90) },
    };
  };

  const bezier = (edge: Edge) => {
    const fromNode = steps.find((n) => n.id === edge.from);
    const toNode = steps.find((n) => n.id === edge.to);
    if (!fromNode || !toNode) return "";
    const from = anchors(fromNode).bottom;
    const to = anchors(toNode).top;
    const k = Math.min(Math.max(Math.abs(to.y - from.y) * 0.55, 24), 84);
    return `M ${from.x} ${from.y} C ${from.x} ${from.y + k}, ${to.x} ${to.y - k}, ${to.x} ${to.y}`;
  };

  /* ── dragging ── */
  const onPointerDown = (node: StepNode) => (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest("[data-ui]")) return;
    const off = offsets[node.id];
    drag.current = {
      id: node.id,
      startX: event.clientX,
      startY: event.clientY,
      baseDx: off?.dx ?? 0,
      baseDy: off?.dy ?? 0,
      moved: false,
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const onPointerMove = (node: StepNode) => (event: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== node.id) return;
    const dx = d.baseDx + event.clientX - d.startX;
    const dy = d.baseDy + event.clientY - d.startY;
    if (!d.moved && Math.hypot(dx - d.baseDx, dy - d.baseDy) < 3) return;
    d.moved = true;

    /* keep the card inside the canvas */
    const { w } = place(node);
    const h = heights[node.id] ?? 90;
    const baseCx = node.x * cw;
    const rIdx = rows.indexOf(node.row);
    const baseTop = rIdx >= 0 ? (rowY[rIdx] ?? PAD_Y) : PAD_Y;
    const cx = Math.min(Math.max(baseCx + dx, w / 2 + 8), cw - w / 2 - 8);
    const top = Math.min(Math.max(baseTop + dy, 8), canvasH - h - 8);
    setOffsets((current) => ({ ...current, [node.id]: { dx: cx - baseCx, dy: top - baseTop } }));
  };

  const onPointerUp = (node: StepNode) => () => {
    const d = drag.current;
    if (d?.id === node.id) {
      /* a real drag shouldn't also toggle selection */
      if (d.moved) setTimeout(() => (drag.current = null), 0);
      else drag.current = null;
    }
  };

  const wasDragged = () => drag.current?.moved === true;

  const isLit = (edge: Edge) => selected === edge.from || selected === edge.to;

  return (
    <div
      ref={canvasRef}
      className={`relative w-full select-none overflow-hidden rounded-card border border-line bg-page shadow-hairline ${className}`}
      style={{
        minHeight: Math.max(canvasH, 360),
        height: canvasH,
        backgroundImage: "radial-gradient(var(--line-strong) 1px, transparent 1.25px)",
        backgroundSize: "22px 22px",
        backgroundPosition: "center",
      }}
    >
      {/* SVG dynamic connectors */}
      <svg width={cw} height={canvasH} className="pointer-events-none absolute inset-0 z-0">
        <defs>
          <marker
            id="flow-arrow"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--line-strong)" />
          </marker>
          <marker
            id="flow-arrow-lit"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--accent)" />
          </marker>
        </defs>
        {edges.map((edge) => {
          const lit = isLit(edge);
          const d = bezier(edge);
          if (!d) return null;
          return (
            <g key={`${edge.from}-${edge.to}`}>
              <path
                d={d}
                fill="none"
                stroke={lit ? "var(--accent)" : "var(--line-strong)"}
                strokeWidth={lit ? "2" : "1.5"}
                markerEnd={lit ? "url(#flow-arrow-lit)" : "url(#flow-arrow)"}
                className="transition-[stroke,stroke-width] duration-150"
              />
            </g>
          );
        })}
      </svg>

      {/* Nodes */}
      {steps.map((node) => {
        const { w, cx, top } = place(node);
        const active = selected === node.id;
        return (
          <div
            key={node.id}
            ref={(el) => {
              if (el) nodeRefs.current.set(node.id, el);
              else nodeRefs.current.delete(node.id);
            }}
            onPointerDown={onPointerDown(node)}
            onPointerMove={onPointerMove(node)}
            onPointerUp={onPointerUp(node)}
            className="absolute flex -translate-x-1/2 touch-none flex-col items-start gap-1.5"
            style={{ left: cx, top, width: w, zIndex: drag.current?.id === node.id ? 20 : 10 }}
          >
            {node.kind && (
              <span
                className="inline-flex h-6 items-center rounded-[6px] border border-line px-2 font-mono text-[11px] font-semibold shadow-hairline"
                style={{
                  background: mix(node.kind.hue, 14, "var(--page)"),
                  color: mix(node.kind.hue, 80, "var(--ink)"),
                }}
              >
                {node.kind.label}
              </span>
            )}
            {node.condition ? (
              <div
                onClick={() => {
                  if (wasDragged()) return;
                  setSelected(active ? null : node.id);
                }}
                className={`w-full rounded-[18px] border border-line bg-surface shadow-card transition-all duration-150 cursor-pointer ${
                  active
                    ? "ring-2 ring-accent shadow-[0_0_0_1.5px_var(--accent),0_4px_16px_rgba(0,0,0,0.06)]"
                    : "hover:shadow-raised hover:border-line-2"
                }`}
              >
                <ConditionBody node={node} />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (wasDragged()) return;
                  setSelected(active ? null : node.id);
                }}
                aria-pressed={active}
                className={`w-full cursor-pointer rounded-[18px] border border-line bg-surface text-left outline-none
                  transition-all duration-150 ${
                    active
                      ? "ring-2 ring-accent shadow-[0_0_0_1.5px_var(--accent),0_4px_16px_rgba(0,0,0,0.06)]"
                      : "shadow-card hover:shadow-raised hover:border-line-2"
                  }`}
              >
                <StepBody node={node} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default Flowchart;
