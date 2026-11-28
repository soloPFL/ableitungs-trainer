/*
 * Kleiner Ausdrucks-Parser für den Ableitungs-Trainer.
 * Versteht typische Schülereingaben wie "6x^2 + 3", "2x·e^(x²)", "1/(2√x)",
 * "-sin(3x)*3", "\frac{1}{x}" oder "K'(x) = 12" und kann sie auswerten,
 * vergleichen (numerisch an vielen Stellen) und als LaTeX darstellen.
 */
(function (root) {
    'use strict';

    const FUNCTIONS = ['sqrt', 'wurzel', 'sin', 'cos', 'tan', 'ln', 'log', 'exp', 'abs'];
    const FN_ALIAS = { wurzel: 'sqrt' };
    const SUPERSCRIPTS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };

    class ParseError extends Error {}

    // ---------- Vorverarbeitung ----------
    function preprocess(input) {
        let s = String(input);

        // Präfix wie "f'(x) =", "K'(x)=", "y =", "x =" entfernen (alles bis zum letzten "=")
        const eq = s.lastIndexOf('=');
        if (eq !== -1) s = s.slice(eq + 1);

        s = s.replace(/\{,\}/g, ',');
        s = s.replace(/\{,\}/g, ',');

        // LaTeX-Schreibweisen
        for (let i = 0; i < 6; i++) {
            s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))');
            s = s.replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, '((($2))^(1/($1)))');
            s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)');
            s = s.replace(/\^\s*\{([^{}]*)\}/g, '^($1)');
        }
        s = s.replace(/\\left|\\right/g, '');
        s = s.replace(/\\cdot|\\times/g, '*');
        s = s.replace(/\\pi/g, 'pi');
        s = s.replace(/\\(sin|cos|tan|ln|log|exp)/g, '$1');
        s = s.replace(/\\[,;!: ]/g, ' ');
        s = s.replace(/\\/g, '');
        s = s.replace(/[{\[]/g, '(').replace(/[}\]]/g, ')');

        // Unicode
        s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, m => '^(' + m.split('').map(c => SUPERSCRIPTS[c]).join('') + ')');
        s = s.replace(/[·×⋅∙]/g, '*');
        s = s.replace(/÷|:/g, '/');
        s = s.replace(/[−–—]/g, '-');
        s = s.replace(/π/g, 'pi');
        s = s.replace(/√/g, 'sqrt');
        s = s.replace(/\*\*/g, '^');

        // Dezimalkomma
        s = s.replace(/(\d),(\d)/g, '$1.$2');

        return s.trim();
    }

    // ---------- Tokenizer ----------
    function tokenize(s, variable) {
        const tokens = [];
        let i = 0;
        while (i < s.length) {
            const c = s[i];
            if (/\s/.test(c)) { i++; continue; }
            if (/[0-9.]/.test(c)) {
                let j = i;
                while (j < s.length && /[0-9.]/.test(s[j])) j++;
                const raw = s.slice(i, j);
                if ((raw.match(/\./g) || []).length > 1 || raw === '.') throw new ParseError('Ungültige Zahl „' + raw + '“');
                tokens.push({ type: 'num', value: parseFloat(raw) });
                i = j;
                continue;
            }
            if (/[a-zA-ZäöüÄÖÜß]/.test(c)) {
                let j = i;
                while (j < s.length && /[a-zA-ZäöüÄÖÜß]/.test(s[j])) j++;
                const word = s.slice(i, j).toLowerCase();
                // Wort in bekannte Bestandteile zerlegen: "xsinx" -> x, sin, x
                let k = 0;
                while (k < word.length) {
                    const fn = FUNCTIONS.find(f => word.startsWith(f, k));
                    if (fn) {
                        tokens.push({ type: 'fn', value: FN_ALIAS[fn] || fn });
                        k += fn.length;
                    } else if (word.startsWith('pi', k)) {
                        tokens.push({ type: 'const', value: 'pi' });
                        k += 2;
                    } else if (word[k] === 'e') {
                        tokens.push({ type: 'const', value: 'e' });
                        k += 1;
                    } else if (word[k] === variable) {
                        tokens.push({ type: 'var' });
                        k += 1;
                    } else {
                        throw new ParseError('Unbekanntes Zeichen „' + word[k] + '“ (Variable ist ' + variable + ')');
                    }
                }
                i = j;
                continue;
            }
            if ('+-*/^()|'.includes(c)) {
                tokens.push({ type: 'op', value: c });
                i++;
                continue;
            }
            if (c === "'") { i++; continue; }
            throw new ParseError('Unbekanntes Zeichen „' + c + '“');
        }
        return tokens;
    }

    // ---------- Parser (rekursiver Abstieg) ----------
    function parseTokens(tokens) {
        let pos = 0;
        let absDepth = 0;
        const peek = () => tokens[pos];
        const isOp = (v) => peek() && peek().type === 'op' && peek().value === v;

        function expect(v) {
            if (!isOp(v)) throw new ParseError(v === ')' ? 'Schließende Klammer fehlt' : '„' + v + '“ erwartet');
            pos++;
        }

        function startsPrimary(t) {
            if (!t) return false;
            if (t.type === 'num' || t.type === 'var' || t.type === 'const' || t.type === 'fn') return true;
            if (t.type === 'op' && t.value === '(') return true;
            if (t.type === 'op' && t.value === '|' && absDepth === 0) return true;
            return false;
        }

        function parseExpr() {
            let node = parseTerm();
            while (isOp('+') || isOp('-')) {
                const op = tokens[pos++].value;
                node = { t: 'bin', op, a: node, b: parseTerm() };
            }
            return node;
        }

        function parseTerm() {
            let node = parseUnary();
            for (;;) {
                if (isOp('*') || isOp('/')) {
                    const op = tokens[pos++].value;
                    node = { t: 'bin', op, a: node, b: parseUnary() };
                } else if (startsPrimary(peek())) {
                    // implizite Multiplikation: 2x, 3sin(x), (x+1)(x-1)
                    node = { t: 'bin', op: '*', a: node, b: parsePower(), implicit: true };
                } else {
                    break;
                }
            }
            return node;
        }

        function parseUnary() {
            if (isOp('-')) { pos++; return { t: 'neg', a: parseUnary() }; }
            if (isOp('+')) { pos++; return parseUnary(); }
            return parsePower();
        }

        function parsePower() {
            const base = parsePrimary();
            if (isOp('^')) {
                pos++;
                return { t: 'bin', op: '^', a: base, b: parseUnaryNoImplicit() };
            }
            return base;
        }

        // Exponent: rechtsassoziativ, ohne implizite Multiplikation ("e^2x" = e^2 · x wie üblich)
        function parseUnaryNoImplicit() {
            if (isOp('-')) { pos++; return { t: 'neg', a: parseUnaryNoImplicit() }; }
            if (isOp('+')) { pos++; return parseUnaryNoImplicit(); }
            return parsePower();
        }

        function parsePrimary() {
            const t = peek();
            if (!t) throw new ParseError('Eingabe ist unvollständig');
            if (t.type === 'num') { pos++; return { t: 'num', v: t.value }; }
            if (t.type === 'var') { pos++; return { t: 'var' }; }
            if (t.type === 'const') { pos++; return { t: 'const', name: t.value }; }
            if (t.type === 'fn') {
                pos++;
                let arg;
                if (isOp('(')) {
                    pos++;
                    arg = parseExpr();
                    expect(')');
                    // sin(x)^2 -> (sin x)^2
                } else {
                    // "ln x", "sin 2x": Argument ist ein einfaches Produkt ohne + / -
                    if (!startsPrimary(peek())) throw new ParseError('Argument für ' + t.value + ' fehlt');
                    arg = parsePower();
                    while (peek() && (peek().type === 'num' || peek().type === 'var' || peek().type === 'const')) {
                        arg = { t: 'bin', op: '*', a: arg, b: parsePower(), implicit: true };
                    }
                }
                return { t: 'fn', name: t.value, a: arg };
            }
            if (t.type === 'op' && t.value === '(') {
                pos++;
                const e = parseExpr();
                expect(')');
                return { t: 'paren', a: e };
            }
            if (t.type === 'op' && t.value === '|') {
                pos++;
                absDepth++;
                const e = parseExpr();
                absDepth--;
                expect('|');
                return { t: 'fn', name: 'abs', a: e };
            }
            if (t.type === 'op' && t.value === ')') throw new ParseError('Zu viele schließende Klammern');
            throw new ParseError('Unerwartetes „' + t.value + '“');
        }

        if (tokens.length === 0) throw new ParseError('Bitte gib einen Ausdruck ein');
        const ast = parseExpr();
        if (pos < tokens.length) {
            const t = tokens[pos];
            if (t.type === 'op' && t.value === ')') throw new ParseError('Zu viele schließende Klammern');
            throw new ParseError('Unerwartetes „' + (t.value !== undefined ? t.value : t.type) + '“');
        }
        return ast;
    }

    function parse(input, variable) {
        variable = variable || 'x';
        const pre = preprocess(input);
        return parseTokens(tokenize(pre, variable));
    }

    // ---------- Auswertung ----------
    function evaluate(node, x) {
        switch (node.t) {
            case 'num': return node.v;
            case 'var': return x;
            case 'const': return node.name === 'e' ? Math.E : Math.PI;
            case 'paren': return evaluate(node.a, x);
            case 'neg': return -evaluate(node.a, x);
            case 'bin': {
                const a = evaluate(node.a, x);
                const b = evaluate(node.b, x);
                switch (node.op) {
                    case '+': return a + b;
                    case '-': return a - b;
                    case '*': return a * b;
                    case '/': return a / b;
                    case '^': return powReal(a, b);
                }
                break;
            }
            case 'fn': {
                const a = evaluate(node.a, x);
                switch (node.name) {
                    case 'sqrt': return Math.sqrt(a);
                    case 'sin': return Math.sin(a);
                    case 'cos': return Math.cos(a);
                    case 'tan': return Math.tan(a);
                    case 'ln': return Math.log(a);
                    case 'log': return Math.log10(a);
                    case 'exp': return Math.exp(a);
                    case 'abs': return Math.abs(a);
                }
            }
        }
        return NaN;
    }

    // x^(1/3) auch für negative x
    function powReal(a, b) {
        if (a < 0 && !Number.isInteger(b)) {
            for (const q of [3, 5, 7]) {
                const p = b * q;
                if (Math.abs(p - Math.round(p)) < 1e-9 && Math.round(p) % 2 !== 0) {
                    return -Math.pow(-a, b);
                }
            }
        }
        return Math.pow(a, b);
    }

    function containsVar(node) {
        if (!node) return false;
        if (node.t === 'var') return true;
        return containsVar(node.a) || containsVar(node.b);
    }

    // ---------- Vergleich ----------
    function close(a, b, relTol) {
        return Math.abs(a - b) <= relTol * Math.max(1, Math.abs(a), Math.abs(b));
    }

    /**
     * Prüft, ob zwei Ausdrücke gleichwertig sind, indem beide an vielen Stellen ausgewertet werden.
     * domain: [min, max] für Testpunkte.
     */
    function equivalent(astA, astB, domain) {
        const [lo, hi] = domain || [-4, 4];
        let checked = 0;
        const points = [];
        for (let i = 0; i < 40; i++) {
            // deterministische, "krumme" Stellen
            const t = (i * 0.6180339887 + 0.137) % 1;
            points.push(lo + (hi - lo) * t);
        }
        for (const x of points) {
            const a = evaluate(astA, x);
            const b = evaluate(astB, x);
            if (!isFinite(b) || Math.abs(b) > 1e12) continue;
            if (!isFinite(a)) return false;
            if (!close(a, b, 1e-6)) return false;
            checked++;
            if (checked >= 12) break;
        }
        return checked >= 4;
    }

    // ---------- LaTeX-Ausgabe für die Live-Vorschau ----------
    const PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };

    function prec(node) {
        if (node.t === 'bin') return PREC[node.op];
        if (node.t === 'neg') return 1.5;
        return 5;
    }

    function toTex(node, variable) {
        variable = variable || 'x';
        const tx = (n) => toTex(n, variable);
        switch (node.t) {
            case 'num': return formatNum(node.v);
            case 'var': return variable;
            case 'const': return node.name === 'e' ? 'e' : '\\pi';
            case 'paren': return '\\left(' + tx(node.a) + '\\right)';
            case 'neg': {
                const inner = tx(node.a);
                return '-' + (prec(node.a) <= 1.5 ? '\\left(' + inner + '\\right)' : inner);
            }
            case 'bin': {
                const op = node.op;
                if (op === '/') return '\\frac{' + tx(stripParen(node.a)) + '}{' + tx(stripParen(node.b)) + '}';
                if (op === '^') {
                    const base = node.a;
                    let bt = tx(base);
                    if (prec(base) < 5 || base.t === 'fn') bt = '\\left(' + bt + '\\right)';
                    return '{' + bt + '}^{' + tx(stripParen(node.b)) + '}';
                }
                const a = tx(node.a);
                let b = tx(node.b);
                if (op === '*') {
                    const left = prec(node.a) < 1.5 ? '\\left(' + a + '\\right)' : a;
                    const right = prec(node.b) < 2 ? '\\left(' + b + '\\right)' : b;
                    const useDot = !node.implicit || /^[0-9]/.test(right) || /^-/.test(right);
                    return left + (useDot ? ' \\cdot ' : ' ') + right;
                }
                if (op === '-' && prec(node.b) <= 1.5) b = '\\left(' + b + '\\right)';
                return a + ' ' + op + ' ' + b;
            }
            case 'fn': {
                const arg = tx(stripParen(node.a));
                if (node.name === 'sqrt') return '\\sqrt{' + arg + '}';
                if (node.name === 'abs') return '\\left|' + arg + '\\right|';
                if (node.name === 'exp') return 'e^{' + arg + '}';
                return '\\' + node.name + '\\left(' + arg + '\\right)';
            }
        }
        return '';
    }

    function stripParen(n) {
        return n.t === 'paren' ? n.a : n;
    }

    function formatNum(v) {
        if (Number.isInteger(v)) return String(v);
        return String(+v.toFixed(6)).replace('.', '{,}');
    }

    const api = { parse, evaluate, equivalent, toTex, containsVar, preprocess, ParseError };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.MathParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
