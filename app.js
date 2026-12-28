/* UI for calc.js. Reads the form, renders results, keeps state in the URL hash. */
(function () {
  "use strict";
  var C = window.ScanCalc;
  var $ = function (id) { return document.getElementById(id); };
  var fields = ["format", "w", "h", "unit", "dpi", "mode", "count", "target"];

  function fillSelects() {
    var groups = {};
    var fmt = $("format");
    Object.keys(C.FORMATS).forEach(function (k) {
      var f = C.FORMATS[k];
      if (!groups[f.group]) {
        groups[f.group] = document.createElement("optgroup");
        groups[f.group].label = f.group;
        fmt.appendChild(groups[f.group]);
      }
      var o = document.createElement("option");
      o.value = k; o.textContent = f.label;
      groups[f.group].appendChild(o);
    });
    Object.keys(C.MODES).forEach(function (k) {
      var o = document.createElement("option");
      o.value = k; o.textContent = C.MODES[k].label;
      $("mode").appendChild(o);
    });
    Object.keys(C.TARGETS).forEach(function (k) {
      var o = document.createElement("option");
      o.value = k; o.textContent = C.TARGETS[k].label;
      $("target").appendChild(o);
    });
    C.DPI_PRESETS.forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = d; b.dataset.dpi = d;
      b.addEventListener("click", function () { $("dpi").value = d; update(); });
      $("presets").appendChild(b);
    });
  }

  function read() {
    var o = {};
    fields.forEach(function (f) { o[f] = $(f).value; });
    return o;
  }

  function write(n) {
    $("format").value = n.format;
    $("unit").value = n.unit;
    var f = n.unit === "in" ? C.MM_PER_INCH : 1;
    $("w").value = +(n.wmm / f).toFixed(2);
    $("h").value = +(n.hmm / f).toFixed(2);
    $("dpi").value = n.dpi;
    $("mode").value = n.mode;
    $("count").value = n.count;
    $("target").value = n.target;
  }

  function row(cells, cls) {
    var d = document.createElement("div");
    d.className = "row" + (cls ? " " + cls : "");
    cells.forEach(function (c) {
      var s = document.createElement("span");
      if (c && typeof c === "object") {
        s.textContent = c.t;
        if (c.l) s.setAttribute("data-l", c.l);
        if (c.cls) s.className = c.cls;
      } else s.textContent = c;
      d.appendChild(s);
    });
    return d;
  }

  var last = null;

  function render(r) {
    var n = r.input;
    $("customBox").hidden = n.format !== "custom";
    $("sizeNote").textContent = "Image area: " + C.fmtNum(r.original.wmm, 1) + " x " + C.fmtNum(r.original.hmm, 1) +
      " mm (" + C.fmtNum(r.original.wIn, 2) + " x " + C.fmtNum(r.original.hIn, 2) + " in)";
    $("dpiOut").textContent = n.dpi;
    var idx = C.DPI_PRESETS.indexOf(n.dpi);
    if (idx >= 0) $("dpiRange").value = idx;
    Array.prototype.forEach.call($("presets").children, function (b) {
      b.setAttribute("aria-pressed", String(+b.dataset.dpi === n.dpi));
    });

    $("pxDims").textContent = C.fmtNum(r.px.w) + " x " + C.fmtNum(r.px.h);
    $("pxMp").textContent = C.fmtNum(r.px.mp, 1) + " megapixels";
    $("tiffOne").textContent = C.fmtBytes(r.files.tiff);
    var gray = n.mode.indexOf("gray") === 0;
    $("tiffAlt").textContent = (gray ? "8-bit " : "24-bit ") + C.fmtBytes(r.files.tiff24) + ", " +
      (gray ? "16-bit " : "48-bit ") + C.fmtBytes(r.files.tiff48);
    $("jpegOne").textContent = C.fmtBytes(r.files.jpeg[0]) + " to " + C.fmtBytes(r.files.jpeg[1]);

    var p = $("prints");
    p.textContent = "";
    p.appendChild(row(["Printer resolution", "inches", "cm", "Good for"], "head"));
    r.prints.forEach(function (s) {
      p.appendChild(row([s.label,
        { t: C.fmtNum(s.wIn, 1) + " x " + C.fmtNum(s.hIn, 1), l: "inches" },
        { t: C.fmtNum(s.wCm, 1) + " x " + C.fmtNum(s.hCm, 1), l: "cm" },
        { t: s.note, cls: "note" }]));
    });

    $("targetLabel").textContent = r.target.label;
    var nd = $("need");
    nd.textContent = "";
    nd.appendChild(row(["Printer resolution", "fill (crop)", "fit (borders)", ""], "head"));
    var anyCrop = false, anyOver = false;
    r.target.need.forEach(function (x) {
      anyCrop = anyCrop || x.crops;
      anyOver = anyOver || x.overMax;
      nd.appendChild(row([x.ppi + " PPI",
        { t: C.fmtNum(x.fill) + " DPI", l: "fill (crop)", cls: x.overMax ? "over" : "" },
        { t: C.fmtNum(x.fit) + " DPI", l: "fit (borders)" },
        { t: x.fill <= n.dpi ? "your " + n.dpi + " DPI is enough" : "scan at " + C.fmtNum(x.fill) + " DPI or more", cls: "note" }]));
    });
    var notes = ["That is a " + C.fmtNum(r.target.need[0].enlargement, 1) + "x enlargement of the original."];
    if (anyCrop) notes.push("The shapes differ, so fill crops part of the long side.");
    if (anyOver) notes.push("Values above 4,800 DPI are past the range of this calculator; check your scanner's optical resolution.");
    $("needNote").textContent = notes.join(" ");

    $("batch").hidden = n.count < 2;
    if (n.count > 1) {
      $("batchText").textContent = C.fmtNum(n.count) + " originals: about " + C.fmtBytes(r.files.totalTiff) +
        " as TIFF, " + C.fmtBytes(r.files.totalJpeg[0]) + " to " + C.fmtBytes(r.files.totalJpeg[1]) + " as JPEG.";
    }
  }

  function update(skipHash) {
    var r = C.calculate(read());
    last = r;
    render(r);
    if (!skipHash) history.replaceState(null, "", C.toHash(r.input));
  }

  function init() {
    fillSelects();
    var start = Object.assign({}, C.DEFAULTS, C.fromHash(location.hash));
    write(C.normalize(start));
    update(true);
    fields.forEach(function (f) {
      $(f).addEventListener(f === "format" || f === "unit" || f === "mode" || f === "target" ? "change" : "input", function () {
        if (f === "unit") {
          // keep the same physical size when switching units
          var factor = $("unit").value === "in" ? 1 / C.MM_PER_INCH : C.MM_PER_INCH;
          $("w").value = +(C.num($("w").value, 0) * factor).toFixed(2);
          $("h").value = +(C.num($("h").value, 0) * factor).toFixed(2);
        }
        if (f === "format" && $("format").value === "custom" && last) {
          var fct = $("unit").value === "in" ? C.MM_PER_INCH : 1;
          $("w").value = +(last.original.wmm / fct).toFixed(2);
          $("h").value = +(last.original.hmm / fct).toFixed(2);
        }
        update();
      });
    });
    $("dpi").addEventListener("change", function () { $("dpi").value = last.input.dpi; });
    $("count").addEventListener("change", function () { $("count").value = last.input.count; });
    $("dpiRange").addEventListener("input", function () {
      $("dpi").value = C.DPI_PRESETS[+$("dpiRange").value];
      update();
    });
    $("reset").addEventListener("click", function () {
      write(C.normalize(C.DEFAULTS));
      update();
    });
    $("copy").addEventListener("click", function () {
      var text = C.summary(last) + "\n" + location.href;
      var done = function () { $("copied").textContent = "Copied"; setTimeout(function () { $("copied").textContent = ""; }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
      } else { fallbackCopy(text); done(); }
    });
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) { /* nothing else to try */ }
    document.body.removeChild(ta);
  }

  init();
})();
