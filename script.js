/* ===================== CALCULATOR LOGIC ===================== */
const currentEl = document.getElementById("current");
const historyEl = document.getElementById("history");

let current = "0", previous = "", operator = null, justEvaluated = false;
const symbols = { "+": "+", "-": "−", "*": "×", "/": "÷" };

function updateDisplay() {
  currentEl.textContent = current;
  historyEl.textContent = operator ? previous + " " + symbols[operator] : "";
}

function inputNumber(n) {
  if (justEvaluated) { current = n; justEvaluated = false; }
  else if (current === "0") current = n;
  else current += n;
  updateDisplay();
}

function inputDecimal() {
  if (justEvaluated) { current = "0."; justEvaluated = false; }
  else if (!current.includes(".")) current += ".";
  updateDisplay();
}

function chooseOperator(op) {
  if (operator && !justEvaluated && previous !== "") calculate();
  previous = current; operator = op; current = "0"; justEvaluated = false;
  updateDisplay();
}

function calculate() {
  if (!operator || previous === "") return;
  const a = parseFloat(previous), b = parseFloat(current);
  let r;
  switch (operator) {
    case "+": r = a + b; break;
    case "-": r = a - b; break;
    case "*": r = a * b; break;
    case "/":
      if (b === 0) { current = "Error"; previous = ""; operator = null; justEvaluated = true; updateDisplay(); return; }
      r = a / b; break;
  }
  current = String(parseFloat(r.toFixed(10)));
  previous = ""; operator = null; justEvaluated = true;
  updateDisplay();
}

function clearAll() { current = "0"; previous = ""; operator = null; justEvaluated = false; updateDisplay(); }

function deleteLast() {
  if (justEvaluated || current === "Error") return clearAll();
  current = current.length > 1 ? current.slice(0, -1) : "0";
  updateDisplay();
}

function percent() {
  if (current === "Error") return;
  current = String(parseFloat(current) / 100);
  updateDisplay();
}

document.querySelector(".buttons").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  btn.blur();
  if (document.getElementById("calcWindow").dataset.mode !== "standard") return;
  const { action, value } = btn.dataset;
  if (current === "Error" && action !== "clear") clearAll();
  switch (action) {
    case "number": inputNumber(value); break;
    case "decimal": inputDecimal(); break;
    case "operator": chooseOperator(value); break;
    case "equals": calculate(); break;
    case "clear": clearAll(); break;
    case "delete": deleteLast(); break;
    case "percent": percent(); break;
  }
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.getElementById("calcWindow").classList.contains("minimized")) return;
  if (document.getElementById("calcWindow").dataset.mode !== "standard") return;
  if (e.key >= "0" && e.key <= "9") inputNumber(e.key);
  else if (e.key === ".") inputDecimal();
  else if (["+", "-", "*", "/"].includes(e.key)) chooseOperator(e.key);
  else if (e.key === "Enter" || e.key === "=") { e.preventDefault(); calculate(); }
  else if (e.key === "Backspace") deleteLast();
  else if (e.key === "Escape") clearAll();
  else if (e.key === "%") percent();
});

/* ===================== WINDOW MANAGER ===================== */
const win = document.getElementById("calcWindow");
const titlebar = document.getElementById("titlebar");
const snapPreview = document.getElementById("snapPreview");
const taskbar = document.getElementById("taskbar");
const taskChip = document.getElementById("taskChip");
const winMax = document.getElementById("winMax");

const WIN_KEY = "calc-window-v1";
let MIN_W = 300, MIN_H = 420;

let bounds = { x: 24, y: 24, w: 360, h: 590 };   // the "restored" (windowed) size + position
let state = "normal";                             // normal | maximized | snapped
let snapZone = null;
let animTimer = null;
let drag = null;

try {
  const saved = JSON.parse(localStorage.getItem(WIN_KEY));
  if (saved && typeof saved.w === "number") bounds = saved;
} catch {}

const vw = () => window.innerWidth;
const vh = () => window.innerHeight;

function clampBounds(b) {
  const w = Math.min(Math.max(b.w, MIN_W), vw());
  const h = Math.min(Math.max(b.h, MIN_H), vh());
  const x = Math.min(Math.max(b.x, 120 - w), vw() - 120);   // keep part of the title bar reachable
  const y = Math.min(Math.max(b.y, 0), vh() - 40);
  return { x, y, w, h };
}

function applyRect(r) {
  win.style.left = r.x + "px";
  win.style.top = r.y + "px";
  win.style.width = r.w + "px";
  win.style.height = r.h + "px";
}

function animate(cls = "animating", ms = 340) {
  win.classList.remove("animating", "animating-size");
  win.classList.add(cls);
  clearTimeout(animTimer);
  animTimer = setTimeout(() => win.classList.remove("animating", "animating-size"), ms);
}

function saveBounds() {
  try { localStorage.setItem(WIN_KEY, JSON.stringify(bounds)); } catch {}
}

function updateMaxIcon() {
  const max = state === "maximized";
  winMax.textContent = max ? "⧉" : "☐";
  winMax.title = max ? "Restore" : "Maximize";
  win.classList.toggle("maximized", max);
}

function zoneRect(z) {
  const W = vw(), H = vh(), hw = Math.round(W / 2), hh = Math.round(H / 2);
  switch (z) {
    case "left":  return { x: 0,  y: 0,  w: hw,     h: H };
    case "right": return { x: hw, y: 0,  w: W - hw, h: H };
    case "tl":    return { x: 0,  y: 0,  w: hw,     h: hh };
    case "tr":    return { x: hw, y: 0,  w: W - hw, h: hh };
    case "bl":    return { x: 0,  y: hh, w: hw,     h: H - hh };
    case "br":    return { x: hw, y: hh, w: W - hw, h: H - hh };
    default:      return { x: 0,  y: 0,  w: W,      h: H };      // "max"
  }
}

function zoneAt(px, py) {
  const edge = 8, corner = 90;
  const nearL = px <= edge, nearR = px >= vw() - edge, nearT = py <= edge;
  if (nearL && py < corner) return "tl";
  if (nearR && py < corner) return "tr";
  if (nearL && py > vh() - corner) return "bl";
  if (nearR && py > vh() - corner) return "br";
  if (nearL) return "left";
  if (nearR) return "right";
  if (nearT) return "max";
  return null;
}

function showPreview(z) {
  const r = zoneRect(z);
  snapPreview.style.left = r.x + 6 + "px";
  snapPreview.style.top = r.y + 6 + "px";
  snapPreview.style.width = r.w - 12 + "px";
  snapPreview.style.height = r.h - 12 + "px";
  snapPreview.classList.add("show");
}
function hidePreview() { snapPreview.classList.remove("show"); }

function maximize() {
  state = "maximized"; snapZone = "max";
  updateMaxIcon(); animate();
  applyRect(zoneRect("max"));
}

function restore() {
  state = "normal"; snapZone = null;
  updateMaxIcon(); animate();
  bounds = clampBounds(bounds);
  applyRect(bounds);
}

function snapTo(z) {
  if (z === "max") return maximize();
  state = "snapped"; snapZone = z;
  updateMaxIcon(); animate();
  applyRect(zoneRect(z));
}

/* ---------- drag by the title bar ---------- */
titlebar.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || e.target.closest(".win-btn")) return;
  titlebar.setPointerCapture(e.pointerId);
  const r = win.getBoundingClientRect();
  drag = {
    startX: e.clientX, startY: e.clientY,
    offX: e.clientX - r.left, offY: e.clientY - r.top,
    moved: false, zone: null
  };
});

titlebar.addEventListener("pointermove", (e) => {
  if (!drag) return;

  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) return;
    drag.moved = true;
    if (state !== "normal") {
      // pulling a maximized / snapped window out: go back to windowed size under the cursor
      const r = win.getBoundingClientRect();
      const ratio = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      bounds = clampBounds(bounds);
      state = "normal"; snapZone = null;
      updateMaxIcon();
      drag.offX = bounds.w * ratio;
      drag.offY = Math.min(Math.max(e.clientY - r.top, 0), 38);
      animate("animating-size", 280);
    } else {
      win.classList.remove("animating", "animating-size");
    }
  }

  bounds = clampBounds({ x: e.clientX - drag.offX, y: e.clientY - drag.offY, w: bounds.w, h: bounds.h });
  applyRect(bounds);

  const z = zoneAt(e.clientX, e.clientY);
  drag.zone = z;
  if (z) showPreview(z); else hidePreview();
});

function endDrag() {
  if (!drag) return;
  const d = drag;
  drag = null;
  hidePreview();
  if (!d.moved) return;
  if (d.zone) snapTo(d.zone); else saveBounds();
}
titlebar.addEventListener("pointerup", endDrag);
titlebar.addEventListener("pointercancel", endDrag);

titlebar.addEventListener("dblclick", (e) => {
  if (e.target.closest(".win-btn")) return;
  if (state === "normal") maximize(); else restore();
});

/* ---------- resize from edges / corners ---------- */
document.querySelectorAll(".rh").forEach((handle) => {
  let rs = null;

  handle.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    handle.setPointerCapture(e.pointerId);
    const r = win.getBoundingClientRect();
    rs = { sx: e.clientX, sy: e.clientY, start: { x: r.left, y: r.top, w: r.width, h: r.height } };
    state = "normal"; snapZone = null;
    updateMaxIcon();
    win.classList.remove("animating", "animating-size");
  });

  handle.addEventListener("pointermove", (e) => {
    if (!rs) return;
    const dir = handle.dataset.dir, s = rs.start;
    const dx = e.clientX - rs.sx, dy = e.clientY - rs.sy;
    let x = s.x, y = s.y, w = s.w, h = s.h;

    if (dir.includes("e")) w = s.w + dx;
    if (dir.includes("s")) h = s.h + dy;
    if (dir.includes("w")) { w = s.w - dx; x = s.x + dx; }
    if (dir.includes("n")) { h = s.h - dy; y = s.y + dy; }

    if (w < MIN_W) { if (dir.includes("w")) x -= MIN_W - w; w = MIN_W; }
    if (h < MIN_H) { if (dir.includes("n")) y -= MIN_H - h; h = MIN_H; }
    if (y < 0 && dir.includes("n")) { h += y; y = 0; }

    bounds = { x, y, w, h };
    applyRect(bounds);
  });

  const endResize = () => {
    if (!rs) return;
    rs = null;
    saveBounds();
  };
  handle.addEventListener("pointerup", endResize);
  handle.addEventListener("pointercancel", endResize);
});

/* ---------- window buttons ---------- */
function hideWindow() {
  taskbar.classList.add("show");
  const c = taskChip.getBoundingClientRect();
  const r = win.getBoundingClientRect();
  win.style.transformOrigin = (c.left + c.width / 2 - r.left) + "px " + (c.top + c.height / 2 - r.top) + "px";
  win.classList.add("minimized");   // shrinks toward the taskbar chip
}

function showWindow() {
  win.classList.remove("minimized");
  taskbar.classList.remove("show");
}

document.getElementById("winMin").addEventListener("click", (e) => { e.currentTarget.blur(); hideWindow(); });
document.getElementById("winClose").addEventListener("click", (e) => { e.currentTarget.blur(); hideWindow(); });
winMax.addEventListener("click", (e) => {
  e.currentTarget.blur();
  if (state === "normal") maximize(); else restore();
});
taskChip.addEventListener("click", (e) => { e.currentTarget.blur(); showWindow(); });

window.addEventListener("resize", () => {
  if (state === "maximized" || state === "snapped") {
    win.classList.remove("animating", "animating-size");
    applyRect(zoneRect(snapZone));
  } else {
    bounds = clampBounds(bounds);
    applyRect(bounds);
  }
});

bounds = clampBounds(bounds);
applyRect(bounds);
updateMaxIcon();

/* ===================== CUSTOMIZATION ===================== */
const STORAGE_KEY = "calc-settings-v2";

const defaults = {
  colorNum: "#3b4252", colorOp: "#f59e0b", colorFunc: "#6b7280", colorEqual: "#10b981",
  colorText: "#f9fafb", colorBody: "#1f2937", colorDisplay: "#111827", colorBg: "#0f172a",
  dim: 50, image: ""
};

const colorVars = {
  colorNum: "--c-num", colorOp: "--c-op", colorFunc: "--c-func", colorEqual: "--c-equal",
  colorText: "--c-text", colorBody: "--c-body", colorDisplay: "--c-display", colorBg: "--c-bg"
};

let settings = loadSettings();

function loadSettings() {
  try { return { ...defaults, ...(JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}) }; }
  catch { return { ...defaults }; }
}

function saveSettings() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); }
  catch { alert("Image is too large to be saved. It will work until you refresh."); }
}

function applySettings() {
  const root = document.documentElement;
  for (const [id, cssVar] of Object.entries(colorVars)) {
    root.style.setProperty(cssVar, settings[id]);
    document.getElementById(id).value = settings[id];
  }
  root.style.setProperty("--dim", settings.dim / 100);
  document.getElementById("dimRange").value = settings.dim;
  document.getElementById("dimValue").textContent = settings.dim + "%";
  root.style.setProperty("--bg-image", settings.image ? 'url("' + settings.image + '")' : "none");
}

for (const id of Object.keys(colorVars)) {
  document.getElementById(id).addEventListener("input", (e) => {
    settings[id] = e.target.value; applySettings(); saveSettings();
  });
}

document.getElementById("dimRange").addEventListener("input", (e) => {
  settings.dim = Number(e.target.value); applySettings(); saveSettings();
});

document.getElementById("bgFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale; canvas.height = img.height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      settings.image = canvas.toDataURL("image/jpeg", 0.8);
      applySettings(); saveSettings();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

document.getElementById("removeImage").addEventListener("click", () => {
  settings.image = ""; document.getElementById("bgFile").value = "";
  applySettings(); saveSettings();
});

document.getElementById("resetAll").addEventListener("click", () => {
  settings = { ...defaults }; document.getElementById("bgFile").value = "";
  applySettings(); saveSettings();
});

document.getElementById("settingsToggle").addEventListener("click", () => {
  document.getElementById("settingsPanel").classList.toggle("open");
});

/* ===================== DRAWING ===================== */
const canvas = document.getElementById("drawCanvas");
const ctx = canvas.getContext("2d");
const drawToggle = document.getElementById("drawToggle");
const penBtn = document.getElementById("penTool");
const eraserBtn = document.getElementById("eraserTool");
const penColor = document.getElementById("penColor");
const penSize = document.getElementById("penSize");
const penSizeValue = document.getElementById("penSizeValue");

let strokes = [];          // every stroke is stored so undo / resize can redraw them
let currentStroke = null;
let tool = "pen";

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  redraw();
}

function applyStrokeStyle(s) {
  ctx.globalCompositeOperation = s.tool === "eraser" ? "destination-out" : "source-over";
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
}

function drawStroke(s) {
  const p = s.points;
  ctx.save();
  applyStrokeStyle(s);
  if (p.length === 1) {
    ctx.beginPath();
    ctx.arc(p[0].x, p[0].y, s.size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i].x + p[i + 1].x) / 2;
      const my = (p[i].y + p[i + 1].y) / 2;
      ctx.quadraticCurveTo(p[i].x, p[i].y, mx, my);   // smooth curve
    }
    const last = p[p.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
  ctx.restore();
}

function redraw() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  strokes.forEach(drawStroke);
}

canvas.addEventListener("pointerdown", (e) => {
  if (!document.body.classList.contains("drawing")) return;
  canvas.setPointerCapture(e.pointerId);
  currentStroke = {
    tool,
    color: penColor.value,
    size: Number(penSize.value) * (tool === "eraser" ? 3 : 1),
    points: [{ x: e.clientX, y: e.clientY }]
  };
  strokes.push(currentStroke);
  drawStroke(currentStroke);
});

canvas.addEventListener("pointermove", (e) => {
  if (!currentStroke) return;
  const pts = currentStroke.points;
  const prev = pts[pts.length - 1];
  const point = { x: e.clientX, y: e.clientY };
  pts.push(point);

  // draw only the new segment for speed
  ctx.save();
  applyStrokeStyle(currentStroke);
  ctx.beginPath();
  ctx.moveTo(prev.x, prev.y);
  ctx.lineTo(point.x, point.y);
  ctx.stroke();
  ctx.restore();
});

function endStroke() {
  if (!currentStroke) return;
  currentStroke = null;
  redraw();   // redraw with smoothed curves
}
canvas.addEventListener("pointerup", endStroke);
canvas.addEventListener("pointercancel", endStroke);

function setTool(t) {
  tool = t;
  penBtn.classList.toggle("active", t === "pen");
  eraserBtn.classList.toggle("active", t === "eraser");
}
penBtn.addEventListener("click", () => setTool("pen"));
eraserBtn.addEventListener("click", () => setTool("eraser"));

penSize.addEventListener("input", () => {
  penSizeValue.textContent = penSize.value + "px";
});

function undoDraw() {
  strokes.pop();
  redraw();
}
document.getElementById("undoDraw").addEventListener("click", undoDraw);

document.getElementById("clearDraw").addEventListener("click", () => {
  strokes = [];
  redraw();
});

document.getElementById("saveDraw").addEventListener("click", () => {
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = canvas.height;
  const octx = out.getContext("2d");
  octx.fillStyle = settings.colorBg;
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(canvas, 0, 0);
  const a = document.createElement("a");
  a.download = "drawing.png";
  a.href = out.toDataURL("image/png");
  a.click();
});

drawToggle.addEventListener("click", () => {
  const on = document.body.classList.toggle("drawing");
  drawToggle.classList.toggle("active", on);
  drawToggle.dataset.tip = on ? "Exit draw mode" : "Draw";
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" &&
      document.body.classList.contains("drawing")) {
    e.preventDefault();
    undoDraw();
  }
});

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

/* ===================== GUIDE BUBBLES ===================== */
// Each bubble shows until you click its button once (remembered afterwards).
function setupGuide(tipId, btnId, key) {
  const tip = document.getElementById(tipId);
  try { if (localStorage.getItem(key)) tip.classList.add("hidden"); } catch {}
  document.getElementById(btnId).addEventListener("click", () => {
    tip.classList.add("hidden");
    try { localStorage.setItem(key, "1"); } catch {}
  });
}
setupGuide("guideDraw", "drawToggle", "calc-guide-draw");
setupGuide("guideSet", "settingsToggle", "calc-guide-set");

applySettings();
updateDisplay();
