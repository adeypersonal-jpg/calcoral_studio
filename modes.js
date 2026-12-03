/* ===================== MODES: Standard / Scientific / Calculus =====================
   Standard keeps its own logic in script.js. Scientific and Calculus type into an
   expression that CalcEngine (engine.js) parses and evaluates.                      */
(function () {
  const E = window.CalcEngine;
  const $ = (id) => document.getElementById(id);

  const histEl = $("history"), curEl = $("current"), infoEl = $("info");
  const extrasEl = $("modeExtras"), padLeft = $("padLeft"), titleEl = $("winTitle");
  const display = document.querySelector(".display");

  const MODES = {
    standard:   { title: "Standard",   w: 360, h: 590, minW: 300, minH: 420 },
    scientific: { title: "Scientific", w: 640, h: 610, minW: 560, minH: 520 },
    calculus:   { title: "Calculus",   w: 640, h: 690, minW: 560, minH: 610 }
  };

  // [label on the key, text inserted]  –  "@name" switches the calculus operation instead
  const PADS = {
    scientific: [
      ["sin", "sin("], ["cos", "cos("], ["tan", "tan("], ["π", "π"],
      ["sin⁻¹", "asin("], ["cos⁻¹", "acos("], ["tan⁻¹", "atan("], ["e", "e"],
      ["log", "log("], ["ln", "ln("], ["eˣ", "e^("], ["10ˣ", "10^("],
      ["x²", "^2"], ["√x", "√("], ["xʸ", "^"], ["1/x", "1/("],
      ["(", "("], [")", ")"], ["n!", "!"], ["|x|", "abs("]
    ],
    calculus: [
      ["x", "x"], ["xʸ", "^"], ["√x", "√("], ["|x|", "abs("],
      ["sin", "sin("], ["cos", "cos("], ["tan", "tan("], ["π", "π"],
      ["ln", "ln("], ["eˣ", "e^("], ["(", "("], [")", ")"],
      ["d/dx", "@derivative"], ["∫", "@integral"], ["lim", "@limit"], ["10ˣ", "10^("],
      ["sin⁻¹", "asin("], ["cos⁻¹", "acos("], ["tan⁻¹", "atan("], ["e", "e"]
    ]
  };

  const OPMAP = { "+": "+", "-": "−", "*": "×", "/": "÷" };
  const OPS = "+−×÷";
  const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const pretty = (s) => s.replace(/\^(\d)(?![\d.])/g, (_, d) => SUP[d]).replace(/-/g, "−");

  let mode = "standard";
  const S = {
    expr: "", hist: "", info: "", err: false,
    shown: null,            // calculus result shown on the big line
    justEval: false,        // scientific: the big line currently holds a result
    angle: "DEG",
    op: "derivative",
    params: { point: "", a: "", b: "", limitPt: "" }
  };

  /* ---------- display ---------- */
  function fit() {
    curEl.style.fontSize = "";
    let size = parseFloat(getComputedStyle(curEl).fontSize);
    let guard = 0;
    while (display.scrollHeight > display.clientHeight + 1 && size > 14 && guard++ < 25) {
      size *= 0.92;
      curEl.style.fontSize = size + "px";
    }
  }
  function render() {
    histEl.textContent = S.hist;
    curEl.textContent = S.shown != null ? S.shown : pretty(S.expr || "0");
    infoEl.textContent = S.info;
    infoEl.hidden = !S.info;
    infoEl.classList.toggle("err", S.err);
    fit();
  }
  // make the Standard calculator shrink long numbers too
  const baseUpdate = window.updateDisplay;
  window.updateDisplay = function () { baseUpdate(); fit(); };
  new ResizeObserver(fit).observe(display);

  /* ---------- typing into the expression ---------- */
  function resetMessages() { S.shown = null; S.hist = ""; S.info = ""; S.err = false; }

  function ins(text) {
    if (S.shown != null || S.err) resetMessages();
    if (S.justEval) {
      S.justEval = false;
      S.hist = "";
      const continues = /^[+−×÷^!%]/.test(text) && /^-?[\d.]+(×10\^-?\d+)?$/.test(S.expr);
      if (!continues) S.expr = "";
    }
    const last = S.expr.slice(-1);
    if (OPS.includes(text)) {
      if (!S.expr && text !== "−") return render();          // no leading + × ÷
      if (OPS.includes(last) && !(text === "−" && "×÷".includes(last))) S.expr = S.expr.slice(0, -1);
    }
    if (text === "." && (S.expr.match(/[\d.]*$/) || [""])[0].includes(".")) return;
    S.expr += text;
    render();
  }

  function del() {
    if (S.shown != null) { resetMessages(); return render(); }
    S.justEval = false; S.hist = ""; S.info = ""; S.err = false;
    S.expr = S.expr.replace(/(?:a?(?:sin|cos|tan)|log|ln|abs|√|10\^|e\^)\($|.$/, "");
    render();
  }

  function clear() {
    S.expr = ""; S.justEval = false; resetMessages();
    render();
  }

  /* ---------- evaluation ---------- */
  function evalScientific() {
    const ast = E.parse(S.expr);
    if (E.hasVar(ast)) throw new Error("x only works in Calculus mode");
    const v = E.evaluate(ast, 0, { angle: S.angle });
    if (Number.isNaN(v)) throw new Error("Invalid input");
    S.hist = pretty(S.expr) + " =";
    S.expr = E.fmt(v);
    S.justEval = true; S.info = ""; S.err = false;
  }

  function evalCalculus() {
    const ast = E.parse(S.expr), o = { angle: "RAD" };
    const num = (txt, what) => {
      if (!String(txt).trim()) throw new Error("Enter " + what);
      const v = E.evaluate(E.parse(txt), 0, o);
      if (Number.isNaN(v)) throw new Error("Invalid " + what);
      return v;
    };
    if (S.op === "derivative") {
      const d = E.diff(ast);
      S.hist = "d/dx ( " + pretty(S.expr) + " )";
      S.shown = pretty(E.str(d));
      S.info = "";
      if (S.params.point.trim()) {
        const x0 = num(S.params.point, "the point");
        S.info = "f′(" + E.fmt(x0, 6) + ") = " + E.fmt(E.evaluate(d, x0, o), 10);
      }
    } else if (S.op === "integral") {
      const a = num(S.params.a, "lower bound a"), b = num(S.params.b, "upper bound b");
      const v = E.integrate(ast, a, b, o);
      S.hist = "∫ " + E.fmt(a, 6) + " → " + E.fmt(b, 6) + "   " + pretty(S.expr) + " dx";
      S.shown = pretty(E.fmt(v, 10));
      S.info = "Numeric result (adaptive Simpson)";
    } else {
      const pt = num(S.params.limitPt || "0", "the point");
      const r = E.limit(ast, pt, o);
      S.hist = "lim x→" + E.fmt(pt, 6) + "   " + pretty(S.expr);
      S.shown = r.dne ? "Does not exist" : pretty(E.fmt(r.value, 6));
      S.info = r.dne ? r.note : "Numeric (approached from both sides)";
    }
    S.err = false;
  }

  function equals() {
    if (!S.expr) return;
    try {
      if (mode === "scientific") evalScientific(); else evalCalculus();
    } catch (e) {
      S.shown = null; S.info = e.message; S.err = true;
    }
    render();
  }

  /* ---------- side rows + left keypad ---------- */
  function renderPad() {
    const keys = PADS[mode];
    padLeft.innerHTML = keys ? keys.map(([label, val]) => {
      const isOp = val[0] === "@";
      const on = isOp && val.slice(1) === S.op;
      return '<button class="btn fn' + (isOp ? " op" : "") + (on ? " on" : "") + '" data-key="' + val + '">' + label + "</button>";
    }).join("") : "";
  }

  function renderExtras() {
    if (mode === "scientific") {
      extrasEl.innerHTML = '<div class="chips">' + ["DEG", "RAD", "GRAD"].map((a) =>
        '<button class="chip' + (a === S.angle ? " active" : "") + '" data-angle="' + a + '">' + a + "</button>").join("") + "</div>";
    } else if (mode === "calculus") {
      const tabs = [["derivative", "Derivative"], ["integral", "Integral"], ["limit", "Limit"]];
      const field = (label, key, ph) => '<label class="field"><span>' + label + '</span><input type="text" data-param="' + key + '" placeholder="' + ph + '"></label>';
      let fields = "";
      if (S.op === "derivative") fields = '<label class="field"><span>Variable</span><input type="text" value="x" readonly></label>' + field("At point (optional)", "point", "e.g. 2");
      else if (S.op === "integral") fields = field("Lower bound a", "a", "e.g. 0") + field("Upper bound b", "b", "e.g. 3");
      else fields = field("x approaches", "limitPt", "0  (or inf)");
      extrasEl.innerHTML =
        '<div class="tabs">' + tabs.map(([k, l]) => '<button class="tab' + (k === S.op ? " active" : "") + '" data-op="' + k + '">' + l + "</button>").join("") + "</div>" +
        '<div class="fields">' + fields + "</div>";
      extrasEl.querySelectorAll("input[data-param]").forEach((i) => { i.value = S.params[i.dataset.param] || ""; });
    } else {
      extrasEl.innerHTML = "";
    }
  }

  function setOp(op) {
    S.op = op;
    resetMessages();
    renderExtras(); renderPad(); render();
  }

  extrasEl.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-angle]");
    const tab = e.target.closest("[data-op]");
    if (chip) { S.angle = chip.dataset.angle; renderExtras(); }
    if (tab) setOp(tab.dataset.op);
  });
  extrasEl.addEventListener("input", (e) => {
    const key = e.target.dataset && e.target.dataset.param;
    if (key) S.params[key] = e.target.value;
  });

  /* ---------- keypad + keyboard ---------- */
  document.querySelector(".keypads").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || mode === "standard") return;
    b.blur();
    if (b.dataset.key != null) {
      const k = b.dataset.key;
      if (k[0] === "@") setOp(k.slice(1)); else ins(k);
      return;
    }
    const { action, value } = b.dataset;
    switch (action) {
      case "number": ins(value); break;
      case "decimal": ins("."); break;
      case "operator": ins(OPMAP[value]); break;
      case "equals": equals(); break;
      case "clear": clear(); break;
      case "delete": del(); break;
      case "percent": ins("%"); break;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (mode === "standard" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (win.classList.contains("minimized")) return;
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) ins(k);
    else if (k === ".") ins(".");
    else if (Object.prototype.hasOwnProperty.call(OPMAP, k)) ins(OPMAP[k]);
    else if (k.length === 1 && "^()!%".includes(k)) ins(k);
    else if (k === "x" || k === "e") ins(k);
    else if (k === "p") ins("π");
    else if (k === "Enter" || k === "=") { e.preventDefault(); equals(); }
    else if (k === "Backspace") del();
    else if (k === "Escape") clear();
  });

  /* ---------- pull-out menu ---------- */
  const closeMenu = () => win.classList.remove("menu-open");
  $("menuBtn").addEventListener("click", (e) => { e.currentTarget.blur(); win.classList.toggle("menu-open"); });
  $("scrim").addEventListener("click", closeMenu);
  document.querySelectorAll(".drawer-item").forEach((b) => b.addEventListener("click", () => {
    b.blur();
    setMode(b.dataset.mode);
    closeMenu();
  }));
  // Esc closes the menu first (capture phase so the calculator doesn't also clear)
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && win.classList.contains("menu-open")) {
      closeMenu();
      e.stopImmediatePropagation();
    }
  }, true);

  /* ---------- switching modes (window resizes to fit) ---------- */
  let sizes = {};
  try { sizes = JSON.parse(localStorage.getItem("calc-mode-sizes")) || {}; } catch (_) {}
  const saveSizes = () => { try { localStorage.setItem("calc-mode-sizes", JSON.stringify(sizes)); } catch (_) {} };
  window.addEventListener("beforeunload", () => {
    if (state === "normal") { sizes[mode] = { w: bounds.w, h: bounds.h }; saveSizes(); }
  });

  function setMode(m, init) {
    if (!MODES[m]) m = "standard";
    if (!init && state === "normal") { sizes[mode] = { w: bounds.w, h: bounds.h }; saveSizes(); }
    mode = m;
    win.dataset.mode = m;
    document.querySelectorAll(".drawer-item").forEach((b) => b.classList.toggle("active", b.dataset.mode === m));
    titleEl.textContent = MODES[m].title;

    MIN_W = MODES[m].minW; MIN_H = MODES[m].minH;
    win.style.minWidth = MIN_W + "px";
    win.style.minHeight = MIN_H + "px";

    S.expr = ""; S.justEval = false; resetMessages();
    renderPad(); renderExtras();
    if (m === "standard") { infoEl.hidden = true; updateDisplay(); } else render();

    if (state === "normal") {
      const sz = sizes[m] || { w: MODES[m].w, h: MODES[m].h };
      const w = Math.max(MIN_W, Math.min(sz.w, vw())), h = Math.max(MIN_H, Math.min(sz.h, vh()));
      bounds = clampBounds({ x: Math.max(0, Math.min(bounds.x, vw() - w)), y: bounds.y, w, h });
      if (!init) animate("animating", 340);
      applyRect(bounds);
      saveBounds();
    }
  }

  setMode("standard", true);
})();
