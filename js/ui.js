/* Shared UI pieces: bottom sheet / dialog, toast, progress bars and the amount picker. */
(() => {
  const AP = window.AP;
  const { esc, fmtNum } = AP;

  /* ---------- Sheet (bottom sheet on phone, centred dialog on PC) ---------- */
  let current = null;
  function openSheet({ title, body, onMount, footer = '' }) {
    closeSheet(true);
    const root = document.getElementById('sheet-root');
    const lastFocus = document.activeElement;
    root.innerHTML = `
      <div class="sheet-backdrop" data-close></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="sheet-grab" aria-hidden="true"></div>
        <header class="sheet-head">
          <h2>${esc(title)}</h2>
          <button class="icon-btn" data-close aria-label="Close">✕</button>
        </header>
        <div class="sheet-body">${body}</div>
        ${footer ? `<footer class="sheet-foot">${footer}</footer>` : ''}
      </div>`;
    root.hidden = false;
    document.body.classList.add('sheet-open');
    const el = root.querySelector('.sheet');
    root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeSheet()));
    current = { root, el, lastFocus };
    requestAnimationFrame(() => root.classList.add('is-open'));
    enableDragToClose(el);
    onMount && onMount(el);
    if (!matchMedia('(pointer: coarse)').matches) {
      const first = el.querySelector('input:not([type=hidden]), select, textarea');
      first && first.focus();
    }
    return el;
  }
  function closeSheet(instant) {
    if (!current) return;
    const { root, lastFocus } = current;
    current = null;
    document.body.classList.remove('sheet-open');
    root.classList.remove('is-open');
    const done = () => { if (!current) { root.hidden = true; root.innerHTML = ''; } };
    instant ? done() : setTimeout(done, 200);
    lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) closeSheet(); });

  /** Phone: drag the sheet's top bar down to close it. */
  function enableDragToClose(sheet) {
    const handle = sheet.querySelector('.sheet-head');
    const grab = sheet.querySelector('.sheet-grab');
    let startY = null, dy = 0;
    const start = (e) => {
      if (innerWidth >= 640 || e.target.closest('button')) return;
      startY = e.touches[0].clientY;
      dy = 0;
      sheet.style.transition = 'none';
    };
    const move = (e) => {
      if (startY === null) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      sheet.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (startY === null) return;
      startY = null;
      sheet.style.transition = '';
      sheet.style.transform = '';
      if (dy > 90) closeSheet();
    };
    for (const el of [handle, grab]) {
      el.addEventListener('touchstart', start, { passive: true });
      el.addEventListener('touchmove', move, { passive: true });
      el.addEventListener('touchend', end);
      el.addEventListener('touchcancel', end);
    }
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  /** Short message at the bottom; opts.action adds a button such as Undo. */
  function toast(msg, opts = {}) {
    const t = document.getElementById('toast');
    t.innerHTML = `<span>${esc(msg)}</span>${opts.action ? `<button type="button">${esc(opts.action)}</button>` : ''}`;
    const btn = t.querySelector('button');
    if (btn) btn.addEventListener('click', () => { t.classList.remove('show'); opts.onAction(); });
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), opts.action ? 6000 : 2800);
  }

  /* ---------- Bars ---------- */
  /** Nutrient bar against a target, red if over an upper limit. */
  function nutrientBar({ label, unit, value, target, limit, sub }) {
    const pct = target > 0 ? (value / target) * 100 : 0;
    const over = limit > 0 && value > limit;
    const state = over ? 'bad' : pct >= 100 ? 'good' : 'normal';
    const limitPos = limit > 0 && target > 0 && limit / target <= 1 ? (limit / target) * 100 : null;
    return `
      <div class="nbar nbar--${state}">
        <div class="nbar-top">
          <span class="nbar-label">${esc(label)}</span>
          <span class="nbar-val"><strong>${fmtNum(value)}</strong> / ${fmtNum(target)} ${esc(unit)}
            <span class="nbar-pct">${fmtNum(pct, 0)}%</span></span>
        </div>
        <div class="bar" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100">
          <span style="width:${Math.min(100, pct)}%"></span>
          ${limitPos !== null ? `<i class="bar-limit" style="left:${limitPos}%"></i>` : ''}
        </div>
        ${over ? `<div class="nbar-note">Above your upper limit of ${fmtNum(limit)} ${esc(unit)}</div>` : ''}
        ${sub ? `<div class="nbar-sub">${sub}</div>` : ''}
      </div>`;
  }

  /* ---------- Amount picker ---------- */
  const STEP = { pc: 1, g: 25, ml: 50 };
  const QUICK = { pc: [1, 2, 3, 4, 6], g: [50, 100, 150, 200, 250, 300], ml: [100, 200, 250, 300, 500] };

  /** spec: {base, n} — a food as it will be logged. */
  function amountPicker(spec, value) {
    const base = spec.base;
    const chips = QUICK[base]
      .map((q) => `<button type="button" class="chip" data-amt="${q}">${AP.fmtAmount(q, base)}</button>`)
      .join('');
    return `
      <div class="amount">
        <div class="stepper">
          <button type="button" class="step-btn" data-step="-1" aria-label="Less">−</button>
          <label class="stepper-field">
            <input type="number" inputmode="decimal" min="0" step="any" name="amt" value="${+(+value).toFixed(2)}" aria-label="Amount">
            <span>${base === 'pc' ? 'pieces' : base}</span>
          </label>
          <button type="button" class="step-btn" data-step="1" aria-label="More">+</button>
        </div>
        <div class="chips">${chips}</div>
        <div class="amount-preview" aria-live="polite"></div>
      </div>`;
  }

  /** opts.note(amt) may return extra HTML under the preview (e.g. pantry stock). */
  function bindAmountPicker(root, spec, opts = {}) {
    const base = spec.base;
    const input = root.querySelector('input[name=amt]');
    const preview = root.querySelector('.amount-preview');
    const update = () => {
      const amt = Math.max(0, AP.num(input.value));
      const n = AP.scaleNut(spec.n, amt / AP.BASIS[base]);
      preview.innerHTML = `
        <div class="preview-macros">
          <div><b>${fmtNum(n.protein, 1)}</b><span>g protein</span></div>
          <div><b>${fmtNum(n.fat, 1)}</b><span>g fat</span></div>
          <div><b>${fmtNum(n.carbs, 1)}</b><span>g carbs</span></div>
          <div class="muted"><b>${fmtNum(n.kcal, 0)}</b><span>kcal</span></div>
        </div>
        ${opts.note ? opts.note(amt) : ''}`;
    };
    root.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
      const v = AP.num(input.value) + Number(b.dataset.step) * STEP[base];
      input.value = +Math.max(0, v).toFixed(2);
      update();
    }));
    root.querySelectorAll('[data-amt]').forEach((b) => b.addEventListener('click', () => {
      input.value = b.dataset.amt;
      update();
    }));
    input.addEventListener('input', update);
    update();
    return () => Math.max(0, AP.num(input.value));
  }

  /** Circular progress ring (SVG). */
  function ring(pct, { size = 120, stroke = 12, cls = '' } = {}) {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const p = Math.max(0, Math.min(1, pct));
    return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" class="ring-track"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" class="ring-fill"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>`;
  }

  function emptyState(icon, title, text, action = '') {
    return `<div class="empty"><div class="empty-icon">${icon}</div><h3>${esc(title)}</h3><p>${text}</p>${action}</div>`;
  }

  Object.assign(AP, { openSheet, closeSheet, toast, nutrientBar, amountPicker, bindAmountPicker, ring, emptyState });
})();
