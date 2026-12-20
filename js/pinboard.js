// Pinboard: pinned receipts, dragging, and their toolbar actions.

// Pinboard rendering & ghost-free dragging with (x, y, z) persistence
function renderPinboard(animateSlipIds = []) {
  const surface = document.getElementById('pinboard-surface');
  const empty = document.getElementById('pinboard-empty');
  if (!surface || !empty) return;

  const animateSet = new Set(Array.isArray(animateSlipIds) ? animateSlipIds : [animateSlipIds].filter(Boolean));
  surface.querySelectorAll('.pinned-ticket').forEach(el => el.remove());

  if (pinboard.length === 0) {
    empty.classList.toggle('hidden', pinExtras.length > 0);
    renderPinExtras();
    renderArchive();
    return;
  }
  empty.classList.add('hidden');

  pinboard.forEach(slip => {
    const todayMode = isTodaySlip(slip);
    const wrapper = document.createElement('div');
    wrapper.className = `pinned-ticket ${todayMode ? 'is-today-ticket' : ''}`;
    wrapper.style.left = `${slip.x}px`;
    wrapper.style.top = `${slip.y}px`;
    wrapper.style.zIndex = String(slip.z || 1);
    wrapper.innerHTML = `
      <div class="thermal-receipt ${todayMode ? 'is-today' : ''}">
        <div class="flex items-center justify-between text-[9px] font-mono-arch uppercase border-b border-[#1C1B18]/20 pb-1.5 mb-2">
          <span class="opacity-60 tracking-wider">⠿ DRAG</span>
          <div class="flex items-center gap-1">
            <button
              type="button"
              title="Archive receipt to Completed Roll"
              class="px-1.5 h-7 text-[9px] tracking-wider underline underline-offset-2 cursor-pointer transition-colors ${slip.clearedAt ? 'text-[#9A3229] font-semibold hover:text-[#7B251E]' : 'text-[#1C1B18]/75 hover:text-[#1C1B18]'}"
              onclick="archivePinned('${slip.id}')"
            >
              ARCHIVE
            </button>
            <button
              type="button"
              class="px-1.5 h-7 text-[9px] tracking-wider underline underline-offset-2 text-[#1C1B18]/80 hover:text-[#1C1B18] cursor-pointer transition-colors"
              onclick="copyPinned('${slip.id}')"
            >
              COPY
            </button>
            <button
              type="button"
              class="px-1.5 h-7 text-[9px] tracking-wider underline underline-offset-2 text-[#1C1B18]/80 hover:text-[#1C1B18] cursor-pointer transition-colors"
              onclick="savePinnedPng('${slip.id}')"
            >
              PNG
            </button>
            <button
              type="button"
              title="Remove receipt"
              aria-label="Remove receipt"
              class="w-7 h-7 flex items-center justify-center text-[#9A3229] hover:text-[#7B251E] hover:bg-[#9A3229]/10 cursor-pointer text-[18px] leading-none font-semibold transition-colors"
              onclick="tossPinned('${slip.id}')"
            >
              ×
            </button>
          </div>
        </div>
        ${buildReceiptHTML(slip, 'pinboard', slip.id, animateSet.has(slip.id))}
      </div>
    `;

    // Keep the ticket fully inside the board on all four sides
    const clampPinX = v => Math.max(0, Math.min(v, Math.max(0, surface.clientWidth - wrapper.offsetWidth)));
    const clampPinY = v => Math.max(0, Math.min(v, Math.max(0, surface.clientHeight - wrapper.offsetHeight)));

    let dragging = false, startX = 0, startY = 0, origX = 0, origY = 0;
    wrapper.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || e.target.closest('[data-receipt-check]')) return;
      dragging = true;
      slip.z = ++highestZ;
      wrapper.style.zIndex = String(slip.z);
      startX = e.clientX;
      startY = e.clientY;
      origX = slip.x;
      origY = slip.y;
      capturePointer(wrapper, e);
    });
    wrapper.addEventListener('pointermove', e => {
      if (!dragging) return;
      const nextX = clampPinX(origX + (e.clientX - startX));
      const nextY = clampPinY(origY + (e.clientY - startY));
      slip.x = nextX;
      slip.y = nextY;
      wrapper.style.left = `${nextX}px`;
      wrapper.style.top = `${nextY}px`;
    });
    wrapper.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      saveAll();
    });
    wrapper.addEventListener('pointercancel', () => {
      if (!dragging) return;
      dragging = false;
      saveAll();
    });

    surface.appendChild(wrapper);

    // Pull back any saved position that ended up off-board
    const fx = clampPinX(slip.x), fy = clampPinY(slip.y);
    if (surface.clientWidth > 0 && wrapper.offsetWidth > 0 && (fx !== slip.x || fy !== slip.y)) {
      slip.x = fx; slip.y = fy;
      wrapper.style.left = `${fx}px`;
      wrapper.style.top = `${fy}px`;
    }
  });

  // Grow the board to fit the tallest slip so long receipts are never clipped
  surface.style.minHeight = '';
  let tallest = 0;
  surface.querySelectorAll('.pinned-ticket').forEach(el => { tallest = Math.max(tallest, el.offsetHeight); });
  const baseMin = parseFloat(getComputedStyle(surface).minHeight) || 540;
  if (tallest + 48 > baseMin) surface.style.minHeight = `${tallest + 48}px`;

  renderPinExtras();
  renderArchive();
}

function archivePinned(id) {
  const idx = pinboard.findIndex(s => s.id === id);
  if (idx === -1) return;
  const [slip] = pinboard.splice(idx, 1);
  archivedSlips.unshift({
    ...slip,
    archivedAt: `${formatShortDate(new Date())} ${new Date().toLocaleTimeString('en-NZ', { hour: '2-digit', minute: '2-digit' })}`
  });
  saveAll();
  renderTasks();
  renderPinboard();
  showToast('RECEIPT ARCHIVED');
}

function savePinnedPng(id) {
  saveSlipAsPng(pinboard.find(s => s.id === id));
}

function copyPinned(id) {
  const slip = pinboard.find(s => s.id === id);
  if (!slip) return;
  copyTextToClipboard(formatSlipAsText(slip));
}

function tossPinned(id) {
  pinboard = pinboard.filter(s => s.id !== id);
  saveAll();
  renderTasks();
  renderPinboard();
}

function clearPinboard() {
  if (!pinboard.length && !pinExtras.length) return;
  pinboard = [];
  pinExtras = [];
  saveAll();
  renderTasks();
  renderPinboard();
  showToast('PINBOARD CLEARED');
}
