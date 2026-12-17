/* Léo Perret — application (sans dépendance) */
(() => {
  'use strict';

  const P = window.PROJECTS || [];
  const app = document.getElementById('app');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SITE = 'Léo Perret';
  const LEGAL = `© ${new Date().getFullYear()} Léo Perret. All designs and images are protected.`;
  const EMAIL = 'contact@leoperret.com';
  const INSTAGRAM = 'https://www.instagram.com/lovepabbb/';
  // Le formulaire n'envoie réellement que sur le site en ligne. Envoi par FormSubmit
  // (gratuit, sans compte) vers FORM_TO, avec FORM_CC en copie.
  const FORM_LIVE = /(^|\.)leoperret\.com$|\.github\.io$/.test(location.hostname);
  const FORM_TO = '2134968f3bf957e5f9d1edab3038e88c'; // alias FormSubmit (l'adresse n'apparaît plus dans le code)
  const FORM_CC = 'contact@leoperret.com';

  let lastIndex = 0;
  let cleanup = null;

  /* ---------- utilitaires ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  // nom de code + numéro : 01 la première fois qu'un code sert, 02 la suivante… (par année, puis ordre de la liste)
  [...P].map((p, k) => [p, k]).sort((a, b) => (+a[0].year || 0) - (+b[0].year || 0) || a[1] - b[1]).reduce((seen, [p]) => {
    if (!p.code) return seen;
    seen[p.code] = (seen[p.code] || 0) + 1;
    p.codeN = `${p.code}${String(seen[p.code]).padStart(2, '0')}`;
    return seen;
  }, {});
  const tbd = (v, label = 'To be confirmed') => (v ? esc(v) : `<span class="tbd">${label}</span>`);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function placeholder(label, ratio) {
    const w = 1000;
    const h = Math.round(w / (ratio || 0.8));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
      `<rect width="100%" height="100%" fill="#EBEAE6"/>` +
      `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="Helvetica Neue, Arial, sans-serif" font-size="18" letter-spacing="3" fill="#B4B1AB">${esc(label.toUpperCase())}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function imgTag(image, label, lazy) {
    const ratio = image.ratio || 0.8;
    const src = image.src || placeholder(label, ratio);
    return `<img src="${esc(src)}" alt="${esc(image.alt || label)}" style="aspect-ratio:auto ${ratio}" decoding="async"${lazy ? ' loading="lazy"' : ''} draggable="false">`;
  }

  function setMeta(title, nav) {
    document.title = title;
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.body.classList.remove('is-work');
  }

  /* ---------- WORK : carrousel horizontal ---------- */
  function renderWork() {
    setMeta(`${SITE} — Furniture, object, sculpture`, 'work');
    document.body.classList.add('is-work');
    const n = P.length;

    app.innerHTML = `
      <section class="work" aria-label="Pieces">
        <div class="stage" tabindex="0" aria-roledescription="carrousel"
             aria-label="Pieces by Léo Perret. Left and right arrows to browse, Enter to open.">
          ${P.map((p, i) => `
            <a class="slide" href="#${esc(p.id)}" data-i="${i}" tabindex="-1" draggable="false" aria-label="${pad2(i + 1)}, ${esc(p.name)}">
              ${imgTag(p.cover, `${p.name} — photo coming soon`, false)}
            </a>`).join('')}
        </div>
        <div class="caption" aria-live="polite">
          <span class="cap-count caps"></span>
          <span class="cap-name caps"></span>
          <span class="cap-meta caps mute"></span>
        </div>
        <footer class="work-foot">
          <p class="caps">Not furnitures. Not sculptures.<span class="mute legal">&nbsp;&nbsp;© ${new Date().getFullYear()} Léo Perret</span></p>
        </footer>
      </section>`;

    const work = app.querySelector('.work');
    const stage = app.querySelector('.stage');
    const slides = [...stage.querySelectorAll('.slide')];
    const ratios = P.map((p) => p.cover.ratio || 0.8);
    const cap = app.querySelector('.caption');
    const capCount = cap.querySelector('.cap-count');
    const capName = cap.querySelector('.cap-name');
    const capMeta = cap.querySelector('.cap-meta');

    let pos = clamp(lastIndex, 0, n - 1); // position courante (fractionnaire)
    let target = pos;                     // position visée
    let active = -1;
    let raf = 0;
    let idle = 0;
    let base = 140, focus = 2.2, gap = 14, unit = 220;

    function measure() {
      const mobile = window.innerWidth < 760;
      const vh = stage.clientHeight;
      base = mobile ? Math.min(vh * 0.12, 104) : Math.min(vh * 0.15, 150);
      focus = mobile ? 3.1 : 2.25;  // facteur d'agrandissement de la pièce centrale
      gap = mobile ? 8 : Math.max(10, window.innerWidth * 0.011);
      unit = mobile ? stage.clientWidth * 0.42 : 240;
    }

    function setActive(a) {
      active = a;
      lastIndex = a;
      const p = P[a];
      slides.forEach((s, k) => s.classList.toggle('is-active', k === a));
      capCount.textContent = `(${pad2(a + 1)}/${pad2(n)})`;
      capName.innerHTML = `${esc(p.name)}${p.codeN ? ` <span class="code">${esc(p.codeN)}</span>` : ''}`;
      capMeta.textContent = `${p.year || 'Year to be confirmed'} — ${p.category || 'Category to be confirmed'}`;
      cap.classList.remove('flash');
      void cap.offsetWidth;
      cap.classList.add('flash');
    }

    // Chaque pièce grandit selon sa distance au centre ; les voisines sont repoussées.
    function draw() {
      const vw = stage.clientWidth;
      const vh = stage.clientHeight;
      const ws = [], hs = [], L = [];
      let x = 0;
      for (let i = 0; i < n; i++) {
        const e = 1 - Math.min(Math.abs(i - pos), 1);
        const k = e * e * (3 - 2 * e);
        hs[i] = base * (1 + (focus - 1) * k);
        ws[i] = hs[i] * ratios[i];
        L[i] = x;
        x += ws[i] + gap;
      }
      const f = Math.floor(pos);
      const c = Math.min(f + 1, n - 1);
      const cf = L[f] + ws[f] / 2;
      const cc = L[c] + ws[c] / 2;
      const off = vw / 2 - (cf + (cc - cf) * (pos - f));
      for (let i = 0; i < n; i++) {
        const st = slides[i].style;
        st.width = `${ws[i].toFixed(2)}px`;
        st.height = `${hs[i].toFixed(2)}px`;
        st.transform = `translate3d(${(L[i] + off).toFixed(2)}px, ${((vh - hs[i]) / 2).toFixed(2)}px, 0)`;
      }
      const a = clamp(Math.round(pos), 0, n - 1);
      if (a !== active) setActive(a);
      cap.style.transform = `translate3d(${(L[a] + off).toFixed(1)}px, ${((vh - hs[a]) / 2 - cap.offsetHeight - 14).toFixed(1)}px, 0)`;
    }

    function frame() {
      raf = 0;
      const d = target - pos;
      pos = reduce || Math.abs(d) < 0.0008 ? target : pos + d * 0.13;
      draw();
      if (pos !== target) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const goTo = (t) => { target = clamp(t, 0, n - 1); kick(); };
    const settle = () => { clearTimeout(idle); idle = setTimeout(() => goTo(Math.round(target)), 140); };

    // molette / trackpad
    function onWheel(e) {
      if (e.ctrlKey) return;
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      goTo(target + (d * (e.deltaMode === 1 ? 32 : 1)) / 280);
      settle();
    }

    // glisser (doigt ou souris)
    let drag = null;
    let moved = false;
    function onDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      clearTimeout(idle);
      drag = { x: e.clientX, t: target, last: e.clientX, time: performance.now(), v: 0 };
      moved = false;
    }
    function onMove(e) {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) { moved = true; work.classList.add('is-dragging'); }
      const now = performance.now();
      drag.v = (e.clientX - drag.last) / Math.max(now - drag.time, 1);
      drag.last = e.clientX;
      drag.time = now;
      goTo(drag.t - dx / unit);
    }
    function onUp() {
      if (!drag) return;
      goTo(Math.round(target - (drag.v * 160) / unit));
      drag = null;
      work.classList.remove('is-dragging');
    }

    function onClick(e) {
      const a = e.target.closest('.slide');
      if (!a) return;
      if (moved) { e.preventDefault(); moved = false; return; }
      const i = Number(a.dataset.i);
      if (i !== Math.round(target)) { e.preventDefault(); goTo(i); }
      else lastIndex = i;
    }

    function onKey(e) {
      if (e.target.closest && e.target.closest('input, textarea')) return;
      const t = Math.round(target);
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(t + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(t - 1); }
      else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
      else if (e.key === 'End') { e.preventDefault(); goTo(n - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); location.hash = P[t].id; }
    }

    function onResize() { measure(); draw(); }

    work.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    stage.addEventListener('click', onClick);
    stage.addEventListener('dragstart', (e) => e.preventDefault());
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    // photos sans ratio renseigné : on lit leurs proportions réelles
    slides.forEach((s, i) => {
      const im = s.querySelector('img');
      const read = () => { if (!P[i].cover.ratio && im.naturalWidth) { ratios[i] = im.naturalWidth / im.naturalHeight; draw(); } };
      if (im.complete) read(); else im.addEventListener('load', read, { once: true });
    });

    measure();
    draw();

    cleanup = () => {
      clearTimeout(idle);
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.body.classList.remove('is-work');
    };
    duoStart();
  }

  /* ---------- PAGE PROJET ---------- */
  /* ---------- Demande d'informations : un petit panier de pièces, envoyé par mail ---------- */
  const REQ_KEY = 'lp-request';
  const REQ_TO = 'contact@leoperret.com';
  const reqGet = () => { try { return (JSON.parse(localStorage.getItem(REQ_KEY)) || []).filter((id) => P.some((q) => q.id === id)); } catch (e) { return reqMem; } };
  let reqMem = [];
  const reqSet = (ids) => { reqMem = ids; try { localStorage.setItem(REQ_KEY, JSON.stringify(ids)); } catch (e) { /* mémoire seulement */ } };
  const reqLabel = (q) => `${q.name}${q.codeN ? ` (${q.codeN})` : ''}`;
  function reqMail(current) {
    const ids = reqGet();
    if (!ids.includes(current.id)) ids.unshift(current.id);
    const list = ids.map((id) => P.find((q) => q.id === id));
    const base = location.href.split('#')[0];
    const subject = list.length > 1
      ? `Request info — ${list.map((q) => q.codeN || q.name).join(', ')}`
      : `Request info — ${reqLabel(list[0])}`;
    const body = [
      'Hello Léo,',
      '',
      `I would like more information about ${list.length > 1 ? 'the following designs' : 'this design'}:`,
      '',
      ...list.map((q) => `— ${reqLabel(q)}, ${q.year}\n   ${base}#${q.id}`),
      '',
      'Thank you,',
      '',
    ].join('\n');
    return `mailto:${REQ_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  function wireRequest(p) {
    const mail = app.querySelector('.p-req-mail');
    if (!mail) return;
    mail.href = reqMail(p);
    mail.addEventListener('click', () => { mail.href = reqMail(p); });
  }


  function renderProject(i) {
    const p = P[i];
    lastIndex = i;
    setMeta(`${p.name} — ${SITE}`, 'work');
    const prev = P[(i - 1 + P.length) % P.length];
    const next = P[(i + 1) % P.length];

    const figs = p.gallery.map((g, k) => `
      <figure class="p-fig reveal${(g.ratio || 0.8) > 1.15 ? ' is-landscape' : ''}">
        ${imgTag(g, `${p.name}${g.caption ? ` — ${g.caption}` : ''}`, k > 0)}
      </figure>`).join('');

    app.innerHTML = `
      <article class="project">
        <aside class="p-info">
          <h1 class="caps">${esc(p.name)}${p.codeN ? ` <span class="code">${esc(p.codeN)}</span>` : ''}</h1>
          <dl class="p-spec">
            <div><dt>Year</dt><dd>${tbd(p.year)}</dd></div>
            <div><dt>Category</dt><dd>${tbd(p.category)}</dd></div>
            <div><dt>Materials</dt><dd>${tbd(p.materials)}</dd></div>
            <div><dt>Dimensions</dt><dd>${tbd(p.dimensions)}</dd></div>
            ${p.edition ? `<div><dt>Edition</dt><dd>${esc(p.edition)}</dd></div>` : ''}
          </dl>
          <p class="p-desc">${tbd(p.description, 'Description coming soon.')}</p>
          <div class="p-req caps">
            <p class="p-req-actions"><a class="link p-req-mail" href="#">Request info →</a></p>
          </div>
          ${p.credits ? `<p class="mute">${esc(p.credits)}</p>` : ''}
          <p><a href="#work" class="caps link">← Work</a></p>
        </aside>
        <p class="p-index caps mute">${pad2(i + 1)} / ${pad2(P.length)}</p>
        <div class="p-gallery">${figs}</div>
        <nav class="p-nav caps" aria-label="Pieces">
          <a href="#${esc(prev.id)}" class="link"><span class="mute">Previous</span>${esc(prev.name)}</a>
          <a href="#contact" class="link">Contact</a>
          <a href="#${esc(next.id)}" class="link"><span class="mute">Next</span>${esc(next.name)}</a>
        </nav>
        <p class="p-legal caps mute">${LEGAL}</p>
      </article>`;

    wireRequest(p);
    const figures = app.querySelectorAll('.reveal');
    let io = null;
    if ('IntersectionObserver' in window && !reduce) {
      io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px' });
      figures.forEach((f) => io.observe(f));
    } else figures.forEach((f) => f.classList.add('in'));

    const onKey = (e) => {
      if (e.target.closest && e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowRight') location.hash = next.id;
      else if (e.key === 'ArrowLeft') location.hash = prev.id;
      else if (e.key === 'Escape') location.hash = 'work';
    };
    window.addEventListener('keydown', onKey);
    cleanup = () => { window.removeEventListener('keydown', onKey); if (io) io.disconnect(); };
  }

  /* ---------- CONTACT ---------- */
  /* ---------- FUTUR : Milan, compte à rebours, code ---------- */
  // 13 avril 2027, minuit à Milan (heure d'été, UTC+2)
  const FUTUR_DATE = new Date('2027-04-13T00:00:00+02:00');

  function renderFutur() {
    setMeta(`Future — ${SITE}`, 'futur');
    app.innerHTML = `
      <section class="futur">
        <div class="f-center">
          <h1 class="f-city caps">Milan</h1>
          <p class="f-place caps mute">Lombardy — Italy</p>
          <div class="f-stack">
            <form class="f-code" autocomplete="off" aria-label="Access code">
              ${[0, 1, 2, 3].map((i) => `<input type="text" inputmode="text" maxlength="1" placeholder="*" aria-label="Character ${i + 1} of 4" data-i="${i}" tabindex="-1">`).join('')}
            </form>
            <div class="f-count caps" role="timer" aria-label="Countdown to 13 April 2027" title="13.04.2027">
              <span><b data-u="d">000</b> d</span>
              <span><b data-u="h">00</b> h</span>
              <span><b data-u="m">00</b> min</span>
              <span><b data-u="s">00</b> s</span>
              <i class="f-hatch" aria-hidden="true"></i>
            </div>
          </div>
        </div>
      </section>`;

    // cadre du code : caché sous le compteur, 4 caractères (la suite viendra plus tard)
    const form = app.querySelector('.f-code');
    const boxes = [...form.querySelectorAll('input')];

    // compte à rebours
    const count = app.querySelector('.f-count');
    const u = Object.fromEntries([...count.querySelectorAll('[data-u]')].map((b) => [b.dataset.u, b]));
    let timer = 0;
    const tickFutur = () => {
      let t = Math.max(0, Math.floor((FUTUR_DATE - Date.now()) / 1000));
      const d = Math.floor(t / 86400); t -= d * 86400;
      const hh = Math.floor(t / 3600); t -= hh * 3600;
      const mm = Math.floor(t / 60); const ss = t - mm * 60;
      u.d.textContent = String(d).padStart(3, '0');
      u.h.textContent = pad2(hh);
      u.m.textContent = pad2(mm);
      u.s.textContent = pad2(ss);
      timer = setTimeout(tickFutur, 1000 - (Date.now() % 1000) + 5);
    };
    tickFutur();

    // on peut le déplacer : il reste là où on le pose
    let off = { x: 0, y: 0 };
    count.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      const start = { x: e.clientX - off.x, y: e.clientY - off.y };
      count.classList.add('is-dragging');
      document.body.classList.add('is-grabbing');
      const move = (ev) => {
        off = { x: ev.clientX - start.x, y: ev.clientY - start.y };
        count.style.transform = `translate(${off.x}px, ${off.y}px)`;
        const open = Math.hypot(off.x, off.y) > 40;
        boxes.forEach((b) => { b.tabIndex = open ? 0 : -1; });
        if (open) fx.reveal();
      };
      const up = () => {
        count.classList.remove('is-dragging');
        document.body.classList.remove('is-grabbing');
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
    count.addEventListener('dblclick', () => {
      off = { x: 0, y: 0 };
      count.style.transform = '';
      boxes.forEach((b) => { b.tabIndex = -1; });
    });
    boxes.forEach((b, i) => {
      b.addEventListener('input', () => {
        b.value = b.value.slice(-1).toUpperCase();
        if (b.value && boxes[i + 1]) boxes[i + 1].focus();
      });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus();
        if (e.key === 'ArrowLeft' && boxes[i - 1]) boxes[i - 1].focus();
        if (e.key === 'ArrowRight' && boxes[i + 1]) boxes[i + 1].focus();
      });
      b.addEventListener('paste', (e) => {
        const txt = (e.clipboardData && e.clipboardData.getData('text') || '').replace(/\s/g, '').toUpperCase();
        if (!txt) return;
        e.preventDefault();
        boxes.forEach((x, k) => { x.value = txt[k] || ''; });
        (boxes[Math.min(txt.length, 3)]).focus();
      });
    });
    form.addEventListener('submit', (e) => e.preventDefault());


    // ---- le petit bonhomme : il saute sur le compteur, ouvre une trappe et se cache dessous.
    //      Quand on déplace le compteur, il est découvert : il panique, court et saute dans le vide.
    const hatch = count.querySelector('.f-hatch');
    const stack = count.parentElement;
    const fx = { state: 'idle', el: null, timers: [], raf: 0, at: { x: 0, y: 0 }, seen: false, reveal() {} };
    const FW = 21.6, FH = 29.7, FEET = FH * (19.5 / 22);
    const STOP = Symbol('stop');
    // chaque étape vérifie qu'on n'a pas quitté la page, ni découvert le bonhomme entre-temps
    const later = (ms) => new Promise((r) => fx.timers.push(setTimeout(r, ms))).then(check);
    const check = () => { if (!fx.el || fx.state === 'done') throw STOP; if (fx.seen && fx.state === 'intro') throw 'seen'; };
    const putFx = (x, y, rot = 0) => { if (!fx.el) return; fx.el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg)`; fx.at = { x, y }; };
    const fxPose = (p) => fx.el && fx.el.setAttribute('class', `faller egg fx ${p}`);
    // coordonnées dans le cadre (le bonhomme vit dans .f-stack : il suit le défilement)
    const local = (r) => { const s = stack.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top }; };
    const W = () => count.offsetWidth, H = () => count.offsetHeight;
    const OX = () => count.offsetLeft, OY = () => count.offsetTop;
    const move = (to, dur, arc) => {
      const from = fx.at;
      return new Promise((done) => {
        const t0 = performance.now();
        const step = (now) => {
          if (!fx.el) return done();
          const t = Math.min((now - t0) / dur, 1);
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          putFx(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e - arc * 4 * e * (1 - e));
          if (t < 1) fx.raf = requestAnimationFrame(step); else done();
        };
        fx.raf = requestAnimationFrame(step);
      }).then(check);
    };

    async function intro() {
      const src = document.querySelector('.header [aria-current="page"] .hang');
      if (reduce || !src || fall || header.classList.contains('is-gone')) return;
      await new Promise((r) => fx.timers.push(setTimeout(r, 700)));
      while (document.body.classList.contains('is-intro')) await new Promise((r) => fx.timers.push(setTimeout(r, 200)));
      if (fx.state !== 'idle' || fall || header.classList.contains('is-gone') || !count.isConnected) return;
      fx.state = 'intro';
      const el = src.cloneNode(true);
      stack.appendChild(el);
      fx.el = el;
      header.classList.add('is-gone');
      header.classList.remove('is-back');
      fxPose('');
      putFx(local(src.getBoundingClientRect()).x, local(src.getBoundingClientRect()).y);
      try {
        const top = OY() - FEET + 1;                 // debout sur le trait du haut
        const hx = OX() + W() * 0.32 - FW / 2 + 4;    // devant la trappe
        // 1. il saute sur le compteur
        fx.timers.push(setTimeout(() => fxPose('is-standing'), 150));
        await move({ x: OX() + W() * 0.74 - FW / 2, y: top }, 900, 70);
        await later(350);
        // 2. il marche jusqu'à la trappe
        fxPose('is-standing is-walk');
        await move({ x: hx, y: top }, 900, 1.5);
        fxPose('is-standing');
        await later(250);
        // 3. il ouvre la trappe…
        fxPose('is-standing is-reach');
        await later(250);
        hatch.classList.add('is-open');
        await later(450);
        // 4. … et saute dedans
        fxPose('is-dive');
        await move({ x: hx, y: OY() + 6 }, 520, 22);
        hatch.classList.remove('is-open');
        // il attend caché derrière, au milieu du cadre
        putFx(OX() + W() / 2 - FW / 2, OY() + (H() - FH) / 2 + 2);
        fxPose('is-standing is-hidden');
        fx.state = 'inside';
        if (fx.seen) fx.reveal();
      } catch (err) {
        if (err === 'seen') { hatch.classList.remove('is-open'); fx.state = 'inside'; fx.reveal(); }
      }
    }

    fx.reveal = async () => {
      fx.seen = true;                          // on a bougé le compteur
      if (fx.state !== 'inside') return;       // pendant l'intro : il réagit à la prochaine étape
      fx.state = 'panic';
      try {
        // 5. découvert : il panique…
        fxPose('is-standing is-panic');
        await later(1100);
        // 6. … court jusqu'au bord du cadre…
        const dir = (fx.at.x + FW / 2) < OX() + W() / 2 ? -1 : 1;
        const edgeX = dir > 0 ? OX() + W() + 4 : OX() - FW - 4;
        const y = Math.min(fx.at.y, OY() + (H() - FH) / 2 + 2);
        fxPose('is-standing is-run' + (dir < 0 ? ' is-left' : ''));
        await move({ x: edgeX, y }, Math.max(250, Math.abs(edgeX - fx.at.x) * 4), 2);
        // 7. … et saute dans le vide
        fxPose('is-falling');
        const st = { x: fx.at.x, y: fx.at.y, vx: dir * 3.2, vy: -7, a: 0 };
        const limit = window.innerHeight - stack.getBoundingClientRect().top + 80;
        const step = () => {
          if (!fx.el) return;
          st.vy += 0.55; st.x += st.vx; st.y += st.vy; st.a += dir * 7;
          putFx(st.x, st.y, st.a);
          if (st.y > limit) { endFx(); return; }
          fx.raf = requestAnimationFrame(step);
        };
        fx.raf = requestAnimationFrame(step);
      } catch (err) { /* page quittée */ }
    };

    function endFx(instant) {
      fx.timers.forEach(clearTimeout);
      fx.timers = [];
      cancelAnimationFrame(fx.raf);
      hatch.classList.remove('is-open');
      const wasOn = !!fx.el;
      if (fx.el) fx.el.remove();
      fx.el = null;
      fx.state = 'done';
      if (!wasOn) return;
      if (instant) { header.classList.remove('is-gone'); return; }
      setTimeout(() => { header.classList.remove('is-gone'); header.classList.add('is-back'); }, 1400);
    }
    intro();

    cleanup = () => { clearTimeout(timer); document.body.classList.remove('is-grabbing'); endFx(true); };
  }

  function renderContact() {
    setMeta(`Contact — ${SITE}`, 'contact');
    app.innerHTML = `
      <section class="contact">
        <div class="c-intro">
          <h1 class="caps">Léo Perret</h1>
          <p>For any enquiry, collaboration, acquisition or project:</p>
          <a class="c-mail" href="mailto:${EMAIL}">${EMAIL}</a>
          <div class="c-lines">
            <p><span class="caps mute">Instagram</span>&nbsp;&nbsp;<a class="link" href="${INSTAGRAM}" target="_blank" rel="noopener">@lovepabbb</a></p>
            <p><span class="caps mute">Studio</span>&nbsp;&nbsp;Paris — Valence</p>
          </div>
        </div>
        <form class="c-form" name="contact" novalidate>
          <p class="hp" aria-hidden="true"><label>Leave empty <input name="_honey" tabindex="-1" autocomplete="off"></label></p>
          <div class="field"><label class="caps" for="f-name">Name</label><input id="f-name" name="name" autocomplete="name" required></div>
          <div class="field"><label class="caps" for="f-email">Email</label><input id="f-email" name="email" type="email" autocomplete="email" required></div>
          <div class="field c-phone"><label class="caps" for="f-tel">Phone <span class="c-opt-label">(optional)</span></label><div class="c-tel"><select id="f-dial" name="dial" aria-label="Country code"><option value="+33" selected>France +33</option><option value="+32">Belgium +32</option><option value="+41">Switzerland +41</option><option value="+352">Luxembourg +352</option><option value="+377">Monaco +377</option><option value="+39">Italy +39</option><option value="+34">Spain +34</option><option value="+351">Portugal +351</option><option value="+49">Germany +49</option><option value="+43">Austria +43</option><option value="+31">Netherlands +31</option><option value="+45">Denmark +45</option><option value="+46">Sweden +46</option><option value="+47">Norway +47</option><option value="+358">Finland +358</option><option value="+353">Ireland +353</option><option value="+44">United Kingdom +44</option><option value="+48">Poland +48</option><option value="+420">Czechia +420</option><option value="+30">Greece +30</option><option value="+90">Turkey +90</option><option value="+961">Lebanon +961</option><option value="+374">Armenia +374</option><option value="+972">Israel +972</option><option value="+971">United Arab Emirates +971</option><option value="+966">Saudi Arabia +966</option><option value="+974">Qatar +974</option><option value="+212">Morocco +212</option><option value="+213">Algeria +213</option><option value="+216">Tunisia +216</option><option value="+20">Egypt +20</option><option value="+27">South Africa +27</option><option value="+1">United States / Canada +1</option><option value="+52">Mexico +52</option><option value="+55">Brazil +55</option><option value="+54">Argentina +54</option><option value="+56">Chile +56</option><option value="+57">Colombia +57</option><option value="+81">Japan +81</option><option value="+82">South Korea +82</option><option value="+86">China +86</option><option value="+852">Hong Kong +852</option><option value="+886">Taiwan +886</option><option value="+65">Singapore +65</option><option value="+91">India +91</option><option value="+66">Thailand +66</option><option value="+61">Australia +61</option><option value="+64">New Zealand +64</option></select><input id="f-tel" name="tel" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="6 12 34 56 78"></div></div>
          <div class="field"><label class="caps" for="f-msg">Message</label><textarea id="f-msg" name="message" rows="4" required></textarea></div>
          <div class="c-designs">
            <p class="c-req caps" aria-live="polite"></p>
            <p class="c-pick caps" hidden></p>
            <input type="hidden" name="designs">
          </div>
          <div class="c-actions">
            <button class="c-send caps" type="submit">Send</button>
            <p class="c-status" role="status" aria-live="polite"></p>
          </div>
        </form>
        <p class="c-foot caps mute">Not furnitures. Not sculptures.<br><span class="legal">${LEGAL}</span></p>
      </section>`;

    const form = app.querySelector('.c-form');
    const status = form.querySelector('.c-status');
    const btn = form.querySelector('.c-send');
    const say = (msg, err) => { status.textContent = msg; status.classList.toggle('is-error', !!err); };

    // les pièces de la demande (le même panier que « + Add to request » sur les fiches)
    const reqBox = form.querySelector('.c-req');
    const pick = form.querySelector('.c-pick');
    const designs = form.querySelector('[name="designs"]');
    const mailLink = app.querySelector('.c-mail');
    const code = (q) => q.codeN || q.name;
    const paintReq = () => {
      const ids = reqGet();
      const items = ids.map((id) => P.find((q) => q.id === id));
      reqBox.innerHTML = (items.length ? '<span class="c-label">Designs: </span>' : '') + items.map((q) => `<a class="link" href="#${esc(q.id)}">${esc(code(q))}</a> <button type="button" class="link c-x" data-id="${esc(q.id)}" aria-label="Remove ${esc(q.name)}">×</button>`).join(' ')
        + `<button type="button" class="link c-add" aria-expanded="${!pick.hidden}">${items.length ? '+ add' : '+ Add a design'}</button>`;
      const rest = P.filter((q) => !ids.includes(q.id));
      pick.innerHTML = rest.map((q) => `<button type="button" class="link c-opt" data-id="${esc(q.id)}">${esc(code(q))}</button>`).join('');
      if (!rest.length) pick.hidden = true;
      reqBox.querySelector('.c-add').hidden = !rest.length;
      designs.value = items.map((q) => `${q.name} (${code(q)}), ${q.year}`).join(' ; ');
      mailLink.href = items.length ? reqMail(items[0]) : `mailto:${EMAIL}`;
    };
    form.querySelector('.c-designs').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('c-add')) pick.hidden = !pick.hidden;
      else if (b.classList.contains('c-x')) reqSet(reqGet().filter((id) => id !== b.dataset.id));
      else if (b.classList.contains('c-opt')) { reqSet([...reqGet(), b.dataset.id]); pick.hidden = true; }
      paintReq();
    });
    paintReq();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let ok = true;
      form.querySelectorAll('[required]').forEach((f) => {
        const bad = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
        f.parentElement.classList.toggle('has-error', bad);
        if (bad) ok = false;
      });
      if (!ok) { say('Please fill in the highlighted fields.', true); return; }

      if (!FORM_LIVE) {
        say(`The form will be active once the site is live. In the meantime: ${EMAIL}`, true);
        return;
      }
      btn.disabled = true;
      say('Sending…');
      try {
        const data = Object.fromEntries(new FormData(form));
        // téléphone facultatif : indicatif + numéro en un seul champ, rien si vide
        const tel = (data.tel || '').trim();
        delete data.dial; delete data.tel;
        if (tel) data.phone = `${form.querySelector('#f-dial').value} ${tel.replace(/^0+/, '')}`;
        // le service peut être lent : au-delà de 25 s on abandonne et on propose l'e-mail direct
        const ctl = new AbortController();
        const giveUp = setTimeout(() => ctl.abort(), 25000);
        const res = await fetch(`https://formsubmit.co/ajax/${FORM_TO}`, {
          method: 'POST',
          signal: ctl.signal,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            ...data,
            _subject: data.designs ? `Request info — ${reqGet().map((id) => code(P.find((q) => q.id === id))).join(', ')}` : 'New message via leoperret.com',
            _cc: FORM_CC,
            _replyto: data.email,
            _template: 'table',
            _captcha: 'false',
          }),
        });
        clearTimeout(giveUp);
        const out = await res.json().catch(() => ({}));
        if (!res.ok || String(out.success) !== 'true') throw new Error(out.message || res.status);
        const forHer = isEgg(form.querySelector('#f-name').value);
        form.reset();
        if (data.designs) { reqSet([]); paintReq(); }
        if (egg.on) eggEnd();
        say(forHer ? 'he’ll read this with a smile.' : 'Thank you, your message has been sent. You will hear back within a few days.');
      } catch (err) {
        say(`The message could not be sent. Please write directly to ${EMAIL}`, true);
      } finally {
        btn.disabled = false;
      }
    });
    form.addEventListener('input', (e) => e.target.parentElement.classList.remove('has-error'));
    const nameInput = form.querySelector('#f-name');
    nameInput.addEventListener('input', () => {
      if (isEgg(nameInput.value)) { eggOpen(nameInput.value); eggStart(nameInput); }
      else if (egg.on) eggEnd();
    });
    cleanup = null;
  }

  /* ---------- routage ---------- */
  function render() {
    if (cleanup) { cleanup(); cleanup = null; }
    eggKill();
    duoStop();
    const h = decodeURIComponent(location.hash.slice(1));
    if (h === 'contact') { renderContact(); window.scrollTo(0, 0); return; }
    if (h === 'futur') { renderFutur(); window.scrollTo(0, 0); return; }
    const i = P.findIndex((p) => p.id === h);
    if (i >= 0) { renderProject(i); window.scrollTo(0, 0); return; }
    renderWork();
  }

  let first = true;
  let timer = 0;
  // Transition « la ligne qui se redresse » :
  // WORK → fiche : les autres pièces repartent le long de la ligne, la pièce cliquée
  // monte à sa place et ses photos arrivent une à une pour former la colonne.
  // Fiche → WORK : la colonne se défait et la ligne revient de chaque côté.
  const EASE = 'cubic-bezier(.65,0,.35,1)';
  const OUT = 'cubic-bezier(.55,0,.75,.2)';
  const IN = 'cubic-bezier(.2,.7,.25,1)';
  function ghostOf(img) {
    const r = img.getBoundingClientRect();
    const g = img.cloneNode();
    g.removeAttribute('loading');
    g.className = 'ghost';
    g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    document.body.appendChild(g);
    return { g, r };
  }
  function land({ g, r }, t) {
    const q = t && t.getBoundingClientRect();
    if (!q || !q.width) { g.remove(); if (t) t.style.visibility = ''; return; }
    g.animate([
      { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` },
      { left: `${q.left}px`, top: `${q.top}px`, width: `${q.width}px`, height: `${q.height}px` },
    ], { duration: 800, easing: EASE, fill: 'forwards' }).finished.then(() => {
      t.style.visibility = '';
      g.remove();
    });
  }
  const fadeAll = (els, from, to, o = {}) => els.forEach((n) => n.animate([{ opacity: from }, { opacity: to }], { duration: 350, fill: 'both', ...o }));
  function toPieceFrom(img) {
    const slides = [...app.querySelectorAll('.slide')];
    const me = img.closest('.slide');
    const k = slides.indexOf(me);
    const gh = ghostOf(img);
    me.style.visibility = 'hidden';
    fadeAll([...app.querySelectorAll('.caption, .work-foot')], 1, 0, { duration: 250 });
    slides.forEach((sl, i) => {
      if (i === k) return;
      const dir = i < k ? -1 : 1;
      sl.animate([{ translate: '0 0' }, { translate: `${dir * window.innerWidth}px 0` }],
        { duration: 650, delay: Math.abs(i - k) * 45, easing: OUT, fill: 'forwards' });
    });
    timer = setTimeout(() => {
      render();
      const figs = [...app.querySelectorAll('.p-fig')];
      const t = figs[0] && figs[0].querySelector('img');
      if (t) t.style.visibility = 'hidden';
      fadeAll([...app.querySelectorAll('.p-info, .p-index, .p-nav, .p-legal')], 0, 1, { duration: 500, delay: 350 });
      figs.slice(1).forEach((f, i) => f.animate(
        [{ opacity: 0, translate: '0 90px' }, { opacity: 1, translate: '0 0' }],
        { duration: 750, delay: 520 + i * 130, easing: IN, fill: 'both' }));
      land(gh, t);
    }, 430);
  }
  function toWorkFrom(img) {
    const figs = [...app.querySelectorAll('.p-fig')];
    const me = img.closest('.p-fig');
    const gh = ghostOf(img);
    me.style.visibility = 'hidden';
    fadeAll([...app.querySelectorAll('.p-info, .p-index, .p-nav, .p-legal')], 1, 0, { duration: 250 });
    figs.filter((f) => f !== me).forEach((f, i) => f.animate(
      [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 90px' }],
      { duration: 420, delay: i * 60, easing: OUT, fill: 'forwards' }));
    timer = setTimeout(() => {
      render();
      const slides = [...app.querySelectorAll('.slide')];
      const act = app.querySelector('.slide.is-active');
      const a = slides.indexOf(act);
      const t = act && act.querySelector('img');
      if (t) t.style.visibility = 'hidden';
      slides.forEach((sl, i) => {
        if (i === a) return;
        const dir = i < a ? -1 : 1;
        sl.animate([{ translate: `${dir * window.innerWidth}px 0` }, { translate: '0 0' }],
          { duration: 800, delay: 180 + Math.abs(i - a) * 55, easing: IN, fill: 'both' });
      });
      fadeAll([...app.querySelectorAll('.caption, .work-foot')], 0, 1, { duration: 500, delay: 650 });
      land(gh, t);
    }, 420);
  }
  function navigate() {
    if (first || reduce) { first = false; render(); return; }
    clearTimeout(timer);
    document.querySelectorAll('.ghost').forEach((g) => g.remove());
    const to = decodeURIComponent(location.hash.slice(1));
    const toPiece = P.some((q) => q.id === to);
    if (toPiece && document.body.classList.contains('is-work')) {
      const img = app.querySelector(`.slide[href="#${CSS.escape(to)}"] img`);
      if (img) { toPieceFrom(img); return; }
    }
    if ((to === 'work' || to === '') && app.querySelector('.p-gallery')) {
      const img = [...app.querySelectorAll('.p-fig img')].find((i) => i.getBoundingClientRect().bottom > 60);
      if (img) { toWorkFrom(img); return; }
    }
    app.classList.add('is-leaving');
    timer = setTimeout(() => {
      render();
      app.classList.remove('is-leaving');
      app.classList.add('is-entering');
      requestAnimationFrame(() => requestAnimationFrame(() => app.classList.remove('is-entering')));
    }, 340);
  }

  /* ---------- L'heure et la lumière à l'atelier ----------
     Position réelle du soleil à Paris : le texte et la teinte du fond
     suivent la lumière du jour, très légèrement. */
  const LAT = 48.8566, LON = 2.3522, RAD = Math.PI / 180;

  function sun(date) {
    const d = (date.getTime() - 946728000000) / 86400000; // jours depuis J2000
    const g = (357.529 + 0.98560028 * d) * RAD;
    const q = 280.459 + 0.98564736 * d;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
    const e = (23.439 - 0.00000036 * d) * RAD;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
    const dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
    const H = (gmst * 15 + LON) * RAD - ra;
    const alt = Math.asin(Math.sin(LAT * RAD) * Math.sin(dec) + Math.cos(LAT * RAD) * Math.cos(dec) * Math.cos(H)) / RAD;
    return { alt, evening: Math.sin(H) > 0 };
  }

  function light(alt, evening) {
    if (alt < -12) return ['nuit', '#FFFFFF'];
    if (alt < -6) return [evening ? 'nuit tombante' : 'avant l’aube', '#FFFFFF'];
    if (alt < 0) return [evening ? 'crépuscule' : 'aube', '#FFFFFF'];
    if (alt < 8) return [evening ? 'lumière rasante' : 'première lumière', '#FFFFFF'];
    if (alt < 25) return ['lumière oblique', '#FFFFFF'];
    if (alt < 45) return ['plein jour', '#FFFFFF'];
    return ['lumière haute', '#FFFFFF'];
  }

  const clock = document.querySelector('.clock');
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  let words = '';
  function updateLight() {
    const { alt, evening } = sun(new Date());
    const [w, tone] = light(alt, evening);
    words = w;
    document.documentElement.style.setProperty('--bg', tone);
  }
  // Pendant le code secret, l'heure et la ville s'emballent.
  const CITIES = [
    ['Paris', 'Europe/Paris'], ['Beirut', 'Asia/Beirut'], ['Tokyo', 'Asia/Tokyo'], ['New York', 'America/New_York'],
    ['Lisbon', 'Europe/Lisbon'], ['Byblos', 'Asia/Beirut'], ['Mexico City', 'America/Mexico_City'], ['Seoul', 'Asia/Seoul'],
    ['Cairo', 'Africa/Cairo'], ['Reykjavik', 'Atlantic/Reykjavik'], ['Buenos Aires', 'America/Argentina/Buenos_Aires'],
    ['Sydney', 'Australia/Sydney'], ['Valence', 'Europe/Paris'], ['Istanbul', 'Europe/Istanbul'],
  ];
  const fmts = {};
  const fmtIn = (tz) => fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }));
  let race = null;
  function clockRaceStart() {
    if (race || !clock) return;
    race = { t: Date.now(), n: 0, city: 0 };
    race.id = setInterval(() => {
      race.n++;
      race.t += 6 * 60000 + Math.random() * 90000; // ~6 minutes à chaque pas
      if (race.n % 3 === 0) race.city = (race.city + 1 + Math.floor(Math.random() * 3)) % CITIES.length;
      const [name, tz] = CITIES[race.city];
      clock.textContent = `${name}, ${fmtIn(tz).format(new Date(race.t))}`;
    }, reduce ? 1000 : 70);
  }
  function clockRaceStop() {
    if (!race) return;
    clearInterval(race.id);
    race = null;
    if (clock) clock.textContent = `Paris, ${fmt.format(new Date())}`;
  }
  function tick() {
    if (clock && !race) clock.textContent = `Paris, ${fmt.format(new Date())}`;
    // se recale sur le début de chaque seconde
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }
  updateLight();
  setInterval(updateLight, 20000);
  tick();

  /* ---------- Attraper le bonhomme et le laisser tomber ---------- */
  const header = document.querySelector('.header');
  let fall = null;

  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('.hang')) e.preventDefault();
  }, true);

  document.addEventListener('pointerdown', (e) => {
    const src = e.target.closest && e.target.closest('.hang');
    if (!src || fall || header.classList.contains('is-gone') || header.classList.contains('duo-out')) return;
    e.preventDefault();
    duoGrabbed();

    const el = src.cloneNode(true);
    el.setAttribute('class', 'faller is-held');
    document.body.appendChild(el);
    header.classList.add('is-gone');
    header.classList.remove('is-back');
    document.body.classList.add('is-grabbing');

    const st = { x: e.clientX, y: e.clientY, vx: 0, vy: 0, a: 0, va: 0, held: true, last: performance.now() };
    fall = st;

    const place = () => { el.style.transform = `translate3d(${st.x - 10.8}px, ${st.y - 0.81}px, 0) rotate(${st.a}deg)`; };
    place();

    const move = (ev) => {
      const now = performance.now();
      const dt = Math.max(now - st.last, 8) / 16.67;
      st.vx = (ev.clientX - st.x) / dt;
      st.vy = (ev.clientY - st.y) / dt;
      st.x = ev.clientX; st.y = ev.clientY; st.last = now;
    };
    const release = () => {
      st.held = false;
      el.setAttribute('class', 'faller is-falling');
      document.body.classList.remove('is-grabbing');
      st.vx = clamp(st.vx, -22, 22);
      st.vy = clamp(st.vy, -18, 18);
      st.va = st.vx * 0.9;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    const step = () => {
      if (st.held) {
        // suspendu à la souris : il balance comme un pendule
        const target = clamp(-st.vx * 3, -70, 70);
        st.va += (target - st.a) * 0.08 - st.va * 0.12 - st.a * 0.01;
        st.a += st.va;
        st.vx *= 0.85;
      } else {
        // dans le vide
        st.vy += 0.55;
        st.vx *= 0.995;
        st.x += st.vx;
        st.y += st.vy;
        st.a += st.va;
      }
      place();
      if (!st.held && st.y > window.innerHeight + 80) {
        el.remove();
        fall = null;
        setTimeout(() => { header.classList.remove('is-gone'); header.classList.add('is-back'); }, 1600);
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  /* ---------- Après le code secret : il n'est plus jamais seul ----------
     Un deuxième bonhomme pend à côté de lui sous l'onglet, retenu par ce navigateur. */
  const PAL_KEY = 'lp-pal';
  function palShow(fresh) {
    document.querySelectorAll('.header nav a').forEach((a) => {
      const h = a.querySelector('.hang');
      if (!h || a.querySelector('.pal')) return;
      const p = h.cloneNode(true);
      p.setAttribute('class', 'pal');
      p.querySelector('.h-hit')?.remove();
      // le petit détail qui les distingue : une mèche nouée derrière la tête
      const tail = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      tail.setAttribute('class', 'h-tail');
      Object.entries({ x1: 9.2, y1: 3.4, x2: 10.9, y2: 5.4 }).forEach(([k, v]) => tail.setAttribute(k, v));
      p.querySelector('circle').after(tail);
      a.appendChild(p);
    });
    document.documentElement.classList.add('has-pal');
    if (fresh) {
      document.documentElement.classList.add('pal-new');
      setTimeout(() => document.documentElement.classList.remove('pal-new'), 1400);
    }
  }
  let palMet = true;
  try {
    const v = localStorage.getItem(PAL_KEY);
    if (v) { palShow(false); palMet = v === '2'; }
  } catch (e) { /* stockage indisponible */ }
  function palKeep() {
    if (document.documentElement.classList.contains('has-pal')) return;
    try { localStorage.setItem(PAL_KEY, '1'); } catch (e) { /* tant pis : il reste pour cette visite */ }
    palMet = false;
    palShow(true);
  }

  /* ---------- Un petit secret dans le champ Nom ----------
     Le mot n'apparaît nulle part : seule son empreinte est gardée,
     et le message ne se déchiffre qu'avec le bon mot. */
  const fnv = (t) => { let h = 0x811c9dc5; for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  const egg = { el: null, say: null, at: null, busy: false, on: false, timers: [] };
  const EGG_SIG = 1983380715;
  const EGG_BOX = 'OLAML7AETcc4M63mhWFj9w6G6ybjJyOvkdHbFzL6';
  const isEgg = (v) => fnv(`lp:${String(v).trim().toUpperCase()}`) === EGG_SIG;
  let EGG_MSG = '';
  function eggOpen(v) {
    const k = String(v).trim().toUpperCase();
    let x = fnv(`~${k}~`) || 1;
    const b = Uint8Array.from(atob(EGG_BOX), (c) => c.charCodeAt(0)).map((n) => {
      x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
      return n ^ (x & 255);
    });
    EGG_MSG = new TextDecoder().decode(b);
  }
  const pagePos = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height }; };

  function jump(el, from, to, dur, flip, arc) {
    return new Promise((done) => {
      const H = arc ?? Math.max(50, Math.abs(to.y - from.y) * 0.35);
      const t0 = performance.now();
      const step = (now) => {
        const t = dur ? Math.min((now - t0) / dur, 1) : 1;
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const x = from.x + (to.x - from.x) * e;
        const y = from.y + (to.y - from.y) * e - H * 4 * e * (1 - e);
        el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${flip * e}deg)`;
        if (t < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }

  function eggTarget(input, size) {
    const r = input.getBoundingClientRect();
    const cs = getComputedStyle(input);
    const ctx = eggTarget.ctx || (eggTarget.ctx = document.createElement('canvas').getContext('2d'));
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const tw = ctx.measureText(input.value.trim()).width;
    // il se pose debout sur le trait du champ, juste après le mot
    const end = r.left + window.scrollX + parseFloat(cs.paddingLeft || 0) + tw;
    const cx = end + 24 + size.w / 2;
    const feet = r.bottom + window.scrollY - 1;
    return { x: cx - size.w / 2, y: feet - size.h * (19.5 / 22), w: size.w, h: size.h, end, feet };
  }

  const FLOWER = '<svg viewBox="0 0 10 16" aria-hidden="true">' +
    '<line x1="5" y1="16" x2="5" y2="6.6"/><line x1="5" y1="12.2" x2="7.4" y2="10.4"/>' +
    [0, 72, 144, 216, 288].map((d) => {
      const x = 5 + 2 * Math.sin(d * RAD), y = 4.4 - 2 * Math.cos(d * RAD);
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.35"/>`;
    }).join('') + '<circle class="f-heart" cx="5" cy="4.4" r=".7"/></svg>';

  async function eggStart(input) {
    if (egg.on || egg.busy || fall || header.classList.contains('is-gone')) return;
    const src = document.querySelector('.header [aria-current="page"] .hang');
    if (!src) return;
    egg.on = true;
    egg.busy = true;
    palKeep();
    clockRaceStart(); // le temps et la ville s'emballent
    const from = pagePos(src);
    const el = src.cloneNode(true);
    el.setAttribute('class', 'faller egg');
    el.style.position = 'absolute';
    el.style.transformOrigin = `${from.w / 2}px ${from.h / 2}px`;
    el.style.transform = `translate3d(${from.x}px, ${from.y}px, 0)`;
    document.body.appendChild(el);
    egg.el = el;
    egg.msgField = document.querySelector('#f-msg');
    header.classList.add('is-gone');
    header.classList.remove('is-back');

    const to = eggTarget(input, from);
    egg.at = to;
    egg.timers.push(setTimeout(() => el.classList.add('is-standing'), 140));
    await jump(el, from, to, reduce ? 0 : 950, 360);
    egg.busy = false;
    if (!egg.on) { eggEnd(); return; }

    const wait = (ms) => new Promise((r) => egg.timers.push(setTimeout(r, reduce ? 0 : ms)));

    // 1. il n'ose pas : regarde ses pieds, se gratte la tête
    await wait(350);
    el.classList.add('is-shy');
    await wait(1700);
    el.classList.remove('is-shy');

    // 2. un petit pas vers son prénom
    await wait(200);
    el.classList.add('is-step');
    egg.busy = true;
    const near = { ...to, x: to.x - 7 };
    await jump(el, to, near, reduce ? 0 : 420, 0, 1.5);
    egg.busy = false;
    egg.at = near;
    el.classList.remove('is-step');
    if (!egg.on) { eggEnd(); return; }

    // 3. il parle
    await wait(300);
    const say = document.createElement('p');
    say.className = 'egg-say';
    say.setAttribute('aria-live', 'polite');
    say.style.left = `${near.x + near.w + 2}px`;
    say.style.top = `${near.y + near.h * 0.2 - 6}px`;
    document.body.appendChild(say);
    egg.say = say;
    el.classList.add('is-talking');
    for (let i = 1; i <= EGG_MSG.length; i++) {
      say.textContent = EGG_MSG.slice(0, i);
      await wait(EGG_MSG[i - 1] === ',' ? 380 : 62);
    }
    await wait(900);
    el.classList.remove('is-talking');

    // 4. il lui offre une fleur, qu'il dépose au pied de son prénom
    await wait(500);
    el.classList.add('is-giving');
    const fl = document.createElement('div');
    fl.className = 'egg-flower';
    fl.innerHTML = FLOWER;
    const fw = 11.7, fh = 18.7;
    const hand = { x: near.x - fw * 0.6, y: near.y + near.h * 0.22 };
    const ground = { x: near.end + 6, y: near.feet - fh };
    fl.style.transform = `translate3d(${hand.x}px, ${hand.y}px, 0) scale(.3)`;
    document.body.appendChild(fl);
    egg.flower = fl;
    await wait(60);
    fl.classList.add('is-in');
    fl.style.transform = `translate3d(${hand.x}px, ${hand.y}px, 0) scale(1) rotate(-12deg)`;
    await wait(1100);
    fl.classList.add('is-down');
    fl.style.transform = `translate3d(${ground.x}px, ${ground.y}px, 0) scale(1) rotate(0deg)`;
    await wait(1000);
    el.classList.remove('is-giving');

    // 5. une invitation discrète
    if (egg.msgField) { egg.msgField.dataset.ph = egg.msgField.placeholder; egg.msgField.placeholder = 'say something…'; }
  }

  function eggRestore() {
    clockRaceStop();
    if (egg.msgField) { egg.msgField.placeholder = egg.msgField.dataset.ph || ''; egg.msgField = null; }
  }

  async function eggEnd() {
    egg.on = false;
    if (egg.busy || !egg.el) return;
    egg.busy = true;
    egg.timers.forEach(clearTimeout);
    egg.timers = [];
    eggRestore();
    for (const k of ['say', 'flower']) {
      if (egg[k]) { const n = egg[k]; n.style.opacity = '0'; setTimeout(() => n.remove(), 450); egg[k] = null; }
    }
    const el = egg.el;
    el.classList.remove('is-talking', 'is-standing', 'is-shy', 'is-step', 'is-giving');
    const src = document.querySelector('.header [aria-current="page"] .hang');
    const back = src ? pagePos(src) : { x: egg.at.x, y: window.scrollY - 80 };
    await jump(el, egg.at, back, reduce ? 0 : 800, -360);
    el.remove();
    egg.el = null;
    egg.busy = false;
    header.classList.remove('is-gone');
    header.classList.add('is-back');
  }

  function eggKill() {
    egg.timers.forEach(clearTimeout);
    egg.timers = [];
    eggRestore();
    if (egg.say) egg.say.remove();
    if (egg.flower) egg.flower.remove();
    if (egg.el) { egg.el.remove(); header.classList.remove('is-gone'); }
    Object.assign(egg, { el: null, say: null, flower: null, at: null, busy: false, on: false });
  }



  /* ---------- Les deux bonhommes de WORK ----------
     Après le code secret, sur la page WORK seulement, ils vivent leur vie :
     ils discutent, se rattrapent, jouent à saute-mouton, font la sieste sur une pièce… */
  const duo = { on: false, id: 0, timers: [], rafs: new Set(), actors: [], bits: [], recent: [], lastScene: -1, poked: false };
  const DUO_STOP = Symbol('duo-stop');
  const DUO_SKIP = Symbol('duo-skip');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const duoEls = () => {
    const a = document.querySelector('.header [aria-current="page"]');
    const m = a && a.querySelector('.hang'), p = a && a.querySelector('.pal');
    if (!m || !p || !m.getBoundingClientRect().width || !p.getBoundingClientRect().width) return null;
    return { m, p };
  };
  const duoFree = () => !document.body.classList.contains('is-intro') && !fall && !egg.on && bh.phase === 'idle' && !document.hidden
    && !header.classList.contains('is-gone') && document.body.classList.contains('is-work');
  function duoCheck(id) {
    if (!duo.on || duo.id !== id) throw DUO_STOP;
    if (bh.phase !== 'idle' || fall || document.hidden) throw DUO_SKIP;
  }
  const dWait = (id, ms) => new Promise((r) => duo.timers.push(setTimeout(r, ms))).then(() => duoCheck(id));

  // ---- petites bulles de texte, sous celui qui parle
  function bubble(el, text) {
    const r = el.getBoundingClientRect();
    const b = document.createElement('p');
    b.className = 'duo-say';
    b.textContent = text;
    document.body.appendChild(b);
    const w = b.offsetWidth;
    const x = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2));
    // dans le menu : la bulle sous lui ; posé sur une pièce : au-dessus, pour ne pas écrire sur la photo
    const y = r.top > 110 ? r.top - b.offsetHeight - 8 : r.bottom + 6;
    b.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    requestAnimationFrame(() => b.classList.add('is-in'));
    duo.bits.push(b);
    el.classList.add('is-talk');
    return b;
  }
  function fade(n, el) {
    if (el) el.classList.remove('is-talk');
    n.classList.remove('is-in');
    setTimeout(() => n.remove(), 450);
    duo.bits = duo.bits.filter((x) => x !== n);
  }
  async function talk(id, el, text, extra = 0) {
    const b = bubble(el, text);
    try { await dWait(id, 900 + text.length * 55 + extra); } finally { fade(b, el); }
    await dWait(id, 260);
  }
  // un petit signe qui flotte et s'efface (z, cœur, note…)
  function puff(x, y, text, cls = '') {
    const n = document.createElement('span');
    n.className = `duo-puff ${cls}`;
    n.textContent = text;
    n.style.left = `${x}px`;
    n.style.top = `${y}px`;
    document.body.appendChild(n);
    duo.bits.push(n);
    setTimeout(() => { n.remove(); duo.bits = duo.bits.filter((k) => k !== n); }, 2200);
  }

  // ---- les acteurs : des copies qui quittent le menu le temps d'une scène
  function actor(src) {
    const r = src.getBoundingClientRect();
    const el = src.cloneNode(true);
    el.querySelector('.h-hit')?.remove();
    el.style.width = `${r.width}px`;
    el.style.height = `${r.height}px`;
    el.style.transformOrigin = `${r.width / 2}px ${r.height * 0.037}px`;
    document.body.appendChild(el);
    const a = { el, x: r.left, y: r.top, r: 0, w: r.width, h: r.height, x0: r.left, y0: r.top };
    pose(a, '');
    put(a);
    duo.actors.push(a);
    return a;
  }
  const pose = (a, p) => a.el.setAttribute('class', `faller egg duo ${p}`);
  const put = (a) => { a.el.style.transform = `translate3d(${a.x}px, ${a.y}px, 0) rotate(${a.r}deg)`; };
  const feet = (a) => a.h * (19.5 / 22);
  function glide(id, a, to, dur, arc = 0) {
    const f = { x: a.x, y: a.y, r: a.r };
    const t = { x: to.x ?? f.x, y: to.y ?? f.y, r: to.r ?? f.r };
    return new Promise((done) => {
      const t0 = performance.now();
      const step = (now) => {
        duo.rafs.delete(raf);
        if (!a.el.isConnected) return done();
        const k = dur ? Math.min((now - t0) / dur, 1) : 1;
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        a.x = f.x + (t.x - f.x) * e;
        a.y = f.y + (t.y - f.y) * e - arc * 4 * e * (1 - e);
        a.r = f.r + (t.r - f.r) * e;
        put(a);
        if (k < 1) { raf = requestAnimationFrame(step); duo.rafs.add(raf); } else done();
      };
      let raf = requestAnimationFrame(step);
      duo.rafs.add(raf);
    }).then(() => duoCheck(id));
  }
  // un balancement continu pendant « ms »
  function sway(id, list, ms) {
    return new Promise((done) => {
      const t0 = performance.now();
      const base = list.map(([a]) => a.r);
      const step = (now) => {
        const t = now - t0;
        list.forEach(([a, amp, per, ph], k) => { a.r = base[k] + amp * Math.sin((t / per) * Math.PI * 2 + ph) * Math.min(1, t / 400, (ms - t) / 400); put(a); });
        if (t < ms && duo.on) { const r = requestAnimationFrame(step); duo.rafs.add(r); } else { list.forEach(([a], k) => { a.r = base[k]; put(a); }); done(); }
      };
      const r = requestAnimationFrame(step);
      duo.rafs.add(r);
    }).then(() => duoCheck(id));
  }
  function out() {
    const e = duoEls();
    const A = actor(e.m), B = actor(e.p);
    header.classList.add('duo-out');
    return [A, B];
  }
  async function home(id, A, B, arc = 0) {
    pose(A, ''); pose(B, '');
    await Promise.all([glide(id, A, { x: A.x0, y: A.y0, r: 0 }, 700, arc), glide(id, B, { x: B.x0, y: B.y0, r: 0 }, 760, arc)]);
  }
  // la pièce affichée dans le carrousel : on peut se poser sur son bord supérieur
  function ledge() {
    const vw = window.innerWidth;
    let best = null, bd = Infinity;
    document.querySelectorAll('.work .slide img').forEach((img) => {
      const r = img.getBoundingClientRect();
      if (r.width < 160 || r.top < 90 || r.right < 0 || r.left > vw) return;
      const d = Math.abs(r.left + r.width / 2 - vw / 2);
      if (d < bd) { bd = d; best = r; }
    });
    if (!best) return null;
    const left = Math.max(best.left, 16), right = Math.min(best.right, vw - 16);
    return right - left > 140 ? { top: best.top, left, right } : null;
  }
  async function landOn(id, A, B, L, ax, bx) {
    setTimeout(() => { pose(A, 'is-standing'); pose(B, 'is-standing'); }, 180);
    await Promise.all([
      glide(id, A, { x: ax, y: L.top - feet(A) + 1 }, 850, 40),
      glide(id, B, { x: bx, y: L.top - feet(B) + 1 }, 930, 46),
    ]);
  }
  async function climbBack(id, A, B) {
    pose(A, ''); pose(B, '');
    await Promise.all([glide(id, A, { x: A.x0, y: A.y0, r: 0 }, 850, 50), glide(id, B, { x: B.x0, y: B.y0, r: 0 }, 950, 56)]);
  }

  // ---- les dialogues (A : celui de toujours, B : le nouveau, à la mèche)
  const daysTo = () => Math.max(0, Math.ceil((FUTUR_DATE - Date.now()) / 864e5));
  const TALKS = [
    ['A content que tu sois là.', 'B moi aussi.', 'A tu penses que ça va durer combien de temps ?', 'B on est accrochés à un soulignement.', 'B donc… longtemps.'],
    ['B on sort manger une pizza ce soir ?', 'A quatre fromages ?', 'B évidemment.', 'A je t’aime.'],
    ['A j’ai des crampes dans les bras.', 'B ça fait combien de temps qu’on est pendus ?', 'A depuis la mise en ligne.', 'B ah oui quand même.'],
    ['B tu trouves que j’ai grossi ?', 'A t’es un trait.', 'B un trait épais ?', 'A un trait parfait.'],
    () => ['A on part à Milan ?', `B dans ${daysTo()} jours.`, 'A je fais les valises.', 'B on n’a pas de valises.', 'A je fais les valises quand même.'],
    ['B tu crois qu’il y a quelqu’un ?', '*stare', 'A chut. on nous regarde.', 'B …salut.', '*unstare'],
    ['A il est quelle heure ?', 'B l’heure de la pizza.', 'A encore ?', 'B toujours.'],
    ['B tu m’aimes ?', 'A plus que les angles droits.', 'B c’est beaucoup ?', 'A c’est énorme.'],
    ['A j’ai rêvé qu’on tombait dans un trou noir.', 'B ne touche plus à l’horloge.'],
    ['B on fait quoi demain ?', 'A pareil.', 'B parfait.'],
    ['A tu as vu la nouvelle chaise ?', 'B elle est belle.', 'A on peut s’asseoir dessus ?', 'B non, c’est une pièce.', 'A une pièce de quoi ?', 'B …de musée.'],
    ['B pourquoi on est en noir et blanc ?', 'A c’est minimaliste.', 'B j’aurais bien mis un peu de rouge.', 'A chut, il va t’entendre.'],
    ['A tu ronfles, tu sais.', 'B je n’ai pas de nez.', 'A et pourtant.'],
    ['B tu me portes ?', 'A on est suspendus.', 'B tu me portes quand même ?', 'A …monte.'],
    ['A si on lâche en même temps ?', 'B on tombe.', 'A ensemble ?', 'B ensemble.', 'A …demain, alors.'],
    ['B tu crois qu’il nous a dessinés exprès ?', 'A qui ?', 'B lui. là-haut.', 'A le soulignement ?'],
    ['A je m’ennuie.', 'B moi jamais, avec toi.', 'A …moi non plus en fait.'],
    ['B j’ai faim.', 'A on a mangé il y a cinq minutes.', 'B c’était une pizza imaginaire.', 'A elle était bonne.'],
  ];
  async function sceneTalk(id) {
    const e = duoEls();
    let pool = TALKS.map((_, i) => i).filter((i) => !duo.recent.includes(i));
    if (!pool.length) { duo.recent = []; pool = TALKS.map((_, i) => i); }
    const i = pick(pool);
    duo.recent.push(i);
    if (duo.recent.length > 6) duo.recent.shift();
    const lines = typeof TALKS[i] === 'function' ? TALKS[i]() : TALKS[i];
    try {
      for (const l of lines) {
        if (!duoFree()) break;
        if (l === '*stare') { e.m.classList.add('is-stare'); e.p.classList.add('is-stare'); continue; }
        if (l === '*unstare') { await dWait(id, 500); e.m.classList.remove('is-stare'); e.p.classList.remove('is-stare'); continue; }
        await talk(id, l[0] === 'A' ? e.m : e.p, l.slice(2));
      }
    } finally { e.m.classList.remove('is-stare', 'is-talk'); e.p.classList.remove('is-stare', 'is-talk'); }
  }

  // ---- les scènes
  async function sceneCatch(id) {           // l'un lâche, l'autre le rattrape d'une main
    const [A, B] = out();
    await talk(id, B.el, 'si je lâche, tu me rattrapes ?');
    await talk(id, A.el, 'toujours.');
    await dWait(id, 500);
    pose(B, 'is-falling');
    await glide(id, B, { y: B.y + 14 }, 180);
    pose(A, 'duo-reach');
    const hand = { x: A.x + A.w * (13.8 / 16), y: A.y + A.h * (11 / 22) };
    const hang = { x: hand.x - B.w / 2, y: hand.y - B.h * (0.6 / 22) };
    await glide(id, B, { x: hang.x, y: hang.y + 9, r: -14 }, 160);
    pose(B, 'duo-dangle');
    await glide(id, B, { y: hang.y, r: 8 }, 260);
    await Promise.all([sway(id, [[B, 9, 1400, 0], [A, 3, 1400, Math.PI]], 2600), talk(id, B.el, 'ouf.')]);
    await talk(id, A.el, 'je te tiens.');
    await talk(id, B.el, 'tu me tiens.', 200);
    pose(B, '');
    await glide(id, B, { x: B.x0, y: B.y0, r: 0 }, 650, 16);
    pose(A, '');
    await dWait(id, 300);
  }
  async function sceneLeap(id) {            // saute-mouton, suspendus
    const [A, B] = out();
    const ax = A.x, bx = B.x + (B.w - A.w) / 2;
    pose(A, 'duo-tuck');
    pose(B, 'duo-duck');
    await Promise.all([glide(id, A, { x: bx + 6, r: 360 }, 700, 24), glide(id, B, { x: ax - 4, y: B.y + 4 }, 700, -6)]);
    pose(A, ''); pose(B, '');
    await glide(id, B, { y: B.y0 }, 200);
    await talk(id, A.el, 'hop.');
    pose(B, 'duo-tuck');
    pose(A, 'duo-duck');
    await Promise.all([glide(id, B, { x: B.x0, r: -360 }, 720, 24), glide(id, A, { x: ax, y: A.y0 + 4 }, 720, -6)]);
    pose(A, ''); pose(B, '');
    B.r = 0; A.r = 0; put(A); put(B);
    await glide(id, A, { y: A.y0 }, 200);
    await talk(id, B.el, 'encore ?');
    await talk(id, A.el, 'j’ai le tournis.');
  }
  async function sceneHeart(id) {           // un petit cœur s'échappe entre eux
    const e = duoEls();
    const m = e.m.getBoundingClientRect(), p = e.p.getBoundingClientRect();
    e.m.classList.add('is-lean-r'); e.p.classList.add('is-lean-l');
    try {
      await dWait(id, 600);
      const x = (m.right + p.left) / 2 - 3, y = m.top + 6;
      puff(x, y, '♥', 'is-heart');
      await dWait(id, 700);
      puff(x + 4, y + 2, '♥', 'is-heart is-small');
      await dWait(id, 1800);
    } finally { e.m.classList.remove('is-lean-r'); e.p.classList.remove('is-lean-l'); }
  }
  async function sceneFive(id) {            // balancement synchro puis tape-m'en cinq
    const [A, B] = out();
    await talk(id, B.el, 'on se balance ensemble ?');
    await sway(id, [[A, 16, 1500, 0], [B, 16, 1500, 0]], 4500);
    pose(A, 'duo-five-a'); pose(B, 'duo-five-b');
    await Promise.all([glide(id, A, { r: 10, x: A.x + 2 }, 300), glide(id, B, { r: -10, x: B.x - 2 }, 300)]);
    puff((A.x + A.w + B.x) / 2, A.y + 4, 'tchak', 'is-word');
    await dWait(id, 600);
    pose(A, ''); pose(B, '');
    await Promise.all([glide(id, A, { r: 0, x: A.x0 }, 400), glide(id, B, { r: 0, x: B.x0 }, 400)]);
    await talk(id, A.el, 'synchro.');
  }
  async function sceneHide(id) {            // cache-cache
    const [A, B] = out();
    B.el.style.transition = 'opacity .35s';
    await glide(id, B, { y: B.y - 8 }, 300);
    B.el.style.opacity = '0';
    await dWait(id, 700);
    await talk(id, A.el, '…t’es où ?');
    pose(A, 'duo-look-l'); await dWait(id, 700);
    pose(A, 'duo-look-r'); await dWait(id, 700);
    pose(A, 'duo-look-l'); await dWait(id, 600);
    pose(A, '');
    B.x = A.x - B.w - 2; B.y = B.y0; put(B);
    B.el.style.opacity = '1';
    pose(B, 'is-falling');
    const b = bubble(B.el, 'bouh !');
    pose(A, 'is-falling');
    await glide(id, A, { y: A.y - 7 }, 160);
    await glide(id, A, { y: A.y0 }, 220);
    pose(A, ''); pose(B, '');
    await dWait(id, 900); fade(b, B.el);
    await talk(id, A.el, 'pas drôle.');
    await glide(id, B, { x: B.x0, y: B.y0 }, 700, 22);
    await talk(id, B.el, 'un peu drôle.');
  }
  async function sceneDance(id) {           // ils dansent, suspendus
    const [A, B] = out();
    await talk(id, B.el, 'tu entends la musique ?');
    await talk(id, A.el, 'quelle musique ?');
    pose(A, 'duo-dance'); pose(B, 'duo-dance duo-off');
    const notes = setInterval(() => puff((A.x + B.x + B.w) / 2 + rnd(-10, 10), A.y + 6, pick(['♪', '♫']), 'is-note'), 650);
    try { await sway(id, [[A, 12, 700, 0], [B, 12, 700, Math.PI]], 4200); } finally { clearInterval(notes); }
    pose(A, ''); pose(B, '');
    await talk(id, A.el, 'ah, celle-là.');
  }
  async function sceneNap(id) {             // sieste ensemble sur la pièce affichée
    const L = ledge();
    if (!L) return sceneTalk(id);
    const [A, B] = out();
    const c = L.left + (L.right - L.left) * 0.62;
    await landOn(id, A, B, L, c - 26, c + 6);
    await talk(id, B.el, 'on fait une sieste ?');
    await talk(id, A.el, 'là ? sur la pièce ?');
    await talk(id, B.el, 'personne ne regarde.');
    pose(A, 'is-standing duo-sleep'); pose(B, 'is-standing duo-sleep');
    const oyA = A.h * 0.037, oyB = B.h * 0.037;
    await Promise.all([
      glide(id, A, { x: c - 2 - A.w / 2, y: L.top - 2.4 - oyA, r: 90 }, 650, 8),
      glide(id, B, { x: c + 2 - B.w / 2, y: L.top - 2.4 - oyB, r: -90 }, 700, 8),
    ]);
    duo.poked = false;
    const end = performance.now() + 9000;
    let z = 0;
    while (performance.now() < end && !duo.poked) {
      if (z++ % 3 === 0) puff(c + rnd(-6, 4), L.top - 14, pick(['z', 'z', 'Z']), 'is-z');
      await dWait(id, 500);
    }
    if (duo.poked) {
      pose(A, 'is-falling'); pose(B, 'is-falling');
      await Promise.all([glide(id, A, { y: A.y - 5 }, 200), glide(id, B, { y: B.y - 5 }, 200)]);
      await Promise.all([glide(id, A, { y: A.y + 5 }, 200), glide(id, B, { y: B.y + 5 }, 200)]);
      pose(A, 'is-standing duo-sleep'); pose(B, 'is-standing duo-sleep');
      await talk(id, A.el, 'hé !');
    } else {
      pose(A, 'duo-sleep'); // il s'étire
      await dWait(id, 700);
      await talk(id, A.el, 'combien de temps on a dormi ?');
      await talk(id, B.el, 'neuf secondes.');
    }
    pose(A, 'is-standing'); pose(B, 'is-standing');
    await Promise.all([
      glide(id, A, { x: c - 26, y: L.top - feet(A) + 1, r: 0 }, 500, 10),
      glide(id, B, { x: c + 6, y: L.top - feet(B) + 1, r: 0 }, 540, 10),
    ]);
    await dWait(id, 200);
    await climbBack(id, A, B);
  }
  async function sceneRun(id) {             // course-poursuite sur le haut de la pièce
    const L = ledge();
    if (!L) return sceneLeap(id);
    const [A, B] = out();
    const lx = L.left + 4, rx = L.right - 24;
    const c = (lx + rx) / 2;
    await landOn(id, A, B, L, c - 30, c);
    await talk(id, B.el, 'attrape-moi !');
    const speed = 0.32;
    const run = async (a, x, delay) => { await dWait(id, delay); pose(a, 'is-standing duo-run'); await glide(id, a, { x }, Math.abs(x - a.x) / speed, 3); pose(a, 'is-standing'); };
    await Promise.all([run(B, rx, 0), run(A, rx - 26, 260)]);
    await dWait(id, 250);
    await Promise.all([run(B, lx, 0), run(A, lx + 26, 300)]);
    await dWait(id, 200);
    await Promise.all([run(B, c, 0), run(A, c - 22, 120)]);
    await talk(id, A.el, 'pfff…');
    await talk(id, B.el, 't’es lent.');
    await talk(id, A.el, 'j’ai des jambes en trait.');
    await climbBack(id, A, B);
  }
  async function sceneHello(id) {           // la toute première fois, sur WORK
    const e = duoEls();
    await dWait(id, 300);
    await talk(id, e.m, 'oh. t’es là ?');
    await talk(id, e.p, 'je reste.');
    await talk(id, e.m, 'pour toujours ?');
    await talk(id, e.p, 'au moins jusqu’à la pizza.');
    try { localStorage.setItem(PAL_KEY, '2'); } catch (err) { /* rien */ }
    palMet = true;
  }
  // [scène, poids, a besoin de bouger (désactivée si l'utilisateur préfère moins d'animations)]
  const SCENES = [
    [sceneTalk, 5, false], [sceneCatch, 2, true], [sceneLeap, 1.5, true], [sceneHeart, 1.5, false],
    [sceneFive, 1.5, true], [sceneHide, 1.5, true], [sceneDance, 1.5, true], [sceneNap, 2, true], [sceneRun, 1.5, true],
  ];
  function nextScene() {
    const ok = SCENES.map((s, i) => [s, i]).filter(([s, i]) => (!reduce || !s[2]) && (i !== duo.lastScene || i === 0));
    let t = ok.reduce((n, [s]) => n + s[1], 0) * Math.random();
    for (const [s, i] of ok) { t -= s[1]; if (t <= 0) { duo.lastScene = i; return s[0]; } }
    return sceneTalk;
  }

  function duoClean() {
    duo.rafs.forEach(cancelAnimationFrame);
    duo.rafs.clear();
    duo.actors.forEach((a) => a.el.remove());
    duo.actors = [];
    duo.bits.forEach((n) => n.remove());
    duo.bits = [];
    header.classList.remove('duo-out');
    document.querySelectorAll('.header .is-talk, .header .is-stare, .header .is-lean-r, .header .is-lean-l')
      .forEach((n) => n.classList.remove('is-talk', 'is-stare', 'is-lean-r', 'is-lean-l'));
  }
  const poke = () => { duo.poked = true; };
  function duoStop() {
    duo.on = false;
    duo.id++;
    duo.timers.forEach(clearTimeout);
    duo.timers = [];
    window.removeEventListener('wheel', poke);
    window.removeEventListener('pointerdown', poke);
    window.removeEventListener('keydown', poke);
    duoClean();
  }
  function duoStart() {
    duoStop();
    if (!document.documentElement.classList.contains('has-pal')) return;
    duo.on = true;
    const id = ++duo.id;
    window.addEventListener('wheel', poke, { passive: true });
    window.addEventListener('pointerdown', poke);
    window.addEventListener('keydown', poke);
    (async () => {
      let wait = palMet ? rnd(2500, 4500) : 1500;
      for (;;) {
        try {
          await dWait(id, wait);
          if (duoFree() && duoEls()) await (palMet ? nextScene() : sceneHello)(id);
          duoClean();
          wait = rnd(6000, 13000);
        } catch (err) {
          duoClean();
          if (err === DUO_STOP) return;
          if (err !== DUO_SKIP) { console.error(err); return; }
          wait = 4000;
        }
      }
    })();
  }
  function duoGrabbed() {                   // on attrape l'un : l'autre proteste
    if (!duo.on) return;
    const e = document.querySelector('.header [aria-current="page"] .pal');
    if (!e || !e.getBoundingClientRect().width) return;
    const b = bubble(e, pick(['hé ! repose-le !', 'pas lui !', 'rends-le moi !']));
    setTimeout(() => fade(b, e), 1800);
  }

  /* ---------- Le trou noir ----------
     On attrape l'horloge ; dessous, un trou noir s'ouvre, grandit et aspire tout le site.
     Reste un écran noir où le petit bonhomme flotte sans gravité, et un bouton « again ». */
  const bh = { phase: 'idle', hole: null, anims: [], timer: 0, raf: 0, layer: null };

  if (clock) {
    clock.addEventListener('pointerdown', (e) => {
      if (bh.phase !== 'idle' || (e.button !== undefined && e.button !== 0)) return;
      e.preventDefault();
      const r = clock.getBoundingClientRect();
      const d = { sx: e.clientX, sy: e.clientY, o: { x: r.left + r.width / 2, y: r.top + r.height / 2 } };
      clock.classList.add('is-dragging');
      document.body.classList.add('is-grabbing');
      const move = (ev) => {
        const dx = ev.clientX - d.sx, dy = ev.clientY - d.sy;
        clock.style.transform = `translate(${dx}px, ${dy}px)`;
        if (bh.phase === 'idle' && Math.hypot(dx, dy) > 34) collapse(d.o);
      };
      const up = () => {
        clock.classList.remove('is-dragging');
        document.body.classList.remove('is-grabbing');
        if (bh.phase === 'idle') clock.style.transform = '';
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }

  function collapse(o) {
    bh.phase = 'collapsing';
    eggKill();
    document.body.classList.add('is-collapsing');
    const W = window.innerWidth, H = window.innerHeight;
    const R = Math.max(Math.hypot(o.x, o.y), Math.hypot(W - o.x, o.y), Math.hypot(o.x, H - o.y), Math.hypot(W - o.x, H - o.y)) * 1.25;
    const T = reduce ? 700 : 5600;

    const hole = document.createElement('div');
    hole.className = 'hole';
    hole.style.left = `${o.x}px`;
    hole.style.top = `${o.y}px`;
    hole.style.width = hole.style.height = `${2 * R}px`;
    document.body.appendChild(hole);
    bh.hole = hole;
    bh.anims = [hole.animate(
      [{ transform: 'translate(-50%, -50%) scale(0)' }, { transform: 'translate(-50%, -50%) scale(.012)', offset: .12 }, { transform: 'translate(-50%, -50%) scale(1)' }],
      { duration: T, easing: 'cubic-bezier(.7, 0, .9, .45)', fill: 'forwards' })];

    // chaque élément est aspiré quand le trou s'approche : spirale, rétrécissement
    const sel = '.header .brand, .header nav a, .slide, .caption, .work-foot p, .p-info > *, .p-index, .p-fig, .p-nav a, .c-intro > *, .c-form > .field, .c-actions, .c-foot, .f-center > *';
    document.querySelectorAll(sel).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return;
      const dx = o.x - (r.left + r.width / 2), dy = o.y - (r.top + r.height / 2);
      const reach = T * Math.pow(Math.min(Math.hypot(dx, dy) / R, 1), 0.45);
      const delay = Math.max(0, reach * 0.62 + (Math.random() * 360 - 180));
      const spin = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 340);
      const swirl = (Math.random() < 0.5 ? -1 : 1) * 0.25;
      bh.anims.push(el.animate([
        { transform: 'translate(0px, 0px) rotate(0deg) scale(1)' },
        { transform: `translate(${dx * 0.3 - dy * swirl}px, ${dy * 0.3 + dx * swirl}px) rotate(${spin * 0.2}deg) scale(.82)`, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(0)` },
      ], { duration: reduce ? 1 : 1100 + Math.random() * 700, delay, easing: 'cubic-bezier(.55, 0, .95, .6)', fill: 'forwards', composite: 'add' }));
    });

    bh.timer = setTimeout(enterVoid, T);
  }

  function enterVoid() {
    bh.phase = 'void';
    document.body.classList.add('is-void');
    const layer = document.createElement('div');
    layer.className = 'void';
    const src = document.querySelector('.header .hang');
    const fig = src.cloneNode(true);
    fig.setAttribute('class', 'floater');
    layer.appendChild(fig);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'again caps';
    btn.textContent = 'Again';
    btn.addEventListener('click', restore);
    layer.appendChild(btn);
    document.body.appendChild(layer);
    bh.layer = layer;
    bh.timer = setTimeout(() => btn.classList.add('is-in'), reduce ? 0 : 1600);

    // apesanteur : il dérive, rebondit doucement sur les bords, on peut le saisir et le lancer
    const FW = 32, FH = 44;
    const st = { x: window.innerWidth * 0.5 - FW / 2, y: window.innerHeight * 0.5 - 120, vx: 0.5, vy: -0.35, a: -10, va: 0.25, held: null };
    const place = () => { fig.style.transform = `translate3d(${st.x}px, ${st.y}px, 0) rotate(${st.a}deg)`; };
    fig.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      st.held = { ox: e.clientX - st.x, oy: e.clientY - st.y, lx: e.clientX, ly: e.clientY, t: performance.now() };
      document.body.classList.add('is-grabbing');
      const move = (ev) => {
        const now = performance.now(), dt = Math.max(now - st.held.t, 8) / 16.67;
        st.vx = (ev.clientX - st.held.lx) / dt;
        st.vy = (ev.clientY - st.held.ly) / dt;
        st.held.lx = ev.clientX; st.held.ly = ev.clientY; st.held.t = now;
        st.x = ev.clientX - st.held.ox; st.y = ev.clientY - st.held.oy;
      };
      const up = () => {
        st.held = null;
        st.vx = clamp(st.vx, -18, 18); st.vy = clamp(st.vy, -18, 18);
        st.va = st.vx * 0.6 + (Math.random() - 0.5) * 2;
        document.body.classList.remove('is-grabbing');
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
    const step = () => {
      const W = window.innerWidth, H = window.innerHeight;
      if (!st.held) {
        st.vx += (Math.random() - 0.5) * 0.02;
        st.vy += (Math.random() - 0.5) * 0.02;
        const sp = Math.hypot(st.vx, st.vy);
        if (sp > 0.6) { st.vx *= 0.996; st.vy *= 0.996; st.va *= 0.996; } // un lancer s'essouffle lentement, sans jamais retomber
        st.x += st.vx; st.y += st.vy; st.a += st.va;
        if (st.x < 0) { st.x = 0; st.vx = Math.abs(st.vx) * 0.85; }
        if (st.x > W - FW) { st.x = W - FW; st.vx = -Math.abs(st.vx) * 0.85; }
        if (st.y < 0) { st.y = 0; st.vy = Math.abs(st.vy) * 0.85; }
        if (st.y > H - FH) { st.y = H - FH; st.vy = -Math.abs(st.vy) * 0.85; }
      }
      place();
      bh.raf = requestAnimationFrame(step);
    };
    place();
    bh.raf = requestAnimationFrame(step);
  }

  function restore() {
    clearTimeout(bh.timer);
    cancelAnimationFrame(bh.raf);
    bh.anims.forEach((a) => a.cancel());
    bh.anims = [];
    if (bh.hole) bh.hole.remove();
    if (bh.layer) bh.layer.remove();
    bh.hole = bh.layer = null;
    if (clock) clock.style.transform = '';
    document.body.classList.remove('is-void', 'is-collapsing', 'is-grabbing');
    bh.phase = 'idle';
    render();
    document.body.classList.add('is-reborn');
    setTimeout(() => document.body.classList.remove('is-reborn'), 1400);
  }


  // largeur exacte du nom complet, pour un coulissement régulier
  const more = document.querySelector('.brand-more');
  const sizeMore = () => { if (more) more.style.setProperty('--more-w', `${more.scrollWidth + 1}px`); };
  sizeMore();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeMore);
  window.addEventListener('resize', sizeMore);


  /* ---------- Ouverture du site (une fois par visite) ----------
     Le nom au centre ; un trait se dessine à la verticale puis pivote à l'horizontale,
     comme la ligne des pièces sur WORK ; le blanc s'ouvre le long du trait
     et le nom rejoint sa place en haut à gauche. */
  (function opening() {
    let seen = false;
    try { seen = sessionStorage.getItem('lp-open') === '1'; } catch (e) { /* rien */ }
    const brand = document.querySelector('.brand > span');
    if (seen || reduce || !brand || !document.body.animate) return;
    try { sessionStorage.setItem('lp-open', '1'); } catch (e) { /* rien */ }
    const ov = document.createElement('div');
    ov.className = 'intro';
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = '<i class="intro-half is-top"></i><i class="intro-half is-bot"></i><i class="intro-line"></i>'
      + '<p class="intro-name caps"><span>Léo Perret</span><span class="intro-more">&nbsp;Sarkis Hamamjian</span></p>';
    document.body.appendChild(ov);
    document.body.classList.add('is-intro');
    const [top, bot, line, name] = ov.children;
    const more = name.querySelector('.intro-more');
    const anims = [];
    const go = (el, k, o) => { const a = el.animate(k, { fill: 'forwards', easing: 'cubic-bezier(.65,0,.35,1)', ...o }); anims.push(a); return a.finished; };
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      anims.forEach((a) => a.cancel());
      ov.remove();
      document.body.classList.remove('is-intro');
    };
    ov.addEventListener('pointerdown', finish);
    window.addEventListener('keydown', finish, { once: true });
    const S = 1.6;
    (async () => {
      try {
        await Promise.race([document.fonts ? document.fonts.ready : null, new Promise((r) => setTimeout(r, 600))]);
        const w = name.offsetWidth, h = name.offsetHeight;
        const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
        const sx = cx - (w * S) / 2, sy = cy - 12 - h * S;
        name.style.transform = `translate(${sx}px, ${sy}px) scale(${S})`;
        // 1. un trait vertical se dessine
        await go(line, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 700 });
        // 2. il pivote à l'horizontale, le nom apparaît au-dessus
        const span = (w * S + 48) / 140;
        go(name, [{ opacity: 0, transform: `translate(${sx}px, ${sy + 6}px) scale(${S})` }, { opacity: 1, transform: `translate(${sx}px, ${sy}px) scale(${S})` }], { duration: 700, delay: 350 });
        await go(line, [{ transform: 'rotate(0deg) scaleY(1)' }, { transform: `rotate(90deg) scaleY(${span})` }], { duration: 900 });
        await new Promise((r) => setTimeout(r, 650));
        if (over) return;
        // 3. le blanc s'ouvre le long du trait ; le nom part en haut à gauche
        const b = brand.getBoundingClientRect();
        const full = (window.innerWidth * 1.2) / 140;
        go(line, [{ transform: `rotate(90deg) scaleY(${span})`, opacity: 1 }, { transform: `rotate(90deg) scaleY(${full})`, opacity: 0 }], { duration: 900 });
        go(top, [{ transform: 'translateY(0)' }, { transform: 'translateY(-101%)' }], { duration: 1100, delay: 150 });
        go(bot, [{ transform: 'translateY(0)' }, { transform: 'translateY(101%)' }], { duration: 1100, delay: 150 });
        go(more, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
        await go(name, [{ transform: `translate(${sx}px, ${sy}px) scale(${S})` }, { transform: `translate(${b.left}px, ${b.top}px) scale(1)` }], { duration: 1200, delay: 100 });
        finish();
      } catch (e) { finish(); }
    })();
  })();

  window.addEventListener('hashchange', navigate);
  navigate();
})();
