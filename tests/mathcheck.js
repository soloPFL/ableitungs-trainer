// Unabhängige Kontrolle der Mathematik: node tests/mathcheck.js [Anzahl pro Aufgabentyp]
// Unabhängige Prüfung: Funktion aus der angezeigten Aufgabe lesen und numerisch ableiten
const P = require('../js/parser.js');
const TB = require('../js/tasks.js');
const N = +process.argv[2] || 200;
const issues = {};
const add = (id, msg) => { (issues[id] = issues[id] || []).push(msg); };
const pts = (d) => { const r = []; for (let i = 0; i < 25; i++) r.push(d[0] + (d[1] - d[0]) * ((i * 0.618034 + 0.3) % 1)); return r; };
const D1 = (f, x, h = 1e-4) => (f(x + h) - f(x - h)) / (2 * h);
const D2 = (f, x, h = 1e-3) => (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
const D3 = (f, x, h = 1e-2) => (f(x + 2*h) - 2*f(x + h) + 2*f(x - h) - f(x - 2*h)) / (2*h*h*h);
const close = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
// Teil "name(var) = term" aus display holen
function grab(display, name, v) {
  const plain = display.replace(/\\begin\{gathered\}|\\end\{gathered\}/g, '');
  for (const part of plain.split(/\\\\|, \\qquad/)) {
    const m = part.match(new RegExp('^\\s*' + name + '\\(' + v + '\\)\\s*=\\s*(.*)$'));
    if (m) { const ast = P.parse(m[1], v); return (x) => P.evaluate(ast, x); }
  }
  return null;
}
const num = (s) => { const m = String(s).match(/=\s*(-?[\d.]+)/); return m ? +m[1] : NaN; };
let count = 0;
for (const g of TB.GENERATORS) {
  for (let i = 0; i < N; i++) {
    const t = TB.make(g); count++;
    const v = t.variable;
    const ans = t.answer.kind === 'expr' ? (() => { const a = P.parse(t.answer.expr, v); return (x) => P.evaluate(a, x); })() : null;
    const tag = `${t.display} | erwartet ${t.answer.expr || t.answer.values}`;
    try {
      switch (g.topic) {
        default: {
          // Ableitungsaufgaben: f, K, x(p) ...
          const name = (t.display.match(/^\s*(?:\\begin\{gathered\})?([A-Za-z]+)\(/) || [])[1];
          if (['bogenelastizitaet','punktelastizitaet','grenzerloes','grenzgewinn','gewinnmax','cournot','betriebsoptimum','betriebsminimum','stueckkosten','grenzkosten_stelle','steigung','tangente','extrem','wende'].includes(g.id)) break;
          const f = grab(t.display, name, v);
          if (!f) { add(g.id, 'Funktion nicht lesbar: ' + t.display); break; }
          const order = /f'''/.test(t.answerTex) ? 3 : /f''/.test(t.answerTex) ? 2 : 1;
          const Dk = order === 1 ? D1 : order === 2 ? D2 : D3;
          let n = 0;
          for (const x of pts(t.answer.domain)) {
            const a = ans(x), d = Dk(f, x);
            if (!isFinite(a) || !isFinite(d) || Math.abs(a) > 1e6) continue;
            n++;
            if (Math.abs(a) > 1000) continue; if (!close(a, d, order === 1 ? 1e-4 : order === 2 ? 1e-2 : 5e-2)) { add(g.id, `x=${x.toFixed(3)}: Antwort ${a} vs numerisch ${d} | ${tag}`); break; }
          }
          if (n < 3) add(g.id, 'zu wenige Prüfpunkte: ' + tag);
        }
      }
      // Spezielle Prüfungen
      const prompt = t.prompt;
      if (g.id === 'steigung') {
        const f = grab(t.display, 'f', 'x'); const x0 = +prompt.match(/x_0 = (-?\d+)/)[1];
        if (!close(t.answer.values[0], D1(f, x0), 1e-5)) add(g.id, tag);
      }
      if (g.id === 'tangente') {
        const f = grab(t.display, 'f', 'x'); const x0 = +prompt.match(/x_0 = (-?\d+)/)[1];
        if (!close(ans(x0), f(x0), 1e-6) || !close(D1(ans, x0), D1(f, x0), 1e-5)) add(g.id, tag);
      }
      if (g.id === 'extrem') {
        const f = grab(t.display, 'f', 'x');
        for (const x of t.answer.values) { if (Math.abs(D1(f, x)) > 1e-5 || Math.abs(D2(f, x)) < 1e-3) add(g.id, 'kein Extremum bei ' + x + ' ' + tag); }
        // Art (Hoch/Tief) prüfen
        for (const x of t.answer.values) {
          const kind = D2(f, x) > 0 ? 'Tiefpunkt' : 'Hochpunkt';
          const seg = t.answerTex.includes('x_1') ? t.answerTex.split('x_2')[t.answer.values.indexOf(x)] : t.answerTex;
          if (!seg.includes(kind)) add(g.id, `Art falsch bei x=${x}: ${t.answerTex}`);
        }
        // keine weiteren Extremstellen (Nullstellen von f' im Bereich [-20,20])
        let roots = 0, prev = D1(f, -20);
        for (let x = -20 + 0.01; x <= 20; x += 0.01) { const c = D1(f, x); if (Math.abs(c) < 1e-9) continue; if (prev * c < 0) roots++; prev = c; }
        if (roots !== t.answer.values.length) add(g.id, `Anzahl Extremstellen ${roots} vs ${t.answer.values.length}: ${tag}`);
      }
      if (g.id === 'wende') {
        const f = grab(t.display, 'f', 'x'); const x = t.answer.values[0];
        if (Math.abs(D2(f, x)) > 1e-2 || D2(f, x - 0.5) * D2(f, x + 0.5) >= 0) add(g.id, tag);
      }
      if (g.id === 'grenzkosten_stelle') {
        const K = grab(t.display, 'K', 'x'); const x0 = +prompt.match(/x = (\d+)/)[1];
        if (!close(t.answer.values[0], D1(K, x0), 1e-5)) add(g.id, tag);
      }
      if (g.id === 'grenzerloes' || g.id === 'grenzgewinn') {
        const p = grab(t.display, 'p', 'x'); const K = grab(t.display, 'K', 'x');
        const G = (x) => p(x) * x - (K ? K(x) : 0);
        for (const x of pts([0.5, 30])) if (!close(ans(x), D1(G, x), 1e-4)) { add(g.id, tag); break; }
      }
      if (g.id === 'stueckkosten') {
        const K = grab(t.display, 'K', 'x'); const k = (x) => K(x) / x;
        for (const x of pts([0.5, 30])) if (!close(ans(x), D1(k, x), 1e-4)) { add(g.id, tag); break; }
      }
      if (g.id === 'gewinnmax') {
        const G = grab(t.display, 'G', 'x'); const x = t.answer.values[0];
        if (Math.abs(D1(G, x)) > 1e-4 || D2(G, x) >= 0) add(g.id, tag);
        if (!close(G(x), num(t.answerTex.split('G(')[1]), 1e-6)) add(g.id, 'Gmax falsch ' + t.answerTex);
      }
      if (g.id === 'cournot') {
        const p = grab(t.display, 'p', 'x'); const K = grab(t.display, 'K', 'x'); const G = (x) => p(x) * x - K(x);
        let best = 0; for (let x = 0; x <= 500; x += 0.01) if (G(x) > G(best)) best = x;
        const xc = Math.round(best * 100) / 100;
        const want = /Preis/.test(prompt) ? p(xc) : xc;
        if (!close(t.answer.values[0], want, 1e-3)) add(g.id, `brute force ${want}: ${tag}`);
      }
      if (g.id === 'betriebsoptimum' || g.id === 'betriebsminimum') {
        const K = grab(t.display, 'K', 'x'); const Kf = K(0);
        const k = g.id === 'betriebsoptimum' ? (x) => K(x) / x : (x) => (K(x) - Kf) / x;
        let best = 0.01; for (let x = 0.01; x <= 200; x += 0.001) if (k(x) < k(best)) best = x;
        const want = /Preisuntergrenze/.test(prompt) ? k(best) : best;
        if (!close(t.answer.values[0], want, 1e-3)) add(g.id, `brute force ${want}: ${tag}`);
        if (k(best) <= 0) add(g.id, 'Stückkosten nicht positiv: ' + tag);
      }
      if (g.id === 'punktelastizitaet') {
        const x = grab(t.display, 'x', 'p'); const p0 = +t.display.match(/p_0 = (\d+)/)[1];
        const eps = D1(x, p0) * p0 / x(p0);
        if (Math.abs(eps - t.answer.values[0]) > 1e-4) add(g.id, `eps ${eps}: ${tag}`);
        if (x(p0) <= 0) add(g.id, 'Nachfrage <= 0: ' + tag);
      }
      if (g.id === 'bogenelastizitaet') {
        const rows = [...t.display.matchAll(/text\{(?:vorher|nachher)\} & (\d+) & (\d+)/g)].map(m => [+m[1], +m[2]]);
        const [[p1, x1], [p2, x2]] = rows;
        const eps = ((x2 - x1) / ((x1 + x2) / 2)) / ((p2 - p1) / ((p1 + p2) / 2));
        if (Math.abs(eps - t.answer.values[0]) > 1e-9) add(g.id, `eps ${eps}: ${tag}`);
        if (eps > 0) add(g.id, 'positive Elastizität (Daten unplausibel): ' + tag);
      }
    } catch (e) { add(g.id, 'Fehler: ' + e.message + ' | ' + tag); }
  }
}
console.log('geprüfte Aufgaben:', count);
for (const [id, list] of Object.entries(issues)) { console.log(`\n### ${id}: ${list.length}`); for (const l of [...new Set(list)].slice(0, 4)) console.log('  ', l); }
if (!Object.keys(issues).length) console.log('keine Abweichungen');
process.exit(Object.keys(issues).length ? 1 : 0);
