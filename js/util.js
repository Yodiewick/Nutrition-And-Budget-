/* Small shared helpers: ids, escaping, dates and number formatting. */
(() => {
  const AP = (window.AP = window.AP || {});

  const uid = () =>
    Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

  const moneyFmt = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
  const fmtMoney = (n) => moneyFmt.format(Number.isFinite(n) ? n : 0);

  /** Friendly number: fewer decimals for bigger values. */
  function fmtNum(n, maxDp) {
    if (!Number.isFinite(n)) n = 0;
    const abs = Math.abs(n);
    const dp = maxDp ?? (abs >= 100 ? 0 : abs >= 10 ? 1 : 2);
    return new Intl.NumberFormat('en-AU', { maximumFractionDigits: dp }).format(n);
  }

  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function parseISO(s) {
    const [y, m, d] = String(s).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }
  const todayISO = () => toISO(new Date());
  function addDays(iso, n) {
    const d = parseISO(iso);
    d.setDate(d.getDate() + n);
    return toISO(d);
  }
  function mondayOf(iso) {
    const d = parseISO(iso);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return toISO(d);
  }
  const weekDays = (monday) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const isValidISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));

  function fmtDate(iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
    return new Intl.DateTimeFormat('en-AU', opts).format(parseISO(iso));
  }
  const weekdayLong = (iso) => fmtDate(iso, { weekday: 'long' });
  const weekdayShort = (iso) => fmtDate(iso, { weekday: 'short' });
  const dayMonth = (iso) => fmtDate(iso, { day: 'numeric', month: 'short' });

  const num = (v, fallback = 0) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  Object.assign(AP, {
    uid, esc, fmtMoney, fmtNum, toISO, parseISO, todayISO, addDays, mondayOf,
    weekDays, isValidISO, fmtDate, weekdayLong, weekdayShort, dayMonth, num, clamp,
  });
})();
