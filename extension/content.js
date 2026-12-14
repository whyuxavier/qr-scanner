// QR-сканер: обведи код — шар поверх сторінки (олівець, розпізнавання, віконце з результатом)
(() => {
  if (window.__qrLens) return;

  const PENCIL = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24"><path d="M3 21l1.2-4.6L16.6 4a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L7.6 19.8z" fill="#fff" stroke="#2f6fed" stroke-width="1.6" stroke-linejoin="round"/><path d="M14.8 5.8l3.4 3.4" stroke="#2f6fed" stroke-width="1.6"/><path d="M3 21l1.2-4.6 3.4 3.4z" fill="#2f6fed"/></svg>');

  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .wrap{position:fixed;inset:0;z-index:2147483647;cursor:url("${PENCIL}") 3 25,crosshair;user-select:none;-webkit-user-select:none;touch-action:none}
  .shot{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  canvas{position:absolute;inset:0;width:100%;height:100%}
  .hint{position:absolute;top:16px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:9px 10px 9px 16px;border-radius:999px;background:#fff;color:#1b1f2a;font-size:14px;font-weight:600;box-shadow:0 6px 24px rgba(20,30,60,.25);cursor:default;white-space:nowrap}
  .hint kbd{font:inherit;font-size:12px;font-weight:600;padding:2px 7px;border-radius:6px;background:#f5f7fb;border:1px solid #e6e8ee;color:#6b7280}
  .x{width:30px;height:30px;border:0;border-radius:50%;background:#f5f7fb;color:#1b1f2a;font-size:15px;cursor:pointer;display:grid;place-items:center}
  .x:hover{background:#e6e8ee}
  .card{position:absolute;width:min(360px,calc(100vw - 24px));padding:14px;border-radius:16px;background:#fff;color:#1b1f2a;box-shadow:0 12px 40px rgba(20,30,60,.3);cursor:default;animation:in .16s ease-out}
  @keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.card{animation:none}}
  .top{display:flex;align-items:center;gap:8px;margin-bottom:8px}
  .st{flex:1;font-size:13px;font-weight:600;color:#2f6fed}
  .st.bad{color:#d64545}
  .txt{font-size:14.5px;line-height:1.45;word-break:break-all;max-height:120px;overflow:auto;padding:9px 11px;border-radius:10px;background:#f5f7fb;border:1px solid #e6e8ee;user-select:text;-webkit-user-select:text}
  .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
  .b{flex:1 1 auto;min-height:36px;padding:7px 14px;border-radius:10px;border:1px solid #e6e8ee;background:#fff;color:#1b1f2a;font-size:14px;font-weight:600;cursor:pointer}
  .b:hover{background:#f5f7fb}
  .b.pri{background:#2f6fed;border-color:#2f6fed;color:#fff}
  .b.pri:hover{background:#245fd6}
  .msg{font-size:14px;color:#6b7280;margin:0}
  `;

  let host = null, root = null, img = null, cv = null, ctx = null, pts = [], drawing = false, busy = false, shotImg = null;

  function close() {
    if (host) host.remove();
    host = root = cv = ctx = shotImg = null;
    pts = []; drawing = false; busy = false;
    removeEventListener('keydown', onKey, true);
    removeEventListener('resize', close);
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }

  function paint() {
    if (!ctx) return;
    const w = cv.width, h = cv.height, d = devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(15,20,35,.38)';
    ctx.fillRect(0, 0, w, h);
    if (pts.length < 2) return;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) ctx.lineTo(p[0], p[1]);
    if (!drawing) ctx.closePath();
    // усередині обведення — сторінка без затемнення
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = '#2f6fed'; ctx.lineWidth = 3; ctx.stroke();
  }

  function fitCanvas() {
    const d = devicePixelRatio || 1;
    cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d);
    paint();
  }

  function bbox() {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const [x, y] of pts) { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y) }
    const pad = 10;
    return { x: Math.max(0, x1 - pad), y: Math.max(0, y1 - pad), w: Math.min(innerWidth, x2 + pad) - Math.max(0, x1 - pad), h: Math.min(innerHeight, y2 + pad) - Math.max(0, y1 - pad) };
  }

  function crop(r, scale) {
    const k = shotImg.naturalWidth / innerWidth;
    const sx = r.x * k, sy = r.y * k, sw = r.w * k, sh = r.h * k;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = scale < 1;
    g.drawImage(shotImg, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }

  async function decode(r) {
    // спершу вбудований детектор браузера, далі jsQR з різним масштабом
    if ('BarcodeDetector' in window) {
      try {
        const det = new BarcodeDetector({ formats: ['qr_code'] });
        const found = await det.detect(crop(r, 1));
        if (found && found.length) return found[0].rawValue;
      } catch (e) {}
    }
    if (typeof jsQR !== 'function') return null;
    const k = shotImg.naturalWidth / innerWidth, side = Math.max(r.w, r.h) * k;
    const scales = side < 200 ? [3, 2, 1] : side > 1400 ? [1400 / side, 1] : [1, 2];
    for (const s of scales) {
      const c = crop(r, s), data = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      const res = jsQR(data.data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
      if (res && res.data) return res.data;
    }
    return null;
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true } catch (e) {}
    try {
      const t = document.createElement('textarea');
      t.value = text; t.style.cssText = 'position:fixed;opacity:0;left:-9999px';
      root.appendChild(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch (e) { return false }
  }

  const isUrl = t => /^https?:\/\/\S+$/i.test(t.trim());

  function place(card, r) {
    const cw = card.offsetWidth, ch = card.offsetHeight, m = 12;
    let left = r.x + r.w / 2 - cw / 2, top = r.y + r.h + m;
    if (top + ch > innerHeight - m) top = r.y - ch - m;
    if (top < m) top = Math.min(innerHeight - ch - m, Math.max(m, r.y + m));
    left = Math.max(m, Math.min(innerWidth - cw - m, left));
    card.style.left = left + 'px'; card.style.top = top + 'px';
  }

  function showCard(r, text) {
    root.querySelectorAll('.card').forEach(c => c.remove());
    const card = document.createElement('div');
    card.className = 'card';
    card.addEventListener('pointerdown', e => e.stopPropagation());
    const top = document.createElement('div'); top.className = 'top';
    const st = document.createElement('span'); st.className = 'st';
    const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.title = 'Закрити (Esc)'; x.setAttribute('aria-label', 'Закрити');
    x.addEventListener('click', close);
    top.append(st, x); card.append(top);
    const row = document.createElement('div'); row.className = 'row';
    const btn = (label, cls, fn) => { const b = document.createElement('button'); b.className = 'b' + (cls ? ' ' + cls : ''); b.textContent = label; b.addEventListener('click', fn); row.append(b); return b };

    if (text == null) {
      st.textContent = 'Код не знайдено'; st.classList.add('bad');
      const p = document.createElement('p'); p.className = 'msg';
      p.textContent = 'Обведи QR-код ще раз — так, щоб він увесь потрапив у лінію.';
      card.append(p);
      btn('Обвести ще раз', 'pri', () => { card.remove(); pts = []; paint() });
    } else {
      const t = document.createElement('div'); t.className = 'txt'; t.textContent = text; card.append(t);
      st.textContent = 'Код прочитано';
      copy(text).then(ok => { st.textContent = ok ? 'Скопійовано' : 'Код прочитано' });
      if (isUrl(text)) btn('Відкрити', 'pri', () => { chrome.runtime.sendMessage({ type: 'open', url: text.trim() }); close() });
      btn('Копіювати', isUrl(text) ? '' : 'pri', async e => { const b = e.currentTarget; const ok = await copy(text); b.textContent = ok ? '✓ Скопійовано' : 'Не вдалося'; setTimeout(() => b.textContent = 'Копіювати', 1400) });
      btn('Ще раз', '', () => { card.remove(); pts = []; paint() });
    }
    card.append(row);
    root.querySelector('.wrap').append(card);
    place(card, r);
    (card.querySelector('.b.pri') || x).focus({ preventScroll: true });
  }

  async function finish() {
    drawing = false;
    if (pts.length < 3) { pts = []; paint(); return }
    const r = bbox();
    if (r.w < 12 || r.h < 12) { pts = []; paint(); return }
    paint();
    busy = true;
    let text = null;
    try { text = await decode(r) } catch (e) {}
    busy = false;
    if (root) showCard(r, text);
  }

  function start(dataUrl) {
    close();
    host = document.createElement('qr-lens-overlay');
    root = host.attachShadow({ mode: 'closed' });
    const st = document.createElement('style'); st.textContent = CSS;
    const wrap = document.createElement('div'); wrap.className = 'wrap';
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Сканування QR-коду');
    img = document.createElement('img'); img.className = 'shot'; img.alt = ''; img.src = dataUrl;
    shotImg = img;
    cv = document.createElement('canvas'); ctx = cv.getContext('2d');
    const hint = document.createElement('div'); hint.className = 'hint';
    hint.innerHTML = '<span>Обведи QR-код олівцем</span><kbd>Esc</kbd>';
    const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.setAttribute('aria-label', 'Скасувати');
    x.addEventListener('click', close);
    hint.append(x);
    hint.addEventListener('pointerdown', e => e.stopPropagation());
    wrap.append(img, cv, hint);
    root.append(st, wrap);
    document.documentElement.append(host);
    fitCanvas();

    wrap.addEventListener('pointerdown', e => {
      if (busy || e.button > 0) return;
      root.querySelectorAll('.card').forEach(c => c.remove());
      drawing = true; pts = [[e.clientX, e.clientY]];
      try { wrap.setPointerCapture(e.pointerId) } catch (_) {}
      e.preventDefault(); paint();
    });
    wrap.addEventListener('pointermove', e => {
      if (!drawing) return;
      const l = pts[pts.length - 1];
      if (Math.hypot(e.clientX - l[0], e.clientY - l[1]) > 2) { pts.push([e.clientX, e.clientY]); paint() }
    });
    wrap.addEventListener('pointerup', () => { if (drawing) finish() });
    wrap.addEventListener('pointercancel', () => { drawing = false; pts = []; paint() });
    wrap.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', onKey, true);
    addEventListener('resize', close);
  }

  window.__qrLens = { start, close };
})();
