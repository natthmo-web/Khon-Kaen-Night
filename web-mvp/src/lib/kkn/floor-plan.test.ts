import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { layoutFloor, MIN_TABLE_PX, needsGridFallback } from "./floor-plan.ts";

const demoTables = [
  { id: "v-baan-lao-t1", table_number: "1", position_x: 40, position_y: 48, width: 200, height: 140 },
  { id: "v-baan-lao-t2", table_number: "2", position_x: 280, position_y: 48, width: 200, height: 140 },
  { id: "v-baan-lao-t3", table_number: "3", position_x: 520, position_y: 48, width: 200, height: 140 },
  { id: "v-baan-lao-t4", table_number: "4", position_x: 760, position_y: 48, width: 200, height: 140 },
  { id: "v-baan-lao-t5", table_number: "5", position_x: 40, position_y: 360, width: 420, height: 180 },
  { id: "v-baan-lao-t6", table_number: "6", position_x: 520, position_y: 340, width: 280, height: 220 },
];

const liveSpread = [
  { id: "1", table_number: "1", position_x: 100, position_y: 0, width: 80, height: 80 },
  { id: "2", table_number: "2", position_x: 200, position_y: 0, width: 80, height: 80 },
  { id: "3", table_number: "3", position_x: 0, position_y: 80, width: 80, height: 80 },
  { id: "4", table_number: "4", position_x: 100, position_y: 80, width: 80, height: 80 },
  { id: "5", table_number: "5", position_x: 200, position_y: 80, width: 80, height: 80 },
  { id: "6", table_number: "6", position_x: 0, position_y: 160, width: 80, height: 80 },
];

const liveStacked = liveSpread.map((table) => ({ ...table, position_x: 0, position_y: 0 }));

function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe("layoutFloor", () => {
  it("spreads live 0-280 coordinates across a 358px panel", () => {
    const layout = layoutFloor(liveSpread, 358);
    assert.equal(layout.mode, "scaled");
    assert.ok(layout.height < 420);
    const xs = layout.chips.map((chip) => chip.x);
    const ys = layout.chips.map((chip) => chip.y);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 120);
    assert.ok(Math.max(...ys) - Math.min(...ys) > 80);
    for (const chip of layout.chips) {
      assert.ok(chip.w >= MIN_TABLE_PX);
      assert.ok(chip.h >= MIN_TABLE_PX);
      assert.ok(chip.x >= 0);
      assert.ok(chip.x + chip.w <= layout.width + 0.5);
    }
    for (let i = 0; i < layout.chips.length; i++) {
      for (let j = i + 1; j < layout.chips.length; j++) {
        assert.equal(overlaps(layout.chips[i]!, layout.chips[j]!), false);
      }
    }
  });

  it("falls back to a grid when live tables share one position", () => {
    assert.equal(needsGridFallback(liveStacked), true);
    const layout = layoutFloor(liveStacked, 358);
    assert.equal(layout.mode, "grid");
    assert.equal(layout.chips.length, 6);
    for (let i = 0; i < layout.chips.length; i++) {
      for (let j = i + 1; j < layout.chips.length; j++) {
        assert.equal(overlaps(layout.chips[i]!, layout.chips[j]!), false);
      }
    }
  });

  it("keeps demo table order and relative placement", () => {
    const layout = layoutFloor(demoTables, 358);
    assert.equal(layout.mode, "scaled");
    const byId = new Map(layout.chips.map((chip) => [chip.id, chip]));
    const t1 = byId.get("v-baan-lao-t1")!;
    const t2 = byId.get("v-baan-lao-t2")!;
    const sofa = byId.get("v-baan-lao-t5")!;
    const vip = byId.get("v-baan-lao-t6")!;
    assert.ok(t1.x < t2.x);
    assert.ok(sofa.y > t1.y);
    assert.ok(vip.x > sofa.x);
    assert.ok(sofa.w > t1.w);
    for (const chip of layout.chips) {
      assert.ok(chip.w >= 44);
      assert.ok(chip.h >= 44);
    }
  });

  it("uses a grid when positions are missing", () => {
    const layout = layoutFloor(
      [
        { id: "a", position_x: Number.NaN, position_y: 10, width: 80, height: 80 },
        { id: "b", position_x: 20, position_y: 10, width: 80, height: 80 },
      ],
      358,
    );
    assert.equal(layout.mode, "grid");
  });
});
