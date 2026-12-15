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

  /** Budget bar: orange from 85%, red over 100%. */
  function budgetBar(spent, budget) {
    const pct = budget > 0 ? (spent / budget) * 100 : spent > 0 ? 101 : 0;
    const cls = pct > 100 ? 'bad' : pct >= 85 ? 'warn' : 'good';
    return `<div class="bar bar--lg bar--${cls}" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100">
      <span style="width:${Math.min(100, pct)}%"></span></div>`;
  }
  const budgetClass = (spent, budget) => {
    const pct = budget > 0 ? (spent / budget) * 100 : spent > 0 ? 101 : 0;
    return pct > 100 ? 'bad' : pct >= 85 ? 'warn' : 'good';
  };

  /* ---------- Amount picker ---------- */
  const STEP = { pc: 1, g: 50, ml: 50 };
  const QUICK = { pc: [1, 2, 3, 6, 12], g: [100, 150, 200, 250, 500], ml: [100, 200, 250, 500, 1000] };

  function amountPicker(p, value, left) {
    const base = AP.baseOf(p);
    const chips = QUICK[base]
      .map((q) => `<button type="button" class="chip" data-amt="${q}">${AP.fmtAmount(q, base)}</button>`)
      .join('');
    const leftChip = left > 0 && !QUICK[base].includes(left)
      ? `<button type="button" class="chip" data-amt="${+left.toFixed(2)}">All left (${AP.fmtAmount(left, base)})</button>` : '';
    return `
      <div class="amount">
        <div class="stepper">
          <button type="button" class="step-btn" data-step="-1" aria-label="Less">−</button>
          <label class="stepper-field">
            <input type="number" inputmode="decimal" min="0" step="any" name="amt" value="${+value.toFixed(2)}" aria-label="Amount">
            <span>${base === 'pc' ? 'pieces' : base}</span>
          </label>
          <button type="button" class="step-btn" data-step="1" aria-label="More">+</button>
        </div>
        <div class="chips">${chips}${leftChip}</div>
        <div class="amount-preview" aria-live="polite"></div>
      </div>`;
  }

  function bindAmountPicker(root, p, { left = Infinity } = {}) {
    const base = AP.baseOf(p);
    const input = root.querySelector('input[name=amt]');
    const preview = root.querySelector('.amount-preview');
    const update = () => {
      const amt = Math.max(0, AP.num(input.value));
      const n = AP.itemNut(p, amt);
      const overBy = amt - left;
      preview.innerHTML = `
        <div class="preview-main"><strong>${AP.fmtMoney(AP.itemCost(p, amt))}</strong>
          <span>${fmtNum(n.protein)} g protein · ${fmtNum(n.fat)} g fat · ${fmtNum(n.carbs)} g carbs</span></div>
        ${overBy > 1e-9 ? `<div class="text-bad">That's ${AP.fmtAmount(overBy, base)} more than you have left — it will go on your shopping list.</div>` : ''}`;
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

  function emptyState(icon, title, text, action = '') {
    return `<div class="empty"><div class="empty-icon">${icon}</div><h3>${esc(title)}</h3><p>${text}</p>${action}</div>`;
  }

  Object.assign(AP, { openSheet, closeSheet, toast, nutrientBar, budgetBar, budgetClass, amountPicker, bindAmountPicker, emptyState });
})();
