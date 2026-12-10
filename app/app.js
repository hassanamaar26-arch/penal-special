/* العقوبات الخاص بالقصص — إعداد: محمد الزمو */
(function () {
  'use strict';
  const D = window.APP_DATA;
  const $ = (s, el) => (el || document).querySelector(s);
  const view = $('#view');
  const LETTERS = 'أبجدهوزح';

  /* ---------- indexes ---------- */
  const LESSONS = [], LESSON = {}, CHAPTER = {};
  D.chapters.forEach((c, ci) => {
    CHAPTER[c.id] = c; c.n = ci;
    c.lessons.forEach(l => { l.idx = LESSONS.length; LESSONS.push(l); LESSON[l.id] = l; });
  });
  const ALL_CARDS = [], CARD = {};
  LESSONS.forEach(l => l.cards.forEach(k => { k.lesson = l.id; k.ch = l.ch; ALL_CARDS.push(k); CARD[k.id] = k; }));
  const ALL_CASES = [];
  LESSONS.forEach(l => l.cases.forEach(c => { c.lesson = l.id; c.ch = l.ch; ALL_CASES.push(c); }));
  const QBANK = {};
  LESSONS.forEach(l => l.quiz.forEach(q => { q.lesson = l.id; q.ch = l.ch; QBANK[q.id] = q; }));
  D.exampool.forEach(q => { QBANK[q.id] = q; });

  /* ---------- storage ---------- */
  const KEY = 'penal-special-v1';
  const blank = () => ({ read: {}, quiz: {}, wrong: {}, srs: {}, newDay: {}, trainer: { ok: 0, n: 0, byCh: {} }, exams: [], days: {}, last: null, theme: null, fs: 16.5 });
  let S = blank();
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(blank(), JSON.parse(raw)); } catch (e) { /* storage unavailable */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
  const today = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 60000) / 86400000); };
  function touchDay() { S.days[today()] = 1; save(); }

  /* ---------- helpers ---------- */
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200); }
  function setTop(title, back) { $('#topTitle').textContent = title; $('#backBtn').hidden = !back; }
  function setTab(name) { document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === name)); }
  function render(html) { view.innerHTML = html; window.scrollTo(0, 0); }
  function streak() { let n = 0, d = today(); if (!S.days[d]) d--; while (S.days[d]) { n++; d--; } return n; }
  function ring(p, size, stroke, color) {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-family="Cairo" font-weight="700" font-size="${size / 4.4}">${p}%</text></svg>`;
  }

  /* ---------- theme ---------- */
  function applyTheme() {
    if (S.theme) document.documentElement.setAttribute('data-theme', S.theme); else document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.setProperty('--fs', (S.fs || 16.5) + 'px');
  }
  $('#themeBtn').onclick = () => {
    const dark = S.theme ? S.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    S.theme = dark ? 'light' : 'dark'; save(); applyTheme();
  };
  $('#backBtn').onclick = () => { if (history.length > 1) history.back(); else location.hash = '#/'; };
  applyTheme();

  /* ---------- progress ---------- */
  function lessonDone(id) { return !!S.read[id]; }
  function chProgress(c) { const n = c.lessons.length; return { n, done: c.lessons.filter(l => lessonDone(l.id)).length }; }
  function overall() { return pct(LESSONS.filter(l => lessonDone(l.id)).length, LESSONS.length); }

  /* ---------- SRS (simplified SM-2) ---------- */
  const NEW_PER_DAY = 15;
  function unlockedCards() { return ALL_CARDS.filter(k => lessonDone(k.lesson)); }
  function dueCards() {
    const t = today();
    return ALL_CARDS.filter(k => S.srs[k.id] && S.srs[k.id].d <= t);
  }
  function newCardsAvailable() {
    const used = S.newDay[today()] || 0;
    const fresh = unlockedCards().filter(k => !S.srs[k.id]);
    return fresh.slice(0, Math.max(0, NEW_PER_DAY - used));
  }
  function grade(id, g) {
    const t = today();
    const s = S.srs[id] || { r: 0, i: 0, e: 2.5, d: t };
    if (!S.srs[id]) S.newDay[t] = (S.newDay[t] || 0) + 1;
    if (g === 0) { s.r = 0; s.i = 0; s.e = Math.max(1.3, s.e - 0.2); s.d = t; }
    else if (g === 1) { s.i = Math.max(1, Math.round((s.i || 1) * 1.2)); s.e = Math.max(1.3, s.e - 0.15); s.r++; s.d = t + s.i; }
    else { s.i = s.r === 0 ? 1 : s.r === 1 ? 3 : Math.round(s.i * s.e); s.e = Math.min(3, s.e + 0.05); s.r++; s.d = t + s.i; }
    S.srs[id] = s; touchDay();
  }

  /* ---------- question renderer (shared by quiz, wrong-bank, exam) ---------- */
  function prepQ(q) { const order = shuffle(q.o.map((_, i) => i)); return { q, order, ans: order.indexOf(q.a) }; }
  function optsHTML(p, picked, reveal) {
    return p.order.map((oi, k) => {
      let cls = 'opt';
      if (reveal) { if (k === p.ans) cls += ' ok'; else if (k === picked) cls += ' bad'; }
      else if (k === picked) cls += ' sel';
      return `<button class="${cls}" data-k="${k}" ${reveal ? 'disabled' : ''}><span class="L">${LETTERS[k]})</span><span>${p.q.o[oi]}</span></button>`;
    }).join('');
  }

  /* ======================= ROUTES ======================= */
  const routes = {
    '': home, 'chapters': chapters, 'lesson': lesson, 'quiz': quiz, 'review': review,
    'trainer': trainer, 'exam': exam, 'stats': stats, 'wrong': wrongBank, 'about': about
  };
  let cleanup = null;
  function router() {
    if (cleanup) { cleanup(); cleanup = null; }
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
    const fn = routes[parts[0]] || home;
    fn(parts[1], parts[2]);
    view.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', router);

  /* ---------- HOME ---------- */
  function home() {
    setTop('العقوبات الخاص بالقصص', false); setTab('home');
    const p = overall();
    const next = LESSONS.find(l => !lessonDone(l.id));
    const last = S.last && LESSON[S.last];
    const due = dueCards().length + newCardsAvailable().length;
    const qDone = Object.keys(S.quiz).length;
    const wrongN = Object.keys(S.wrong).length;
    const cont = last && !lessonDone(last.id) ? last : next;
    render(`
      <section class="hero">
        <div class="ring">${ring(p, 74, 7, '#e2b456')}</div>
        <h1>قانون العقوبات<br>القسم الخاص</h1>
        <p>بالقصص الواقعية، من البداية حتى الإتقان</p>
      </section>
      ${cont ? `<a class="card row" href="#/lesson/${cont.id}" style="text-decoration:none">
        <div class="grow"><div class="chip">${lessonDone(cont.id) ? 'راجِع' : 'تابِع من هنا'}</div>
        <div class="cairo" style="font-weight:700;color:var(--navy);margin-top:6px;line-height:1.5">${cont.title}</div>
        <div class="muted small">${cont.sub}</div></div><span style="font-size:26px">◀</span></a>`
      : `<div class="card"><b class="cairo">🎉 أنهيت كل الدروس!</b><div class="muted small">ركّز الآن على المراجعة والمدرّب والامتحان الشامل.</div></div>`}
      <div class="tiles">
        <a class="tile" href="#/chapters"><span class="em">📚</span><b>الدروس</b><span class="n">${LESSONS.length} درساً بالقصص</span></a>
        <a class="tile" href="#/review"><span class="em">🃏</span><b>المراجعة الذكية</b><span class="n">${due ? due + ' بطاقة اليوم' : 'لا بطاقات الآن'}</span></a>
        <a class="tile" href="#/trainer"><span class="em">⚖️</span><b>مدرّب التكييف</b><span class="n">${ALL_CASES.length} واقعة</span></a>
        <a class="tile" href="#/exam"><span class="em">⏱️</span><b>الامتحان الشامل</b><span class="n">${Object.keys(QBANK).length} سؤالاً</span></a>
      </div>
      <div class="sec-title">إنجازك</div>
      <div class="card stats">
        <div><div class="k">${LESSONS.filter(l => lessonDone(l.id)).length}/${LESSONS.length}</div><div class="muted small">دروس</div></div>
        <div><div class="k">${qDone}</div><div class="muted small">اختبارات</div></div>
        <div><div class="k">🔥 ${streak()}</div><div class="muted small">أيام متتالية</div></div>
      </div>
      <div class="row wrap">
        <a class="btn ghost grow" href="#/stats">📊 تحليل مستواي</a>
        <a class="btn ghost grow" href="#/wrong">❌ أخطائي (${wrongN})</a>
      </div>
      <p class="credit">إعداد: <b>محمد الزمو</b><br><a href="#/about" class="small">حول التطبيق</a></p>
    `);
  }

  /* ---------- CHAPTERS ---------- */
  function chapters() {
    setTop('الدروس', false); setTab('chapters');
    const open = S.openCh || {};
    const list = D.chapters.map((c, i) => {
      const p = chProgress(c);
      const isOpen = open[c.id] !== false;
      return `<div class="card ch" data-ch="${c.id}">
        <div class="hd" data-toggle="${c.id}"><div class="num">${i === 0 ? '٠' : i}</div>
          <div class="grow"><h3>${c.title}</h3><div class="muted small">${c.sub}</div>
          <div class="bar" style="margin-top:6px"><i style="width:${pct(p.done, p.n)}%"></i></div></div>
          <span class="muted">${isOpen ? '▾' : '◂'}</span></div>
        <div class="ls" ${isOpen ? '' : 'hidden'}>${c.lessons.map(l => `<a href="#/lesson/${l.id}" data-s="${(l.title + ' ' + l.sub).replace(/"/g, '')}">
          <span class="dot ${lessonDone(l.id) ? 'done' : ''}">${lessonDone(l.id) ? '✓' : ''}</span>
          <span class="t">${l.title}<small>${l.sub}${S.quiz[l.id] ? ' · الاختبار ' + S.quiz[l.id].best + '%' : ''}</small></span></a>`).join('')}</div></div>`;
    }).join('');
    render(`<input class="search" id="q" type="search" placeholder="🔍 ابحث عن جريمة أو مادة… مثل: الرشوة، 456، الصك">
      <div id="hits"></div><div id="chs">${list}</div>`);
    view.querySelectorAll('[data-toggle]').forEach(h => h.onclick = () => {
      const id = h.dataset.toggle; S.openCh = S.openCh || {};
      const ls = h.parentElement.querySelector('.ls'); ls.hidden = !ls.hidden;
      S.openCh[id] = !ls.hidden; save(); h.lastElementChild.textContent = ls.hidden ? '◂' : '▾';
    });
    $('#q').oninput = e => {
      const s = e.target.value.trim();
      const hits = $('#hits'), chs = $('#chs');
      if (s.length < 2) { hits.innerHTML = ''; chs.hidden = false; return; }
      chs.hidden = true;
      const found = LESSONS.map(l => {
        const txt = l.html.replace(/<[^>]+>/g, ' ');
        const i = txt.indexOf(s), inTitle = (l.title + l.sub).includes(s);
        if (i < 0 && !inTitle) return null;
        const snip = i >= 0 ? '…' + txt.slice(Math.max(0, i - 40), i + 60).replace(/\s+/g, ' ') + '…' : l.sub;
        return `<a class="card" style="display:block;text-decoration:none" href="#/lesson/${l.id}"><b class="cairo" style="color:var(--navy)">${l.title}</b><div class="muted small">${snip}</div></a>`;
      }).filter(Boolean);
      hits.innerHTML = found.length ? found.join('') : '<div class="empty">لا نتائج</div>';
    };
  }

  /* ---------- LESSON ---------- */
  function lesson(id) {
    const l = LESSON[id]; if (!l) return chapters();
    const c = CHAPTER[l.ch];
    setTop(c.title.split(':')[0], true); setTab('chapters');
    S.last = id; touchDay();
    const prev = LESSONS[l.idx - 1], next = LESSONS[l.idx + 1];
    render(`<article class="lesson">
      <div class="chip">${c.title.split(':')[0]}</div>
      <h1>${l.title}</h1><div class="sub">🎬 ${l.sub}</div>
      <div class="content">${l.html}</div>
      <div class="lesson-actions">
        <button class="btn gold block" id="markBtn">${lessonDone(id) ? '✓ أنهيت هذا الدرس' : 'أنهيت قراءة الدرس ✓'}</button>
        ${l.quiz.length ? `<a class="btn block" href="#/quiz/${id}">📝 اختبر نفسك (${l.quiz.length} أسئلة)</a>` : ''}
        ${l.cases.length ? `<a class="btn ghost block" href="#/trainer/${l.ch}">⚖️ درّب نفسك على التكييف</a>` : ''}
      </div>
      <div class="navrow">
        ${prev ? `<a class="btn ghost" href="#/lesson/${prev.id}">→ السابق</a>` : '<span class="grow"></span>'}
        ${next ? `<a class="btn ghost" href="#/lesson/${next.id}">التالي ←</a>` : '<span class="grow"></span>'}
      </div></article>`);
    $('#markBtn').onclick = () => {
      if (!S.read[id]) { S.read[id] = Date.now(); save(); toast(l.cards.length ? `أُضيفت ${l.cards.length} بطاقة إلى المراجعة 🃏` : 'أحسنت!'); }
      $('#markBtn').textContent = '✓ أنهيت هذا الدرس';
    };
  }

  /* ---------- QUIZ (per lesson) ---------- */
  function quiz(id) {
    const l = LESSON[id]; if (!l) return chapters();
    setTop('اختبر نفسك', true); setTab('chapters');
    runQuestions(shuffle(l.quiz).map(prepQ), {
      title: l.title,
      done(score, n) {
        const p = pct(score, n);
        const prevBest = (S.quiz[id] && S.quiz[id].best) || 0;
        S.quiz[id] = { best: Math.max(prevBest, p), last: p, at: Date.now() };
        if (!S.read[id]) S.read[id] = Date.now();
        save();
        return `<a class="btn ghost block" href="#/lesson/${id}">↩ العودة إلى الدرس</a>
          ${LESSONS[l.idx + 1] ? `<a class="btn block" href="#/lesson/${LESSONS[l.idx + 1].id}">الدرس التالي ←</a>` : ''}`;
      }
    });
  }

  function runQuestions(items, opt) {
    let i = 0, score = 0;
    function show() {
      const p = items[i];
      render(`<div class="card">
        <div class="qhead"><span>${opt.title}</span><span>${i + 1} / ${items.length}</span></div>
        <div class="bar"><i style="width:${pct(i, items.length)}%"></i></div>
        <div class="qtext">${p.q.q}</div>
        <div class="opts">${optsHTML(p, -1, false)}</div><div id="fb"></div></div>`);
      view.querySelectorAll('.opt').forEach(b => b.onclick = () => answer(+b.dataset.k));
    }
    function answer(k) {
      const p = items[i], ok = k === p.ans;
      if (ok) { score++; delete S.wrong[p.q.id]; } else S.wrong[p.q.id] = Date.now();
      touchDay();
      $('.opts').innerHTML = optsHTML(p, k, true);
      $('#fb').innerHTML = `<div class="expl"><b class="v ${ok ? 'ok' : 'bad'}">${ok ? '✓ صحيح.' : '✗ ليس تماماً. الصحيح: ' + LETTERS[p.ans] + ')'}</b> ${p.q.e || ''}</div>
        <button class="btn block" id="nx" style="margin-top:12px">${i + 1 < items.length ? 'السؤال التالي ←' : 'النتيجة'}</button>`;
      $('#nx').onclick = () => { i++; i < items.length ? show() : finish(); };
      $('#nx').focus();
    }
    function finish() {
      const extra = opt.done(score, items.length);
      const p = pct(score, items.length);
      render(`<div class="card result">
        <div class="muted cairo">${opt.title}</div>
        <div class="big">${score} / ${items.length}</div>
        <div class="chip">${p >= 85 ? 'ممتاز 🌟' : p >= 65 ? 'جيد، راجع أخطاءك' : 'تحتاج إعادة الدرس'}</div>
        <p class="muted small">الأسئلة التي أخطأت فيها حُفظت في «أخطائي» لتعيد حلّها.</p>
        <div class="lesson-actions">${extra}</div></div>`);
    }
    if (!items.length) render('<div class="empty"><div class="em">🎉</div>لا أسئلة هنا.</div>'); else show();
  }

  /* ---------- WRONG BANK ---------- */
  function wrongBank() {
    setTop('أخطائي', true); setTab('home');
    const ids = Object.keys(S.wrong).filter(id => QBANK[id]);
    if (!ids.length) return render('<div class="empty"><div class="em">✅</div>لا أخطاء محفوظة. كل سؤال تخطئ فيه سيظهر هنا حتى تحلّه صحيحاً.</div>');
    runQuestions(shuffle(ids).map(id => prepQ(QBANK[id])), {
      title: 'إعادة أسئلتي الخاطئة',
      done() { save(); return `<a class="btn block" href="#/">الرئيسية</a>`; }
    });
  }

  /* ---------- REVIEW (SRS) ---------- */
  function review() {
    setTop('المراجعة الذكية', false); setTab('review');
    const queue = shuffle(dueCards()).concat(newCardsAvailable());
    const totalUnlocked = unlockedCards().length;
    if (!queue.length) {
      const nextDue = Object.values(S.srs).map(s => s.d).filter(d => d > today()).sort((a, b) => a - b)[0];
      return render(`<div class="empty"><div class="em">🃏</div>
        ${totalUnlocked ? `<p>أنهيت مراجعة اليوم 👏</p><p class="small">${nextDue ? 'البطاقة القادمة بعد ' + (nextDue - today()) + ' يوم.' : ''}</p>`
          : `<p>البطاقات تُفتح عندما تُنهي قراءة الدرس.</p>`}
        <div class="lesson-actions"><button class="btn" id="cram">راجع كل البطاقات الآن (${ALL_CARDS.length})</button>
        <a class="btn ghost" href="#/chapters">إلى الدروس</a></div>
        <p class="small muted">«المراجعة الذكية» تعيد لك البطاقة التي نسيتها بسرعة، وتؤخّر التي تعرفها: بعد يوم، ثم 3 أيام، ثم أسبوع وأكثر.</p></div>`)
        || ($('#cram').onclick = () => flashSession(shuffle(ALL_CARDS), true));
    }
    flashSession(queue, false);
  }
  function flashSession(queue, cram) {
    let i = 0, known = 0;
    const again = [];
    function show() {
      if (i >= queue.length) {
        if (again.length) { queue = queue.concat(again.splice(0)); }
        else return done();
      }
      const k = queue[i], l = LESSON[k.lesson], fresh = !S.srs[k.id];
      render(`<div class="qhead"><span>${cram ? 'مراجعة حرة' : fresh ? 'بطاقة جديدة ✨' : 'مراجعة'}</span><span>${i + 1} / ${queue.length}</span></div>
        <div class="bar"><i style="width:${pct(i, queue.length)}%"></i></div>
        <div class="fc" id="fc"><div class="in">
          <div class="face"><span class="tag">${l.title.split('(')[0]}</span>${k.f}<div class="muted small" style="margin-top:14px">اضغط لإظهار الإجابة</div></div>
          <div class="face back">${k.b}</div></div></div>
        <div id="gr"><button class="btn block" id="flip">إظهار الإجابة</button></div>`);
      const flip = () => {
        $('#fc').classList.add('flip');
        $('#gr').innerHTML = `<div class="grades">
          <button class="btn g0" data-g="0">نسيتها<small>أعِدها الآن</small></button>
          <button class="btn g1" data-g="1">صعبة<small>قريباً</small></button>
          <button class="btn g2" data-g="2">عرفتها<small>لاحقاً</small></button></div>`;
        view.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
          const g = +b.dataset.g;
          if (!cram) grade(k.id, g); else touchDay();
          if (g === 0) again.push(k); else known++;
          i++; show();
        });
      };
      $('#fc').onclick = flip; $('#flip').onclick = flip;
    }
    function done() {
      save();
      render(`<div class="card result"><div class="big">👏</div><p class="cairo"><b>أنهيت ${known} بطاقة</b></p>
        <p class="muted small">${cram ? 'المراجعة الحرة لا تغيّر جدولك.' : 'سيعيد التطبيق كل بطاقة في موعدها المناسب.'}</p>
        <div class="lesson-actions"><a class="btn" href="#/">الرئيسية</a></div></div>`);
    }
    show();
  }

  /* ---------- TRAINER ---------- */
  function trainer(chId) {
    setTop('مدرّب التكييف', !!chId); setTab('trainer');
    if (!chId) {
      const tr = S.trainer;
      return render(`<div class="card"><b class="cairo" style="color:var(--navy)">كيف يعمل المدرّب؟</b>
        <p class="small">تقرأ <b>واقعة</b> كما تأتي في الامتحان، ثم تختار <b>الجريمة</b>، ثم <b>المادة</b>، ثم ترى <b>التعليل</b> و«لماذا ليست الجريمة القريبة منها». هذه هي طريقة القاضي في التكييف.</p>
        <div class="muted small">نتيجتك حتى الآن: ${tr.ok} صحيحة من ${tr.n} (${pct(tr.ok, tr.n)}%)</div></div>
        <a class="btn gold block" href="#/trainer/all" style="margin-bottom:12px">🎲 وقائع مختلطة من كل الفصول</a>
        ${D.chapters.filter(c => c.lessons.some(l => l.cases.length)).map(c => {
          const n = ALL_CASES.filter(x => x.ch === c.id).length, b = tr.byCh[c.id] || { ok: 0, n: 0 };
          return `<a class="card row" style="text-decoration:none" href="#/trainer/${c.id}"><div class="grow"><b class="cairo" style="color:var(--navy)">${c.title}</b>
            <div class="muted small">${n} واقعة${b.n ? ' · دقتك ' + pct(b.ok, b.n) + '%' : ''}</div></div><span>◀</span></a>`;
        }).join('')}`);
    }
    const pool = shuffle(ALL_CASES.filter(c => chId === 'all' || c.ch === chId));
    let i = 0, score = 0;
    function show() {
      if (i >= pool.length) return done();
      const c = pool[i];
      const co = shuffle(c.c.map((_, k) => k)), ao = shuffle(c.a.map((_, k) => k));
      let stage = 0, okC = false;
      render(`<div class="qhead"><span>واقعة ${i + 1} / ${pool.length}</span><span>✓ ${score}</span></div>
        <div class="steps"><i class="on"></i><i id="s2"></i><i id="s3"></i></div>
        <div class="facts">📁 ${c.f}</div>
        <div class="step">١) ما الجريمة؟</div><div class="opts" id="o1">${co.map((k, j) => `<button class="opt" data-k="${k}"><span class="L">${LETTERS[j]})</span><span>${c.c[k]}</span></button>`).join('')}</div>
        <div id="st2"></div><div id="st3"></div>`);
      view.querySelectorAll('#o1 .opt').forEach(b => b.onclick = () => {
        if (stage) return; stage = 1;
        const k = +b.dataset.k; okC = k === c.ca;
        view.querySelectorAll('#o1 .opt').forEach(x => { x.disabled = true; const kk = +x.dataset.k; if (kk === c.ca) x.classList.add('ok'); else if (kk === k) x.classList.add('bad'); });
        $('#s2').classList.add('on');
        $('#st2').innerHTML = `<div class="step">٢) ما المادة؟</div><div class="opts" id="o2">${ao.map((k2, j) => `<button class="opt" data-k="${k2}"><span class="L">${LETTERS[j]})</span><span>المادة ${c.a[k2]}</span></button>`).join('')}</div>`;
        $('#st2').scrollIntoView({ behavior: 'smooth', block: 'start' });
        view.querySelectorAll('#o2 .opt').forEach(b2 => b2.onclick = () => {
          if (stage > 1) return; stage = 2;
          const k2 = +b2.dataset.k, okA = k2 === c.aa, ok = okC && okA;
          view.querySelectorAll('#o2 .opt').forEach(x => { x.disabled = true; const kk = +x.dataset.k; if (kk === c.aa) x.classList.add('ok'); else if (kk === k2) x.classList.add('bad'); });
          if (ok) score++;
          const tr = S.trainer; tr.n++; if (ok) tr.ok++;
          const b0 = tr.byCh[c.ch] || (tr.byCh[c.ch] = { ok: 0, n: 0 }); b0.n++; if (ok) b0.ok++;
          touchDay();
          $('#s3').classList.add('on');
          $('#st3').innerHTML = `<div class="expl"><b class="v ${ok ? 'ok' : 'bad'}">${ok ? '✓ تكييف صحيح.' : okC ? 'الجريمة صحيحة، والمادة خطأ.' : '✗ التكييف غير صحيح.'}</b><br>
            <b>التكييف:</b> ${c.c[c.ca]} (المادة ${c.a[c.aa]})<br><b>التعليل:</b> ${c.w}</div>
            <div class="navrow"><a class="btn ghost" href="#/lesson/${c.lesson}">📖 الدرس</a><button class="btn" id="nx">${i + 1 < pool.length ? 'الواقعة التالية ←' : 'النتيجة'}</button></div>`;
          $('#nx').onclick = () => { i++; show(); };
          $('#st3').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    }
    function done() {
      render(`<div class="card result"><div class="muted cairo">مدرّب التكييف</div><div class="big">${score} / ${pool.length}</div>
        <div class="lesson-actions"><a class="btn" href="#/trainer/${chId}">أعِد بوقائع مخلوطة</a><a class="btn ghost" href="#/trainer">اختر فصلاً آخر</a></div></div>`);
    }
    show();
  }

  /* ---------- EXAM ---------- */
  function exam(mode) {
    setTop('الامتحان الشامل', !!mode); setTab('exam');
    if (mode === 'history') return examHistory();
    const chs = D.chapters.filter(c => c.lessons.some(l => l.quiz.length));
    const poolFor = sel => Object.values(QBANK).filter(q => sel.includes(q.ch));
    render(`<div class="card"><b class="cairo" style="color:var(--navy)">امتحان كأنه الحقيقي</b>
      <p class="small">أسئلة مختلطة، ووقت محدد، ولا ترى الإجابة إلا في النهاية، ثم تحليل لمستواك في كل فصل.</p></div>
      <div class="sec-title">الفصول</div>
      <div class="pick" id="chs">${chs.map(c => `<label><input type="checkbox" value="${c.id}" checked> ${c.title.split(':')[0]}</label>`).join('')}</div>
      <div class="sec-title">عدد الأسئلة</div>
      <div class="pick" id="cnt">${[20, 30, 50, 80].map((n, k) => `<label><input type="radio" name="cnt" value="${n}" ${k === 1 ? 'checked' : ''}> ${n}</label>`).join('')}</div>
      <div class="sec-title">الوقت لكل سؤال</div>
      <div class="pick" id="tm">${[[45, '45 ثانية'], [60, 'دقيقة'], [90, 'دقيقة ونصف'], [0, 'بلا وقت']].map(([v, t], k) => `<label><input type="radio" name="tm" value="${v}" ${k === 1 ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      <p class="muted small" id="avail"></p>
      <div class="lesson-actions"><button class="btn gold block" id="go">ابدأ الامتحان ⏱️</button>
      ${S.exams.length ? `<a class="btn ghost block" href="#/exam/history">📈 امتحاناتي السابقة (${S.exams.length})</a>` : ''}</div>`);
    const sel = () => [...view.querySelectorAll('#chs input:checked')].map(x => x.value);
    const upd = () => { const n = poolFor(sel()).length; $('#avail').textContent = `متاح ${n} سؤالاً في الفصول المختارة.`; $('#go').disabled = !n; };
    view.querySelectorAll('#chs input').forEach(x => x.onchange = upd); upd();
    $('#go').onclick = () => {
      const s = sel(), pool = shuffle(poolFor(s));
      const n = Math.min(+view.querySelector('[name=cnt]:checked').value, pool.length);
      const per = +view.querySelector('[name=tm]:checked').value;
      runExam(pool.slice(0, n).map(prepQ), per ? per * n : 0);
    };
  }
  function runExam(items, totalSec) {
    const picks = items.map(() => -1);
    let i = 0, left = totalSec, timer = null, over = false;
    const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    function tick() { left--; const t = $('#tmr'); if (t) { t.textContent = '⏱ ' + fmt(Math.max(0, left)); t.classList.toggle('low', left <= 60); } if (left <= 0) finish(true); }
    if (totalSec) { timer = setInterval(tick, 1000); cleanup = () => clearInterval(timer); }
    function show() {
      const p = items[i];
      render(`<div class="row"><span class="cairo muted small grow">سؤال ${i + 1} من ${items.length}</span>${totalSec ? `<span class="timer" id="tmr">⏱ ${fmt(left)}</span>` : ''}</div>
        <div class="qmap">${items.map((_, k) => `<button data-j="${k}" class="${picks[k] >= 0 ? 'ans' : ''} ${k === i ? 'cur' : ''}">${k + 1}</button>`).join('')}</div>
        <div class="card"><div class="qtext">${p.q.q}</div><div class="opts">${optsHTML(p, picks[i], false)}</div></div>
        <div class="navrow"><button class="btn ghost" id="pv" ${i ? '' : 'disabled'}>→ السابق</button>
        ${i + 1 < items.length ? '<button class="btn" id="nx">التالي ←</button>' : '<button class="btn gold" id="fin">تسليم الامتحان</button>'}</div>
        ${i + 1 < items.length ? '<button class="btn ghost block" id="fin2" style="margin-top:10px">تسليم الآن</button>' : ''}`);
      view.querySelectorAll('.opt').forEach(b => b.onclick = () => { picks[i] = +b.dataset.k; view.querySelectorAll('.opt').forEach(x => x.classList.toggle('sel', x === b)); view.querySelector(`.qmap [data-j="${i}"]`).classList.add('ans'); });
      view.querySelectorAll('.qmap button').forEach(b => b.onclick = () => { i = +b.dataset.j; show(); });
      $('#pv').onclick = () => { i--; show(); };
      if ($('#nx')) $('#nx').onclick = () => { i++; show(); };
      const fin = () => { const un = picks.filter(x => x < 0).length; if (un && !confirmInline(un)) return; finish(false); };
      if ($('#fin')) $('#fin').onclick = fin; if ($('#fin2')) $('#fin2').onclick = fin;
    }
    let armed = false;
    function confirmInline(un) {
      if (armed) return true; armed = true;
      toast(`بقي ${un} سؤالاً بلا إجابة. اضغط «تسليم» مرة أخرى للتأكيد.`); setTimeout(() => armed = false, 3500); return false;
    }
    function finish(timeUp) {
      if (over) return; over = true; if (timer) clearInterval(timer); cleanup = null;
      let ok = 0; const by = {};
      items.forEach((p, k) => {
        const good = picks[k] === p.ans; if (good) { ok++; delete S.wrong[p.q.id]; } else S.wrong[p.q.id] = Date.now();
        const b = by[p.q.ch] || (by[p.q.ch] = { ok: 0, n: 0 }); b.n++; if (good) b.ok++;
      });
      const p = pct(ok, items.length);
      S.exams.unshift({ at: Date.now(), ok, n: items.length, p, by }); S.exams = S.exams.slice(0, 30); touchDay();
      const weak = Object.entries(by).filter(([, b]) => pct(b.ok, b.n) < 65).map(([c]) => CHAPTER[c].title);
      let rev = 0;
      const reviewHTML = () => items.map((it, k) => `<div class="card"><div class="qhead"><span>سؤال ${k + 1}</span><span>${picks[k] === it.ans ? '✓' : picks[k] < 0 ? 'بلا إجابة' : '✗'}</span></div>
        <div class="qtext" style="font-size:15.5px">${it.q.q}</div><div class="opts">${optsHTML(it, picks[k], true)}</div>
        ${it.q.e ? `<div class="expl">${it.q.e}</div>` : ''}</div>`).join('');
      render(`<div class="card result">${timeUp ? '<div class="chip">⏱ انتهى الوقت</div>' : ''}
        <div class="big">${p}%</div><div class="cairo">${ok} صحيحة من ${items.length}</div>
        <div class="chip" style="margin-top:6px">${p >= 85 ? 'ممتاز، أنت جاهز 🌟' : p >= 65 ? 'جيد، ركّز على الفصول الضعيفة' : 'تحتاج مراجعة أكثر'}</div></div>
        <div class="sec-title">تحليل حسب الفصل</div>
        <div class="card brk">${Object.entries(by).map(([c, b]) => `<div class="r"><div><div class="small">${CHAPTER[c].title}</div><div class="bar"><i style="width:${pct(b.ok, b.n)}%"></i></div></div><b class="cairo">${pct(b.ok, b.n)}%</b></div>`).join('')}</div>
        ${weak.length ? `<div class="card"><b class="cairo">📌 ركّز على:</b><div class="small">${weak.join('، ')}</div></div>` : ''}
        <div class="lesson-actions"><button class="btn block" id="rv">راجع الإجابات</button><a class="btn ghost block" href="#/exam">امتحان جديد</a></div><div id="rvbox"></div>`);
      $('#rv').onclick = () => { if (rev++) return; $('#rvbox').innerHTML = '<div class="sec-title">الإجابات</div>' + reviewHTML(); $('#rvbox').scrollIntoView({ behavior: 'smooth' }); };
    }
    show();
  }
  function examHistory() {
    render(`<div class="sec-title">امتحاناتي السابقة</div>${S.exams.map(e => `<div class="card row"><div class="grow"><b class="cairo">${e.p}%</b> <span class="muted small">${e.ok}/${e.n}</span>
      <div class="muted small">${new Date(e.at).toLocaleDateString('ar-IQ')}</div></div><div style="width:40%"><div class="bar"><i style="width:${e.p}%"></i></div></div></div>`).join('')}`);
  }

  /* ---------- STATS ---------- */
  function stats() {
    setTop('تحليل مستواي', true); setTab('home');
    const rows = D.chapters.map(c => {
      const ls = c.lessons.filter(l => S.quiz[l.id]);
      const avg = ls.length ? Math.round(ls.reduce((a, l) => a + S.quiz[l.id].best, 0) / ls.length) : null;
      const tb = S.trainer.byCh[c.id];
      return { c, avg, read: chProgress(c), tr: tb && tb.n ? pct(tb.ok, tb.n) : null };
    });
    const weakL = LESSONS.filter(l => S.quiz[l.id] && S.quiz[l.id].best < 70);
    const cardsLearned = Object.values(S.srs).filter(s => s.i >= 7).length;
    render(`<div class="card stats">
        <div><div class="k">${overall()}%</div><div class="muted small">إنجاز الدروس</div></div>
        <div><div class="k">${Object.keys(S.srs).length}</div><div class="muted small">بطاقات بدأتها</div></div>
        <div><div class="k">${cardsLearned}</div><div class="muted small">بطاقات راسخة</div></div></div>
      <div class="sec-title">حسب الفصل</div>
      ${rows.map(r => `<div class="card"><b class="cairo" style="color:var(--navy)">${r.c.title}</b>
        <div class="brk small" style="margin-top:6px">
        <div class="r"><div>الدروس ${r.read.done}/${r.read.n}<div class="bar"><i style="width:${pct(r.read.done, r.read.n)}%"></i></div></div><b>${pct(r.read.done, r.read.n)}%</b></div>
        ${r.avg !== null ? `<div class="r"><div>الاختبارات (أفضل نتيجة)<div class="bar"><i style="width:${r.avg}%"></i></div></div><b>${r.avg}%</b></div>` : ''}
        ${r.tr !== null ? `<div class="r"><div>مدرّب التكييف<div class="bar"><i style="width:${r.tr}%"></i></div></div><b>${r.tr}%</b></div>` : ''}
        </div></div>`).join('')}
      ${weakL.length ? `<div class="sec-title">📌 دروس تحتاج إعادة (أقل من 70%)</div>${weakL.map(l => `<a class="card row" style="text-decoration:none" href="#/lesson/${l.id}"><span class="grow">${l.title}</span><b class="cairo">${S.quiz[l.id].best}%</b></a>`).join('')}` : ''}
      <div class="sec-title">الإعدادات</div>
      <div class="card"><div class="row"><span class="grow">حجم الخط</span>
        <button class="btn ghost" id="fsm">أ−</button><button class="btn ghost" id="fsp">أ+</button></div>
        <div class="lesson-actions"><button class="btn ghost block" id="exp">⬇️ حفظ نسخة من تقدّمي</button>
        <label class="btn ghost block">⬆️ استرجاع نسخة<input type="file" id="imp" accept=".json,application/json" hidden></label>
        <button class="btn ghost block" id="rst" style="color:var(--bad)">مسح كل التقدّم</button></div></div>`);
    $('#fsm').onclick = () => { S.fs = Math.max(14, (S.fs || 16.5) - 1); save(); applyTheme(); };
    $('#fsp').onclick = () => { S.fs = Math.min(22, (S.fs || 16.5) + 1); save(); applyTheme(); };
    $('#exp').onclick = () => {
      const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'تقدمي-العقوبات-الخاص.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    $('#imp').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(t => { try { S = Object.assign(blank(), JSON.parse(t)); save(); applyTheme(); toast('تم استرجاع تقدّمك ✓'); stats(); } catch (er) { toast('الملف غير صالح'); } });
    };
    let armed = false;
    $('#rst').onclick = () => {
      if (!armed) { armed = true; toast('اضغط مرة ثانية خلال 3 ثوانٍ لمسح كل شيء'); setTimeout(() => armed = false, 3000); return; }
      S = blank(); save(); applyTheme(); toast('تم مسح التقدّم'); location.hash = '#/';
    };
  }

  /* ---------- ABOUT ---------- */
  function about() {
    setTop('حول التطبيق', true); setTab('home');
    render(`<div class="card content">
      <h2>العقوبات الخاص بالقصص</h2>
      <p>تطبيق لدراسة <b>قانون العقوبات العراقي رقم 111 لسنة 1969، القسم الخاص</b> بطريقة القصص الواقعية، لطلبة المرحلة الثالثة في كلية الحقوق.</p>
      <p>المحتوى مبني على ملزمة <b>د. جمال إبراهيم الحيدري</b>، كلية الحقوق، جامعة الموصل (2026 – 2027).</p>
      <ul><li><b>${LESSONS.length}</b> درساً بالقصص في خمسة فصول ومدخل.</li>
      <li><b>${Object.keys(QBANK).length}</b> سؤالاً مع التعليل.</li>
      <li><b>${ALL_CARDS.length}</b> بطاقة مراجعة بالتكرار المتباعد.</li>
      <li><b>${ALL_CASES.length}</b> واقعة في مدرّب التكييف.</li></ul>
      <blockquote class="warn"><p>⚠️ المواضع التي تتعارض فيها الملزمة مُعلَّمة بـ 📌 داخل الدروس، فراجعها مع أستاذك. وما ورد من خارج الملزمة معلَّم بـ [Extra].</p></blockquote>
      <p>يعمل التطبيق <b>بدون إنترنت</b> بعد أول فتح، ويُحفظ تقدّمك على جهازك. ولنقله إلى جهاز آخر استعمل «حفظ نسخة من تقدّمي» من صفحة التحليل.</p>
      <p style="text-align:center;margin-top:18px">إعداد: <b style="color:var(--gold)">محمد الزمو</b></p></div>`);
  }

  /* ---------- boot ---------- */
  router();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
