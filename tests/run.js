// Tests: node tests/run.js
const P = require('../js/parser.js');
const TB = require('../js/tasks.js');
let fail = 0;
const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } };

// Parser: gleichwertige Schreibweisen
const eq = [
  ['2x', '2*x^1'], ['-1/x^2', '-\\frac{1}{x^2}'], ['1/(2sqrt(x))', '\\frac{1}{2\\sqrt{x}}'], ['5+6x', '6x+5'],
  ["K'(x)=12", '12'], ["f'(x) = 6x²", '6*x^2'], ['2x·e^(x²)', '2x e^{x^2}'], ['-3sin(3x)', '-3*sin(3*x)'],
  ['e^x(x^2+2x)', '2x e^x + x^2 e^x'], ['sinx', 'sin(x)'], ['ln x', 'ln(x)'], ['x^-2', '1/x^2'], ['2,5x', '5x/2'],
  ['0.5x^(-1/2)', '1/(2√x)'], ['3cos(3x)', 'cos(3x)*3'], ['(x+1)(x-1)', 'x^2-1'], ['e^{2x}', 'exp(2x)'], ['x/2', '0.5x']
];
for (const [a, b] of eq) {
  try { ok(P.equivalent(P.parse(a), P.parse(b), [0.3, 4]), `${a} ≡ ${b}`); } catch (e) { ok(false, `${a}: ${e.message}`); }
}
const neq = [['2x', '2x^2'], ['cos(x)', '-cos(x)'], ['e^2x', 'e^(2x)'], ['1/x', 'ln(x)']];
for (const [a, b] of neq) ok(!P.equivalent(P.parse(a), P.parse(b), [0.3, 4]), `${a} ≢ ${b}`);
for (const bad of ['2x+(', '2y', ')', '3**', '']) { let threw = false; try { P.parse(bad); } catch (e) { threw = true; } ok(threw, 'Fehler erwartet: ' + bad); }

// Alle Generatoren: Antwort auswertbar, typische Fehler unterscheiden sich von der Lösung
for (const g of TB.GENERATORS) {
  for (let i = 0; i < 300; i++) {
    const t = TB.make(g);
    const where = `${g.id}#${i} ${t.display}`;
    ok(t.display && t.prompt && t.answerTex && t.steps.length && t.tips.length, 'Felder fehlen: ' + where);
    ok(!/[\f\v\b]/.test(JSON.stringify(t)), 'Steuerzeichen in ' + where);
    ok(!/NaN|undefined|Infinity/.test(t.display + t.answerTex + t.steps.join('') + t.tips.join('')), 'NaN/undefined in ' + where + ' | ' + t.answerTex);
    if (t.answer.kind === 'expr') {
      let ast;
      try { ast = P.parse(t.answer.expr, t.variable); } catch (e) { ok(false, `parse ${where}: ${t.answer.expr} ${e.message}`); continue; }
      ok(P.equivalent(ast, ast, t.answer.domain), 'zu wenige gültige Stellen: ' + where + ' ' + t.answer.expr);
      // Musterlösung (LaTeX) muss selbst als korrekt erkannt werden
      try {
        const texAst = P.parse(t.answerTex.replace(/\\,/g, ''), t.variable);
        ok(P.equivalent(texAst, ast, t.answer.domain), `answerTex ≠ expr: ${where} | ${t.answerTex} | ${t.answer.expr}`);
      } catch (e) { ok(false, `answerTex nicht parsebar ${where}: ${t.answerTex} (${e.message})`); }
      for (const mk of t.mistakes) {
        if (mk.expr) {
          try { ok(!P.equivalent(P.parse(mk.expr, t.variable), ast, t.answer.domain), `Fehler = Lösung: ${where} ${mk.expr}`); } catch (e) { ok(false, `mistake parse ${where} ${mk.expr}`); }
        }
      }
    } else {
      ok(t.answer.values.every(v => isFinite(v)), 'Zahl ungültig ' + where);
      for (const mk of t.mistakes) if ('value' in mk) ok(!t.answer.values.some(v => Math.abs(v - mk.value) <= t.answer.tol), `Fehlerwert = Lösung ${where}`);
    }
  }
}
console.log(fail ? `${fail} Fehler` : 'Alle Tests bestanden');
process.exit(fail ? 1 : 0);
