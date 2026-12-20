// Phone widget sync: pushes the day to the Cloudflare Worker and pulls ticks made on the widget.

// ---- Phone widget sync (one-way: this site -> your Cloudflare Worker) ----
const SYNC_KEY = 'desk_docket_sync_v1'; // kept outside the backup export on purpose: it holds the write token

let syncCfg = {};

try { syncCfg = JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) {}

let syncTimer = null;

let lastSyncedJson = '';

function setSyncStatus(msg) {
  const el = document.getElementById('sync-status');
  if (el) el.textContent = msg;
}

function syncReady() {
  return typeof syncCfg.url === 'string' && /^https:\/\//.test(syncCfg.url) && !!syncCfg.token;
}

function syncTasksPayload() {
  return tasks.filter(t => !t.private).map(t => ({
    id: String(t.id),
    text: t.text,
    tag: t.tag,
    today: !!t.today,
    pinned: !!t.pinned,
    done: !!t.done,
    subtasks: (Array.isArray(t.subtasks) ? t.subtasks : []).map(sub => ({ text: sub.text, done: !!sub.done }))
  }));
}

function scheduleSync() {
  if (!syncReady()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => pushSync(false), 6000); // batch quick edits into one push
}

// Ticks and unticks made on the phone widget: fetched from the Worker, applied here, then acknowledged on the next push.
let pendingAck = {}; // id -> the value (true/false) applied here, waiting to be acknowledged

async function pullTicks() {
  if (!syncReady()) return;
  try {
    const res = await fetch(syncCfg.url.replace(/\/+$/, '') + '/ticks', { headers: { 'Authorization': 'Bearer ' + syncCfg.token } });
    if (!res.ok) return;
    const data = await res.json();
    let changed = false;
    const ticks = data.ticks && typeof data.ticks === 'object' && !Array.isArray(data.ticks) ? data.ticks : {};
    for (const id of Object.keys(ticks)) {
      const t = tasks.find(x => String(x.id) === String(id)), want = !!ticks[id];
      if (pendingAck[id] === want) continue; // already applied here, only waiting for the acknowledgement
      pendingAck[id] = want;
      if (t && !!t.done !== want) { t.done = want; syncTaskDoneAcrossAllSlips(t.id, t.text, want); changed = true; }
    }
    if (changed) showToast('UPDATED FROM PHONE');
    else if (Object.keys(pendingAck).length) scheduleSync();
  } catch (e) {}
}

async function pushSync(manual) {
  if (!syncReady()) { if (manual) showToast('ADD URL AND TOKEN'); return false; }
  const list = syncTasksPayload();
  const json = JSON.stringify(list);
  if (!manual && json === lastSyncedJson && !Object.keys(pendingAck).length) return true;
  const sentAck = Object.assign({}, pendingAck);
  try {
    const res = await fetch(syncCfg.url.replace(/\/+$/, '') + '/push', {
      method: 'PUT',
      headers: { 'Authorization': 'Bearer ' + syncCfg.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ v: 1, tasks: list, ack: Object.keys(sentAck), ackv: sentAck })
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    lastSyncedJson = json;
    for (const id of Object.keys(sentAck)) if (pendingAck[id] === sentAck[id]) delete pendingAck[id];
    setSyncStatus('SYNCED ' + new Date().toLocaleTimeString('en-NZ', { hour: '2-digit', minute: '2-digit' }));
    if (manual) showToast('SYNCED TO WIDGET');
    return true;
  } catch (e) {
    setSyncStatus(e && /HTTP 401/.test(e.message) ? 'WRONG TOKEN' : 'SYNC FAILED - WILL RETRY ON NEXT CHANGE');
    if (manual) showToast('SYNC FAILED');
    return false;
  }
}

// Pick up widget ticks when the site opens, when it comes back to the foreground, and once a minute while visible.
document.addEventListener('visibilitychange', () => { if (!document.hidden) pullTicks(); });

setInterval(() => { if (!document.hidden) pullTicks(); }, 60000);

setTimeout(pullTicks, 1500);

function saveSyncSettings() {
  const url = (document.getElementById('sync-url').value || '').trim();
  const token = (document.getElementById('sync-token').value || '').trim();
  if (!/^https:\/\/[^\s]+$/.test(url)) return showToast('URL MUST START WITH HTTPS://');
  if (token.length < 32) return showToast('TOKEN TOO SHORT');
  syncCfg = { url, token };
  try { localStorage.setItem(SYNC_KEY, JSON.stringify(syncCfg)); } catch (e) {}
  lastSyncedJson = '';
  pushSync(true);
}

function disconnectSync() {
  syncCfg = {};
  clearTimeout(syncTimer);
  try { localStorage.removeItem(SYNC_KEY); } catch (e) {}
  document.getElementById('sync-url').value = '';
  document.getElementById('sync-token').value = '';
  setSyncStatus('NOT CONNECTED');
  showToast('SYNC DISCONNECTED');
}

function renderSyncSettings() {
  const url = document.getElementById('sync-url');
  const token = document.getElementById('sync-token');
  if (url) url.value = syncCfg.url || '';
  if (token) token.value = syncCfg.token || '';
  setSyncStatus(syncReady() ? 'CONNECTED' : 'NOT CONNECTED');
}
