// Pinboard stickers and sticky notes (add, drag, resize, recolour, remove).

const NOTE_COLORS = ['#F4E58C', '#F2C4C4', '#C9E4CF', '#C8DDF0'];

function addPinExtra(extra) {
  const surface = document.getElementById('pinboard-surface');
  const w = surface ? surface.clientWidth : 600, h = surface ? surface.clientHeight : 540;
  extra.id = makeId();
  extra.x = 20 + Math.random() * Math.max(40, w - 240);
  extra.y = 20 + Math.random() * Math.max(40, h - 240);
  extra.rot = Math.round((Math.random() * 16 - 8) * 10) / 10;
  extra.z = ++highestZ;
  pinExtras.push(extra);
  saveAll();
  renderPinboard();
  return extra.id;
}

function addSticker() {
  const st = STICKERS[Math.floor(Math.random() * STICKERS.length)];
  addPinExtra({ type: 'sticker', stamp: st.id });
}

function addNote() {
  const id = addPinExtra({ type: 'note', text: '', color: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)] });
  const ta = document.querySelector(`[data-extra-id="${id}"] textarea`);
  if (ta) ta.focus();
}

function removePinExtra(id) {
  pinExtras = pinExtras.filter(x => x.id !== id);
  saveAll();
  renderPinboard();
}

function cycleNoteColor(id) {
  const n = pinExtras.find(x => x.id === id);
  if (!n) return;
  n.color = NOTE_COLORS[(NOTE_COLORS.indexOf(n.color) + 1) % NOTE_COLORS.length];
  saveAll();
  renderPinboard();
}

function renderPinExtras() {
  const surface = document.getElementById('pinboard-surface');
  if (!surface) return;
  surface.querySelectorAll('.pin-extra').forEach(el => el.remove());
  pinExtras.forEach(ex => {
    const el = document.createElement('div');
    el.dataset.extraId = ex.id;
    el.style.left = `${ex.x}px`; el.style.top = `${ex.y}px`; el.style.zIndex = String(ex.z || 1);
    el.style.transform = ex.type === 'note' ? '' : `rotate(${ex.rot || 0}deg)`;
    if (ex.type === 'note') {
      el.className = 'pin-extra pin-note';
      el.style.width = `${Math.round(160 * (ex.scale || 1))}px`;
      el.style.setProperty('--s', ex.scale || 1);
      el.style.background = ex.color || NOTE_COLORS[0];
      el.innerHTML = `
        <div class="note-bar" data-drag="1">
          <button type="button" class="note-btn" title="Change colour" aria-label="Change note colour" onclick="cycleNoteColor('${ex.id}')">●</button>
          <button type="button" class="note-btn" title="Remove note" aria-label="Remove note" onclick="removePinExtra('${ex.id}')">×</button>
        </div>
        <textarea maxlength="240" placeholder="Write a note..." aria-label="Note text"></textarea>`;
      const ta = el.querySelector('textarea');
      ta.value = ex.text || '';
      ta.addEventListener('input', () => { ex.text = ta.value; try { localStorage.setItem(KEYS.extras, JSON.stringify(pinExtras)); } catch (e) {} });
      ta.addEventListener('change', () => saveAll());
    } else {
      const st = STICKERS.find(x => x.id === ex.stamp) || STAMPS.find(x => x.id === ex.stamp) || STICKERS[0];
      el.className = 'pin-extra pin-sticker';
      el.style.width = `${Math.round(st.w * (ex.scale || 1))}px`;
      el.innerHTML = `<img src="${st.src}" alt="${escapeHtml(st.name)} sticker" /><button type="button" class="x-btn" title="Remove sticker" aria-label="Remove sticker" onclick="removePinExtra('${ex.id}')">×</button>`;
    }
    let dragging = false, sx = 0, sy = 0, ox = 0, oy = 0;
    const clampX = v => Math.max(0, Math.min(v, Math.max(0, surface.clientWidth - el.offsetWidth)));
    const clampY = v => Math.max(0, Math.min(v, Math.max(0, surface.clientHeight - el.offsetHeight)));
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('button, textarea')) return;
      dragging = true; ex.z = ++highestZ; el.style.zIndex = String(ex.z);
      sx = e.clientX; sy = e.clientY; ox = ex.x; oy = ex.y;
      capturePointer(el, e);
    });
    el.addEventListener('pointermove', e => {
      if (!dragging) return;
      ex.x = clampX(ox + e.clientX - sx); ex.y = clampY(oy + e.clientY - sy);
      el.style.left = `${ex.x}px`; el.style.top = `${ex.y}px`;
    });
    const end = () => { if (dragging) { dragging = false; saveAll(); } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    const rz = document.createElement('div');
    rz.className = 'rz'; rz.title = 'Drag to resize';
    el.appendChild(rz);
    const baseW = ex.type === 'note' ? 160 : (STICKERS.find(x => x.id === ex.stamp) || STAMPS.find(x => x.id === ex.stamp) || STICKERS[0]).w;
    let rzOn = false, rx = 0, rs = 1;
    rz.addEventListener('pointerdown', e => {
      e.stopPropagation(); rzOn = true; rx = e.clientX; rs = ex.scale || 1;
      capturePointer(rz, e);
    });
    rz.addEventListener('pointermove', e => {
      if (!rzOn) return;
      const maxS = Math.max(0.4, Math.min(3, (surface.clientWidth - ex.x) / baseW));
      ex.scale = Math.round(Math.max(0.4, Math.min(maxS, rs + (e.clientX - rx) / baseW)) * 100) / 100;
      el.style.width = `${Math.round(baseW * ex.scale)}px`;
      el.style.setProperty('--s', ex.scale);
    });
    const rend = () => { if (rzOn) { rzOn = false; ex.y = clampY(ex.y); el.style.top = `${ex.y}px`; saveAll(); } };
    rz.addEventListener('pointerup', rend); rz.addEventListener('pointercancel', rend);
    surface.appendChild(el);
  });
}
