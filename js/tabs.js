// Folder tabs: switching pages, the left/top tab position and the wrapped-row layering.

function switchTab(tab) {
  ['list', 'print', 'pinboard', 'settings'].forEach(t => {
    const view = document.getElementById(`view-${t}`);
    const btn = document.getElementById(`tab-${t}`);
    if (view) view.classList.toggle('hidden', t !== tab);
    if (btn) btn.classList.remove('active-cream', 'active-oxblood');
  });

  const activeBtn = document.getElementById(`tab-${tab}`);
  if (activeBtn) {
    activeBtn.classList.add(tab === 'print' ? 'active-oxblood' : 'active-cream');
  }

  applyTabPosition();
  if (tab === 'print') updatePrintMeta();
  if (tab === 'pinboard') {
    renderPinboard();
    renderArchive();
  }
  if (tab === 'settings') renderSettings();
}

// Settings
// When the top tabs wrap onto several rows they are drawn as layered folders: the selected tab sits alone in the
// bottom row, growing out of the sheet itself; every row behind it is a folder whose tabs share its colour and whose
// body shows as the strip behind the next row down.
const TAB_FOLDER_COLORS = ['#CBC09F', '#B9AD8A'];

function layoutTabRows() {
  const wrap = document.querySelector('.folder-wrap');
  const rail = wrap && wrap.querySelector('.tabs-rail');
  if (!rail) return;
  rail.querySelectorAll('.tab-band, .tab-break').forEach(b => b.remove());
  const tabs = [...rail.querySelectorAll('.folder-tab')];
  tabs.forEach(t => { t.style.order = ''; t.style.backgroundColor = ''; });
  if (!wrap.classList.contains('tabs-top')) return;
  const getRows = () => {
    const rs = [];
    [...tabs].sort((x, y) => x.offsetTop - y.offsetTop).forEach(t => {
      const last = rs[rs.length - 1];
      if (last && Math.abs(last.top - t.offsetTop) < 4) last.tabs.push(t);
      else rs.push({ top: t.offsetTop, h: t.offsetHeight, tabs: [t] });
    });
    return rs;
  };
  const isActive = t => t.classList.contains('active-cream') || t.classList.contains('active-oxblood');
  const active = tabs.find(isActive);
  if (!active || getRows().length < 2) return; // everything fits on one row: plain tabs
  tabs.forEach(t => { t.style.order = t === active ? '2' : '0'; });
  const br = document.createElement('div');
  br.className = 'tab-break';
  br.style.cssText = 'order:1;flex-basis:100%;height:0';
  rail.appendChild(br);
  const rows = getRows();
  const sheetColor = getComputedStyle(document.documentElement).getPropertyValue(active.classList.contains('active-oxblood') ? '--oxblood' : '--paper-cream').trim() || '#E9E4D3';
  const folder = rows.map((r, i) => (r.tabs.includes(active) ? sheetColor : TAB_FOLDER_COLORS[i % 2]));
  rows.forEach((r, i) => {
    if (!r.tabs.includes(active)) r.tabs.forEach(t => { t.style.backgroundColor = folder[i]; });
    if (i > 0) {
      const d = document.createElement('div');
      d.className = 'tab-band';
      d.style.cssText = `top:${r.top}px;height:${r.h}px;background:${folder[i - 1]}`;
      rail.appendChild(d);
    }
  });
}

function applyTabPosition() {
  const wrap = document.querySelector('.folder-wrap');
  if (wrap) wrap.classList.toggle('tabs-top', settings.tabPosition === 'top');
  layoutTabRows();
}

window.addEventListener('resize', layoutTabRows);
