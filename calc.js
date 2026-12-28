/* Scan DPI, print size and file size math for digitizing photos and film.
 * No DOM, no dependencies. Works in the browser (window.ScanCalc) and in
 * Node (require("./calc.js")). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ScanCalc = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MM_PER_INCH = 25.4;

  /* Image area of common originals, width x height in mm. Film sizes are
   * the nominal frame; real frames vary a little by camera. */
  var FORMATS = {
    "35mm": { group: "Film", label: "35mm negative or slide (36 x 24 mm)", w: 36, h: 24 },
    "half-frame": { group: "Film", label: "35mm half frame (24 x 18 mm)", w: 24, h: 18 },
    "110": { group: "Film", label: "110 cartridge (17 x 13 mm)", w: 17, h: 13 },
    "126": { group: "Film", label: "126 Instamatic (28 x 28 mm)", w: 28, h: 28 },
    "120-645": { group: "Film", label: "120 medium format 6x4.5 (56 x 41.5 mm)", w: 56, h: 41.5 },
    "120-66": { group: "Film", label: "120 medium format 6x6 (56 x 56 mm)", w: 56, h: 56 },
    "120-67": { group: "Film", label: "120 medium format 6x7 (70 x 56 mm)", w: 70, h: 56 },
    "120-69": { group: "Film", label: "120 medium format 6x9 (84 x 56 mm)", w: 84, h: 56 },
    "4x5": { group: "Film", label: "4x5 inch sheet film", w: 4 * MM_PER_INCH, h: 5 * MM_PER_INCH },
    "polaroid": { group: "Instant", label: "Polaroid 600 / SX-70 / i-Type image (79 x 79 mm)", w: 79, h: 79 },
    "instax-mini": { group: "Instant", label: "Instax Mini image (62 x 46 mm)", w: 62, h: 46 },
    "instax-wide": { group: "Instant", label: "Instax Wide image (99 x 62 mm)", w: 99, h: 62 },
    "wallet": { group: "Print", label: "Wallet print 2.5 x 3.5 in", w: 2.5 * MM_PER_INCH, h: 3.5 * MM_PER_INCH },
    "3.5x5": { group: "Print", label: "3.5 x 5 in print", w: 3.5 * MM_PER_INCH, h: 5 * MM_PER_INCH },
    "4x6": { group: "Print", label: "4 x 6 in print", w: 4 * MM_PER_INCH, h: 6 * MM_PER_INCH },
    "5x7": { group: "Print", label: "5 x 7 in print", w: 5 * MM_PER_INCH, h: 7 * MM_PER_INCH },
    "8x10": { group: "Print", label: "8 x 10 in print", w: 8 * MM_PER_INCH, h: 10 * MM_PER_INCH },
    "custom": { group: "Custom", label: "Custom size", w: null, h: null }
  };

  /* Print sizes for the "what DPI do I need" table, in inches. */
  var TARGETS = {
    "4x6": { label: "4 x 6 in", w: 4, h: 6 },
    "5x7": { label: "5 x 7 in", w: 5, h: 7 },
    "8x10": { label: "8 x 10 in", w: 8, h: 10 },
    "11x14": { label: "11 x 14 in", w: 11, h: 14 },
    "16x20": { label: "16 x 20 in", w: 16, h: 20 },
    "20x30": { label: "20 x 30 in", w: 20, h: 30 },
    "a4": { label: "A4 (210 x 297 mm)", w: 210 / MM_PER_INCH, h: 297 / MM_PER_INCH },
    "a3": { label: "A3 (297 x 420 mm)", w: 297 / MM_PER_INCH, h: 420 / MM_PER_INCH }
  };

  var PRINT_PPI = [
    { ppi: 300, label: "300 PPI", note: "sharp when held in the hand" },
    { ppi: 240, label: "240 PPI", note: "good for most prints" },
    { ppi: 150, label: "150 PPI", note: "large prints seen from a distance" }
  ];

  var DPI_PRESETS = [300, 600, 1200, 2400, 3200, 4000, 4800];
  var DPI_MIN = 300;
  var DPI_MAX = 4800;

  /* Bytes per pixel for uncompressed TIFF. */
  var MODES = {
    "color24": { label: "Color, 24-bit (8 bits per channel)", bpp: 3 },
    "color48": { label: "Color, 48-bit (16 bits per channel)", bpp: 6 },
    "gray8": { label: "Grayscale, 8-bit", bpp: 1 },
    "gray16": { label: "Grayscale, 16-bit", bpp: 2 }
  };

  /* JPEG size is an estimate: high quality (about 90 to 95) photo scans
   * usually land between these bits per pixel for color. Film grain and
   * fine detail push it up. Grayscale uses about a third. */
  var JPEG_BITS_PER_PIXEL = [1.5, 4];

  var DEFAULTS = { format: "4x6", w: 152.4, h: 101.6, unit: "mm", dpi: 600, mode: "color24", count: 1, target: "8x10" };

  function num(v, fallback) {
    if (typeof v === "number") return isFinite(v) ? v : fallback;
    var s = String(v == null ? "" : v).trim().replace(/\s/g, "");
    if (s === "") return fallback;
    if (/^\d+,\d{1,2}$|^\d+,\d{4,}$|^0,\d+$/.test(s)) s = s.replace(",", "."); // decimal comma
    else s = s.replace(/,/g, "");
    var n = parseFloat(s);
    return isFinite(n) ? n : fallback;
  }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /* Normalize raw inputs (strings from a form or a URL hash). */
  function normalize(input) {
    input = input || {};
    var format = FORMATS[input.format] ? input.format : DEFAULTS.format;
    var unit = input.unit === "in" ? "in" : "mm";
    var wmm, hmm;
    if (format === "custom") {
      var factor = unit === "in" ? MM_PER_INCH : 1;
      wmm = num(input.w, NaN) * factor;
      hmm = num(input.h, NaN) * factor;
      if (!(wmm > 0)) wmm = DEFAULTS.w;
      if (!(hmm > 0)) hmm = DEFAULTS.h;
    } else {
      wmm = FORMATS[format].w;
      hmm = FORMATS[format].h;
    }
    var dpi = Math.round(num(input.dpi, DEFAULTS.dpi));
    if (!(dpi > 0)) dpi = DEFAULTS.dpi;
    dpi = clamp(dpi, DPI_MIN, DPI_MAX);
    var mode = MODES[input.mode] ? input.mode : DEFAULTS.mode;
    var count = Math.round(num(input.count, DEFAULTS.count));
    count = clamp(isFinite(count) && count > 0 ? count : 1, 1, 100000);
    var target = TARGETS[input.target] ? input.target : DEFAULTS.target;
    return { format: format, unit: unit, wmm: wmm, hmm: hmm, dpi: dpi, mode: mode, count: count, target: target };
  }

  function pixels(wmm, hmm, dpi) {
    var w = Math.round(wmm / MM_PER_INCH * dpi);
    var h = Math.round(hmm / MM_PER_INCH * dpi);
    return { w: w, h: h, total: w * h, mp: w * h / 1e6 };
  }

  function printSize(pxW, pxH, ppi) {
    var wi = pxW / ppi, hi = pxH / ppi;
    return { ppi: ppi, wIn: wi, hIn: hi, wCm: wi * 2.54, hCm: hi * 2.54 };
  }

  /* Uncompressed TIFF: pixel data plus a small header and tags (about 8 KB). */
  function tiffBytes(totalPx, bytesPerPixel) {
    return totalPx * bytesPerPixel + 8192;
  }

  function jpegBytes(totalPx, gray) {
    var f = gray ? 1 / 3 : 1;
    return [totalPx * JPEG_BITS_PER_PIXEL[0] / 8 * f, totalPx * JPEG_BITS_PER_PIXEL[1] / 8 * f];
  }

  /* DPI needed so that the scan fills a print at a given PPI. The original is
   * matched to the print in the same orientation; when aspect ratios differ
   * the print crops the long edge (fill) or leaves borders (fit). */
  function dpiForPrint(wmm, hmm, targetWIn, targetHIn, ppi) {
    var oLong = Math.max(wmm, hmm) / MM_PER_INCH, oShort = Math.min(wmm, hmm) / MM_PER_INCH;
    var tLong = Math.max(targetWIn, targetHIn), tShort = Math.min(targetWIn, targetHIn);
    var rLong = tLong / oLong, rShort = tShort / oShort;
    var up = function (x) { return Math.ceil(x - 1e-9); }; // 600.0000001 is 600
    var fill = up(Math.max(rLong, rShort) * ppi);
    var fit = up(Math.min(rLong, rShort) * ppi);
    var aspectDiff = Math.abs((oLong / oShort) - (tLong / tShort)) / (tLong / tShort);
    return { ppi: ppi, fill: fill, fit: fit, crops: aspectDiff > 0.02, enlargement: Math.max(rLong, rShort) };
  }

  function calculate(input) {
    var n = normalize(input);
    var px = pixels(n.wmm, n.hmm, n.dpi);
    var mode = MODES[n.mode];
    var gray = n.mode.indexOf("gray") === 0;
    var prints = PRINT_PPI.map(function (p) {
      var s = printSize(px.w, px.h, p.ppi);
      s.label = p.label; s.note = p.note;
      return s;
    });
    var tiff = tiffBytes(px.total, mode.bpp);
    var tiff24 = tiffBytes(px.total, gray ? 1 : 3);
    var tiff48 = tiffBytes(px.total, gray ? 2 : 6);
    var jpeg = jpegBytes(px.total, gray);
    var t = TARGETS[n.target];
    var need = [300, 240].map(function (ppi) {
      var r = dpiForPrint(n.wmm, n.hmm, t.w, t.h, ppi);
      r.overMax = r.fill > DPI_MAX;
      return r;
    });
    return {
      input: n,
      original: { wmm: n.wmm, hmm: n.hmm, wIn: n.wmm / MM_PER_INCH, hIn: n.hmm / MM_PER_INCH },
      px: px,
      prints: prints,
      files: {
        tiff: tiff, tiff24: tiff24, tiff48: tiff48, jpeg: jpeg,
        totalTiff: tiff * n.count, totalJpeg: [jpeg[0] * n.count, jpeg[1] * n.count]
      },
      target: { key: n.target, label: t.label, need: need }
    };
  }

  function fmtBytes(b) {
    if (b < 1024 * 1024) return (b / 1024).toFixed(0) + " KB";
    if (b < 1024 * 1024 * 1024) return (b / 1024 / 1024).toFixed(b < 10 * 1024 * 1024 ? 1 : 0) + " MB";
    if (b < 1024 * 1024 * 1024 * 1024) return (b / 1024 / 1024 / 1024).toFixed(2) + " GB";
    return (b / 1024 / 1024 / 1024 / 1024).toFixed(2) + " TB";
  }

  function fmtNum(n, digits) {
    var d = digits == null ? 0 : digits;
    var parts = n.toFixed(d).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }

  function summary(r) {
    var n = r.input;
    var lines = [];
    lines.push("Original: " + (n.format === "custom" ? "custom" : FORMATS[n.format].label) +
      ", " + fmtNum(r.original.wmm, 1) + " x " + fmtNum(r.original.hmm, 1) + " mm");
    lines.push("Scan: " + n.dpi + " DPI, " + MODES[n.mode].label);
    lines.push("Pixels: " + fmtNum(r.px.w) + " x " + fmtNum(r.px.h) + " (" + fmtNum(r.px.mp, 1) + " MP)");
    r.prints.forEach(function (p) {
      lines.push("Print at " + p.label + ": " + fmtNum(p.wIn, 1) + " x " + fmtNum(p.hIn, 1) + " in (" +
        fmtNum(p.wCm, 1) + " x " + fmtNum(p.hCm, 1) + " cm)");
    });
    lines.push("TIFF: " + fmtBytes(r.files.tiff) + " per image");
    lines.push("JPEG (estimate): " + fmtBytes(r.files.jpeg[0]) + " to " + fmtBytes(r.files.jpeg[1]) + " per image");
    if (n.count > 1) {
      lines.push(fmtNum(n.count) + " images: TIFF " + fmtBytes(r.files.totalTiff) + ", JPEG " +
        fmtBytes(r.files.totalJpeg[0]) + " to " + fmtBytes(r.files.totalJpeg[1]));
    }
    return lines.join("\n");
  }

  var KEYS = ["format", "w", "h", "unit", "dpi", "mode", "count", "target"];

  /* Accepts raw inputs or an already normalized object (calculate().input). */
  function toHash(input) {
    var n = input && input.wmm != null && input.hmm != null ? input : normalize(input);
    var parts = ["format=" + n.format, "dpi=" + n.dpi, "mode=" + n.mode, "count=" + n.count, "target=" + n.target];
    if (n.format === "custom") {
      var f = n.unit === "in" ? MM_PER_INCH : 1;
      parts.push("w=" + +(n.wmm / f).toFixed(3), "h=" + +(n.hmm / f).toFixed(3), "unit=" + n.unit);
    }
    return "#" + parts.join("&");
  }

  function fromHash(hash) {
    var out = {};
    String(hash || "").replace(/^#/, "").split("&").forEach(function (p) {
      var kv = p.split("=");
      if (kv.length === 2 && KEYS.indexOf(kv[0]) >= 0) {
        try { out[kv[0]] = decodeURIComponent(kv[1]); } catch (e) { /* ignore bad escapes */ }
      }
    });
    return out;
  }

  return {
    MM_PER_INCH: MM_PER_INCH, FORMATS: FORMATS, TARGETS: TARGETS, PRINT_PPI: PRINT_PPI, MODES: MODES,
    DPI_PRESETS: DPI_PRESETS, DPI_MIN: DPI_MIN, DPI_MAX: DPI_MAX, JPEG_BITS_PER_PIXEL: JPEG_BITS_PER_PIXEL,
    DEFAULTS: DEFAULTS, num: num, normalize: normalize, pixels: pixels, printSize: printSize,
    tiffBytes: tiffBytes, jpegBytes: jpegBytes, dpiForPrint: dpiForPrint, calculate: calculate,
    fmtBytes: fmtBytes, fmtNum: fmtNum, summary: summary, toHash: toHash, fromHash: fromHash
  };
});
