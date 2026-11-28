/*
 * Aufgaben-Generatoren für den Ableitungs-Trainer.
 *
 * Jede Aufgabe hat:
 *   prompt      – Arbeitsauftrag (HTML, Formeln in \( \))
 *   display     – die Funktion / Angabe als LaTeX (Blocksatz)
 *   variable    – Variable der Eingabe ('x' oder 'p')
 *   answer      – { kind: 'expr', expr, domain } oder { kind: 'num', values: [..], tol }
 *   answerTex   – Musterlösung als LaTeX
 *   tips        – Stufentipps (vom allgemeinen Hinweis bis zum ersten Rechenschritt)
 *   steps       – vollständiger Lösungsweg
 *   mistakes    – typische Fehler, die erkannt und erklärt werden
 */
(function (root) {
    'use strict';

    const T = String.raw;
    const m = (tex) => '\\(' + tex + '\\)';
    const D = (tex) => '\\[' + tex + '\\]';

    // ---------- Zufall ----------
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const sign = () => (Math.random() < 0.5 ? -1 : 1);
    const rndNZ = (a, b) => { let v; do { v = rnd(a, b); } while (v === 0); return v; };

    // ---------- Formatierung ----------
    function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a || 1; }

    function fmt(v) {
        if (Number.isInteger(v)) return String(v);
        const r = Math.round(v * 1e4) / 1e4;
        return String(r).replace('.', '{,}');
    }

    function fmtPlain(v, digits) {
        const r = digits === undefined ? Math.round(v * 1e4) / 1e4 : v.toFixed(digits);
        return String(r).replace('.', ',');
    }

    // Bruch p/q als LaTeX (gekürzt)
    function fracTex(p, q) {
        if (q < 0) { p = -p; q = -q; }
        const g = gcd(p, q);
        p /= g; q /= g;
        if (q === 1) return String(p);
        return (p < 0 ? '-' : '') + T`\frac{${Math.abs(p)}}{${q}}`;
    }

    // Klammern um Ausdrücke mit + / -
    const par = (tex) => (/^\s*-/.test(tex) || /[+\-]/.test(tex.replace(/\{[^{}]*\}/g, '')) ? T`\left(${tex}\right)` : tex);
    const mono = (c, n, v) => polyTex([[c, n]], v); // c·x^n schön formatiert

    // Polynom: Liste von [Koeffizient, Exponent]
    function polyTex(terms, v) {
        v = v || 'x';
        let out = '';
        const sorted = terms.filter(t => t[0] !== 0).sort((a, b) => b[1] - a[1]);
        for (const [c, n] of sorted) {
            const abs = Math.abs(c);
            let body;
            if (n === 0) body = fmt(abs);
            else body = (abs === 1 ? '' : fmt(abs)) + (n === 1 ? v : `${v}^{${n}}`);
            if (out === '') out = (c < 0 ? '-' : '') + body;
            else out += (c < 0 ? ' - ' : ' + ') + body;
        }
        return out || '0';
    }

    function polyExpr(terms, v) {
        v = v || 'x';
        const parts = terms.filter(t => t[0] !== 0).map(([c, n]) => `(${c})*${v}^(${n})`);
        return parts.length ? parts.join('+') : '0';
    }

    const polyDeriv = (terms) => terms.filter(t => t[1] !== 0).map(([c, n]) => [c * n, n - 1]);
    const polyEval = (terms, x) => terms.reduce((s, [c, n]) => s + c * Math.pow(x, n), 0);

    // ---------- Themen & Stufen ----------
    const TOPICS = {
        potenz: 'Potenz- & Faktorregel',
        summe: 'Summenregel & Polynome',
        expln: 'e-Funktion & Logarithmus',
        trig: 'Sinus & Kosinus',
        produkt: 'Produktregel',
        quotient: 'Quotientenregel',
        kette: 'Kettenregel',
        hoeher: 'Höhere Ableitungen',
        kurve: 'Kurvendiskussion',
        bwl_grenz: 'BWL: Grenzfunktionen',
        bwl_opt: 'BWL: Optimierung',
        bwl_elast: 'BWL: Elastizitäten'
    };

    const LEVELS = {
        easy: { name: 'Einfach', topics: ['potenz', 'summe'] },
        medium: { name: 'Mittel', topics: ['summe', 'expln', 'trig', 'hoeher', 'potenz'] },
        hard: { name: 'Schwer', topics: ['produkt', 'quotient', 'kette'] },
        kurve: { name: 'Kurvendiskussion', topics: ['kurve'] },
        bwl: { name: 'BWL Bachelor', topics: ['bwl_grenz', 'bwl_opt', 'bwl_elast'] }
    };

    const POS = [0.2, 4]; // Testbereich für ln, Wurzel, 1/x

    // ---------- Generatoren ----------
    const G = [];
    function gen(id, topic, levels, make) { G.push({ id, topic, levels, make }); }

    const derivPrompt = (name, v) => `Bilde die erste Ableitung ${m(`${name}'(${v || 'x'})`)}.`;

    // ===== Potenzregel =====
    gen('potenz', 'potenz', ['easy'], () => {
        const n = rnd(2, 9);
        return {
            display: T`f(x) = x^{${n}}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `${n}*x^${n - 1}` },
            answerTex: T`f'(x) = ${polyTex([[n, n - 1]])}`,
            tips: [
                `Potenzregel: ${m(T`\left(x^n\right)' = n\cdot x^{n-1}`)}`,
                `Der Exponent ${m(n)} wandert als Faktor nach vorne, der neue Exponent ist ${m(n - 1)}.`
            ],
            steps: [
                `Potenzregel: ${m(T`\left(x^n\right)' = n\cdot x^{n-1}`)} mit ${m('n=' + n)}`,
                D(T`f'(x) = ${n}\cdot x^{${n}-1} = ${polyTex([[n, n - 1]])}`)
            ],
            mistakes: [
                { expr: `${n}*x^${n}`, msg: 'Der Exponent muss um 1 kleiner werden.' },
                { expr: `x^${n - 1}`, msg: `Der alte Exponent ${n} gehört als Faktor nach vorne.` }
            ]
        };
    });

    gen('faktor', 'potenz', ['easy'], () => {
        const c = rndNZ(-9, 9) || 2;
        const n = rnd(2, 6);
        const f = [[c, n]];
        const d = polyDeriv(f);
        return {
            display: T`f(x) = ${polyTex(f)}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: polyExpr(d) },
            answerTex: T`f'(x) = ${polyTex(d)}`,
            tips: [
                'Faktorregel: Ein konstanter Faktor bleibt beim Ableiten einfach stehen.',
                `Rechne ${m(T`${c}\cdot ${n}`)} und verringere den Exponenten um 1.`
            ],
            steps: [
                `Faktorregel: ${m(T`(c\cdot g(x))' = c\cdot g'(x)`)}`,
                `Potenzregel für ${m(`x^{${n}}`)}: ${m(mono(n, n - 1))}`,
                D(T`f'(x) = ${c}\cdot ${mono(n, n - 1)} = ${polyTex(d)}`)
            ],
            mistakes: [
                { expr: `${c}*x^${n - 1}`, msg: `Der Exponent ${n} muss mit dem Faktor ${c} multipliziert werden.` },
                { expr: `${c * n}*x^${n}`, msg: 'Der Exponent muss um 1 kleiner werden.' }
            ]
        };
    });

    gen('linear', 'potenz', ['easy'], () => {
        const a = rndNZ(-12, 12);
        const b = rnd(-15, 15);
        const f = [[a, 1], [b, 0]];
        return {
            display: T`f(x) = ${polyTex(f)}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: String(a) },
            answerTex: T`f'(x) = ${a}`,
            tips: [
                'Bei einer Geraden ist die Ableitung überall gleich: die Steigung.',
                `${m(T`${polyTex([[a, 1]])} = ${a}\cdot x^{1}`)}, und ein konstanter Summand fällt weg.`
            ],
            steps: [
                `${m(polyTex([[a, 1]]))} abgeleitet ergibt ${m(a)} (Potenzregel mit ${m('x^1')}).`,
                b !== 0 ? `Der konstante Summand ${m(b)} fällt weg.` : 'Es gibt keinen konstanten Summanden.',
                D(T`f'(x) = ${a}`)
            ],
            mistakes: b !== 0 ? [{ expr: `${a}+(${b})`, msg: `Der konstante Summand ${b} fällt beim Ableiten weg.` }] : []
        };
    });

    gen('konstante', 'potenz', ['easy'], () => {
        const variant = pick(['int', 'int', 'e', 'pi', 'sqrt']);
        const tex = { int: String(rndNZ(-20, 20)), e: T`e^{${rnd(2, 5)}}`, pi: T`${rnd(2, 5)}\pi`, sqrt: T`\sqrt{${pick([2, 3, 5, 7])}}` }[variant];
        return {
            display: T`f(x) = ${tex}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: '0' },
            answerTex: T`f'(x) = 0`,
            tips: [
                `Kommt in ${m(tex)} überhaupt ein ${m('x')} vor?`,
                'Die Ableitung einer Konstanten ist immer 0.'
            ],
            steps: [
                `${m(tex)} hängt nicht von ${m('x')} ab, ist also eine Konstante.`,
                D(T`f'(x) = 0`)
            ],
            mistakes: []
        };
    });

    gen('wurzel', 'potenz', ['easy', 'medium'], () => {
        const a = pick([1, 1, 2, 3, 4, 6, -2]);
        const aTex = a === 1 ? '' : a === -1 ? '-' : String(a);
        const res = fracTex(a, 2);
        const resTex = Math.abs(a) === 2 ? T`${a < 0 ? '-' : ''}\frac{1}{\sqrt{x}}` : T`${res.startsWith('-') ? '-' : ''}\frac{${Math.abs(a) / gcd(a, 2)}}{${2 / gcd(a, 2) === 1 ? '' : '2'}\sqrt{x}}`;
        return {
            display: T`f(x) = ${aTex}\sqrt{x}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `${a}/(2*sqrt(x))`, domain: POS },
            answerTex: T`f'(x) = ${resTex}`,
            tips: [
                `Schreibe die Wurzel als Potenz: ${m(T`\sqrt{x} = x^{\frac{1}{2}}`)}`,
                `Potenzregel: ${m(T`\left(x^{\frac12}\right)' = \frac12 x^{-\frac12} = \frac{1}{2\sqrt{x}}`)}`
            ],
            steps: [
                D(T`f(x) = ${aTex}x^{\frac{1}{2}}`),
                D(T`f'(x) = ${a === 1 ? '' : a + T`\cdot `}\frac{1}{2}x^{-\frac{1}{2}} = ${resTex}`)
            ],
            mistakes: [{ expr: `${a}*0.5*sqrt(x)`, msg: 'Der Exponent muss um 1 kleiner werden: aus ½ wird −½.' }]
        };
    });

    gen('reziprok', 'potenz', ['easy', 'medium'], () => {
        const a = pick([1, 1, 2, 3, 4, 5, -2]);
        const n = pick([1, 1, 2, 3]);
        const den = n === 1 ? 'x' : `x^{${n}}`;
        const num = -a * n;
        const resTex = T`${num < 0 ? '-' : ''}\frac{${Math.abs(num)}}{x^{${n + 1}}}`;
        return {
            display: T`f(x) = \frac{${a}}{${den}}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `${num}/x^${n + 1}`, domain: POS },
            answerTex: T`f'(x) = ${resTex}`,
            tips: [
                `Schreibe den Bruch als Potenz mit negativem Exponenten: ${m(T`\frac{1}{x^n} = x^{-n}`)}`,
                `${m(T`\frac{${a}}{${den}} = ${a === 1 ? '' : a}x^{-${n}}`)} – jetzt die Potenzregel. Achtung: ${m(`-${n}-1 = -${n + 1}`)}.`
            ],
            steps: [
                D(T`f(x) = ${a === 1 ? '' : a}x^{-${n}}`),
                D(T`f'(x) = ${a === 1 ? '' : a + T`\cdot `}(-${n})\,x^{-${n + 1}} = ${resTex}`)
            ],
            mistakes: [
                { expr: `${-num}/x^${n + 1}`, msg: 'Vorzeichen prüfen: Der Exponent ist negativ, deshalb wird die Ableitung negativ.' },
                { expr: `${num}/x^${n - 1}`, msg: `Aus ${m(`x^{-${n}}`)} wird ${m(`x^{-${n + 1}}`)} (der Exponent wird um 1 kleiner, also „negativer“).` }
            ]
        };
    });

    gen('bruchexponent', 'potenz', ['medium'], () => {
        const [p, q] = pick([[1, 3], [2, 3], [3, 2], [5, 2], [1, 4], [3, 4], [4, 3]]);
        const rootTex = q === 2 ? T`\sqrt{x^{${p}}}` : T`\sqrt[${q}]{${p === 1 ? 'x' : `x^{${p}}`}}`;
        const e = (p - q);
        const resTex = T`${fracTex(p, q)}\,x^{${fracTex(e, q)}}`;
        return {
            display: T`f(x) = ${rootTex}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `(${p}/${q})*x^((${e})/${q})`, domain: POS },
            answerTex: T`f'(x) = ${resTex}`,
            tips: [
                `Wurzeln als Potenz schreiben: ${m(T`\sqrt[q]{x^p} = x^{\frac{p}{q}}`)}`,
                `Hier: ${m(T`f(x) = x^{${fracTex(p, q)}}`)}. Neuer Exponent: ${m(T`${fracTex(p, q)} - 1 = ${fracTex(e, q)}`)}`
            ],
            steps: [
                D(T`f(x) = ${rootTex} = x^{${fracTex(p, q)}}`),
                D(T`f'(x) = ${fracTex(p, q)}\,x^{${fracTex(p, q)}-1} = ${resTex}`)
            ],
            mistakes: []
        };
    });

    // ===== Summenregel =====
    gen('polynom', 'summe', ['easy', 'medium'], () => {
        const deg = rnd(2, 5);
        const terms = [[rndNZ(-6, 6), deg]];
        for (let n = deg - 1; n >= 0; n--) {
            if (Math.random() < 0.6) terms.push([rndNZ(-9, 9), n]);
        }
        if (terms.length < 3) terms.push([rndNZ(-9, 9), 0]);
        const d = polyDeriv(terms);
        const hasConst = terms.some(t => t[1] === 0);
        const constTerm = terms.find(t => t[1] === 0);
        const mistakes = [];
        if (hasConst) mistakes.push({ expr: polyExpr(d) + `+(${constTerm[0]})`, msg: 'Konstante Summanden fallen beim Ableiten weg.' });
        mistakes.push({ expr: polyExpr(terms.filter(t => t[1] !== 0).map(([c, n]) => [c * n, n])), msg: 'Bei jedem Summanden muss der Exponent um 1 kleiner werden.' });
        return {
            display: T`f(x) = ${polyTex(terms)}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: polyExpr(d) },
            answerTex: T`f'(x) = ${polyTex(d)}`,
            tips: [
                'Summenregel: Jeder Summand wird einzeln abgeleitet.',
                `Beginne mit ${m(polyTex([terms[0]]))} → ${m(polyTex(polyDeriv([terms[0]])))}. Konstanten fallen weg.`
            ],
            steps: [
                'Summenregel: jeden Summanden einzeln ableiten (Potenz- und Faktorregel).',
                ...terms.map(t => `${m(polyTex([t]))} → ${m(t[1] === 0 ? '0' : polyTex(polyDeriv([t])))}`),
                D(T`f'(x) = ${polyTex(d)}`)
            ],
            mistakes
        };
    });

    gen('mix', 'summe', ['medium'], () => {
        const a = rndNZ(-5, 5), b = rndNZ(-5, 5), c = rndNZ(-4, 4), n = rnd(2, 4);
        const variant = rnd(0, 1);
        let display, expr, ans, steps;
        const fA = (k) => (k === 1 ? '' : k === -1 ? '-' : String(k));
        const plus = (k) => (k < 0 ? ' - ' : ' + ') + (Math.abs(k) === 1 ? '' : Math.abs(k));
        if (variant === 0) {
            display = T`f(x) = ${fA(a)}e^{x}${plus(b)}\sin(x)${plus(c)}x^{${n}}`;
            expr = `${a}*e^x + ${b}*cos(x) + ${c * n}*x^${n - 1}`;
            ans = T`f'(x) = ${fA(a)}e^{x}${plus(b)}\cos(x)${c * n < 0 ? ' - ' : ' + '}${polyTex([[Math.abs(c * n), n - 1]])}`;
            steps = [
                'Summenregel: jeden Summanden einzeln ableiten.',
                `${m('e^x')} bleibt ${m('e^x')}, ${m(T`\sin(x)`)} wird zu ${m(T`\cos(x)`)}.`,
                `${m(polyTex([[c, n]]))} → ${m(polyTex([[c * n, n - 1]]))}`,
                D(ans)
            ];
        } else {
            display = T`f(x) = ${fA(a)}\ln(x)${plus(b)}\cos(x)${plus(c)}x^{${n}}`;
            expr = `${a}/x - ${b}*sin(x) + ${c * n}*x^${n - 1}`;
            ans = T`f'(x) = ${a < 0 ? '-' : ''}\frac{${Math.abs(a)}}{x}${-b < 0 ? ' - ' : ' + '}${Math.abs(b) === 1 ? '' : Math.abs(b)}\sin(x)${c * n < 0 ? ' - ' : ' + '}${polyTex([[Math.abs(c * n), n - 1]])}`;
            steps = [
                'Summenregel: jeden Summanden einzeln ableiten.',
                `${m(T`\ln(x)`)} → ${m(T`\frac{1}{x}`)}, ${m(T`\cos(x)`)} → ${m(T`-\sin(x)`)} (Vorzeichen!).`,
                `${m(polyTex([[c, n]]))} → ${m(polyTex([[c * n, n - 1]]))}`,
                D(ans)
            ];
        }
        return {
            display,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr, domain: POS },
            answerTex: ans,
            tips: [
                'Summenregel: Jeder Summand wird einzeln abgeleitet.',
                `Merke: ${m(T`(e^x)' = e^x`)}, ${m(T`(\ln x)' = \frac1x`)}, ${m(T`(\sin x)' = \cos x`)}, ${m(T`(\cos x)' = -\sin x`)}`
            ],
            steps,
            mistakes: variant === 1 ? [{ expr: `${a}/x + ${b}*sin(x) + ${c * n}*x^${n - 1}`, msg: 'Die Ableitung von cos(x) ist −sin(x). Vorzeichen prüfen!' }] : []
        };
    });

    // ===== e-Funktion & Logarithmus =====
    gen('efunktion', 'expln', ['medium'], () => {
        const a = pick([1, 1, 2, 3, 4, 5, -2, -3]);
        const k = pick([1, 2, 3, 4, 5, -1, -2, -3, 0.5]);
        const kTex = k === 1 ? '' : k === -1 ? '-' : fmt(k);
        const exp = `${kTex}x`;
        const res = a * k;
        const fA = a === 1 ? '' : a === -1 ? '-' : String(a);
        const rA = res === 1 ? '' : res === -1 ? '-' : fmt(res);
        return {
            display: T`f(x) = ${fA}e^{${exp}}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `${res}*e^(${k}*x)`, domain: [-2, 2] },
            answerTex: T`f'(x) = ${rA}e^{${exp}}`,
            tips: [
                `Die e-Funktion bleibt beim Ableiten erhalten: ${m(T`(e^{u})' = e^{u}\cdot u'`)}`,
                k === 1 ? 'Hier ist der Exponent einfach x, die innere Ableitung ist 1.' : `Die innere Ableitung von ${m(exp)} ist ${m(fmt(k))}.`
            ],
            steps: [
                `Kettenregel: ${m(T`(e^{u})' = e^{u}\cdot u'`)} mit ${m(`u = ${exp}`)}, ${m(`u' = ${fmt(k)}`)}`,
                D(T`f'(x) = ${a === 1 ? '' : a + T`\cdot `}e^{${exp}}\cdot ${par(fmt(k))} = ${rA}e^{${exp}}`)
            ],
            mistakes: k !== 1 ? [{ expr: `${a}*e^(${k}*x)`, msg: `Die innere Ableitung ${fmt(k).replace('{,}', ',')} fehlt (Kettenregel).` }] : []
        };
    });

    gen('logarithmus', 'expln', ['medium'], () => {
        const variant = rnd(0, 2);
        if (variant === 0) {
            const k = rnd(2, 9);
            return {
                display: T`f(x) = \ln(${k}x)`,
                prompt: derivPrompt('f'),
                answer: { kind: 'expr', expr: '1/x', domain: POS },
                answerTex: T`f'(x) = \frac{1}{x}`,
                tips: [
                    `Kettenregel: ${m(T`(\ln u)' = \frac{1}{u}\cdot u'`)}`,
                    `${m(T`\frac{1}{${k}x}\cdot ${k}`)} – kürzen nicht vergessen!`
                ],
                steps: [
                    `Kettenregel mit ${m(`u = ${k}x`)}, ${m(`u' = ${k}`)}`,
                    D(T`f'(x) = \frac{1}{${k}x}\cdot ${k} = \frac{1}{x}`),
                    `Alternativ mit Logarithmusgesetz: ${m(T`\ln(${k}x) = \ln(${k}) + \ln(x)`)}, und ${m(T`\ln(${k})`)} ist konstant.`
                ],
                mistakes: [{ expr: `1/(${k}*x)`, msg: `Die innere Ableitung ${k} fehlt (Kettenregel).` }]
            };
        }
        if (variant === 1) {
            const a = rndNZ(-6, 6), n = rnd(2, 4), c = rndNZ(-5, 5);
            const fA = a === 1 ? '' : a === -1 ? '-' : String(a);
            const ans = T`f'(x) = ${a < 0 ? '-' : ''}\frac{${Math.abs(a)}}{x}${c * n < 0 ? ' - ' : ' + '}${polyTex([[Math.abs(c * n), n - 1]])}`;
            return {
                display: T`f(x) = ${fA}\ln(x) ${c < 0 ? '-' : '+'} ${polyTex([[Math.abs(c), n]])}`,
                prompt: derivPrompt('f'),
                answer: { kind: 'expr', expr: `${a}/x + ${c * n}*x^${n - 1}`, domain: POS },
                answerTex: ans,
                tips: [
                    `Merke: ${m(T`(\ln x)' = \frac{1}{x}`)}`,
                    'Summenregel: beide Summanden einzeln ableiten.'
                ],
                steps: [
                    `${m(T`${fA}\ln(x)`)} → ${m(T`\frac{${a}}{x}`)}`,
                    `${m(polyTex([[c, n]]))} → ${m(polyTex([[c * n, n - 1]]))}`,
                    D(ans)
                ],
                mistakes: [{ expr: `${a}*ln(x) + ${c * n}*x^${n - 1}`, msg: 'Die Ableitung von ln(x) ist 1/x.' }]
            };
        }
        const n = rnd(2, 5);
        return {
            display: T`f(x) = \ln\left(x^{${n}}\right)`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `${n}/x`, domain: POS },
            answerTex: T`f'(x) = \frac{${n}}{x}`,
            tips: [
                `Logarithmusgesetz: ${m(T`\ln\left(x^{n}\right) = n\cdot\ln(x)`)}`,
                `Oder Kettenregel: ${m(T`\frac{1}{x^{${n}}}\cdot ${mono(n, n - 1)}`)}`
            ],
            steps: [
                D(T`f(x) = ${n}\ln(x)`),
                D(T`f'(x) = ${n}\cdot\frac{1}{x} = \frac{${n}}{x}`)
            ],
            mistakes: [{ expr: `1/x^${n}`, msg: 'Die innere Ableitung fehlt. Tipp: ln(xⁿ) = n·ln(x).' }]
        };
    });

    // ===== Trigonometrie =====
    gen('trig', 'trig', ['medium'], () => {
        const isSin = Math.random() < 0.5;
        const a = pick([1, 1, 2, 3, 4, -1, -2]);
        const k = pick([1, 1, 2, 3, 4, 5]);
        const arg = k === 1 ? 'x' : `${k}x`;
        const fA = a === 1 ? '' : a === -1 ? '-' : String(a);
        const res = isSin ? a * k : -a * k;
        const rA = res === 1 ? '' : res === -1 ? '-' : String(res);
        const fn = isSin ? 'sin' : 'cos';
        const dfn = isSin ? 'cos' : 'sin';
        return {
            display: T`f(x) = ${fA}${"\\" + fn}(${arg})`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `${res}*${dfn}(${k}*x)` },
            answerTex: T`f'(x) = ${rA}${"\\" + dfn}(${arg})`,
            tips: [
                isSin ? `${m(T`(\sin u)' = \cos u \cdot u'`)}` : `${m(T`(\cos u)' = -\sin u \cdot u'`)} – auf das Minus achten!`,
                k === 1 ? 'Das Argument ist einfach x, die innere Ableitung ist 1.' : `Die innere Ableitung von ${m(arg)} ist ${m(k)}.`
            ],
            steps: [
                isSin ? `${m(T`\sin`)} wird zu ${m(T`\cos`)}.` : `${m(T`\cos`)} wird zu ${m(T`-\sin`)}.`,
                k === 1 ? 'Innere Ableitung: 1' : `Kettenregel: innere Ableitung von ${m(arg)} ist ${m(k)}.`,
                D(T`f'(x) = ${rA}${"\\" + dfn}(${arg})`)
            ],
            mistakes: [
                ...(isSin ? [] : [{ expr: `${-res}*sin(${k}*x)`, msg: 'Vorzeichenfehler: (cos x)′ = −sin x.' }]),
                ...(k !== 1 ? [{ expr: `${res / k}*${dfn}(${k}*x)`, msg: `Die innere Ableitung ${k} fehlt (Kettenregel).` }] : []),
                ...(isSin ? [{ expr: `${-res}*cos(${k}*x)`, msg: 'Vorzeichenfehler: (sin x)′ = +cos x.' }] : [])
            ]
        };
    });

    // ===== Höhere Ableitungen =====
    gen('zweite', 'hoeher', ['medium'], () => {
        const deg = rnd(3, 5);
        const terms = [[rndNZ(-4, 4), deg], [rndNZ(-6, 6), deg - 1], [rndNZ(-9, 9), 1], [rnd(-9, 9), 0]];
        const d1 = polyDeriv(terms);
        const d2 = polyDeriv(d1);
        const variant = Math.random() < 0.75 ? 2 : 3;
        const d3 = polyDeriv(d2);
        const target = variant === 2 ? d2 : d3;
        const primes = variant === 2 ? "''" : "'''";
        return {
            display: T`f(x) = ${polyTex(terms)}`,
            prompt: `Bilde die ${variant === 2 ? 'zweite' : 'dritte'} Ableitung ${m(`f${primes}(x)`)}.`,
            answer: { kind: 'expr', expr: polyExpr(target) },
            answerTex: T`f${primes}(x) = ${polyTex(target)}`,
            tips: [
                `Leite ${variant === 2 ? 'zweimal' : 'dreimal'} hintereinander ab.`,
                `Erste Ableitung: ${m(T`f'(x) = ${polyTex(d1)}`)}`
            ],
            steps: [
                D(T`f'(x) = ${polyTex(d1)}`),
                D(T`f''(x) = ${polyTex(d2)}`),
                ...(variant === 3 ? [D(T`f'''(x) = ${polyTex(d3)}`)] : [])
            ],
            mistakes: [
                { expr: polyExpr(d1), msg: 'Das ist die erste Ableitung. Leite noch einmal ab.' },
                ...(variant === 3 ? [{ expr: polyExpr(d2), msg: 'Das ist die zweite Ableitung. Leite noch einmal ab.' }] : [])
            ]
        };
    });

    gen('zweite_e', 'hoeher', ['medium', 'hard'], () => {
        const k = rndNZ(-3, 3);
        const a = rnd(1, 4);
        const kTex = k === 1 ? '' : k === -1 ? '-' : k;
        const res = a * k * k;
        return {
            display: T`f(x) = ${a === 1 ? '' : a}e^{${kTex}x} + ${mono(rnd(1, 9), 1)}`,
            prompt: `Bilde die zweite Ableitung ${m(`f''(x)`)}.`,
            answer: { kind: 'expr', expr: `${res}*e^(${k}*x)`, domain: [-2, 2] },
            answerTex: T`f''(x) = ${res === 1 ? '' : res}e^{${kTex}x}`,
            tips: ['Leite zweimal ab. Der lineare Summand ist nach der ersten Ableitung eine Konstante.', `Bei jeder Ableitung kommt der Faktor ${m(k)} dazu.`],
            steps: [
                D(T`f'(x) = ${a * k === 1 ? '' : a * k === -1 ? '-' : a * k}e^{${kTex}x} + \ldots`),
                D(T`f''(x) = ${res === 1 ? '' : res}e^{${kTex}x}`)
            ],
            mistakes: k === 1 ? [] : [{ expr: `${a * k}*e^(${k}*x)`, msg: 'Der lineare Summand fällt weg, aber der Faktor k kommt ein zweites Mal hinzu.' }]
        };
    });

    // ===== Produktregel =====
    const U_FUNCS = () => {
        const n = rnd(2, 4);
        const a = rnd(2, 5);
        return pick([
            { tex: `x^{${n}}`, expr: `x^${n}`, dtex: mono(n, n - 1), dexpr: `${n}*x^${n - 1}` },
            { tex: 'x', expr: 'x', dtex: '1', dexpr: '1' },
            { tex: `${a}x^{${n}}`, expr: `${a}*x^${n}`, dtex: mono(a * n, n - 1), dexpr: `${a * n}*x^${n - 1}` },
            { tex: `x^{2} + ${a}`, expr: `(x^2+${a})`, dtex: '2x', dexpr: '2*x' }
        ]);
    };
    const V_FUNCS = () => pick([
        { tex: 'e^{x}', expr: 'e^x', dtex: 'e^{x}', dexpr: 'e^x', name: 'e^x' },
        { tex: T`\sin(x)`, expr: 'sin(x)', dtex: T`\cos(x)`, dexpr: 'cos(x)' },
        { tex: T`\cos(x)`, expr: 'cos(x)', dtex: T`-\sin(x)`, dexpr: '-sin(x)' },
        { tex: T`\ln(x)`, expr: 'ln(x)', dtex: T`\frac{1}{x}`, dexpr: '1/x', pos: true }
    ]);

    gen('produkt', 'produkt', ['hard'], () => {
        const u = U_FUNCS();
        const v = V_FUNCS();
        const ans = T`${par(u.dtex)}\cdot ${v.tex} + ${par(u.tex)}\cdot ${par(v.dtex)}`;
        return {
            display: T`f(x) = ${par(u.tex)}\cdot ${v.tex}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `(${u.dexpr})*(${v.expr}) + (${u.expr})*(${v.dexpr})`, domain: v.pos ? POS : [-3, 3] },
            answerTex: T`f'(x) = ${ans}`,
            tips: [
                `Produktregel: ${m(T`(u\cdot v)' = u'\cdot v + u\cdot v'`)}`,
                `Setze ${m(`u = ${u.tex}`)} und ${m(`v = ${v.tex}`)}. Dann ist ${m(`u' = ${u.dtex}`)}.`
            ],
            steps: [
                `Produktregel: ${m(T`(u\cdot v)' = u'\cdot v + u\cdot v'`)}`,
                `${m(`u = ${u.tex}`)}, ${m(`u' = ${u.dtex}`)}`,
                `${m(`v = ${v.tex}`)}, ${m(`v' = ${v.dtex}`)}`,
                D(T`f'(x) = ${ans}`)
            ],
            mistakes: [{ expr: `(${u.dexpr})*(${v.dexpr})`, msg: 'Ein Produkt darf man nicht faktorweise ableiten. Nutze die Produktregel u′v + uv′.' }]
        };
    });

    // ===== Quotientenregel =====
    gen('quotient', 'quotient', ['hard'], () => {
        const a = rnd(1, 5), b = rndNZ(-5, 5), c = rnd(1, 4), d = rndNZ(-6, 6);
        const options = [
            { u: `${a === 1 ? '' : a}x ${b < 0 ? '-' : '+'} ${Math.abs(b)}`, ue: `(${a}*x+${b})`, du: `${a}`, due: `${a}`,
              v: `${c === 1 ? '' : c}x ${d < 0 ? '-' : '+'} ${Math.abs(d)}`, ve: `(${c}*x+${d})`, dv: `${c}`, dve: `${c}` },
            { u: 'x^{2}', ue: 'x^2', du: '2x', due: '2*x',
              v: `x ${d < 0 ? '-' : '+'} ${Math.abs(d)}`, ve: `(x+${d})`, dv: '1', dve: '1' },
            { u: 'e^{x}', ue: 'e^x', du: 'e^{x}', due: 'e^x', v: 'x', ve: 'x', dv: '1', dve: '1', pos: true },
            { u: T`\sin(x)`, ue: 'sin(x)', du: T`\cos(x)`, due: 'cos(x)', v: 'x', ve: 'x', dv: '1', dve: '1', pos: true },
            { u: `x^{2} + ${a}`, ue: `(x^2+${a})`, du: '2x', due: '2*x', v: `x^{2} + ${a + c}`, ve: `(x^2+${a + c})`, dv: '2x', dve: '2*x' },
            { u: T`\ln(x)`, ue: 'ln(x)', du: T`\frac{1}{x}`, due: '1/x', v: 'x', ve: 'x', dv: '1', dve: '1', pos: true }
        ];
        const o = pick(options);
        const num = T`${par(o.du)}\cdot ${par(o.v)} - ${par(o.u)}\cdot ${par(o.dv)}`;
        const ans = T`\frac{${num}}{${par(o.v)}^{2}}`;
        return {
            display: T`f(x) = \frac{${o.u}}{${o.v}}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `((${o.due})*(${o.ve}) - (${o.ue})*(${o.dve}))/(${o.ve})^2`, domain: o.pos ? POS : [-3, 3] },
            answerTex: T`f'(x) = ${ans}`,
            tips: [
                `Quotientenregel: ${m(T`\left(\frac{u}{v}\right)' = \frac{u'\cdot v - u\cdot v'}{v^2}`)} („NAZ minus ZAN durch N²“)`,
                `${m(`u = ${o.u}`)}, ${m(`u' = ${o.du}`)}, ${m(`v = ${o.v}`)}, ${m(`v' = ${o.dv}`)}`
            ],
            steps: [
                `Quotientenregel: ${m(T`\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}`)}`,
                `${m(`u = ${o.u}`)}, ${m(`u' = ${o.du}`)}`,
                `${m(`v = ${o.v}`)}, ${m(`v' = ${o.dv}`)}`,
                D(T`f'(x) = ${ans}`),
                'Du darfst den Zähler auch ausmultiplizieren und vereinfachen – jede gleichwertige Form wird akzeptiert.'
            ],
            mistakes: [
                { expr: `((${o.ue})*(${o.dve}) - (${o.due})*(${o.ve}))/(${o.ve})^2`, msg: 'Reihenfolge im Zähler vertauscht: zuerst u′·v, dann minus u·v′.' },
                { expr: `((${o.due})*(${o.ve}) - (${o.ue})*(${o.dve}))/(${o.ve})`, msg: 'Der Nenner muss quadriert werden: v².' },
                { expr: `(${o.due})/(${o.dve})`, msg: 'Zähler und Nenner dürfen nicht getrennt abgeleitet werden. Nutze die Quotientenregel.' }
            ]
        };
    });

    // ===== Kettenregel =====
    gen('kette', 'kette', ['hard'], () => {
        const a = rnd(2, 5), b = rndNZ(-7, 7);
        const inner = pick([
            { tex: `${a}x ${b < 0 ? '-' : '+'} ${Math.abs(b)}`, expr: `(${a}*x+${b})`, dtex: `${a}`, dexpr: `${a}` },
            { tex: `x^{2} ${b < 0 ? '-' : '+'} ${Math.abs(b)}`, expr: `(x^2+${b})`, dtex: '2x', dexpr: '2*x' },
            { tex: `${a}x^{2}`, expr: `(${a}*x^2)`, dtex: `${2 * a}x`, dexpr: `${2 * a}*x` },
            { tex: `x^{3} + ${a}x`, expr: `(x^3+${a}*x)`, dtex: `3x^{2} + ${a}`, dexpr: `(3*x^2+${a})` }
        ]);
        const n = rnd(2, 5);
        const outer = pick([
            { f: (g) => T`\left(${g}\right)^{${n}}`, fe: (g) => `${g}^${n}`, df: (g) => (n === 2 ? T`2\left(${g}\right)` : T`${n}\left(${g}\right)^{${n - 1}}`), dfe: (g) => `${n}*${g}^${n - 1}`, name: `Potenz ${m(`u^{${n}}`)}`, rule: T`(u^{${n}})' = ${mono(n, n - 1, 'u')}` },
            { f: (g) => T`e^{${g}}`, fe: (g) => `e^${g}`, df: (g) => T`e^{${g}}`, dfe: (g) => `e^${g}`, name: m('e^u'), rule: T`(e^u)' = e^u`, small: true },
            { f: (g) => T`\sin\left(${g}\right)`, fe: (g) => `sin${g}`, df: (g) => T`\cos\left(${g}\right)`, dfe: (g) => `cos${g}`, name: m(T`\sin u`), rule: T`(\sin u)' = \cos u` },
            { f: (g) => T`\cos\left(${g}\right)`, fe: (g) => `cos${g}`, df: (g) => T`-\sin\left(${g}\right)`, dfe: (g) => `(-sin${g})`, name: m(T`\cos u`), rule: T`(\cos u)' = -\sin u` },
            { f: (g) => T`\ln\left(${g}\right)`, fe: (g) => `ln${g}`, df: (g) => T`\frac{1}{${g}}`, dfe: (g) => `(1/${g})`, wide: true, name: m(T`\ln u`), rule: T`(\ln u)' = \frac{1}{u}` },
            { f: (g) => T`\sqrt{${g}}`, fe: (g) => `sqrt${g}`, df: (g) => T`\frac{1}{2\sqrt{${g}}}`, dfe: (g) => `(1/(2*sqrt${g}))`, wide: true, name: m(T`\sqrt{u}`), rule: T`(\sqrt{u})' = \frac{1}{2\sqrt{u}}` }
        ]);
        const ans = T`${outer.df(inner.tex)}\cdot ${par(inner.dtex)}`;
        return {
            display: T`f(x) = ${outer.f(inner.tex)}`,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: `${outer.dfe(inner.expr)}*(${inner.dexpr})`, domain: outer.small ? [-1.2, 1.2] : outer.wide ? [-6, 6] : [-3, 3] },
            answerTex: T`f'(x) = ${ans}`,
            tips: [
                `Kettenregel: ${m(T`f'(x) = \text{äußere Ableitung} \cdot \text{innere Ableitung}`)}`,
                `Innere Funktion: ${m(`u = ${inner.tex}`)} mit ${m(`u' = ${inner.dtex}`)}. Äußere: ${outer.name}.`
            ],
            steps: [
                `Innere Funktion ${m(`u = ${inner.tex}`)}, ${m(`u' = ${inner.dtex}`)}`,
                `Äußere Funktion: ${m(outer.rule)}`,
                D(T`f'(x) = ${ans}`)
            ],
            mistakes: [{ expr: outer.dfe(inner.expr), msg: `Die innere Ableitung ${m(inner.dtex)} fehlt (Kettenregel: „äußere mal innere Ableitung“).` }]
        };
    });

    gen('kombi', 'kette', ['hard'], () => {
        const k = rndNZ(-3, 4);
        const n = rnd(2, 3);
        const b = rnd(2, 4);
        const kTex = k === 1 ? '' : k === -1 ? '-' : k;
        const o = pick([
            {
                display: T`f(x) = x\cdot e^{${kTex}x}`,
                expr: `e^(${k}*x) + ${k}*x*e^(${k}*x)`,
                ans: T`e^{${kTex}x} ${k < 0 ? '-' : '+'} ${mono(Math.abs(k), 1)}\,e^{${kTex}x} = (1 ${k < 0 ? '-' : '+'} ${mono(Math.abs(k), 1)})\,e^{${kTex}x}`,
                domain: [-1.5, 1.5],
                tips: ['Produktregel mit u = x und v = e^(kx); für v′ brauchst du die Kettenregel.', `${m(`v' = ${k}e^{${kTex}x}`)}`],
                rules: 'Produkt- und Kettenregel'
            },
            {
                display: T`f(x) = x^{${n}}\ln(x)`,
                expr: `${n}*x^${n - 1}*ln(x) + x^${n - 1}`,
                ans: T`${mono(n, n - 1)}\ln(x) + x^{${n}}\cdot\frac{1}{x} = ${mono(n, n - 1)}\ln(x) + ${mono(1, n - 1)}`,
                domain: POS,
                tips: [`Produktregel mit ${m(`u = x^{${n}}`)} und ${m(T`v = \ln(x)`)}.`, `${m(T`x^{${n}}\cdot\frac1x`)} lässt sich kürzen.`],
                rules: 'Produktregel'
            },
            {
                display: T`f(x) = e^{${kTex}x}\sin(${b}x)`,
                expr: `${k}*e^(${k}*x)*sin(${b}*x) + ${b}*e^(${k}*x)*cos(${b}*x)`,
                ans: T`${kTex === '' ? '' : kTex}e^{${kTex}x}\sin(${b}x) + ${b}e^{${kTex}x}\cos(${b}x)`,
                domain: [-1.5, 1.5],
                tips: ['Produktregel; beide Faktoren brauchen zusätzlich die Kettenregel.', `${m(`u' = ${k}e^{${kTex}x}`)}, ${m(T`v' = ${b}\cos(${b}x)`)}`],
                rules: 'Produkt- und Kettenregel'
            },
            {
                display: T`f(x) = \left(x^{2} + 1\right)^{${n + 1}}\cdot e^{x}`,
                expr: `${n + 1}*(x^2+1)^${n}*2*x*e^x + (x^2+1)^${n + 1}*e^x`,
                ans: T`${2 * (n + 1)}x\left(x^{2}+1\right)^{${n}}e^{x} + \left(x^{2}+1\right)^{${n + 1}}e^{x}`,
                domain: [-1.2, 1.2],
                tips: ['Produktregel; der erste Faktor braucht die Kettenregel.', `${m(T`u' = ${n + 1}(x^2+1)^{${n}}\cdot 2x`)}`],
                rules: 'Produkt- und Kettenregel'
            }
        ]);
        return {
            display: o.display,
            prompt: derivPrompt('f'),
            answer: { kind: 'expr', expr: o.expr, domain: o.domain },
            answerTex: T`f'(x) = ${o.ans}`,
            tips: o.tips,
            steps: [`Benötigt: ${o.rules}.`, ...o.tips.slice(1), D(T`f'(x) = ${o.ans}`)],
            mistakes: []
        };
    });

    // ===== Kurvendiskussion =====
    function randomCubicOrQuad() {
        const deg = rnd(2, 3);
        const terms = deg === 3
            ? [[rndNZ(-2, 2), 3], [rnd(-4, 4), 2], [rnd(-6, 6), 1], [rnd(-5, 5), 0]]
            : [[rndNZ(-3, 3), 2], [rnd(-6, 6), 1], [rnd(-5, 5), 0]];
        return terms;
    }

    gen('steigung', 'kurve', ['kurve'], () => {
        const f = randomCubicOrQuad();
        const x0 = rnd(-3, 3);
        const d = polyDeriv(f);
        const val = polyEval(d, x0);
        return {
            display: T`f(x) = ${polyTex(f)}`,
            prompt: `Berechne die Steigung des Graphen an der Stelle ${m(`x_0 = ${x0}`)}, also ${m(`f'(${x0})`)}.`,
            answer: { kind: 'num', values: [val], tol: 1e-6 },
            answerTex: T`f'(${x0}) = ${val}`,
            inputHint: 'Zahl eingeben, z.B. -4',
            tips: ['Bilde zuerst die Ableitung f′(x).', `${m(T`f'(x) = ${polyTex(d)}`)} – jetzt ${m(`x = ${x0}`)} einsetzen.`],
            steps: [
                D(T`f'(x) = ${polyTex(d)}`),
                D(T`f'(${x0}) = ${val}`)
            ],
            mistakes: [{ value: polyEval(f, x0), msg: 'Das ist der Funktionswert f(x₀). Gesucht ist die Steigung f′(x₀).' }]
        };
    });

    gen('tangente', 'kurve', ['kurve'], () => {
        const f = randomCubicOrQuad();
        const x0 = rnd(-2, 2);
        const d = polyDeriv(f);
        const mSlope = polyEval(d, x0);
        const y0 = polyEval(f, x0);
        const b = y0 - mSlope * x0;
        const tTex = polyTex([[mSlope, 1], [b, 0]]);
        return {
            display: T`f(x) = ${polyTex(f)}`,
            prompt: `Bestimme die Gleichung der Tangente an den Graphen im Punkt mit ${m(`x_0 = ${x0}`)}. Gib ${m('t(x) = mx + b')} ein.`,
            answer: { kind: 'expr', expr: `${mSlope}*x + ${b}` },
            answerTex: T`t(x) = ${tTex}`,
            inputHint: 't(x) = …',
            tips: [
                `Tangentengleichung: ${m(T`t(x) = f'(x_0)\cdot(x - x_0) + f(x_0)`)}`,
                `${m(`f(${x0}) = ${y0}`)} und ${m(`f'(${x0}) = ${mSlope}`)}`
            ],
            steps: [
                D(T`f'(x) = ${polyTex(d)}`),
                `Punkt: ${m(`f(${x0}) = ${y0}`)}, Steigung: ${m(`m = f'(${x0}) = ${mSlope}`)}`,
                D(T`t(x) = ${mSlope}\cdot ${x0 === 0 ? 'x' : `(x ${x0 < 0 ? '+' : '-'} ${Math.abs(x0)})`}${y0 === 0 ? '' : ` ${y0 < 0 ? '-' : '+'} ${Math.abs(y0)}`} = ${tTex}`)
            ],
            mistakes: [
                { expr: `${mSlope}*x`, msg: 'Die Steigung stimmt, aber der y-Achsenabschnitt b fehlt.' },
                { expr: `${mSlope}*x + ${y0}`, msg: 'Die Steigung stimmt. Für b musst du f(x₀) = m·x₀ + b nach b auflösen.' }
            ]
        };
    });

    gen('extrem', 'kurve', ['kurve'], () => {
        if (Math.random() < 0.4) {
            const a = rndNZ(-3, 3), h = rnd(-4, 4), k = rnd(-6, 6);
            const f = [[a, 2], [-2 * a * h, 1], [a * h * h + k, 0]];
            return {
                display: T`f(x) = ${polyTex(f)}`,
                prompt: 'Bestimme die Extremstelle von f.',
                answer: { kind: 'num', values: [h], tol: 1e-6 },
                answerTex: T`x_E = ${h}\quad(\text{${a > 0 ? 'Tiefpunkt' : 'Hochpunkt'}})`,
                inputHint: 'x = …',
                tips: ['Notwendige Bedingung: f′(x) = 0.', `${m(T`f'(x) = ${polyTex(polyDeriv(f))} = 0`)}`],
                steps: [
                    D(T`f'(x) = ${polyTex(polyDeriv(f))}`),
                    D(T`f'(x) = 0 \;\Rightarrow\; x = ${h}`),
                    `${m(T`f''(x) = ${2 * a}`)} ${a > 0 ? '> 0, also Tiefpunkt' : '< 0, also Hochpunkt'}.`
                ],
                mistakes: []
            };
        }
        // Kubisch mit ganzzahligen Extremstellen r1, r2
        let r1 = rnd(-4, 3), r2 = rnd(r1 + 1, 5);
        const a = (r1 + r2) % 2 === 0 ? pick([1, -1, 2]) : pick([2, -2]);
        const f = [[a, 3], [-1.5 * a * (r1 + r2), 2], [3 * a * r1 * r2, 1], [rnd(-5, 5), 0]];
        const d = polyDeriv(f);
        const d2 = polyDeriv(d);
        const kind = (x) => (polyEval(d2, x) > 0 ? 'Tiefpunkt' : 'Hochpunkt');
        return {
            display: T`f(x) = ${polyTex(f)}`,
            prompt: 'Bestimme alle Extremstellen von f. Mehrere Werte trennst du mit Semikolon, z.B. „-1; 3“.',
            answer: { kind: 'num', values: [r1, r2], tol: 1e-6 },
            answerTex: T`x_1 = ${r1}\;(\text{${kind(r1)}}),\quad x_2 = ${r2}\;(\text{${kind(r2)}})`,
            inputHint: 'x1; x2',
            tips: [
                'Notwendige Bedingung: f′(x) = 0. Dann pq-Formel oder Ausklammern.',
                `${m(T`f'(x) = ${polyTex(d)} = 0`)}${a !== 1 ? ` – teile zuerst durch ${m(3 * a)}.` : ''}`
            ],
            steps: [
                D(T`f'(x) = ${polyTex(d)}`),
                D(T`f'(x) = 0 \;\Leftrightarrow\; ${polyTex(d.map(([c, n]) => [c / (3 * a), n]))} = 0`),
                `pq-Formel: ${m(`x_1 = ${r1}`)}, ${m(`x_2 = ${r2}`)}`,
                `Hinreichende Bedingung mit ${m(T`f''(x) = ${polyTex(d2)}`)}: ${m(T`f''(${r1}) = ${polyEval(d2, r1)}`)} → ${kind(r1)}, ${m(T`f''(${r2}) = ${polyEval(d2, r2)}`)} → ${kind(r2)}`
            ],
            mistakes: []
        };
    });

    gen('wende', 'kurve', ['kurve'], () => {
        const a = rndNZ(-2, 2), w = rnd(-3, 3);
        const f = [[a, 3], [-3 * a * w, 2], [rnd(-6, 6), 1], [rnd(-5, 5), 0]];
        const d = polyDeriv(f);
        const d2 = polyDeriv(d);
        return {
            display: T`f(x) = ${polyTex(f)}`,
            prompt: 'Bestimme die Wendestelle von f.',
            answer: { kind: 'num', values: [w], tol: 1e-6 },
            answerTex: T`x_W = ${w}`,
            inputHint: 'x = …',
            tips: ['Notwendige Bedingung für eine Wendestelle: f″(x) = 0.', `${m(T`f''(x) = ${polyTex(d2)}`)}`],
            steps: [
                D(T`f'(x) = ${polyTex(d)}`),
                D(T`f''(x) = ${polyTex(d2)} = 0 \;\Rightarrow\; x = ${w}`),
                `${m(T`f'''(x) = ${6 * a} \neq 0`)}, also liegt eine Wendestelle vor.`
            ],
            mistakes: []
        };
    });

    // ===== BWL: Grenzfunktionen =====
    gen('grenzkosten', 'bwl_grenz', ['bwl'], () => {
        const a = pick([0.5, 1, 1, 2]), b = rnd(2, 12), c = rnd(20, 80), Kf = rnd(50, 500);
        const K = [[a, 3], [-b, 2], [c, 1], [Kf, 0]];
        const d = polyDeriv(K);
        return {
            display: T`K(x) = ${polyTex(K)}`,
            prompt: `Bestimme die Grenzkostenfunktion ${m(`K'(x)`)}.`,
            answer: { kind: 'expr', expr: polyExpr(d) },
            answerTex: T`K'(x) = ${polyTex(d)}`,
            tips: ['Grenzkosten = erste Ableitung der Kostenfunktion.', `Die Fixkosten ${m(Kf)} fallen beim Ableiten weg.`],
            steps: [
                `Fixkosten ${m(Kf)} → 0`,
                ...K.filter(t => t[1] > 0).map(t => `${m(polyTex([t]))} → ${m(polyTex(polyDeriv([t])))}`),
                D(T`K'(x) = ${polyTex(d)}`),
                'Interpretation: K′(x) gibt näherungsweise an, um wie viel die Kosten steigen, wenn eine Einheit mehr produziert wird.'
            ],
            mistakes: [{ expr: polyExpr(d) + `+${Kf}`, msg: 'Die Fixkosten fallen beim Ableiten weg.' }]
        };
    });

    gen('grenzkosten_stelle', 'bwl_grenz', ['bwl'], () => {
        const a = pick([1, 2]), b = rnd(3, 12), c = rnd(30, 90), Kf = rnd(100, 400), x0 = rnd(2, 10);
        const K = [[a, 3], [-b, 2], [c, 1], [Kf, 0]];
        const d = polyDeriv(K);
        const val = polyEval(d, x0);
        return {
            display: T`K(x) = ${polyTex(K)}`,
            prompt: `Wie hoch sind die Grenzkosten bei einer Produktionsmenge von ${m(`x = ${x0}`)} ME?`,
            answer: { kind: 'num', values: [val], tol: 1e-6 },
            answerTex: T`K'(${x0}) = ${fmt(val)}\ \text{GE/ME}`,
            inputHint: 'Zahl eingeben',
            tips: ['Bilde zuerst K′(x).', `${m(T`K'(x) = ${polyTex(d)}`)} – jetzt ${m(x0)} einsetzen.`],
            steps: [
                D(T`K'(x) = ${polyTex(d)}`),
                D(T`K'(${x0}) = ${fmt(val)}`),
                `Die ${x0 + 1}. Einheit kostet also ungefähr ${fmtPlain(val)} GE zusätzlich.`
            ],
            mistakes: [{ value: polyEval(K, x0), msg: 'Das sind die Gesamtkosten K(x₀). Gesucht sind die Grenzkosten K′(x₀).' }]
        };
    });

    gen('grenzerloes', 'bwl_grenz', ['bwl'], () => {
        const a = rnd(40, 200), b = pick([0.5, 1, 2, 3, 4, 5]);
        const p = [[a, 0], [-b, 1]];
        const E = [[a, 1], [-b, 2]];
        const dE = polyDeriv(E);
        return {
            display: T`p(x) = ${polyTex(p)}`,
            prompt: `Gegeben ist die Preis-Absatz-Funktion. Bestimme die Grenzerlösfunktion ${m(`E'(x)`)}.`,
            answer: { kind: 'expr', expr: polyExpr(dE) },
            answerTex: T`E'(x) = ${polyTex(dE)}`,
            tips: [
                `Erlös = Preis · Menge: ${m(T`E(x) = p(x)\cdot x`)}`,
                `${m(T`E(x) = ${polyTex(E)}`)} – jetzt ableiten.`
            ],
            steps: [
                D(T`E(x) = p(x)\cdot x = (${polyTex(p)})\cdot x = ${polyTex(E)}`),
                D(T`E'(x) = ${polyTex(dE)}`),
                'Bei linearer Preis-Absatz-Funktion ist die Grenzerlösfunktion doppelt so steil wie p(x).'
            ],
            mistakes: [
                { expr: polyExpr(polyDeriv(p)), msg: 'Das ist p′(x). Der Erlös ist E(x) = p(x)·x – erst multiplizieren, dann ableiten.' },
                { expr: polyExpr(p), msg: 'Das ist die Preis-Absatz-Funktion selbst. Bilde E(x) = p(x)·x und leite ab.' }
            ]
        };
    });

    gen('grenzgewinn', 'bwl_grenz', ['bwl'], () => {
        const a = rnd(60, 200), b = pick([1, 2, 3]), Kf = rnd(100, 500), k = rnd(10, 40), q = pick([0, 0.5, 1]);
        const E = [[a, 1], [-b, 2]];
        const K = [[q, 2], [k, 1], [Kf, 0]];
        const Gt = [[a - k, 1], [-b - q, 2], [-Kf, 0]];
        const dG = polyDeriv(Gt);
        return {
            display: T`p(x) = ${polyTex([[a, 0], [-b, 1]])}, \qquad K(x) = ${polyTex(K)}`,
            prompt: `Bestimme die Grenzgewinnfunktion ${m(`G'(x)`)}.`,
            answer: { kind: 'expr', expr: polyExpr(dG) },
            answerTex: T`G'(x) = ${polyTex(dG)}`,
            tips: [
                `Gewinn = Erlös − Kosten: ${m(T`G(x) = p(x)\cdot x - K(x)`)}`,
                `Oder direkt: ${m(T`G'(x) = E'(x) - K'(x)`)} mit ${m(T`E'(x) = ${polyTex(polyDeriv(E))}`)}`
            ],
            steps: [
                D(T`E(x) = ${polyTex(E)}`),
                D(T`G(x) = E(x) - K(x) = ${polyTex(Gt)}`),
                D(T`G'(x) = ${polyTex(dG)}`)
            ],
            mistakes: [{ expr: polyExpr(polyDeriv(E)) + `+(${polyExpr(polyDeriv(K))})`, msg: 'Die Kosten müssen abgezogen werden: G′(x) = E′(x) − K′(x).' }]
        };
    });

    gen('stueckkosten', 'bwl_grenz', ['bwl'], () => {
        const a = rnd(1, 5), b = rnd(5, 30), Kf = rnd(50, 400);
        return {
            display: T`K(x) = ${polyTex([[a, 2], [b, 1], [Kf, 0]])}`,
            prompt: `Bestimme die Stückkostenfunktion ${m(T`k(x) = \frac{K(x)}{x}`)} und ihre Ableitung ${m(`k'(x)`)}. Gib ${m(`k'(x)`)} ein.`,
            answer: { kind: 'expr', expr: `${a} - ${Kf}/x^2`, domain: POS },
            answerTex: T`k'(x) = ${a} - \frac{${Kf}}{x^{2}}`,
            tips: [
                `${m(T`k(x) = ${a === 1 ? '' : a}x + ${b} + \frac{${Kf}}{x}`)}`,
                `${m(T`\frac{${Kf}}{x} = ${Kf}x^{-1}`)} – Potenzregel mit negativem Exponenten.`
            ],
            steps: [
                D(T`k(x) = \frac{K(x)}{x} = ${a === 1 ? '' : a}x + ${b} + \frac{${Kf}}{x}`),
                D(T`k'(x) = ${a} - \frac{${Kf}}{x^{2}}`)
            ],
            mistakes: [{ expr: `${2 * a}*x + ${b}`, msg: 'Das ist K′(x), die Grenzkosten. Gesucht ist die Ableitung der Stückkosten k(x) = K(x)/x.' }]
        };
    });

    gen('nachfrage_p', 'bwl_grenz', ['bwl'], () => {
        const a = rnd(100, 500), b = pick([0.5, 1, 2, 3]);
        const variant = rnd(0, 1);
        const terms = variant === 0 ? [[a, 0], [-b, 2]] : [[a, 0], [-b * 10, 1], [-b, 2]];
        const d = polyDeriv(terms);
        return {
            display: T`x(p) = ${polyTex(terms, 'p')}`,
            prompt: `Gegeben ist die Nachfragefunktion. Bestimme ${m(`x'(p)`)} (Variable ist ${m('p')}).`,
            variable: 'p',
            answer: { kind: 'expr', expr: polyExpr(d, 'p'), domain: [0.5, 20] },
            answerTex: T`x'(p) = ${polyTex(d, 'p')}`,
            inputHint: "x'(p) = … (mit p)",
            tips: ['Hier wird nach dem Preis p abgeleitet – genau wie sonst nach x.', 'Konstante fällt weg, Potenzregel für die p-Terme.'],
            steps: [D(T`x'(p) = ${polyTex(d, 'p')}`), 'x′(p) < 0: Mit steigendem Preis sinkt die Nachfrage.'],
            mistakes: []
        };
    });

    // ===== BWL: Optimierung =====
    gen('gewinnmax', 'bwl_opt', ['bwl'], () => {
        const a = pick([1, 2, 3, 5]), xs = rnd(5, 40), c = rnd(100, 900);
        const G = [[-a, 2], [2 * a * xs, 1], [-c, 0]];
        const Gmax = polyEval(G, xs);
        return {
            display: T`G(x) = ${polyTex(G)}`,
            prompt: 'Bei welcher Menge x wird der Gewinn maximal?',
            answer: { kind: 'num', values: [xs], tol: 1e-6 },
            answerTex: T`x^* = ${xs}\ \text{ME}, \quad G(${xs}) = ${fmt(Gmax)}\ \text{GE}`,
            inputHint: 'x = …',
            tips: ['Gewinnmaximum: G′(x) = 0 setzen.', `${m(T`G'(x) = ${polyTex(polyDeriv(G))} = 0`)}`],
            steps: [
                D(T`G'(x) = ${polyTex(polyDeriv(G))}`),
                D(T`G'(x) = 0 \;\Rightarrow\; x^* = \frac{${2 * a * xs}}{${2 * a}} = ${xs}`),
                `${m(T`G''(x) = ${-2 * a} < 0`)} → Maximum. Maximaler Gewinn: ${m(T`G(${xs}) = ${fmt(Gmax)}`)} GE.`
            ],
            mistakes: []
        };
    });

    gen('cournot', 'bwl_opt', ['bwl'], () => {
        const b = pick([1, 2, 3, 4, 5]), xc = rnd(5, 30), k = rnd(10, 60), Kf = rnd(100, 600);
        const a = k + 2 * b * xc;
        const pc = a - b * xc;
        const askPrice = Math.random() < 0.4;
        return {
            display: T`p(x) = ${polyTex([[a, 0], [-b, 1]])}, \qquad K(x) = ${polyTex([[k, 1], [Kf, 0]])}`,
            prompt: askPrice
                ? 'Ein Monopolist maximiert seinen Gewinn. Bestimme den Cournot-Preis p_C.'.replace('p_C', m('p_C'))
                : `Ein Monopolist maximiert seinen Gewinn. Bestimme die Cournot-Menge ${m('x_C')}.`,
            answer: { kind: 'num', values: [askPrice ? pc : xc], tol: 1e-6 },
            answerTex: T`x_C = ${xc}\ \text{ME}, \quad p_C = p(${xc}) = ${pc}\ \text{GE}`,
            inputHint: askPrice ? 'p = …' : 'x = …',
            tips: [
                'Gewinnmaximum beim Monopol: Grenzerlös = Grenzkosten, also E′(x) = K′(x).',
                `${m(T`E'(x) = ${polyTex([[a, 0], [-2 * b, 1]])}`)}, ${m(T`K'(x) = ${k}`)}`
            ],
            steps: [
                D(T`E(x) = ${polyTex([[a, 1], [-b, 2]])} \;\Rightarrow\; E'(x) = ${polyTex([[a, 0], [-2 * b, 1]])}`),
                D(T`E'(x) = K'(x): \; ${polyTex([[a, 0], [-2 * b, 1]])} = ${k} \;\Rightarrow\; x_C = ${xc}`),
                D(T`p_C = p(${xc}) = ${a} - ${b}\cdot ${xc} = ${pc}`)
            ],
            mistakes: askPrice ? [{ value: xc, msg: 'Das ist die Cournot-Menge. Setze sie noch in p(x) ein.' }] : [{ value: pc, msg: 'Das ist der Cournot-Preis. Gefragt ist die Menge.' }]
        };
    });

    gen('betriebsoptimum', 'bwl_opt', ['bwl'], () => {
        const a = pick([1, 2, 4, 5]), mOpt = rnd(3, 20), b = rnd(5, 40);
        const Kf = a * mOpt * mOpt;
        const pug = 2 * a * mOpt + b;
        const askPrice = Math.random() < 0.35;
        return {
            display: T`K(x) = ${polyTex([[a, 2], [b, 1], [Kf, 0]])}`,
            prompt: askPrice
                ? 'Bestimme die langfristige Preisuntergrenze (Minimum der Stückkosten).'
                : `Bestimme das Betriebsoptimum, also die Menge ${m('x')}, bei der die Stückkosten ${m(T`k(x) = \frac{K(x)}{x}`)} minimal sind.`,
            answer: { kind: 'num', values: [askPrice ? pug : mOpt], tol: 1e-6 },
            answerTex: T`x_{BO} = ${mOpt}\ \text{ME}, \quad k(${mOpt}) = ${pug}\ \text{GE/ME}`,
            inputHint: askPrice ? 'Preis eingeben' : 'x = …',
            tips: [
                `Stückkosten: ${m(T`k(x) = ${a === 1 ? '' : a}x + ${b} + \frac{${Kf}}{x}`)}`,
                `${m(T`k'(x) = ${a} - \frac{${Kf}}{x^2} = 0`)} nach x auflösen.`
            ],
            steps: [
                D(T`k(x) = ${a === 1 ? '' : a}x + ${b} + \frac{${Kf}}{x}`),
                D(T`k'(x) = ${a} - \frac{${Kf}}{x^{2}} = 0 \;\Rightarrow\; x^2 = ${Kf / a} \;\Rightarrow\; x = ${mOpt}`),
                D(T`k(${mOpt}) = ${a * mOpt} + ${b} + ${Kf / mOpt} = ${pug}`)
            ],
            mistakes: askPrice ? [{ value: mOpt, msg: 'Das ist die Menge im Betriebsoptimum. Gesucht ist k(x) an dieser Stelle.' }] : []
        };
    });

    gen('betriebsminimum', 'bwl_opt', ['bwl'], () => {
        const a = pick([1, 2]), mMin = rnd(2, 10), b = 2 * a * mMin;
        const c = a * mMin * mMin + rnd(5, 60);
        const Kf = rnd(100, 600);
        const pug = c - a * mMin * mMin;
        const askPrice = Math.random() < 0.4;
        const kv = [[a, 2], [-b, 1], [c, 0]];
        return {
            display: T`K(x) = ${polyTex([[a, 3], [-b, 2], [c, 1], [Kf, 0]])}`,
            prompt: askPrice
                ? 'Bestimme die kurzfristige Preisuntergrenze (Minimum der variablen Stückkosten).'
                : `Bestimme das Betriebsminimum, also die Menge ${m('x')}, bei der die variablen Stückkosten ${m(T`k_v(x)`)} minimal sind.`,
            answer: { kind: 'num', values: [askPrice ? pug : mMin], tol: 1e-6 },
            answerTex: T`x_{BM} = ${mMin}\ \text{ME}, \quad k_v(${mMin}) = ${pug}\ \text{GE/ME}`,
            inputHint: askPrice ? 'Preis eingeben' : 'x = …',
            tips: [
                `Variable Stückkosten: ${m(T`k_v(x) = \frac{K_v(x)}{x} = ${polyTex(kv)}`)} (ohne Fixkosten!)`,
                `${m(T`k_v'(x) = ${polyTex(polyDeriv(kv))} = 0`)}`
            ],
            steps: [
                D(T`k_v(x) = ${polyTex(kv)}`),
                D(T`k_v'(x) = ${polyTex(polyDeriv(kv))} = 0 \;\Rightarrow\; x = ${mMin}`),
                D(T`k_v(${mMin}) = ${pug}`)
            ],
            mistakes: askPrice ? [{ value: mMin, msg: 'Das ist die Menge im Betriebsminimum. Gesucht ist k_v(x) an dieser Stelle.' }] : []
        };
    });

    // ===== BWL: Elastizitäten =====
    gen('punktelastizitaet', 'bwl_elast', ['bwl'], () => {
        const b = pick([1, 2, 3, 4, 5]);
        const pMax = rnd(10, 40);
        const a = b * pMax;
        const p0 = rnd(2, pMax - 2);
        const x0 = a - b * p0;
        const eps = (-b * p0) / x0;
        const art = Math.abs(eps) > 1 ? 'elastisch (|ε| > 1)' : Math.abs(eps) < 1 ? 'unelastisch (|ε| < 1)' : 'proportional elastisch (|ε| = 1)';
        return {
            display: T`x(p) = ${polyTex([[a, 0], [-b, 1]], 'p')}, \qquad p_0 = ${p0}`,
            prompt: `Berechne die Preiselastizität der Nachfrage ${m(T`\varepsilon_{x,p}`)} im Punkt ${m(`p_0 = ${p0}`)} (auf 2 Nachkommastellen).`,
            answer: { kind: 'num', values: [eps], tol: 0.006 },
            answerTex: T`\varepsilon_{x,p}(${p0}) = ${fmt(Math.round(eps * 100) / 100)}`,
            inputHint: 'z.B. -0,75',
            tips: [
                `Punktelastizität: ${m(T`\varepsilon_{x,p} = x'(p)\cdot\frac{p}{x(p)}`)}`,
                `${m(`x'(p) = ${-b}`)}, ${m(`x(${p0}) = ${x0}`)}`
            ],
            steps: [
                D(T`x'(p) = ${-b}, \qquad x(${p0}) = ${a} - ${b}\cdot ${p0} = ${x0}`),
                D(T`\varepsilon_{x,p} = ${-b}\cdot\frac{${p0}}{${x0}} \approx ${fmt(Math.round(eps * 100) / 100)}`),
                `Die Nachfrage ist an dieser Stelle ${art}: Steigt der Preis um 1 %, sinkt die Nachfrage um ca. ${fmtPlain(Math.abs(eps), 2)} %.`
            ],
            mistakes: [{ value: -eps, msg: 'Vorzeichen prüfen: Bei normaler Nachfrage ist die Preiselastizität negativ.' }]
        };
    });

    gen('bogenelastizitaet', 'bwl_elast', ['bwl'], () => {
        const p1 = rnd(8, 30), dp = rnd(1, 5) * pick([1, -1]);
        const p2 = p1 + dp;
        const x1 = rnd(40, 200);
        const x2 = Math.max(5, x1 - dp * rnd(2, 10));
        const pAvg = (p1 + p2) / 2, xAvg = (x1 + x2) / 2;
        const eps = ((x2 - x1) / (p2 - p1)) * (pAvg / xAvg);
        return {
            display: T`\begin{array}{c|c|c} & \text{Preis } p & \text{Menge } x \\ \hline \text{vorher} & ${p1} & ${x1} \\ \text{nachher} & ${p2} & ${x2} \end{array}`,
            prompt: `Berechne die Bogenelastizität der Nachfrage mit der Mittelpunktformel (auf 2 Nachkommastellen).`,
            answer: { kind: 'num', values: [eps], tol: 0.006 },
            answerTex: T`\varepsilon_{x,p} \approx ${fmt(Math.round(eps * 100) / 100)}`,
            inputHint: 'z.B. -1,25',
            tips: [
                `Mittelpunktformel: ${m(T`\varepsilon_{x,p} = \frac{\Delta x}{\Delta p}\cdot\frac{\bar p}{\bar x}`)} mit ${m(T`\bar p = \frac{p_1+p_2}{2}`)}, ${m(T`\bar x = \frac{x_1+x_2}{2}`)}`,
                `${m(T`\Delta x = ${x2 - x1}`)}, ${m(T`\Delta p = ${p2 - p1}`)}, ${m(T`\bar p = ${fmt(pAvg)}`)}, ${m(T`\bar x = ${fmt(xAvg)}`)}`
            ],
            steps: [
                D(T`\Delta x = ${x2} - ${x1} = ${x2 - x1}, \qquad \Delta p = ${p2} - ${p1} = ${p2 - p1}`),
                D(T`\bar x = \frac{${x1} + ${x2}}{2} = ${fmt(xAvg)}, \qquad \bar p = \frac{${p1} + ${p2}}{2} = ${fmt(pAvg)}`),
                D(T`\varepsilon_{x,p} = \frac{${x2 - x1}}{${p2 - p1}}\cdot\frac{${fmt(pAvg)}}{${fmt(xAvg)}} \approx ${fmt(Math.round(eps * 100) / 100)}`)
            ],
            mistakes: [{ value: ((x2 - x1) / (p2 - p1)) * (p1 / x1), msg: 'Das ist die Elastizität mit den Ausgangswerten. Bei der Mittelpunktformel werden die Durchschnittswerte p̄ und x̄ verwendet.' }]
        };
    });

    // ---------- Auswahl ----------
    function generatorsFor(levelOrTopics) {
        if (Array.isArray(levelOrTopics)) return G.filter(g => levelOrTopics.includes(g.topic));
        return G.filter(g => g.levels.includes(levelOrTopics));
    }

    const Parser = root.MathParser || (typeof require === 'function' ? require('./parser.js') : null);

    // Ein "typischer Fehler", der zufällig gleich der Lösung ist, wird verworfen
    function isSameAsAnswer(task, mk) {
        if (task.answer.kind === 'num') {
            return !('value' in mk) || !isFinite(mk.value) || task.answer.values.some(v => Math.abs(v - mk.value) <= task.answer.tol);
        }
        if (!mk.expr || !Parser) return false;
        try {
            return Parser.equivalent(Parser.parse(mk.expr, task.variable), Parser.parse(task.answer.expr, task.variable), task.answer.domain);
        } catch (e) {
            return true;
        }
    }

    // "A, \qquad B" auf zwei Zeilen setzen, damit es auch auf schmalen Bildschirmen passt
    const stack = (tex) => (tex.includes(', \\qquad ') ? '\\begin{gathered}' + tex.split(', \\qquad ').join(' \\\\ ') + '\\end{gathered}' : tex);

    function make(g) {
        const task = g.make();
        task.display = stack(task.display);
        task.steps = task.steps.map(st => (st.startsWith('\\[') ? '\\[' + stack(st.slice(2, -2)) + '\\]' : st));
        task.gen = g.id;
        task.topic = g.topic;
        task.variable = task.variable || 'x';
        task.mistakes = task.mistakes || [];
        task.answer.domain = task.answer.domain || [-3, 3];
        task.mistakes = task.mistakes.filter(mk => !isSameAsAnswer(task, mk));
        return task;
    }

    /**
     * Wählt eine Aufgabe aus. weights: Map gen-id -> Gewicht (für "Schwächen üben").
     * avoid: zuletzt gestellte Generator-IDs, um Wiederholungen zu vermeiden.
     */
    function generate(selection, opts) {
        opts = opts || {};
        let pool = generatorsFor(selection);
        if (pool.length === 0) pool = generatorsFor('easy');
        if (pool.length > 2 && opts.avoid) {
            const filtered = pool.filter(g => !opts.avoid.includes(g.id));
            if (filtered.length) pool = filtered;
        }
        let g;
        if (opts.weights) {
            const ws = pool.map(x => opts.weights(x));
            const total = ws.reduce((a, b) => a + b, 0);
            let r = Math.random() * total;
            g = pool[pool.length - 1];
            for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) { g = pool[i]; break; } }
        } else {
            g = pick(pool);
        }
        return make(g);
    }

    const api = { TOPICS, LEVELS, GENERATORS: G, generate, generatorsFor, make };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.TaskBank = api;
})(typeof window !== 'undefined' ? window : globalThis);
