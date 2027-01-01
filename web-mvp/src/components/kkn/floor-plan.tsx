import { useEffect, useMemo, useRef, useState } from "react";
import { layoutFloor } from "@/lib/kkn/floor-plan";
import type { VTable } from "@/lib/kkn/types";
import { cn } from "@/lib/cn";

export function FloorPlan({
  tables,
  free,
  selectedId,
  onPick,
}: {
  tables: VTable[];
  free: Set<string>;
  selectedId: string | null;
  onPick: (table: VTable) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(358);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(el.clientWidth, 1));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(() => layoutFloor(tables, width), [tables, width]);
  const byId = useMemo(() => new Map(tables.map((table) => [table.id, table])), [tables]);

  return (
    <div
      ref={ref}
      className="relative mt-3 overflow-hidden rounded-[1.4rem] border border-white/10 bg-[radial-gradient(circle_at_20%_0%,rgba(255,78,205,0.12),transparent_42%),radial-gradient(circle_at_90%_10%,rgba(92,225,255,0.1),transparent_40%),#1b1730]"
      style={{ height: layout.height }}
    >
      {layout.chips.map((chip) => {
        const table = byId.get(chip.id);
        if (!table) return null;
        const isFree = free.has(table.id);
        const on = selectedId === table.id;
        return (
          <button
            key={table.id}
            type="button"
            disabled={!isFree}
            onClick={() => onPick(table)}
            aria-pressed={on}
            aria-label={`${table.name} · ${table.capacity}`}
            className={cn(
              "absolute flex min-h-11 min-w-11 flex-col items-center justify-center overflow-hidden px-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]",
              table.shape === "round" ? "rounded-full" : "rounded-2xl",
              on
                ? "glow-cta text-ink"
                : isFree
                  ? "border border-ok/45 bg-ok/18 text-fg"
                  : "border border-white/8 bg-black/40 text-faint",
            )}
            style={{ left: chip.x, top: chip.y, width: chip.w, height: chip.h }}
          >
            <span className="max-w-full truncate text-[12px] font-medium leading-tight">{table.name}</span>
            <span className="mt-0.5 tabular-nums text-[11px] leading-none opacity-80">{table.capacity}</span>
          </button>
        );
      })}
    </div>
  );
}
