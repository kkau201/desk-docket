// Bluetooth (BLE) thermal printer support: ESC/POS and the MXW protocol.

// ---- Print on paper: Bluetooth (BLE) thermal printer, ESC/POS raster ----
// Needs Web Bluetooth (Chrome or Edge on a computer or Android). 58 mm paper = 384 dots across; use 576 for 80 mm.
const THERMAL_DOTS = 384;

const THERMAL_THRESHOLD = 225; // luminance below this prints black; high enough that the pale dashed rules survive (paper is ~238+)

const THERMAL_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', '0000ff00-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb', '0000ae30-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', '0000af30-0000-1000-8000-00805f9b34fb'
];

// The chooser lists only devices that look like thermal printers: a known name start, or one of the usual printer services.
// Chrome cannot ask for "printers" in general, so a printer with an unusual name may be missing: Shift-click PAPER COPY lists everything.
const THERMAL_NAME_PREFIXES = [
  'MXW', 'MTP', 'PT-', 'RPP', 'MHT', 'MPT', 'POS', 'XP-', 'ZJ', 'BT', 'GOOJPRT', 'Printer', 'PRINTER', 'printer', 'Thermal', 'THERMAL',
  'BlueTooth Printer', 'Bluetooth Printer', 'T02', 'M02', 'M110', 'M220', 'M221', 'GB0', 'GT0', 'MX0', 'YHK', 'SP-', 'HM-', 'TP-',
  'RG-', 'NT-', 'LP', 'Xprinter', 'XPrinter', 'KPrinter', 'Kassa', 'TM-', 'Star', 'EM-', 'iPOS', 'SUNMI', 'Netum', 'NETUM', 'Hprt', 'HPRT', 'Epson'
];

const THERMAL_NAME_KEY = 'desk_docket_printer_v1';

let thermalDevice = null;

let thermalChar = null;

function thermalRequestOptions(showAll) {
  if (showAll) return { acceptAllDevices: true, optionalServices: THERMAL_SERVICES };
  let saved = '';
  try { saved = localStorage.getItem(THERMAL_NAME_KEY) || ''; } catch (e) {}
  const filters = saved ? [{ name: saved }] : [
    ...THERMAL_NAME_PREFIXES.map(namePrefix => ({ namePrefix })),
    ...THERMAL_SERVICES.map(service => ({ services: [service] }))
  ];
  return { filters, optionalServices: THERMAL_SERVICES };
}

function setPrinterStatus(text) {
  const el = document.getElementById('printer-status-text');
  if (el) el.textContent = text;
}

// Draw the slip, shrink it to the paper width and turn it into ESC/POS: reset, raster bands (GS v 0), feed.
function slipToEscPos(slip) {
  const src = drawSlipCanvas(slip);
  const w = THERMAL_DOTS, h = Math.max(1, Math.round(src.height * w / src.width));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const rowBytes = w / 8, BAND = 128, out = [0x1B, 0x40];
  for (let y0 = 0; y0 < h; y0 += BAND) {
    const rows = Math.min(BAND, h - y0);
    out.push(0x1D, 0x76, 0x30, 0x00, rowBytes & 255, rowBytes >> 8, rows & 255, rows >> 8);
    for (let y = y0; y < y0 + rows; y++) {
      for (let bx = 0; bx < rowBytes; bx++) {
        let b = 0;
        for (let bit = 0; bit < 8; bit++) {
          const i = (y * w + bx * 8 + bit) * 4;
          const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          if (lum < THERMAL_THRESHOLD) b |= 0x80 >> bit;
        }
        out.push(b);
      }
    }
  }
  out.push(0x1B, 0x64, 0x04); // feed 4 lines so the slip clears the tear bar
  return { bytes: new Uint8Array(out), width: w, height: h };
}

// MXW family (MXW-W5 and friends) does not speak ESC/POS. Protocol and settings are the ones tuned for this printer in
// the thermally-yours project: command packets on AE01 (22 21 <cmd> 00 <len lo> <len hi> <payload> <crc8> FF), replies on
// AE02, raw image rows on AE03, dithered, one bit per dot with the leftmost dot in bit 0.
const MXW = { service: '0000ae30-0000-1000-8000-00805f9b34fb', cmd: '0000ae01-0000-1000-8000-00805f9b34fb',
              notify: '0000ae02-0000-1000-8000-00805f9b34fb', data: '0000ae03-0000-1000-8000-00805f9b34fb',
              intensity: 150, feedRows: 60, minRows: 90, chunk: 180, pauseMs: 10 };

const sleep = ms => new Promise(r => setTimeout(r, ms));

let mxw = null; // { cmd, data, waiters } once an MXW printer is connected

function crc8(data) {
  let crc = 0;
  for (const b of data) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
  }
  return crc;
}

const mxwPacket = (cmd, payload) => {
  const p = Uint8Array.from(payload);
  return Uint8Array.from([0x22, 0x21, cmd, 0x00, p.length & 0xff, p.length >> 8, ...p, crc8(p), 0xff]);
};

// Scale to the paper width and cut to black and white (a slip is text and a barcode, so no dithering, which would wash out
// small type). One bit per dot, leftmost dot in bit 0, as this printer wants.
function mxwRows(src) {
  const W = THERMAL_DOTS, rowBytes = W / 8, h = Math.max(1, Math.round(src.height * W / src.width));
  const c = document.createElement('canvas');
  c.width = W; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, W, h);
  const d = ctx.getImageData(0, 0, W, h).data;
  const rows = new Uint8Array(h * rowBytes);
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < THERMAL_THRESHOLD) rows[y * rowBytes + (x >> 3)] |= 1 << (x & 7);
  }
  return { rows, height: h, rowBytes };
}

function mxwWaitFor(cmd, ms) {
  return new Promise(resolve => {
    const w = { cmd, resolve };
    mxw.waiters.push(w);
    setTimeout(() => { mxw.waiters = mxw.waiters.filter(x => x !== w); resolve(null); }, ms);
  });
}

async function mxwPrint(canvas) {
  const { rows, height, rowBytes } = mxwRows(canvas);
  const total = Math.max(MXW.minRows, height + MXW.feedRows);
  const stream = new Uint8Array(total * rowBytes);
  stream.set(rows);
  const send = (cmd, payload) => mxw.cmd.writeValueWithoutResponse(mxwPacket(cmd, payload));
  await send(0xa2, [MXW.intensity]);
  await sleep(50);
  await send(0xa1, [0x00]);
  await mxwWaitFor(0xa1, 2000);
  await send(0xa9, [total & 0xff, total >> 8, 0x30, 0x00]);
  const reply = await mxwWaitFor(0xa9, 3000);
  if (reply && reply[6] === 0x01) throw new Error('Printer refused the job. Check paper and lid.');
  for (let off = 0, n = 0; off < stream.length; off += MXW.chunk, n++) {
    await mxw.data.writeValueWithoutResponse(stream.subarray(off, off + MXW.chunk));
    await sleep(MXW.pauseMs);
    if (n % 40 === 0) setPrinterStatus('SENDING ' + Math.round((off / stream.length) * 100) + '%');
  }
  await send(0xad, [0x00]);
  setPrinterStatus('PRINTING');
  await mxwWaitFor(0xaa, 60000);
}

async function thermalConnect(forcePick, showAll) {
  if (!forcePick && thermalDevice && (thermalChar || mxw) && thermalDevice.gatt.connected) return;
  if (forcePick || !thermalDevice) {
    thermalDevice = await navigator.bluetooth.requestDevice(thermalRequestOptions(showAll));
    thermalDevice.addEventListener('gattserverdisconnected', () => { thermalChar = null; mxw = null; });
    try { if (thermalDevice.name) localStorage.setItem(THERMAL_NAME_KEY, thermalDevice.name); } catch (e) {}
  }
  const server = thermalDevice.gatt.connected ? thermalDevice.gatt : await thermalDevice.gatt.connect();
  thermalChar = null; mxw = null;
  const services = await server.getPrimaryServices();
  const family = services.find(sv => sv.uuid === MXW.service);
  if (family) {
    const state = { waiters: [] };
    state.cmd = await family.getCharacteristic(MXW.cmd);
    state.data = await family.getCharacteristic(MXW.data);
    const notify = await family.getCharacteristic(MXW.notify);
    await notify.startNotifications();
    notify.addEventListener('characteristicvaluechanged', e => {
      const v = new Uint8Array(e.target.value.buffer), cmd = v[2];
      state.waiters = state.waiters.filter(w => (w.cmd === cmd ? (w.resolve(v), false) : true));
    });
    mxw = state;
    return;
  }
  for (const svc of services) {
    for (const ch of await svc.getCharacteristics()) {
      if (ch.properties.write || ch.properties.writeWithoutResponse) { thermalChar = ch; break; }
    }
    if (thermalChar) break;
  }
  if (!thermalChar) throw new Error('no writable characteristic');
}

async function thermalSend(ch, bytes) {
  const CHUNK = 100; // under the usual BLE limit; acknowledged writes also keep the printer from being overrun
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const part = bytes.slice(i, i + CHUNK);
    if (ch.properties.write && ch.writeValueWithResponse) await ch.writeValueWithResponse(part);
    else if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) { await ch.writeValueWithoutResponse(part); await new Promise(r => setTimeout(r, 15)); }
    else await ch.writeValue(part);
  }
}

async function printOnPaper(ev) {
  const showAll = !!(ev && ev.shiftKey);
  if (!currentReceiptData) return showToast('PRINT A RECEIPT FIRST');
  if (!navigator.bluetooth) {
    showToast('NO BLUETOOTH HERE - USING BROWSER PRINT');
    return window.print();
  }
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    setPrinterStatus('CONNECTING');
    try { await thermalConnect(false, showAll); }
    catch (e) { if (e && e.name === 'NotFoundError') throw e; await thermalConnect(true, showAll); } // stale connection: choose the printer again
    if (mxw) {
      await mxwPrint(drawSlipCanvas(currentReceiptData));
    } else {
      setPrinterStatus('PRINTING');
      await thermalSend(thermalChar, slipToEscPos(currentReceiptData).bytes); // generic ESC/POS printers
    }
    showToast('PRINTED');
  } catch (e) {
    if (e && e.name === 'NotFoundError') showToast('NO PRINTER CHOSEN - SHIFT-CLICK PAPER COPY TO LIST ALL DEVICES'); // closed the chooser, or none matched
    else { thermalChar = null; mxw = null; showToast(e && /refused/.test(e.message) ? 'PRINTER REFUSED - CHECK PAPER AND LID' : 'PRINT FAILED - CHECK THE PRINTER IS ON'); }
  } finally {
    setPrinterStatus('READY');
  }
}
