// Draws a receipt onto a canvas and saves it as a PNG.

// ---- Save a slip as a PNG image (for phone wallpapers / photo widgets) ----
function drawSlipCanvas(slip) {
  const W = 440, M = 18, PAD = 30, S = 3;
  const INK = '#1C1B18', MUTED = '#6C6659', RED = '#9A3229';
  const today = isTodaySlip(slip);
  const paper = today ? '#FDFCF8' : '#F5EEDD';
  const FONT = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
  const innerW = W - PAD * 2;

  function drawBox(x, y, n, done, color, bg) {
    ctx_.save(); ctx_.strokeStyle = color; ctx_.fillStyle = color; ctx_.lineWidth = 1.6; ctx_.setLineDash([]);
    if (done) {
      ctx_.fillRect(x, y, n, n);
      ctx_.strokeStyle = bg; ctx_.lineWidth = 1.8; ctx_.beginPath();
      ctx_.moveTo(x + n * 0.22, y + n * 0.52); ctx_.lineTo(x + n * 0.43, y + n * 0.74); ctx_.lineTo(x + n * 0.8, y + n * 0.26); ctx_.stroke();
    } else ctx_.strokeRect(x + 0.8, y + 0.8, n - 1.6, n - 1.6);
    ctx_.restore();
  }
  let ctx_ = null;
  function pass(ctx, dry) {
    ctx_ = ctx;
    let y = M + 26;
    const set = (size, weight, color) => { ctx.font = `${weight || 400} ${size}px ${FONT}`; ctx.fillStyle = color || INK; };
    const spaced = (v) => { if ('letterSpacing' in ctx) ctx.letterSpacing = v; };
    const center = (txt, size, weight, color, ls) => {
      set(size, weight, color); spaced(ls || '0px'); ctx.textAlign = 'center';
      ctx.fillText(txt, W / 2, y); spaced('0px'); ctx.textAlign = 'left';
    };
    const dashed = (color) => {
      if (dry) return;
      ctx.save(); ctx.strokeStyle = color || '#B8B09A'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke(); ctx.restore();
    };
    const wrap = (txt, maxW) => {
      const words = String(txt).split(/\s+/); const lines = []; let cur = '';
      words.forEach(w => {
        const t = cur ? cur + ' ' + w : w;
        if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
      });
      if (cur) lines.push(cur);
      return lines;
    };

    y += 8; center('DESK DOCKET', 24, 700, INK, '5px'); y += 24;
    center(`RCPT #${slip.code} \u00B7 ${slip.dateStr}`, 11, 400, MUTED, '0.5px'); y += 26;

    if (today) {
      const dd = String(slip.dateStr).split(' ').slice(0, 2).join(' ');
      y += 8;
      if (!dry) {
        const bw = 128, bh = 46;
        ctx.save(); ctx.translate(W / 2, y + 12); ctx.rotate(-0.06); ctx.globalAlpha = 0.88;
        ctx.strokeStyle = '#C0281E'; ctx.fillStyle = '#C0281E'; ctx.lineWidth = 2.4; ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
        ctx.lineWidth = 1; ctx.strokeRect(-bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8);
        ctx.fillRect(-bw / 2 + 8, 2, bw - 16, 1);
        ctx.textAlign = 'center'; ctx.font = `700 15px ${FONT}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '5px'; ctx.fillText('TODAY', 2, -6);
        ctx.font = `600 10px ${FONT}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; ctx.fillText(dd, 1, 16);
        ctx.restore();
      }
      y += 50;
      dashed('#B8B09A'); y += 24;
    } else {
      const label = slip.scopeLabel || scopeLabel(slip.scope);
      set(12, 600, INK); spaced('2px');
      const lw = ctx.measureText(label).width + 28;
      if (!dry) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(W / 2 - lw / 2, y - 16, lw, 26); }
      center(label, 12, 600, INK, '2px'); y += 32;
      dashed('#B8B09A'); y += 24;
    }

    set(10, 400, MUTED); spaced('1.5px');
    if (!dry) { ctx.fillText('STS  TASK', PAD, y); ctx.textAlign = 'right'; ctx.fillText('TAG', W - PAD, y); ctx.textAlign = 'left'; }
    spaced('0px'); y += 10;
    if (!dry) { ctx.fillStyle = '#C4BEAB'; ctx.fillRect(PAD, y, innerW, 1); }
    y += 26;

    if (!slip.items.length) { center('*** NO TASKS IN SCOPE ***', 11, 400, MUTED, '1px'); y += 26; }
    slip.items.forEach(item => {
      set(14, 600, INK);
      const tagW = (set(10, 400, MUTED), ctx.measureText(String(item.tag)).width) + 10;
      set(14, 500, INK);
      const textX = PAD + 38;
      const lines = wrap(item.text, innerW - 38 - tagW - 8);
      lines.forEach((ln, i) => {
        if (!dry) {
          if (i === 0) drawBox(PAD, y - 10, 12, item.done, INK, paper);
          set(14, 500, item.done ? '#9A968A' : INK); ctx.fillText(ln, textX, y);
          if (item.done) { const w = ctx.measureText(ln).width; ctx.fillRect(textX, y - 4, w, 1.2); }
          if (i === 0) { set(10, 400, MUTED); ctx.textAlign = 'right'; ctx.fillText(String(item.tag), W - PAD, y); ctx.textAlign = 'left'; }
        }
        y += 20;
      });
      (item.subtasks || []).forEach(sub => {
        set(12, 400, sub.done ? '#9A968A' : '#3A372F');
        wrap(sub.text, innerW - 62).forEach((ln, i) => {
          if (!dry) {
            if (i === 0) drawBox(PAD + 22, y - 9, 10, sub.done, sub.done ? '#9A968A' : '#3A372F', paper);
            ctx.fillText(ln, PAD + 62, y);
            if (sub.done) { const w = ctx.measureText(ln).width; ctx.fillRect(PAD + 62, y - 4, w, 1); }
          }
          y += 18;
        });
      });
      y += 8;
    });

    y += 4; dashed(today ? '#D9A9A3' : '#B8B09A'); y += 26;
    const pinned = slip.items.filter(i => i.pinned).length, done = slip.items.filter(i => i.done).length;
    const stat = (k, v, bold) => {
      set(bold ? 14 : 12, bold ? 700 : 400, INK);
      if (!dry) { ctx.fillText(k, PAD, y); ctx.textAlign = 'right'; ctx.fillText(String(v), W - PAD, y); ctx.textAlign = 'left'; }
      y += bold ? 26 : 22;
    };
    stat('SUBTOTAL PINNED', pinned); stat('COMPLETED', done);
    if (!dry) { ctx.fillStyle = '#8F8A79'; ctx.fillRect(PAD, y - 14, innerW, 1.2); }
    y += 4; stat('TOTAL ITEMS', slip.items.length, true);
    y += 2; dashed(today ? '#D9A9A3' : '#B8B09A'); y += 24;

    if (!dry) {
      const k = innerW / BARCODE_WIDTH; ctx.fillStyle = INK;
      barcodeBars(slip.barcodeNumber || `094${slip.code}8120`).forEach(b => ctx.fillRect(PAD + b.x * k, y, Math.max(1, b.w * k), 46));
    }
    y += 64;
    center(String(slip.barcodeNumber || `094${slip.code}8120`).split('').join(' '), 11, 400, MUTED, '1px'); y += 26;
    center(slip.footerNote || DEFAULT_SETTINGS.footerNote, 11, 400, MUTED, '1px'); y += 30;
    return y;
  }

  const probe = document.createElement('canvas').getContext('2d');
  const bodyH = pass(probe, true);
  const H = Math.ceil(bodyH + M);
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const ctx = cv.getContext('2d');
  ctx.scale(S, S);

  // paper with soft shadow and serrated top/bottom edges
  const tooth = 9, depth = 6, top = M, bottom = H - M;
  ctx.save();
  ctx.shadowColor = 'rgba(38,35,31,0.28)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.moveTo(M, top + depth);
  for (let x = M; x < W - M; x += tooth) { ctx.lineTo(x + tooth / 2, top); ctx.lineTo(Math.min(x + tooth, W - M), top + depth); }
  ctx.lineTo(W - M, bottom - depth);
  for (let x = W - M; x > M; x -= tooth) { ctx.lineTo(x - tooth / 2, bottom); ctx.lineTo(Math.max(x - tooth, M), bottom - depth); }
  ctx.closePath(); ctx.fill(); ctx.restore();


  pass(ctx, false);

  const stampDef = stampFor(slip);
  const stampImg = stampDef && stampDef.img;
  if (stampImg && stampImg.complete && stampImg.naturalWidth) {
    const sw = Math.round(stampDef.w * 1.15), sh = sw * stampImg.naturalHeight / stampImg.naturalWidth;
    ctx.save(); ctx.translate(W / 2, H * 0.5); ctx.rotate(-0.17); ctx.globalAlpha = 0.92;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(stampImg, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
  }
  return cv;
}

async function saveSlipAsPng(slip) {
  if (!slip) return showToast('PRINT A RECEIPT FIRST');
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const canvas = drawSlipCanvas(slip);
    const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
    if (!blob) throw new Error('no blob');
    const name = `desk-docket-${new Date().toISOString().slice(0, 10)}-${slip.code}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Desk Docket' }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('PNG SAVED');
  } catch (e) {
    showToast('COULD NOT CREATE PNG');
  }
}

function saveCurrentReceiptPng() {
  if (!currentReceiptData) return showToast('PRINT A RECEIPT FIRST');
  saveSlipAsPng(currentReceiptData);
}
