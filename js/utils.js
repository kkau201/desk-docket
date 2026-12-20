// Small shared helpers: toast, clipboard, HTML escaping, pointer capture.

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 2000);
}

function copyTextToClipboard(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('RECEIPT COPIED');
  } catch (e) {
    showToast('COPY FAILED');
  }
  document.body.removeChild(ta);
}

// Pointer capture can throw if the pointer is already gone; dragging still works without it.
function capturePointer(el, e) {
  try { el.setPointerCapture(e.pointerId); } catch (err) { /* not capturable: ignore */ }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}
