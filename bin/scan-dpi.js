#!/usr/bin/env node
'use strict';
const C = require('../calc.js');

const USAGE = `scan-dpi: scan DPI, pixels, print size and file size for photos and film

Usage:
  scan-dpi [format] [--dpi 600] [--mode color24] [--count 1] [--target 8x10] [--json]
  scan-dpi custom --w 90 --h 130 [--unit mm|in] [--dpi 1200]
  scan-dpi --list                     formats, print targets and color modes

Defaults: format 4x6, 600 DPI, color24, target 8x10. DPI range ${C.DPI_MIN} to ${C.DPI_MAX}.`;

const fail = (m) => { console.error(m); process.exit(2); };
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) { console.log(USAGE); process.exit(0); }
if (args.includes('--list')) {
  console.log('Formats:');
  Object.keys(C.FORMATS).forEach((k) => console.log(`  ${k.padEnd(12)} ${C.FORMATS[k].label}`));
  console.log('Print targets: ' + Object.keys(C.TARGETS).join(', '));
  console.log('Modes: ' + Object.keys(C.MODES).join(', '));
  process.exit(0);
}
const opt = {}; let json = false; const pos = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json') json = true;
  else if (a.startsWith('--')) { opt[a.slice(2)] = args[++i]; if (args[i] === undefined) fail(`Missing value for ${a}`); }
  else pos.push(a);
}
if (pos[0]) opt.format = pos[0];
if (opt.format && !C.FORMATS[opt.format]) fail(`Unknown format "${opt.format}". Run scan-dpi --list.`);
if (opt.mode && !C.MODES[opt.mode]) fail(`Unknown mode "${opt.mode}". Run scan-dpi --list.`);
if (opt.target && !C.TARGETS[opt.target]) fail(`Unknown print target "${opt.target}". Run scan-dpi --list.`);
if (opt.dpi !== undefined) {
  const d = C.num(opt.dpi, NaN);
  if (!(d >= C.DPI_MIN && d <= C.DPI_MAX)) fail(`--dpi must be from ${C.DPI_MIN} to ${C.DPI_MAX}.`);
}
if (opt.format === 'custom' && !(C.num(opt.w, NaN) > 0 && C.num(opt.h, NaN) > 0)) fail('custom needs --w and --h greater than 0.');
const r = C.calculate(opt);
if (json) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
console.log(C.summary(r));
r.target.need.forEach((n) => {
  console.log(`To print ${r.target.label} at ${n.ppi} PPI: scan at ${n.fill} DPI to fill the paper` +
    (n.crops ? ` (crops the edges), ${n.fit} DPI to fit it whole` : '') + (n.overMax ? ' (above most flatbed scanners)' : ''));
});
