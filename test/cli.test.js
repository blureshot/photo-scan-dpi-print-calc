"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const BIN = path.join(__dirname, "..", "bin", "scan-dpi.js");
const run = (...a) => spawnSync(process.execPath, [BIN, ...a], { encoding: "utf8" });

test("4x6 print at 600 DPI: 2,400 x 3,600 px", () => {
  const r = run("4x6", "--dpi", "600");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Pixels: 2,400 x 3,600 \(8\.6 MP\)/);
  assert.match(r.stdout, /To print 8 x 10 in at 300 PPI: scan at 600 DPI/);
});

test("35mm at 2400 DPI as JSON", () => {
  const j = JSON.parse(run("35mm", "--dpi", "2400", "--json").stdout);
  assert.equal(j.px.w, 3402);
  assert.equal(j.input.dpi, 2400);
});

test("custom size in inches", () => {
  const j = JSON.parse(run("custom", "--w", "2", "--h", "3", "--unit", "in", "--dpi", "300", "--json").stdout);
  assert.equal(j.px.w, 600);
  assert.equal(j.px.h, 900);
});

test("bad input exits 2", () => {
  assert.equal(run("nope").status, 2);
  assert.equal(run("4x6", "--dpi", "50").status, 2);
});
