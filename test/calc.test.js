"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../calc.js");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test("4x6 print at 600 DPI is 2400 x 3600 pixels", () => {
  const r = C.calculate({ format: "4x6", dpi: 600 });
  assert.equal(r.px.w, 2400);
  assert.equal(r.px.h, 3600);
  near(r.px.mp, 8.64);
});

test("35mm frame at 4000 DPI is about 5669 x 3780 pixels (21.4 MP)", () => {
  const r = C.calculate({ format: "35mm", dpi: 4000 });
  assert.equal(r.px.w, 5669);
  assert.equal(r.px.h, 3780);
  near(r.px.mp, 21.43, 0.01);
});

test("print sizes at 300, 240 and 150 PPI", () => {
  const r = C.calculate({ format: "4x6", dpi: 600 });
  assert.deepEqual(r.prints.map((p) => p.ppi), [300, 240, 150]);
  near(r.prints[0].wIn, 8); near(r.prints[0].hIn, 12);
  near(r.prints[1].wIn, 10); near(r.prints[1].hIn, 15);
  near(r.prints[2].wCm, 16 * 2.54);
});

test("24-bit and 48-bit TIFF sizes", () => {
  const r = C.calculate({ format: "4x6", dpi: 600, mode: "color24" });
  assert.equal(r.files.tiff, 2400 * 3600 * 3 + 8192);
  assert.equal(r.files.tiff48, 2400 * 3600 * 6 + 8192);
  const r48 = C.calculate({ format: "4x6", dpi: 600, mode: "color48" });
  assert.equal(r48.files.tiff, r.files.tiff48);
});

test("grayscale modes use 1 and 2 bytes per pixel and a smaller JPEG", () => {
  const g8 = C.calculate({ format: "5x7", dpi: 600, mode: "gray8" });
  const px = g8.px.total;
  assert.equal(g8.files.tiff, px + 8192);
  const g16 = C.calculate({ format: "5x7", dpi: 600, mode: "gray16" });
  assert.equal(g16.files.tiff, px * 2 + 8192);
  const col = C.calculate({ format: "5x7", dpi: 600 });
  near(g8.files.jpeg[1], col.files.jpeg[1] / 3, 1);
});

test("JPEG estimate range follows the bits per pixel assumption", () => {
  const r = C.calculate({ format: "8x10", dpi: 300 });
  const px = r.px.total;
  near(r.files.jpeg[0], px * 1.5 / 8);
  near(r.files.jpeg[1], px * 4 / 8);
  assert.ok(r.files.jpeg[1] < r.files.tiff);
});

test("batch totals multiply by the number of originals", () => {
  const r = C.calculate({ format: "4x6", dpi: 600, count: 250 });
  assert.equal(r.files.totalTiff, r.files.tiff * 250);
  near(r.files.totalJpeg[1], r.files.jpeg[1] * 250);
});

test("DPI is clamped to 300..4800 and rounded", () => {
  assert.equal(C.normalize({ dpi: 100 }).dpi, 300);
  assert.equal(C.normalize({ dpi: 9600 }).dpi, 4800);
  assert.equal(C.normalize({ dpi: "1199.6" }).dpi, 1200);
  assert.equal(C.normalize({ dpi: "abc" }).dpi, 600);
});

test("custom size in mm and inches gives the same pixels", () => {
  const mm = C.calculate({ format: "custom", w: "88.9", h: "127", unit: "mm", dpi: 600 });
  const inch = C.calculate({ format: "custom", w: "3.5", h: "5", unit: "in", dpi: 600 });
  assert.equal(mm.px.w, inch.px.w);
  assert.equal(mm.px.h, inch.px.h);
  assert.deepEqual([inch.px.w, inch.px.h], [2100, 3000]);
});

test("custom size accepts a decimal comma and falls back on bad input", () => {
  const r = C.normalize({ format: "custom", w: "3,5", h: "x", unit: "in" });
  near(r.wmm, 3.5 * 25.4);
  near(r.hmm, C.DEFAULTS.h);
});

test("number parser handles thousands separators", () => {
  assert.equal(C.num("1,200", 0), 1200);
  assert.equal(C.num(" 2 400 ", 0), 2400);
  assert.equal(C.num("", 7), 7);
});

test("DPI needed for an 8x10 from a 35mm negative", () => {
  const r = C.dpiForPrint(36, 24, 8, 10, 300);
  // long side 10 in from 36 mm, short 8 in from 24 mm; fill uses the larger ratio
  assert.equal(r.fill, Math.ceil(8 / (24 / 25.4) * 300));
  assert.equal(r.fit, Math.ceil(10 / (36 / 25.4) * 300));
  assert.equal(r.crops, true);
});

test("same shape needs no crop and fill equals fit", () => {
  const r = C.dpiForPrint(4 * 25.4, 6 * 25.4, 8, 12, 300);
  assert.equal(r.fill, 600);
  assert.equal(r.fit, 600);
  assert.equal(r.crops, false);
  near(r.enlargement, 2);
});

test("orientation of the original does not matter", () => {
  const a = C.dpiForPrint(36, 24, 8, 10, 240);
  const b = C.dpiForPrint(24, 36, 10, 8, 240);
  assert.deepEqual(a, b);
});

test("enlargement target over 4800 DPI is flagged", () => {
  const r = C.calculate({ format: "110", dpi: 2400, target: "20x30" });
  assert.equal(r.target.need[0].overMax, true);
  const s = C.calculate({ format: "8x10", dpi: 600, target: "4x6" });
  assert.equal(s.target.need[0].overMax, false);
});

test("film and instant formats have the documented image areas", () => {
  assert.deepEqual([C.FORMATS["35mm"].w, C.FORMATS["35mm"].h], [36, 24]);
  assert.deepEqual([C.FORMATS["120-66"].w, C.FORMATS["120-66"].h], [56, 56]);
  assert.deepEqual([C.FORMATS.polaroid.w, C.FORMATS.polaroid.h], [79, 79]);
  assert.deepEqual([C.FORMATS["instax-mini"].w, C.FORMATS["instax-mini"].h], [62, 46]);
});

test("unknown format, mode and target fall back to defaults", () => {
  const n = C.normalize({ format: "nope", mode: "cmyk", target: "huge", count: "-3" });
  assert.equal(n.format, "4x6");
  assert.equal(n.mode, "color24");
  assert.equal(n.target, "8x10");
  assert.equal(n.count, 1);
});

test("hash round trip keeps preset and custom inputs", () => {
  const a = { format: "120-67", dpi: 2400, mode: "color48", count: 36, target: "16x20" };
  assert.deepEqual(C.normalize(C.fromHash(C.toHash(a))), C.normalize(a));
  const b = { format: "custom", w: "3.25", h: "4.25", unit: "in", dpi: 1200 };
  const back = C.normalize(C.fromHash(C.toHash(b)));
  near(back.wmm, 3.25 * 25.4, 1e-3);
  assert.equal(back.unit, "in");
  assert.deepEqual(C.fromHash("#dpi=%E0%A4%A&evil=1&mode=gray8"), { mode: "gray8" });
});

test("byte and number formatting", () => {
  assert.equal(C.fmtBytes(500 * 1024), "500 KB");
  assert.equal(C.fmtBytes(5.25 * 1024 * 1024), "5.3 MB");
  assert.equal(C.fmtBytes(74 * 1024 * 1024), "74 MB");
  assert.equal(C.fmtBytes(3 * 1024 ** 3), "3.00 GB");
  assert.equal(C.fmtNum(1234567), "1,234,567");
  assert.equal(C.fmtNum(21.43, 1), "21.4");
});

test("summary text lists pixels, prints and file sizes", () => {
  const s = C.summary(C.calculate({ format: "35mm", dpi: 3200, count: 36 }));
  assert.match(s, /^Original: 35mm negative or slide/);
  assert.match(s, /Pixels: 4,535 x 3,024/);
  assert.match(s, /Print at 300 PPI: 15\.1 x 10\.1 in/);
  assert.match(s, /36 images: TIFF/);
  assert.doesNotMatch(s, /[\u2013\u2014]/);
});

test("hash from a normalized custom input keeps its size", () => {
  const r = C.calculate({ format: "custom", w: "3.5", h: "5", unit: "in", dpi: 600 });
  const h = C.toHash(r.input);
  assert.match(h, /w=3\.5&h=5&unit=in/);
  assert.equal(C.calculate(C.fromHash(h)).px.w, 2100);
});
