// Variable-width SVG barcode generator for receipts.

// Crisp variable-width SVG barcode generator
const BARCODE_WIDTH = 228;

function barcodeBars(codeStr) {
  const seedStr = String(codeStr || '0000000000');
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  function nextRand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const bars = [];
  let x = 2;
  const totalWidth = BARCODE_WIDTH;
  bars.push({ x, w: 2 }); x += 3;
  bars.push({ x, w: 1 }); x += 3;
  bars.push({ x, w: 3 }); x += 4;

  while (x < totalWidth - 12) {
    const w = [1, 1, 2, 2, 3, 4][Math.floor(nextRand() * 6)];
    const gap = [1, 2, 2, 3][Math.floor(nextRand() * 4)];
    if (x + w > totalWidth - 10) break;
    bars.push({ x, w });
    x += w + gap;
  }

  bars.push({ x: totalWidth - 9, w: 2 });
  bars.push({ x: totalWidth - 6, w: 1 });
  bars.push({ x: totalWidth - 3, w: 2 });
  return bars;
}

function generateBarcodeSVG(codeStr) {
  const totalWidth = BARCODE_WIDTH;
  const rects = barcodeBars(codeStr).map(b => `<rect x="${b.x}" y="0" width="${b.w}" height="34" fill="#1C1B18" />`).join('');
  return `
    <svg viewBox="0 0 ${totalWidth} 34" class="w-full h-[34px] block" preserveAspectRatio="none" aria-hidden="true">
      ${rects}
    </svg>
  `;
}
