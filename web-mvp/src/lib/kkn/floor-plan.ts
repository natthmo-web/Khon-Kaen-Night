export const MIN_TABLE_PX = 56;
export const FLOOR_PAD = 14;
export const FLOOR_GAP = 10;

export type FloorTableInput = {
  id: string;
  position_x: number;
  position_y: number;
  width: number;
  height: number;
  table_number?: string;
};

export type FloorChip = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type FloorLayout = {
  width: number;
  height: number;
  chips: FloorChip[];
  mode: "scaled" | "grid";
};

function finite(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

function sizeOf(n: number, fallback: number): number {
  return finite(n) && n > 0 ? n : fallback;
}

function posKey(table: FloorTableInput): string | null {
  if (!finite(table.position_x) || !finite(table.position_y)) return null;
  return `${table.position_x.toFixed(2)}:${table.position_y.toFixed(2)}`;
}

export function needsGridFallback(tables: FloorTableInput[]): boolean {
  if (tables.length <= 1) {
    return tables.some((table) => posKey(table) == null);
  }
  const keys = tables.map(posKey);
  if (keys.some((key) => key == null)) return true;
  if (new Set(keys).size < tables.length) return true;
  const xs = tables.map((table) => table.position_x);
  const ys = tables.map((table) => table.position_y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  return spanX < 1 && spanY < 1;
}

function overlaps(a: FloorChip, b: FloorChip, gap = 4): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

function anyOverlap(chips: FloorChip[]): boolean {
  for (let i = 0; i < chips.length; i++) {
    for (let j = i + 1; j < chips.length; j++) {
      if (overlaps(chips[i]!, chips[j]!)) return true;
    }
  }
  return false;
}

function clampChip(chip: FloorChip, panelW: number): FloorChip {
  const maxX = Math.max(FLOOR_PAD, panelW - FLOOR_PAD - chip.w);
  return {
    ...chip,
    x: Math.min(Math.max(chip.x, FLOOR_PAD), maxX),
    y: Math.max(chip.y, FLOOR_PAD),
  };
}

function separateOverlaps(chips: FloorChip[], panelW: number): FloorChip[] {
  const next = chips.map((chip) => ({ ...chip }));
  for (let step = 0; step < 48; step++) {
    let moved = false;
    for (let i = 0; i < next.length; i++) {
      for (let j = i + 1; j < next.length; j++) {
        const a = next[i]!;
        const b = next[j]!;
        if (!overlaps(a, b)) continue;
        const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + 4;
        const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + 4;
        if (overlapX < overlapY) {
          const push = overlapX / 2 + 0.5;
          if (a.x <= b.x) {
            a.x -= push;
            b.x += push;
          } else {
            a.x += push;
            b.x -= push;
          }
        } else {
          const push = overlapY / 2 + 0.5;
          if (a.y <= b.y) {
            a.y -= push;
            b.y += push;
          } else {
            a.y += push;
            b.y -= push;
          }
        }
        next[i] = clampChip(a, panelW);
        next[j] = clampChip(b, panelW);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return next;
}

function sortForGrid(tables: FloorTableInput[]): FloorTableInput[] {
  return [...tables].sort((a, b) => {
    const an = Number(a.table_number);
    const bn = Number(b.table_number);
    if (Number.isFinite(an) && Number.isFinite(bn) && an !== bn) return an - bn;
    return String(a.table_number ?? a.id).localeCompare(String(b.table_number ?? b.id), "th");
  });
}

export function gridFloorLayout(tables: FloorTableInput[], panelW: number): FloorLayout {
  const width = Math.max(panelW, MIN_TABLE_PX + FLOOR_PAD * 2);
  const ordered = sortForGrid(tables);
  const n = ordered.length;
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
  const inner = width - FLOOR_PAD * 2;
  const chipW = Math.max(MIN_TABLE_PX, Math.floor((inner - FLOOR_GAP * (cols - 1)) / cols));
  const chipH = Math.max(MIN_TABLE_PX, 64);
  const chips = ordered.map((table, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return {
      id: table.id,
      x: FLOOR_PAD + col * (chipW + FLOOR_GAP),
      y: FLOOR_PAD + row * (chipH + FLOOR_GAP),
      w: chipW,
      h: chipH,
    };
  });
  const rows = Math.max(1, Math.ceil(n / cols));
  return {
    width,
    height: FLOOR_PAD * 2 + rows * chipH + Math.max(0, rows - 1) * FLOOR_GAP,
    chips,
    mode: "grid",
  };
}

function scaledFloorLayout(tables: FloorTableInput[], panelW: number): FloorLayout | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const table of tables) {
    const w = sizeOf(table.width, 80);
    const h = sizeOf(table.height, 80);
    minX = Math.min(minX, table.position_x);
    minY = Math.min(minY, table.position_y);
    maxX = Math.max(maxX, table.position_x + w);
    maxY = Math.max(maxY, table.position_y + h);
  }
  const boxW = Math.max(maxX - minX, 1);
  const innerW = Math.max(panelW - FLOOR_PAD * 2, MIN_TABLE_PX);
  const scale = innerW / boxW;
  let chips: FloorChip[] = tables.map((table) => {
    const rawW = sizeOf(table.width, 80) * scale;
    const rawH = sizeOf(table.height, 80) * scale;
    return {
      id: table.id,
      x: FLOOR_PAD + (table.position_x - minX) * scale,
      y: FLOOR_PAD + (table.position_y - minY) * scale,
      w: Math.max(MIN_TABLE_PX, rawW),
      h: Math.max(MIN_TABLE_PX, rawH),
    };
  });
  chips = chips.map((chip) => clampChip(chip, panelW));
  chips = separateOverlaps(chips, panelW);
  if (anyOverlap(chips)) return null;
  const height = Math.max(...chips.map((chip) => chip.y + chip.h), FLOOR_PAD) + FLOOR_PAD;
  const minChip = Math.min(...chips.map((chip) => Math.min(chip.w, chip.h)));
  if (minChip < 44) return null;
  return { width: panelW, height, chips, mode: "scaled" };
}

export function layoutFloor(tables: FloorTableInput[], panelW: number): FloorLayout {
  const width = Math.max(panelW, MIN_TABLE_PX + FLOOR_PAD * 2);
  if (tables.length === 0) {
    return { width, height: FLOOR_PAD * 2 + MIN_TABLE_PX, chips: [], mode: "grid" };
  }
  if (needsGridFallback(tables)) return gridFloorLayout(tables, width);
  return scaledFloorLayout(tables, width) ?? gridFloorLayout(tables, width);
}
