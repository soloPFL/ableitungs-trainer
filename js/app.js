/* Ableitungs-Trainer – Oberfläche */
(function () {
    'use strict';

    const P = window.MathParser;
    const TB = window.TaskBank;
    const $ = (id) => document.getElementById(id);
    const STORE_KEY = 'ableitungs-trainer-v2';
    // Unveränderte Formelübersicht (vor dem Setzen durch MathJax) für Druck und LaTeX-Export
    const FORMULA_SOURCE = document.getElementById('formulaBody').innerHTML;

    // ---------- Speicher ----------
    const defaultState = () => ({
        settings: { level: 'easy', topics: ['potenz', 'summe'], theme: 'auto', weak: false, keyboard: null },
        gens: {},        // pro Generator: { a: Versuche, c: richtig }
        topics: {},      // pro Thema: { a, c }
        bestStreak: 0,
        history: []      // letzte bearbeitete Aufgaben (für das Arbeitsblatt)
    });

    let store = load();
    function load() {
        try {
            const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
            if (s && s.settings) return Object.assign(defaultState(), s, { settings: Object.assign(defaultState().settings, s.settings) });
        } catch (e) { /* ignorieren */ }
        return defaultState();
    }
    function save() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* z.B. privater Modus */ }
    }

    // ---------- Zustand ----------
    const state = {
        mode: 'practice',
        task: null,
        attempted: false,  // erster Versuch schon gewertet?
        solved: false,
        revealed: false,
        tipLevel: 0,
        session: { correct: 0, total: 0, streak: 0 },
        recentGens: [],
        test: null
    };

    // ---------- MathJax ----------
    let mjQueue = Promise.resolve();
    function typeset(elements) {
        const els = (Array.isArray(elements) ? elements : [elements]).filter(Boolean);
        if (!window.MathJax || !window.MathJax.typesetPromise) return Promise.resolve();
        mjQueue = mjQueue.then(() => {
            try { MathJax.typesetClear(els); } catch (e) { /* ignorieren */ }
            return MathJax.typesetPromise(els);
        }).catch((err) => console.warn('MathJax:', err));
        return mjQueue;
    }
    document.addEventListener('mathjax-ready', () => typeset([document.body]));

    function setMath(el, html) {
        if (window.MathJax && MathJax.typesetClear) { try { MathJax.typesetClear([el]); } catch (e) { /* */ } }
        el.innerHTML = html;
        return typeset(el);
    }


    // ---------- Formeln für schmale Bildschirme umbrechen ----------
    const narrow = () => window.matchMedia('(max-width: 700px)').matches;

    // Teilt eine Formel auf oberster Ebene (nicht in Klammern) vor bestimmten Trennstellen
    function splitTopLevel(tex) {
        const parts = [];
        let depth = 0, start = 0, eqCount = 0;
        for (let i = 0; i < tex.length; i++) {
            const c = tex[i];
            if (c === '{') depth++;
            else if (c === '}') depth--;
            if (depth !== 0) continue;
            const rest = tex.slice(i);
            let cut = null, skip = 0;
            if (rest.startsWith(', \\qquad ')) { cut = i; skip = 9; }
            else if (rest.startsWith(', \\quad ')) { cut = i; skip = 8; }
            else if (rest.startsWith(' \;\\Rightarrow\; ') || rest.startsWith(' \;\\Leftrightarrow\; ')) { cut = i; skip = 1; }
            else if (rest.startsWith(' = ') && ++eqCount >= 2) { cut = i; skip = 1; }
            if (cut !== null) { parts.push(tex.slice(start, cut)); start = cut + skip; i = start - 1; }
        }
        parts.push(tex.slice(start));
        return parts.map(p => p.trim()).filter(Boolean);
    }

    function fitTex(tex) {
        if (!narrow() || tex.includes('\\begin{') || tex.length < 38) return tex;
        let parts = splitTopLevel(tex);
        if (parts.length === 1 && tex.length > 55) {
            // Lange einzelne Gleichung: linke Seite in eine eigene Zeile
            const i = tex.indexOf(' = ');
            if (i > 0 && i < 20) parts = [tex.slice(0, i) + ' =', tex.slice(i + 3)];
        }
        return parts.length > 1 ? '\\begin{gathered}' + parts.join(' \\\\ ') + '\\end{gathered}' : tex;
    }

    const fitBlocks = (html) => html.replace(/\\\[([\s\S]*?)\\\]/g, (m, tex) => '\\[' + fitTex(tex) + '\\]');

    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    // ---------- Auswahl ----------
    function selection() {
        const s = store.settings;
        if (s.level === 'custom') return s.topics.length ? s.topics : ['potenz'];
        return s.level;
    }

    function weightFn() {
        if (!store.settings.weak) return null;
        return (g) => {
            const st = store.gens[g.id];
            if (!st || st.a === 0) return 1.5; // Unbekanntes ruhig öfter
            const errRate = 1 - st.c / st.a;
            return 0.5 + errRate * 3;
        };
    }

    function newTask() {
        const task = TB.generate(selection(), { avoid: state.recentGens, weights: weightFn() });
        state.recentGens.push(task.gen);
        if (state.recentGens.length > 3) state.recentGens.shift();
        showTask(task);
    }

    function showTask(task) {
        state.task = task;
        state.attempted = false;
        state.solved = false;
        state.revealed = false;
        state.tipLevel = 0;

        $('topicBadge').textContent = TB.TOPICS[task.topic];
        setMath($('taskPrompt'), task.prompt);
        setMath($('functionDisplay'), '\\[' + fitTex(task.display) + '\\]');
        $('functionDisplay').classList.remove('fade-in');
        void $('functionDisplay').offsetWidth;
        $('functionDisplay').classList.add('fade-in');

        const input = $('userAnswer');
        input.value = '';
        input.placeholder = task.inputHint || (task.variable === 'p' ? 'Deine Lösung, z.B. -2p' : 'Deine Lösung, z.B. 6x^2 + 3');
        $('preview').innerHTML = '';
        hide('feedback'); hide('tipContainer'); hide('solutionContainer');
        $('tipBtn').textContent = 'Tipp';
        $('tipBtn').disabled = false;
        $('checkBtn').disabled = false;
        $('nextBtn').textContent = state.mode === 'test' ? 'Überspringen' : 'Neue Aufgabe';
        renderKeyboard();
        if (state.mode === 'test') updateTestProgress();
        if (!isTouch()) input.focus({ preventScroll: true });
    }

    const hide = (id) => { $(id).hidden = true; };
    const show = (id) => { const el = $(id); el.hidden = false; el.classList.remove('fade-in'); void el.offsetWidth; el.classList.add('fade-in'); };
    const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

    // ---------- Prüfen ----------
    function evaluateAnswer(task, raw) {
        const text = raw.trim();
        if (!text) return { status: 'empty' };
        if (task.answer.kind === 'num') {
            // Zahlen, auch mehrere, z.B. "x1 = -1; x2 = 3"
            const parts = text.split(/;|\bund\b|\|/i).map(s => s.trim()).filter(Boolean);
            const values = [];
            for (const part of parts) {
                let ast;
                try { ast = P.parse(part, task.variable); } catch (e) { return { status: 'syntax', msg: e.message }; }
                if (P.containsVar(ast)) return { status: 'syntax', msg: 'Hier ist eine Zahl gefragt, kein Term.' };
                values.push(P.evaluate(ast, 0));
            }
            if (values.some(v => !isFinite(v))) return { status: 'syntax', msg: 'Das ist keine gültige Zahl.' };
            const expected = task.answer.values;
            const tol = task.answer.tol;
            const match = (a, b) => Math.abs(a - b) <= tol * Math.max(1, tol < 0.01 ? Math.abs(b) : 1);
            const allFound = expected.every(e => values.some(v => match(v, e)));
            const noExtra = values.every(v => expected.some(e => match(v, e)));
            if (allFound && noExtra) return { status: 'correct' };
            if (values.length < expected.length && values.every(v => expected.some(e => match(v, e)))) {
                return { status: 'wrong', msg: `Teilweise richtig – es gibt ${expected.length} Lösungen.` };
            }
            for (const mk of task.mistakes) {
                if ('value' in mk && values.length === 1 && match(values[0], mk.value)) return { status: 'wrong', msg: mk.msg };
            }
            return { status: 'wrong' };
        }
        let ast;
        try { ast = P.parse(text, task.variable); } catch (e) { return { status: 'syntax', msg: e.message }; }
        const correct = P.parse(task.answer.expr, task.variable);
        if (P.equivalent(ast, correct, task.answer.domain)) return { status: 'correct' };
        for (const mk of task.mistakes) {
            if (!mk.expr) continue;
            try {
                if (P.equivalent(ast, P.parse(mk.expr, task.variable), task.answer.domain)) return { status: 'wrong', msg: mk.msg };
            } catch (e) { /* ignorieren */ }
        }
        if (/\^\s*-?\d+(\.\d+)?\s*[a-z(]/i.test(P.preprocess(text))) {
            return { status: 'wrong', msg: 'Achtung: „e^2x“ bedeutet e²·x. Setze längere Exponenten in Klammern, z.B. e^(2x).' };
        }
        return { status: 'wrong' };
    }

    function checkAnswer() {
        const task = state.task;
        if (!task) return;
        if (state.mode === 'practice' && state.solved) { newTask(); return; }
        const input = $('userAnswer');
        const res = evaluateAnswer(task, input.value);

        if (res.status === 'empty') {
            feedback('err', 'Bitte gib zuerst eine Antwort ein.');
            input.focus();
            return;
        }
        if (res.status === 'syntax') {
            feedback('err', 'Die Eingabe konnte nicht gelesen werden.', res.msg + ' – sieh dir die Vorschau unter dem Eingabefeld an.');
            shake(input);
            return;
        }

        if (state.mode === 'test') { recordTestAnswer(res.status === 'correct', input.value); return; }

        const correct = res.status === 'correct';
        if (!state.attempted && !state.revealed) {
            record(task, correct);
            state.attempted = true;
        }
        if (correct) {
            state.solved = true;
            const praise = ['Richtig! 🎉', 'Super, stimmt! ✅', 'Genau so! 💪', 'Perfekt! ⭐'];
            const extra = state.tipLevel > 0 || state.revealed ? 'Beim nächsten Mal schaffst du es bestimmt ohne Hilfe.' : (state.session.streak >= 3 ? `${state.session.streak} richtige in Folge! 🔥` : '');
            feedback('ok', praise[Math.floor(Math.random() * praise.length)], extra + ' <span class="hint">(Enter: nächste Aufgabe)</span>');
            $('nextBtn').textContent = 'Nächste Aufgabe';
            $('nextBtn').focus({ preventScroll: true });
        } else {
            const tipHint = state.tipLevel < state.task.tips.length ? ' Versuch es nochmal oder hol dir einen Tipp.' : ' Versuch es nochmal oder sieh dir die Lösung an.';
            feedback('err', 'Leider nicht richtig.', (res.msg ? res.msg : '') + tipHint);
            shake(input);
        }
    }

    function shake(el) {
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
    }

    function feedback(kind, title, detail) {
        const el = $('feedback');
        el.className = 'feedback ' + kind;
        el.setAttribute('role', kind === 'err' ? 'alert' : 'status');
        setMath(el, esc(title) + (detail ? `<span class="detail">${detail}</span>` : ''));
        show('feedback');
    }

    function record(task, correct) {
        const g = store.gens[task.gen] || (store.gens[task.gen] = { a: 0, c: 0 });
        const t = store.topics[task.topic] || (store.topics[task.topic] = { a: 0, c: 0 });
        g.a++; t.a++;
        if (correct) { g.c++; t.c++; }
        state.session.total++;
        if (correct) {
            state.session.correct++;
            state.session.streak++;
            store.bestStreak = Math.max(store.bestStreak, state.session.streak);
        } else {
            state.session.streak = 0;
        }
        addHistory(task);
        save();
        updateStats();
    }

    function addHistory(task) {
        store.history.push({ topic: task.topic, prompt: task.prompt, display: task.display, answerTex: task.answerTex, steps: task.steps });
        if (store.history.length > 30) store.history.splice(0, store.history.length - 30);
    }

    // Lösungsschritte ohne letzten Schritt, wenn dieser schon das Endergebnis ist
    function solutionSteps(task) {
        const final = '\\[' + task.answerTex + '\\]';
        const steps = task.steps.slice();
        if (steps.length > 1 && steps[steps.length - 1].trim() === final) steps.pop();
        return steps;
    }

    // ---------- Tipps & Lösung ----------
    function showTip() {
        const task = state.task;
        if (!task || state.mode === 'test') return;
        if (state.tipLevel >= task.tips.length) { showSolution(); return; }
        state.tipLevel++;
        const html = task.tips.slice(0, state.tipLevel)
            .map((t, i) => `<p><span class="tip-step">Tipp ${i + 1}:</span> ${t}</p>`).join('');
        setMath($('tipContent'), html);
        show('tipContainer');
        $('tipBtn').textContent = state.tipLevel < task.tips.length ? `Tipp ${state.tipLevel + 1}` : 'Zur Lösung';
    }

    function showSolution() {
        const task = state.task;
        if (!task || state.mode === 'test') return;
        if (!state.attempted && !state.solved) {
            // Lösung angesehen ohne eigene richtige Antwort: zählt als nicht gelöst
            record(task, false);
            state.attempted = true;
        }
        state.revealed = true;
        const html = solutionSteps(task).map(s => `<div class="solution-step">${fitBlocks(s)}</div>`).join('') +
            `<div class="solution-final">${'\\[' + fitTex(task.answerTex) + '\\]'}</div>`;
        setMath($('solutionContent'), html);
        show('solutionContainer');
        $('tipBtn').disabled = true;
        $('solutionContainer').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // ---------- Statistik ----------
    function updateStats() {
        const s = state.session;
        $('correctCount').textContent = s.correct;
        $('totalCount').textContent = s.total;
        $('successRate').textContent = s.total ? Math.round((s.correct / s.total) * 100) + '%' : '–';
        $('streak').textContent = s.streak;
        $('bestStreak').textContent = store.bestStreak;
        renderTopicStats();
    }

    function renderTopicStats() {
        const rows = Object.keys(TB.TOPICS).filter(k => store.topics[k] && store.topics[k].a > 0).map(k => {
            const t = store.topics[k];
            const pct = Math.round((t.c / t.a) * 100);
            const cls = pct < 50 ? 'low' : pct < 75 ? 'mid' : '';
            return `<div class="topic-row"><span>${esc(TB.TOPICS[k])}</span><div class="bar ${cls}" role="img" aria-label="${pct} Prozent richtig"><span style="width:${pct}%"></span></div><span>${t.c}/${t.a}</span></div>`;
        });
        $('topicStats').innerHTML = rows.length ? rows.join('') : '<p class="topic-empty">Noch keine Aufgaben bearbeitet. Deine Ergebnisse werden auf diesem Gerät gespeichert.</p>';
    }

    // ---------- Stufen & Themen ----------
    function selectLevel(level) {
        store.settings.level = level;
        save();
        document.querySelectorAll('.difficulty-btn').forEach(b => {
            const on = b.dataset.level === level;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on);
        });
        $('topicPanel').hidden = level !== 'custom';
        if (state.mode === 'test') startTest(); else newTask();
    }

    function renderTopicChips() {
        $('topicChips').innerHTML = Object.entries(TB.TOPICS).map(([k, name]) =>
            `<label class="chip"><input type="checkbox" value="${k}" ${store.settings.topics.includes(k) ? 'checked' : ''}> ${esc(name)}</label>`).join('');
        $('topicChips').addEventListener('change', () => {
            store.settings.topics = [...$('topicChips').querySelectorAll('input:checked')].map(i => i.value);
            save();
            if (store.settings.topics.length) { if (state.mode === 'test') startTest(); else newTask(); }
        });
    }

    // ---------- Testmodus ----------
    const TEST_LEN = 10;

    function setMode(mode) {
        state.mode = mode;
        document.querySelectorAll('.mode-tab').forEach(t => {
            const on = t.dataset.mode === mode;
            t.classList.toggle('active', on);
            t.setAttribute('aria-selected', on);
        });
        document.querySelectorAll('.practice-only').forEach(el => { el.hidden = mode === 'test'; });
        $('testProgress').hidden = mode !== 'test';
        if (mode === 'test') startTest(); else { state.test = null; newTask(); }
    }

    function startTest() {
        const tasks = [];
        const avoid = [];
        for (let i = 0; i < TEST_LEN; i++) {
            const t = TB.generate(selection(), { avoid: avoid.slice(-3) });
            avoid.push(t.gen);
            tasks.push(t);
        }
        state.test = { tasks, index: 0, answers: [], start: Date.now() };
        showTask(tasks[0]);
    }

    function updateTestProgress() {
        $('testProgress').textContent = `Aufgabe ${state.test.index + 1} / ${TEST_LEN}`;
    }

    function recordTestAnswer(correct, answer) {
        const t = state.test;
        t.answers.push({ correct, answer });
        record(state.task, correct);
        t.index++;
        if (t.index >= TEST_LEN) finishTest(); else showTask(t.tasks[t.index]);
    }

    function finishTest() {
        const t = state.test;
        const n = t.answers.filter(a => a.correct).length;
        const pct = Math.round((n / TEST_LEN) * 100);
        const note = pct >= 92 ? '1' : pct >= 81 ? '2' : pct >= 67 ? '3' : pct >= 50 ? '4' : pct >= 30 ? '5' : '6';
        const secs = Math.round((Date.now() - t.start) / 1000);
        const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} min`;
        const items = t.tasks.map((task, i) => {
            const a = t.answers[i];
            return `<div class="result-item ${a.correct ? 'ok' : 'err'}">
                <div class="ri-head"><span>${i + 1}. ${esc(TB.TOPICS[task.topic])}</span><span>${a.correct ? '✅' : '❌'}</span></div>
                <div class="ri-row">${task.prompt}</div>
                <div class="ri-row">\\[${fitTex(task.display)}\\]</div>
                <div class="ri-row">Deine Antwort: <code>${a.answer ? esc(a.answer) : '– übersprungen –'}</code></div>
                ${a.correct ? '' : `<div class="ri-row">Richtig: \\[${fitTex(task.answerTex)}\\]</div>`}
            </div>`;
        }).join('');
        const body = `<div class="grade"><div class="grade-value">${n} / ${TEST_LEN}</div>
            <div class="grade-text">${pct}% richtig · Note ${note} · Zeit ${time}</div></div>
            ${items}
            <div class="buttons-container"><button class="action-btn btn-primary" type="button" id="testAgain">Neuer Test</button>
            <button class="action-btn btn-outline" type="button" id="testPractice">Weiter üben</button></div>`;
        openModal('resultModal');
        setMath($('resultBody'), body);
        $('testAgain').onclick = () => { closeModal('resultModal'); startTest(); };
        $('testPractice').onclick = () => { closeModal('resultModal'); setMode('practice'); };
    }

    // ---------- Live-Vorschau ----------
    let previewTimer = null;
    function updatePreview() {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(() => {
            const text = $('userAnswer').value;
            const task = state.task;
            if (!text.trim() || !task) { $('preview').innerHTML = ''; return; }
            try {
                const parts = task.answer.kind === 'num' ? text.split(/;|\bund\b|\|/i).filter(s => s.trim()) : [text];
                const tex = parts.map(p => P.toTex(P.parse(p, task.variable), task.variable)).join(';\\quad ');
                setMath($('preview'), '\\(' + tex + '\\)');
            } catch (e) {
                $('preview').innerHTML = `<span class="preview-error">${esc(e.message)}</span>`;
            }
        }, 120);
    }

    // ---------- Mathe-Tastenleiste ----------
    function renderKeyboard() {
        const v = state.task ? state.task.variable : 'x';
        const keys = [
            [v, v], ['^', '^'], ['x²', '^2'], ['√', 'sqrt('], ['(', '('], [')', ')'], ['/', '/'], ['·', '*'],
            ['eˣ', 'e^('], ['ln', 'ln('], ['sin', 'sin('], ['cos', 'cos('], ['π', 'pi'], [';', '; '], ['⌫', 'BACK'], ['⟵', 'LEFT'], ['⟶', 'RIGHT']
        ];
        $('mathKeyboard').innerHTML = keys.map(([label, ins]) =>
            `<button type="button" class="${label.length > 2 ? 'fn' : ''}" data-ins="${esc(ins)}" aria-label="${esc(label)}">${esc(label)}</button>`).join('');
    }

    function keyboardInsert(ins) {
        const input = $('userAnswer');
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? input.value.length;
        if (ins === 'BACK') {
            if (start === end && start > 0) { input.setRangeText('', start - 1, end, 'end'); }
            else input.setRangeText('', start, end, 'end');
        } else if (ins === 'LEFT') {
            input.setSelectionRange(Math.max(0, start - 1), Math.max(0, start - 1));
        } else if (ins === 'RIGHT') {
            input.setSelectionRange(Math.min(input.value.length, end + 1), Math.min(input.value.length, end + 1));
        } else {
            input.setRangeText(ins, start, end, 'end');
        }
        updatePreview();
    }

    function setKeyboard(on) {
        $('mathKeyboard').hidden = !on;
        $('kbToggle').setAttribute('aria-pressed', on);
        store.settings.keyboard = on;
        save();
    }

    // ---------- Modals ----------
    let lastFocus = null;
    function openModal(id) {
        lastFocus = document.activeElement;
        const m = $(id);
        m.hidden = false;
        typeset(m);
        const btn = m.querySelector('[data-close]');
        if (btn) btn.focus();
        document.body.style.overflow = 'hidden';
    }
    function closeModal(id) {
        $(id).hidden = true;
        if (!document.querySelector('.modal:not([hidden])')) document.body.style.overflow = '';
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    // ---------- Arbeitsblatt / PDF ----------
    function worksheetTasks() {
        const count = parseInt($('wsCount').value, 10);
        if ($('wsSource').value === 'history') {
            const h = store.history.slice(-count);
            if (h.length) return h;
        }
        const tasks = [];
        const avoid = [];
        for (let i = 0; i < count; i++) {
            const t = TB.generate(selection(), { avoid: avoid.slice(-3) });
            avoid.push(t.gen);
            tasks.push(t);
        }
        return tasks;
    }

    function selectionName() {
        const s = store.settings;
        if (s.level === 'custom') return s.topics.map(k => TB.TOPICS[k]).join(', ');
        return TB.LEVELS[s.level].name;
    }

    function printWorksheet() {
        const tasks = worksheetTasks();
        const mode = $('wsSolutions').value;
        const date = new Date().toLocaleDateString('de-DE');
        const solution = (t) => solutionSteps(t).map(s => `<div>${s}</div>`).join('') + `<div>\\[${t.answerTex}\\]</div>`;
        let html = `<h1>Ableitungs-Trainer – Arbeitsblatt</h1><p class="ws-meta">${esc(selectionName())} · ${date} · © soloPFL, CC BY-NC 4.0</p>`;
        tasks.forEach((t, i) => {
            html += `<div class="ws-task"><h2>Aufgabe ${i + 1}</h2><div>${t.prompt}</div><div>\\[${t.display}\\]</div>`;
            if (mode === 'inline') html += `<div class="ws-solution"><strong>Lösung:</strong>${solution(t)}</div>`;
            else html += '<div class="ws-space"></div>';
            html += '</div>';
        });
        if (mode === 'end') {
            html += '<div class="ws-solutions-page"><h1>Lösungen</h1>';
            tasks.forEach((t, i) => { html += `<div class="ws-task"><h2>Aufgabe ${i + 1}</h2>${solution(t)}</div>`; });
            html += '</div>';
        }
        const area = $('printArea');
        area.classList.remove('formulas');
        closeModal('worksheetModal');
        setMath(area, html).then(() => window.print());
    }

    function toLatexText(html) {
        return html
            .replace(/<[^>]+>/g, ' ')
            .replace(/\\\(/g, '$').replace(/\\\)/g, '$')
            .replace(/→/g, '$\\rightarrow$').replace(/≈/g, '$\\approx$').replace(/[−–]/g, '-').replace(/′/g, "'")
            .replace(/ε/g, '$\\varepsilon$').replace(/²/g, '$^2$').replace(/·/g, '$\\cdot$').replace(/%/g, '\\%').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '\\&')
            .replace(/[„“]/g, '"').replace(/ +/g, ' ').trim();
    }

    function downloadLatex() {
        const tasks = worksheetTasks();
        const mode = $('wsSolutions').value;
        const date = new Date().toLocaleDateString('de-DE');
        let tex = String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[ngerman]{babel}
\usepackage{amsmath,amssymb}
\usepackage[a4paper,margin=22mm]{geometry}
\usepackage{parskip}
\title{Ableitungs-Trainer -- Arbeitsblatt}
\author{}
\date{` + selectionName().replace(/&/g, '\\&') + ' \\quad ' + date + ' \\\\ \\small \\copyright{} soloPFL, CC BY-NC 4.0' + String.raw`}
\begin{document}
\maketitle
`;
        const sol = (t) => solutionSteps(t).map(s => toLatexText(s)).join('\n\n') + '\n\\[' + t.answerTex + '\\]\n';
        tasks.forEach((t, i) => {
            tex += `\n\\section*{Aufgabe ${i + 1}}\n${toLatexText(t.prompt)}\n\\[${t.display}\\]\n`;
            if (mode === 'inline') tex += `\n\\textbf{Lösung:}\n\n${sol(t)}`;
            else tex += '\\vspace{3cm}\n';
        });
        if (mode === 'end') {
            tex += '\n\\newpage\n\\section*{Lösungen}\n';
            tasks.forEach((t, i) => { tex += `\n\\subsection*{Aufgabe ${i + 1}}\n${sol(t)}`; });
        }
        tex += '\n\\end{document}\n';
        const blob = new Blob([tex], { type: 'application/x-tex' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `ableitungs-trainer-${new Date().toISOString().slice(0, 10)}.tex`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        closeModal('worksheetModal');
    }

    // ---------- Formelübersicht exportieren ----------
    function printFormulas() {
        const area = $('printArea');
        area.classList.add('formulas');
        const date = new Date().toLocaleDateString('de-DE');
        closeModal('formulaModal');
        setMath(area, `<h1>Ableitungs-Trainer – Formelübersicht</h1><p class="ws-meta">Stand ${date} · © soloPFL, CC BY-NC 4.0</p>` + FORMULA_SOURCE).then(() => {
            window.print();
            area.classList.remove('formulas');
        });
    }

    function formulasToLatex() {
        const doc = new DOMParser().parseFromString('<div>' + FORMULA_SOURCE + '</div>', 'text/html');
        const text = (el) => (el ? toLatexText(el.innerHTML) : '');
        let body = '';
        for (const node of doc.body.firstChild.children) {
            if (node.tagName === 'H4') {
                body += `\n\\section*{${text(node)}}\n`;
            } else if (node.classList.contains('formula-list')) {
                for (const item of node.querySelectorAll('.formula-item')) {
                    body += `\n\\subsection*{${text(item.querySelector('.formula-title'))}}\n`;
                    const main = item.querySelector('.formula-main');
                    if (main) body += main.textContent.trim() + '\n';
                    const desc = item.querySelector('.formula-description');
                    if (desc) body += text(desc) + '\n';
                }
            } else if (node.classList.contains('formula-table')) {
                const cells = [...node.children].map(c => text(c));
                body += '\n\\begin{center}\n\\renewcommand{\\arraystretch}{1.6}\n\\begin{tabular}{c|c}\n';
                for (let i = 0; i < cells.length; i += 2) {
                    body += `${cells[i]} & ${cells[i + 1]} \\\\\n` + (i === 0 ? '\\hline\n' : '');
                }
                body += '\\end{tabular}\n\\end{center}\n';
            }
        }
        return String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage[ngerman]{babel}
\usepackage{amsmath,amssymb}
\usepackage[a4paper,margin=20mm]{geometry}
\usepackage{parskip}
\setcounter{secnumdepth}{0}
\title{Ableitungs-Trainer -- Formel\"ubersicht}
\author{}
\date{` + new Date().toLocaleDateString('de-DE') + ' \\\\ \\small \\copyright{} soloPFL, CC BY-NC 4.0' + String.raw`}
\begin{document}
\maketitle
` + body + '\n\\end{document}\n';
    }

    function downloadFormulasLatex() {
        downloadText(formulasToLatex(), `formeluebersicht-${new Date().toISOString().slice(0, 10)}.tex`);
    }

    function downloadText(content, filename) {
        const blob = new Blob([content], { type: 'application/x-tex' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    // ---------- Farbschema ----------
    function applyTheme() {
        const t = store.settings.theme;
        if (t === 'auto') delete document.documentElement.dataset.theme;
        else document.documentElement.dataset.theme = t;
        const label = { auto: 'automatisch', light: 'hell', dark: 'dunkel' }[t];
        $('themeBtn').title = `Farbschema: ${label} (klicken zum Wechseln)`;
        $('themeBtn').textContent = { auto: '🌓', light: '☀️', dark: '🌙' }[t];
    }

    // ---------- Wischgesten (nur auf der Aufgabe) ----------
    function setupSwipe() {
        const el = $('functionDisplay');
        let sx = 0, sy = 0;
        el.addEventListener('touchstart', (e) => { sx = e.changedTouches[0].clientX; sy = e.changedTouches[0].clientY; }, { passive: true });
        el.addEventListener('touchend', (e) => {
            const dx = e.changedTouches[0].clientX - sx;
            const dy = e.changedTouches[0].clientY - sy;
            if (state.mode === 'practice' && dx < -70 && Math.abs(dx) > 2 * Math.abs(dy) && el.scrollWidth <= el.clientWidth) newTask();
        }, { passive: true });
    }

    // ---------- Ereignisse ----------
    function bind() {
        $('checkBtn').addEventListener('click', checkAnswer);
        $('tipBtn').addEventListener('click', showTip);
        $('solutionBtn').addEventListener('click', showSolution);
        $('nextBtn').addEventListener('click', () => {
            if (state.mode === 'test') recordTestAnswer(false, '');
            else newTask();
        });
        $('userAnswer').addEventListener('input', updatePreview);
        $('userAnswer').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); checkAnswer(); }
        });

        document.querySelectorAll('.difficulty-btn').forEach(b => b.addEventListener('click', () => selectLevel(b.dataset.level)));
        document.querySelectorAll('.mode-tab').forEach(t => t.addEventListener('click', () => {
            if (t.dataset.mode === state.mode) return;
            if (state.mode === 'test' && state.test && state.test.answers.length > 0 && !confirmLeaveTest()) return;
            setMode(t.dataset.mode);
        }));

        $('kbToggle').addEventListener('click', () => setKeyboard($('mathKeyboard').hidden));
        const kb = $('mathKeyboard');
        kb.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
        kb.addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (btn) keyboardInsert(btn.dataset.ins);
        });

        $('formulaBtn').addEventListener('click', () => openModal('formulaModal'));
        $('helpBtn').addEventListener('click', () => openModal('helpModal'));
        $('worksheetBtn').addEventListener('click', () => openModal('worksheetModal'));
        $('wsPrint').addEventListener('click', printWorksheet);
        $('wsLatex').addEventListener('click', downloadLatex);
        $('formulaPrint').addEventListener('click', printFormulas);
        $('formulaLatex').addEventListener('click', downloadFormulasLatex);

        document.querySelectorAll('.modal').forEach(m => {
            m.addEventListener('click', (e) => {
                if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id);
            });
        });

        $('themeBtn').addEventListener('click', () => {
            const order = ['auto', 'light', 'dark'];
            store.settings.theme = order[(order.indexOf(store.settings.theme) + 1) % order.length];
            save();
            applyTheme();
        });

        $('weakToggle').checked = !!store.settings.weak;
        $('weakToggle').addEventListener('change', (e) => { store.settings.weak = e.target.checked; save(); });

        $('resetStats').addEventListener('click', () => {
            if (!$('resetStats').dataset.confirm) {
                $('resetStats').dataset.confirm = '1';
                $('resetStats').textContent = 'Wirklich zurücksetzen? Nochmal klicken';
                setTimeout(() => { delete $('resetStats').dataset.confirm; $('resetStats').textContent = 'Statistik zurücksetzen'; }, 4000);
                return;
            }
            store.gens = {}; store.topics = {}; store.bestStreak = 0; store.history = [];
            state.session = { correct: 0, total: 0, streak: 0 };
            delete $('resetStats').dataset.confirm;
            $('resetStats').textContent = 'Statistik zurücksetzen';
            save();
            updateStats();
        });

        document.addEventListener('keydown', (e) => {
            const open = document.querySelector('.modal:not([hidden])');
            if (e.key === 'Escape' && open) { closeModal(open.id); return; }
            if (open || e.ctrlKey || e.altKey || e.metaKey) return;
            const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName);
            if (typing) return;
            const k = e.key.toLowerCase();
            if (k === 't') showTip();
            else if (k === 'l') showSolution();
            else if (k === 'n' && state.mode === 'practice') newTask();
            else if (k === 'enter' && document.activeElement === document.body) checkAnswer();
        });

        setupSwipe();
    }

    let leaveArmed = false;
    function confirmLeaveTest() {
        if (leaveArmed) { leaveArmed = false; return true; }
        leaveArmed = true;
        feedback('err', 'Test läuft noch.', 'Klicke nochmal auf „Üben“, um den Test abzubrechen.');
        setTimeout(() => { leaveArmed = false; }, 4000);
        return false;
    }

    // ---------- Start ----------
    function init() {
        applyTheme();
        renderTopicChips();
        bind();
        const level = TB.LEVELS[store.settings.level] || store.settings.level === 'custom' ? store.settings.level : 'easy';
        document.querySelectorAll('.difficulty-btn').forEach(b => b.classList.toggle('active', b.dataset.level === level));
        store.settings.level = level;
        $('topicPanel').hidden = level !== 'custom';
        const kbOn = store.settings.keyboard === null ? isTouch() : store.settings.keyboard;
        $('mathKeyboard').hidden = !kbOn;
        $('kbToggle').setAttribute('aria-pressed', kbOn);
        newTask();
        updateStats();

        if ('serviceWorker' in navigator && location.protocol === 'https:') {
            navigator.serviceWorker.register('sw.js').catch(() => { /* offline-Funktion optional */ });
        }
    }

    // Kleine Schnittstelle für automatische Tests und Fehlersuche in der Konsole
    window.AbleitungsTrainer = { get task() { return state.task; }, showTask, evaluateAnswer };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
