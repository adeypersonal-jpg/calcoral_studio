/* ===================== MATH ENGINE =====================
   Parser, evaluator, symbolic derivative, numeric integral and limit.
   No eval() – expressions are parsed into a tree first.                */
(function () {
  const KNOWN = ["asin", "acos", "atan", "sqrt", "sin", "cos", "tan", "log", "exp", "abs", "inf", "ln", "pi", "e", "x"];
  const FN1 = new Set(["sin", "cos", "tan", "asin", "acos", "atan", "log", "ln", "sqrt", "abs", "exp"]);

  /* ---------- tokenizer ---------- */
  function tokenize(src) {
    const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-")
      .replace(/π/g, "pi").replace(/√/g, "sqrt").replace(/∞/g, "inf").replace(/\s+/g, "");
    const t = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/[0-9.]/.test(c)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        const num = s.slice(i, j);
        if (num === "." || num.split(".").length > 2) throw new Error("Bad number");
        t.push({ k: "num", v: parseFloat(num) });
        i = j;
      } else if (/[a-z]/.test(c)) {
        let j = i;
        while (j < s.length && /[a-z]/.test(s[j])) j++;
        const run = s.slice(i, j);
        let p = 0;
        while (p < run.length) {
          const m = KNOWN.find(k => run.startsWith(k, p));
          if (!m) throw new Error("Unknown '" + run.slice(p) + "'");
          t.push({ k: "id", v: m });
          p += m.length;
        }
        i = j;
      } else if ("+-*/^()!%".includes(c)) {
        t.push({ k: "op", v: c });
        i++;
      } else {
        throw new Error("Unexpected '" + c + "'");
      }
    }
    // auto-close missing brackets: sin(30  ->  sin(30)
    let open = 0;
    t.forEach(k => { if (k.k === "op") { if (k.v === "(") open++; if (k.v === ")") open--; } });
    for (; open > 0; open--) t.push({ k: "op", v: ")" });
    return t;
  }

  /* ---------- parser (recursive descent, implicit multiplication) ---------- */
  function parse(src) {
    const t = tokenize(src);
    let p = 0;
    const peek = () => t[p];
    const isOp = v => peek() && peek().k === "op" && peek().v === v;
    const startsPrimary = () => { const k = peek(); return k && (k.k === "num" || k.k === "id" || (k.k === "op" && k.v === "(")); };

    function expr() {
      let n = term();
      while (isOp("+") || isOp("-")) { const op = t[p++].v; n = { t: "bin", op, a: n, b: term() }; }
      return n;
    }
    function term() {
      let n = unary();
      for (;;) {
        if (isOp("*") || isOp("/")) { const op = t[p++].v; n = { t: "bin", op, a: n, b: unary() }; }
        else if (startsPrimary()) n = { t: "bin", op: "*", a: n, b: unary() };
        else break;
      }
      return n;
    }
    function unary() {
      if (isOp("-")) { p++; return { t: "neg", a: unary() }; }
      if (isOp("+")) { p++; return unary(); }
      return power();
    }
    function power() {
      const b = postfix();
      if (isOp("^")) { p++; return { t: "bin", op: "^", a: b, b: unary() }; }
      return b;
    }
    function postfix() {
      let n = primary();
      while (isOp("!") || isOp("%")) {
        const o = t[p++].v;
        n = o === "!" ? { t: "fn", name: "fact", a: n } : { t: "bin", op: "/", a: n, b: { t: "num", v: 100 } };
      }
      return n;
    }
    function primary() {
      const k = t[p++];
      if (!k) throw new Error("Incomplete expression");
      if (k.k === "num") return { t: "num", v: k.v };
      if (k.k === "op" && k.v === "(") {
        const n = expr();
        if (!isOp(")")) throw new Error("Missing )");
        p++;
        return n;
      }
      if (k.k === "id") {
        if (k.v === "x") return { t: "var" };
        if (k.v === "pi") return { t: "num", v: Math.PI, label: "π" };
        if (k.v === "e") return { t: "num", v: Math.E, label: "e" };
        if (k.v === "inf") return { t: "num", v: Infinity, label: "∞" };
        if (FN1.has(k.v)) {
          if (!isOp("(")) throw new Error(k.v + " needs ( )");
          p++;
          const a = expr();
          if (!isOp(")")) throw new Error("Missing )");
          p++;
          return { t: "fn", name: k.v, a };
        }
      }
      throw new Error("Unexpected '" + k.v + "'");
    }

    if (!t.length) throw new Error("Empty expression");
    const n = expr();
    if (p < t.length) throw new Error("Unexpected '" + t[p].v + "'");
    return n;
  }

  /* ---------- evaluator ---------- */
  function fact(v) {
    if (!Number.isInteger(v) || v < 0 || v > 170) return NaN;
    let r = 1;
    for (let i = 2; i <= v; i++) r *= i;
    return r;
  }
  function applyFn(name, v, o) {
    const k = o.angle === "DEG" ? Math.PI / 180 : o.angle === "GRAD" ? Math.PI / 200 : 1;
    switch (name) {
      case "sin": return Math.sin(v * k);
      case "cos": return Math.cos(v * k);
      case "tan": return Math.tan(v * k);
      case "asin": return Math.asin(v) / k;
      case "acos": return Math.acos(v) / k;
      case "atan": return Math.atan(v) / k;
      case "log": return Math.log10(v);
      case "ln": return Math.log(v);
      case "sqrt": return Math.sqrt(v);
      case "abs": return Math.abs(v);
      case "exp": return Math.exp(v);
      case "fact": return fact(v);
    }
    return NaN;
  }
  function ev(n, x, o) {
    switch (n.t) {
      case "num": return n.v;
      case "var": return x;
      case "neg": return -ev(n.a, x, o);
      case "fn": return applyFn(n.name, ev(n.a, x, o), o);
      case "bin": {
        const a = ev(n.a, x, o), b = ev(n.b, x, o);
        switch (n.op) {
          case "+": return a + b;
          case "-": return a - b;
          case "*": return a * b;
          case "/": return a / b;
          case "^": return Math.pow(a, b);
        }
      }
    }
    return NaN;
  }
  const evaluate = (ast, x, o) => ev(ast, x, o || { angle: "RAD" });
  const hasVar = n => n.t === "var" || (n.a && hasVar(n.a)) || (n.b && hasVar(n.b)) || false;

  /* ---------- tree builders that simplify as they go ---------- */
  const N = v => ({ t: "num", v });
  const isNum = (n, v) => n.t === "num" && (v === undefined || n.v === v);
  const plain = n => n.t === "num" && !n.label;
  const fn = (name, a) => (name === "ln" && a.t === "num" && a.label === "e" ? N(1) : { t: "fn", name, a });
  function neg(a) { if (plain(a)) return N(-a.v); if (a.t === "neg") return a.a; return { t: "neg", a }; }
  function add(a, b) {
    if (isNum(a, 0)) return b;
    if (isNum(b, 0)) return a;
    if (plain(a) && plain(b)) return N(a.v + b.v);
    if (b.t === "neg") return sub(a, b.a);
    return { t: "bin", op: "+", a, b };
  }
  function sub(a, b) {
    if (isNum(b, 0)) return a;
    if (isNum(a, 0)) return neg(b);
    if (plain(a) && plain(b)) return N(a.v - b.v);
    if (b.t === "neg") return add(a, b.a);
    return { t: "bin", op: "-", a, b };
  }
  function mul(a, b) {
    if (isNum(a, 0) || isNum(b, 0)) return N(0);
    if (isNum(a, 1)) return b;
    if (isNum(b, 1)) return a;
    if (plain(a) && plain(b)) return N(a.v * b.v);
    if (isNum(a, -1)) return neg(b);
    if (isNum(b, -1)) return neg(a);
    if (a.t === "neg") return neg(mul(a.a, b));
    if (b.t === "neg") return neg(mul(a, b.a));
    if (isNum(b) && !isNum(a)) return mul(b, a);
    if (plain(a) && b.t === "bin" && b.op === "*" && plain(b.a)) return mul(N(a.v * b.a.v), b.b);
    return { t: "bin", op: "*", a, b };
  }
  function div(a, b) {
    if (isNum(a, 0)) return N(0);
    if (isNum(b, 1)) return a;
    if (plain(a) && plain(b) && b.v !== 0) return N(a.v / b.v);
    if (a.t === "neg") return neg(div(a.a, b));
    return { t: "bin", op: "/", a, b };
  }
  function pow(a, b) {
    if (isNum(b, 0)) return N(1);
    if (isNum(b, 1)) return a;
    if (plain(a) && plain(b)) return N(Math.pow(a.v, b.v));
    return { t: "bin", op: "^", a, b };
  }

  /* ---------- symbolic derivative ---------- */
  function diff(n) {
    switch (n.t) {
      case "num": return N(0);
      case "var": return N(1);
      case "neg": return neg(diff(n.a));
      case "bin": {
        const { op, a, b } = n, da = diff(a), db = diff(b);
        if (op === "+") return add(da, db);
        if (op === "-") return sub(da, db);
        if (op === "*") return add(mul(da, b), mul(a, db));
        if (op === "/") return div(sub(mul(da, b), mul(a, db)), pow(b, N(2)));
        if (!hasVar(b)) return mul(mul(b, pow(a, sub(b, N(1)))), da);
        if (!hasVar(a)) return mul(mul(n, fn("ln", a)), db);
        return mul(n, add(mul(db, fn("ln", a)), div(mul(b, da), a)));
      }
      case "fn": {
        const a = n.a, da = diff(a);
        let outer;
        switch (n.name) {
          case "sin": outer = fn("cos", a); break;
          case "cos": outer = neg(fn("sin", a)); break;
          case "tan": outer = div(N(1), pow(fn("cos", a), N(2))); break;
          case "asin": outer = div(N(1), fn("sqrt", sub(N(1), pow(a, N(2))))); break;
          case "acos": outer = neg(div(N(1), fn("sqrt", sub(N(1), pow(a, N(2)))))); break;
          case "atan": outer = div(N(1), add(N(1), pow(a, N(2)))); break;
          case "ln": outer = div(N(1), a); break;
          case "log": outer = div(N(1), mul(a, fn("ln", N(10)))); break;
          case "sqrt": outer = div(N(1), mul(N(2), fn("sqrt", a))); break;
          case "exp": outer = n; break;
          case "abs": outer = div(a, fn("abs", a)); break;
          default: throw new Error("Can't differentiate " + n.name);
        }
        return mul(outer, da);
      }
    }
    return N(0);
  }

  /* ---------- tree -> text ---------- */
  const precOf = n =>
    n.t === "bin" ? (n.op === "+" || n.op === "-" ? 1 : n.op === "^" ? 4 : 2)
      : n.t === "neg" ? 3
        : n.t === "num" && n.v < 0 && !n.label ? 3 : 9;

  function str(n, min = 0) {
    let s;
    switch (n.t) {
      case "num": s = n.label || String(Number(n.v.toFixed(10))); break;
      case "var": s = "x"; break;
      case "neg": s = "-" + str(n.a, 2); break;
      case "fn":
        s = n.name === "fact" ? str(n.a, 9) + "!"
          : n.name === "sqrt" ? "√(" + str(n.a) + ")"
            : n.name === "exp" ? (n.a.t === "var" ? "e^x" : "e^(" + str(n.a) + ")")
              : n.name + "(" + str(n.a) + ")";
        break;
      case "bin": {
        const { op, a, b } = n;
        if (op === "+") s = str(a, 1) + " + " + str(b, 1);
        else if (op === "-") s = str(a, 1) + " - " + str(b, 2);
        else if (op === "*") {
          const r = str(b, 2);
          s = isNum(a) && !isNum(b) ? str(a, 9) + (/^[a-zA-Zπ√(]/.test(r) ? "" : "·") + r : str(a, 2) + "·" + r;
        }
        else if (op === "/") s = str(a, 2) + "/" + str(b, 3);
        else s = str(a, 5) + "^" + str(b, 4);
      }
    }
    return precOf(n) < min ? "(" + s + ")" : s;
  }

  /* ---------- numbers ---------- */
  function fmt(n, d = 12) {
    if (n === Infinity) return "∞";
    if (n === -Infinity) return "-∞";
    if (Number.isNaN(n)) return "Undefined";
    if (Math.abs(n) < 1e-13) return "0";
    let s = String(Number(n.toPrecision(d)));
    if (s.includes("e")) { const [m, e] = s.split("e"); s = m + "×10^" + e.replace("+", ""); }
    return s;
  }

  /* adaptive Simpson integration */
  function integrate(ast, a, b, o) {
    if (a === b) return 0;
    const f = x => ev(ast, x, o);
    const simpson = (fa, fm, fb, l, r) => (r - l) / 6 * (fa + 4 * fm + fb);
    function rec(l, r, fl, fm, fr, whole, eps, depth) {
      const m = (l + r) / 2, flm = f((l + m) / 2), frm = f((m + r) / 2);
      const left = simpson(fl, flm, fm, l, m), right = simpson(fm, frm, fr, m, r);
      if (depth <= 0 || Math.abs(left + right - whole) <= 15 * eps) return left + right + (left + right - whole) / 15;
      return rec(l, m, fl, flm, fm, left, eps / 2, depth - 1) + rec(m, r, fm, frm, fr, right, eps / 2, depth - 1);
    }
    const fa = f(a), fb = f(b), fm = f((a + b) / 2);
    const r = rec(a, b, fa, fm, fb, simpson(fa, fm, fb, a, b), 1e-10, 18);
    if (!Number.isFinite(r)) throw new Error("Integral is undefined or diverges here");
    return r;
  }

  /* numeric limit from both sides */
  function limit(ast, pt, o) {
    const f = x => ev(ast, x, o);
    const close = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
    const snap = x => (Math.abs(x) < 1e-5 ? 0 : x);   // tiny numeric leftovers count as 0
    if (!Number.isFinite(pt)) {
      const s = pt > 0 ? 1 : -1, v = [1e4, 1e6, 1e8].map(h => f(s * h));
      if (v.every(Number.isFinite)) {
        if (close(v[1], v[2], 1e-5) && close(v[0], v[1], 1e-2)) return { value: snap(v[2]) };
        if (Math.abs(v[2]) > 1e6 && Math.abs(v[2]) > Math.abs(v[1])) return { value: v[2] > 0 ? Infinity : -Infinity };
      }
      return { dne: true, note: "Does not settle on a value" };
    }
    const hs = [1e-3, 1e-5, 1e-7];
    const L = hs.map(h => f(pt - h)), R = hs.map(h => f(pt + h));
    const l = L[2], r = R[2];
    if (Math.abs(l) > 1e5 && Math.abs(r) > 1e5) {
      if (Math.sign(l) === Math.sign(r)) return { value: l > 0 ? Infinity : -Infinity };
      return { dne: true, note: "Left → " + (l > 0 ? "∞" : "-∞") + ", right → " + (r > 0 ? "∞" : "-∞") };
    }
    if ([...L, ...R].every(Number.isFinite)) {
      if (close(L[1], L[2], 1e-4) && close(R[1], R[2], 1e-4) && close(l, r, 1e-4)) return { value: snap((l + r) / 2) };
      return { dne: true, note: "Left → " + fmt(l, 6) + ", right → " + fmt(r, 6) };
    }
    return { dne: true, note: "Function is undefined near this point" };
  }

  const E = { parse, evaluate, hasVar, diff, str, fmt, integrate, limit };
  if (typeof module !== "undefined" && module.exports) module.exports = E;
  else window.CalcEngine = E;
})();
