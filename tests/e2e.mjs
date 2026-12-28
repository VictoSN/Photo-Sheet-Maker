// Headless end-to-end test (Playwright + system Edge/Chrome, no browser download).
// Serves the production Vite build via `vite preview` on 127.0.0.1:4173.
// Run:  npm run test:e2e     (builds first if dist/ is missing)
import { chromium } from 'playwright-core';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const url = 'http://127.0.0.1:4173/';

if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
  console.log('dist/ missing - running npm run build first…');
  execSync('npm run build', { cwd: root, stdio: 'inherit' });
}
const server = spawn('npm run preview -- --port 4173 --host 127.0.0.1', {
  cwd: root, shell: true, stdio: 'ignore',
});
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(url); if (r.ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('vite preview did not start on ' + url);
}
await waitForServer();
const downloadsDir = path.join(root, 'tests', '_downloads');
fs.mkdirSync(downloadsDir, { recursive: true });

// tiny valid PNG (2x2) for the file-picker upload test
const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR4nGP8//8/AwAI/AL+J9JxrgAAAABJRU5ErkJggg==';
const tinyPngPath = path.join(downloadsDir, 'tiny.png');
fs.writeFileSync(tinyPngPath, Buffer.from(tinyPngB64, 'base64'));

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const executablePath = fs.existsSync(edgePath) ? edgePath : (fs.existsSync(chromePath) ? chromePath : undefined);

let passed = 0;
function ok(name, cond, extra = '') {
  if (!cond) throw new Error(`FAIL: ${name} ${extra}`);
  passed++; console.log('ok -', name);
}
async function openDownloadMenu(p) {
  if (!(await p.locator('#pdfBtn').isVisible().catch(() => false))) {
    await p.click('#downloadBtn');
    await p.waitForSelector('#pdfBtn');
  }
}

const browser = await chromium.launch({
  executablePath, headless: true,
  args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));

try {
  await page.goto(url);
  await page.waitForSelector('.size-row');
  ok('title', (await page.title()).includes('Photo Sheet Maker'));
  ok('tab title has no em dash', !(await page.title()).includes('—'));
  ok('4 default size rows', (await page.locator('.size-row').count()) === 4);
  ok('default tiles 3x4x4 + 4x6x4 = 8', (await page.locator('.tile').count()) === 8);
  ok('page priced in mm (A4)', (await page.locator('#page').evaluate(e => e.style.width)) === '210mm');

  // sample photo -> tiles become images
  await page.click('#sampleBtn');
  await page.waitForSelector('#photoInfo:not(:empty)');
  await page.waitForSelector('.tile img');
  ok('sample photo loads into tiles', (await page.locator('.tile img').count()) === 8);
  // Phase 80: sample is a close-up bust on transparency, so the chosen
  // background colour shows around him. Corner alpha 0, head centre opaque.
  ok('sample photo has a transparent background', await page.evaluate(() => {
    const img = document.getElementById('cropImg');
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const corner = x.getImageData(5, 5, 1, 1).data;
    const head = x.getImageData(600, 500, 1, 1).data;
    const shoulder = x.getImageData(600, 1400, 1, 1).data;
    return corner[3] === 0 && head[3] === 255 && shoulder[3] === 255;
  }));
  ok('sample photo is a PNG', (await page.locator('#photoInfo').innerText()).includes('sample-photo.png'));

  // drag & drop via dispatched drop event with a real File
  const dropOk = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40;
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], 'dropped.png', { type: 'image/png' });
    const dt = new DataTransfer(); dt.items.add(file);
    const dz = document.getElementById('dropZone');
    dz.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    return true;
  });
  await page.waitForTimeout(400);
  ok('drag & drop handler runs', dropOk && (await page.locator('#photoInfo').innerText()).includes('dropped.png'));

  // file picker upload
  await page.setInputFiles('#photoInput', tinyPngPath);
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('tiny.png'));
  ok('file picker upload loads', true);

  // Phase 36: Take Photo opens the in-app camera and captures a frame
  await page.click('#cameraBtn');
  await page.waitForSelector('#cameraCaptureBtn', { state: 'visible', timeout: 10000 });
  await page.waitForFunction(() => {
    const v = document.querySelector('.camera-video');
    return v && v.videoWidth > 0;
  }, null, { timeout: 10000 });
  ok('in-app camera opens with a live video feed', true);
  await page.click('#cameraSwitchBtn');
  await page.waitForFunction(() => {
    const v = document.querySelector('.camera-video');
    const track = v?.srcObject?.getVideoTracks?.()[0];
    return v && v.videoWidth > 0 && track && track.readyState === 'live';
  }, null, { timeout: 10000 });
  ok('camera switch restarts the feed on the other camera', true);
  ok('flash button hidden when the camera has no torch', await page.evaluate(() => {
    const b = document.getElementById('cameraFlashBtn');
    return b === null || b.disabled;
  }));
  await page.click('#cameraCaptureBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('camera-photo.jpg'), null, { timeout: 10000 });
  ok('camera capture loads the captured photo', !(await page.locator('.camera-modal').count()));

  // re-load sample for crop/export steps (nicer pixels)
  await page.click('#sampleBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('.png'));

  // paper change to F4
  await page.selectOption('#paperSelect', 'F4');
  ok('F4 page size 215mm', (await page.locator('#page').evaluate(e => e.style.width)) === '215mm');
  ok('print @page follows F4 in px', (await page.evaluate(() => document.getElementById('dynPageStyle').textContent)).includes(`${((215 * 96) / 25.4).toFixed(2)}px ${((330 * 96) / 25.4).toFixed(2)}px`));

  // custom paper + overflow warning
  await page.selectOption('#paperSelect', 'Custom');
  await page.fill('#customW', '100'); await page.dispatchEvent('#customW', 'change');
  await page.fill('#customH', '150'); await page.dispatchEvent('#customH', 'change');
  await page.fill('#marginInput', '5'); await page.dispatchEvent('#marginInput', 'change');
  await page.fill('#gapInput', '0'); await page.dispatchEvent('#gapInput', 'change');
  await page.waitForTimeout(150);
  ok('custom page 100mm', (await page.locator('#page').evaluate(e => e.style.width)) === '100mm');
  ok('overflow warning visible on small custom paper', await page.locator('#warningBar').isVisible());

  // back to A4, apply School preset (Phase 79 removed the Mini preset)
  await page.selectOption('#paperSelect', 'A4');
  await page.fill('#marginInput', '10'); await page.dispatchEvent('#marginInput', 'change');
  await page.fill('#gapInput', '2'); await page.dispatchEvent('#gapInput', 'change');
  await page.getByRole('button', { name: 'School' }).click();
  await page.waitForTimeout(100);
  ok('School preset -> 6 tiles', (await page.locator('.tile').count()) === 6);
  ok('School preset counters (3x4=6)', await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.size-row')];
    const r = rows.find(x => x.querySelector('.size-label').textContent === '3×4');
    return r && r.querySelector('.count-input').value === '6';
  }));
  // Phase 79: Mini and 4R preset buttons and the 2x1 size button are gone
  ok('Mini and 4R preset buttons removed', await page.evaluate(() => {
    const texts = [...document.querySelectorAll('#builtinPresets button')].map(b => b.textContent.trim());
    return !texts.some(t => t.includes('Mini')) && !texts.some(t => t === '4R');
  }));
  ok('2x1 preset size button removed', (await page.locator('.preset-size-btn[data-w-cm="2"][data-h-cm="1"]').count()) === 0);

  // apply Passport preset
  await page.getByRole('button', { name: 'Passport' }).click();
  await page.waitForTimeout(100);
  ok('Passport preset -> 8 tiles', (await page.locator('.tile').count()) === 8);

  // counter edit via number input on 3x4 row (React controlled input:
  // set through the prototype setter so React's value tracker sees it)
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.size-row')];
    const r = rows.find(x => x.querySelector('.size-label').textContent === '3×4');
    const inp = r.querySelector('.count-input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(inp, '2');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(100);
  ok('counter edit 3x4=2 -> 6 tiles', (await page.locator('.tile').count()) === 6);

  // save + apply + delete a user preset
  await page.fill('#presetNameInput', 'Uji Preset');
  await page.click('#savePresetBtn');
  await page.waitForSelector('.preset-item');
  ok('user preset saved', (await page.locator('.preset-item').innerText()).includes('Uji Preset'));
  await page.getByRole('button', { name: 'Apply' }).first().click();
  await page.waitForTimeout(100);
  ok('user preset applied (6 tiles)', (await page.locator('.tile').count()) === 6);

  // Phase 73: preset buttons below the preset, Save between Apply and Delete, confirmation dialog
  const presetLayout = await page.evaluate(() => {
    const item = document.querySelector('.preset-item');
    const name = item.querySelector('.preset-name').getBoundingClientRect();
    const btns = [...item.querySelectorAll('.preset-actions .btn')];
    const rects = btns.map((b) => b.getBoundingClientRect());
    return {
      nameBottom: name.bottom,
      firstBtnTop: rects[0].top,
      sameRow: rects.every((r) => Math.abs(r.top - rects[0].top) < 2),
      labels: btns.map((b) => b.textContent.trim()),
    };
  });
  ok('preset buttons sit below the preset name in one row', presetLayout.firstBtnTop >= presetLayout.nameBottom - 2 && presetLayout.sameRow, JSON.stringify(presetLayout));
  ok('preset buttons are Apply Save Delete', presetLayout.labels.join('/') === 'Apply/Save/Delete', presetLayout.labels.join('/'));

  // change the 3x4 counter to 3, then try to save it over the preset but cancel
  const setCount34 = async (v) => {
    await page.evaluate((val) => {
      const rows = [...document.querySelectorAll('.size-row')];
      const r = rows.find((x) => x.querySelector('.size-label').textContent === '3×4');
      const inp = r.querySelector('.count-input');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, val);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }, v);
    await page.waitForTimeout(100);
  };
  await setCount34('3');
  ok('counter change to 3 gives 7 tiles', (await page.locator('.tile').count()) === 7);
  await page.locator('.preset-item .preset-save-btn').first().click();
  await page.waitForSelector('#confirmDialog');
  ok('save preset asks in a confirmation dialog', (await page.locator('#confirmDialog').innerText()).includes('Save the current photo sizes over preset'));
  await page.click('#confirmCancelBtn');
  await page.waitForTimeout(100);
  ok('cancelling save closes the dialog', (await page.locator('#confirmDialog').count()) === 0);
  await page.locator('.preset-item .preset-apply-btn').first().click();
  await page.waitForTimeout(100);
  ok('cancelled save did not overwrite the preset (6 tiles)', (await page.locator('.tile').count()) === 6);

  // change again and confirm the save this time
  await setCount34('3');
  await page.locator('.preset-item .preset-save-btn').first().click();
  await page.waitForSelector('#confirmDialog');
  await page.click('#confirmActionBtn');
  await page.waitForTimeout(100);
  ok('confirmed save closes the dialog and notices', (await page.locator('#confirmDialog').count()) === 0
    && (await page.locator('#photoInfo').innerText()).includes('updated'));
  await page.locator('.preset-item .preset-apply-btn').first().click();
  await page.waitForTimeout(100);
  ok('confirmed save overwrote the preset (7 tiles)', (await page.locator('.tile').count()) === 7);

  // Phase 72: export user presets as JSON, then import them back
  ok('export presets button enabled with a saved preset', !(await page.locator('#exportPresetsBtn').isDisabled()));
  const presetDownloadPromise = page.waitForEvent('download');
  await page.click('#exportPresetsBtn');
  const presetDownload = await presetDownloadPromise;
  ok('preset export downloads photo-sheet-presets.json', presetDownload.suggestedFilename() === 'photo-sheet-presets.json');
  const exportedPresets = JSON.parse(fs.readFileSync(await presetDownload.path(), 'utf8'));
  ok('exported JSON holds the saved preset', Array.isArray(exportedPresets.presets)
    && exportedPresets.presets.length === 1
    && exportedPresets.presets[0].name === 'Uji Preset'
    && exportedPresets.presets[0].sizes.length === 4
    && exportedPresets.presets[0].sizes.some((s) => s.wCm === 3 && s.hCm === 4 && s.count === 3));

  // delete also asks first, and cancel leaves the preset in place
  await page.locator('.preset-item .preset-delete-btn').first().click();
  await page.waitForSelector('#confirmDialog');
  ok('delete preset asks in a confirmation dialog', (await page.locator('#confirmDialog').innerText()).includes('Delete preset'));
  await page.click('#confirmCancelBtn');
  await page.waitForTimeout(100);
  ok('cancelling delete keeps the preset', (await page.locator('.preset-item').count()) === 1
    && (await page.locator('#confirmDialog').count()) === 0);
  await page.locator('.preset-item .preset-delete-btn').first().click();
  await page.waitForSelector('#confirmDialog');
  await page.click('#confirmActionBtn');
  await page.waitForTimeout(100);
  ok('user preset deleted after confirming', (await page.locator('.preset-item').count()) === 0);
  await setCount34('2');
  ok('counter restored to 2 for the later steps (6 tiles)', (await page.locator('.tile').count()) === 6);
  ok('export presets button disabled with no saved presets', await page.locator('#exportPresetsBtn').isDisabled());

  // invalid preset JSON shows a notice and imports nothing
  const badPresetsPath = path.join(downloadsDir, 'bad-presets.json');
  fs.writeFileSync(badPresetsPath, '{"hello": "world"}');
  await page.setInputFiles('#presetImportInput', badPresetsPath);
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('not a valid preset JSON'));
  ok('invalid preset JSON shows a notice', (await page.locator('.preset-item').count()) === 0);

  // valid preset JSON imports, and importing it again overwrites by name
  const importPresetsPath = path.join(downloadsDir, 'import-presets.json');
  fs.writeFileSync(importPresetsPath, JSON.stringify({ presets: [
    { name: 'Imported One', sizes: [{ wCm: 3, hCm: 4, count: 2 }] },
    { name: 'Uji Preset', sizes: [{ wCm: 4, hCm: 6, count: 3 }] },
  ] }));
  await page.setInputFiles('#presetImportInput', importPresetsPath);
  await page.waitForFunction(() => document.querySelectorAll('.preset-item').length === 2);
  ok('preset JSON imported (2 presets)', (await page.locator('#presetsCard').innerText()).includes('Imported One'));
  await page.setInputFiles('#presetImportInput', importPresetsPath);
  await page.waitForTimeout(500);
  ok('re-import overwrites same names instead of duplicating', (await page.locator('.preset-item').count()) === 2
    && (await page.locator('#photoInfo').innerText()).includes('2 preset(s) imported'));

  // add + remove custom size
  await page.click('#addSizeBtn');
  ok('custom size added (-> 5 rows)', (await page.locator('.size-row').count()) === 5);
  await page.locator('.size-row').last().locator('.remove-size').click();
  ok('custom size removed (-> 4 rows)', (await page.locator('.size-row').count()) === 4);

  // crop zoom slider (React controlled range input)
  await page.evaluate(() => {
    const z = document.getElementById('cropZoom');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(z, '2');
    z.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(200);
  ok('tiles still render after crop zoom', (await page.locator('.tile img').count()) === 6);
  const ctrlRows = await page.evaluate(() => {
    const slider = document.getElementById('cropZoom').getBoundingClientRect();
    const reset = document.getElementById('cropResetBtn').getBoundingClientRect();
    return { sliderBottom: slider.bottom, resetTop: reset.top };
  });
  ok('desktop crop buttons sit below the zoom slider', ctrlRows.resetTop >= ctrlRows.sliderBottom - 2, JSON.stringify(ctrlRows));
  await page.click('#cropResetBtn');

  // Phase 34: rotate and edge crop are global across all photo sizes
  const tileSrcsBefore = await page.evaluate(() => [...document.querySelectorAll('.tile img')].map((i) => i.getAttribute('src')));
  await page.click('#cropRotateBtn');
  await page.waitForTimeout(300);
  const tileSrcsRotated = await page.evaluate(() => [...document.querySelectorAll('.tile img')].map((i) => i.getAttribute('src')));
  ok('rotate changes every tile, not just one size', tileSrcsRotated.length > 1 && tileSrcsRotated.every((s, i) => s !== tileSrcsBefore[i]));
  await page.click('#cropRotateBtn'); await page.click('#cropRotateBtn'); await page.click('#cropRotateBtn');
  await page.waitForTimeout(300);
  await page.waitForTimeout(250);
  const edgeBox = await page.locator('.handle-left').boundingBox();
  const srcBeforeEdge = await page.evaluate(() => document.querySelector('.tile img').getAttribute('src'));
  await page.evaluate(({ x, y }) => {
    const el = document.querySelector('.handle-left');
    const ev = (type, cx) => new PointerEvent(type, {
      pointerId: 77, pointerType: 'touch', clientX: cx, clientY: y,
      bubbles: true, cancelable: true, isPrimary: true,
    });
    el.dispatchEvent(ev('pointerdown', x + 4));
    el.dispatchEvent(ev('pointermove', x + 44));
    el.dispatchEvent(ev('pointerup', x + 44));
  }, { x: edgeBox.x, y: edgeBox.y + edgeBox.height / 2 });
  await page.waitForTimeout(350);
  const srcAfterEdge = await page.evaluate(() => document.querySelector('.tile img').getAttribute('src'));
  ok('dragging left edge crops the photo for all sizes', srcAfterEdge !== srcBeforeEdge);
  const srcBeforeBoxDrag = await page.evaluate(() => document.querySelector('.tile img').getAttribute('src'));
  await page.evaluate(() => {
    const box = document.querySelector('.crop-box');
    const r = box.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const ev = (type, x, y) => new PointerEvent(type, {
      pointerId: 78, pointerType: 'touch', clientX: x, clientY: y,
      bubbles: true, cancelable: true, isPrimary: true,
    });
    box.dispatchEvent(ev('pointerdown', cx, cy));
    box.dispatchEvent(ev('pointermove', cx + 30, cy + 15));
    box.dispatchEvent(ev('pointerup', cx + 30, cy + 15));
  });
  await page.waitForTimeout(350);
  const srcAfterBoxDrag = await page.evaluate(() => document.querySelector('.tile img').getAttribute('src'));
  ok('dragging inside the crop box moves the cropped area', srcAfterBoxDrag !== srcBeforeBoxDrag);
  const tripod = await page.evaluate(() => {
    const vp = document.getElementById('cropViewport').getBoundingClientRect();
    return {
      aspect: vp.width / vp.height,
      handleZ: parseInt(getComputedStyle(document.querySelector('.crop-handle')).zIndex, 10),
      headZ: parseInt(getComputedStyle(document.querySelector('.sheet-head')).zIndex, 10),
    };
  });
  ok('crop editor frame stays fixed 4:3 while cropping', tripod.aspect > 1.28 && tripod.aspect < 1.39, JSON.stringify(tripod));

  // Phase 42: crop ratio modes 3:4, 4:3, and freeform per selected size
  const boxAspect = async () => page.evaluate(() => {
    const r = document.querySelector('.crop-box').getBoundingClientRect();
    return r.width / r.height;
  });
  ok('crop ratio is the only selector, no size buttons, Native and Free on top', await page.evaluate(() => {
    const sel = document.getElementById('cropRatioSelect');
    const labels = sel ? [...sel.options].map((o) => o.textContent.trim()) : [];
    return !!sel && !sel.disabled &&
      document.querySelectorAll('#cropCard .chip').length === 0 &&
      JSON.stringify(labels) === JSON.stringify(['Native', 'Free', '3:4', '4:3', '2:3', '3:5']);
  }));
  ok('native is the default crop ratio', (await page.evaluate(() => document.getElementById('cropRatioSelect').value)) === 'native');
  await page.selectOption('#cropRatioSelect', '43');
  await page.waitForTimeout(300);
  const aspect43 = await boxAspect();
  ok('crop ratio 4:3 makes a landscape box', aspect43 > 1.27 && aspect43 < 1.4 &&
    (await page.evaluate(() => document.getElementById('cropRatioSelect').value)) === '43', String(aspect43));
  // Phase 46: a mismatched crop ratio cover-fills portrait tiles with a
  // centred zoom instead of leaving letterbox gaps.
  const coverRows = await page.evaluate(async () => {
    const img = document.querySelector('.tile img');
    const c = document.createElement('canvas');
    c.width = 60; c.height = 80;
    c.getContext('2d').drawImage(img, 0, 0, 60, 80);
    const d = c.getContext('2d').getImageData(0, 0, 60, 80).data;
    const rowCount = (y) => [5, 15, 25, 35, 45, 55].filter((x) => {
      const i = (y * 60 + x) * 4;
      return d[i] < 240 || d[i + 1] < 240 || d[i + 2] < 240;
    }).length;
    return { top: rowCount(2), bottom: rowCount(77) };
  });
  ok('mismatched ratio cover-fills tiles with no gaps', coverRows.top >= 4 && coverRows.bottom >= 4, JSON.stringify(coverRows));
  await page.selectOption('#cropRatioSelect', '34');
  await page.waitForTimeout(300);
  const aspect34 = await boxAspect();
  ok('crop ratio 3:4 makes a portrait box', aspect34 > 0.7 && aspect34 < 0.8 &&
    (await page.evaluate(() => document.getElementById('cropRatioSelect').value)) === '34', String(aspect34));
  await page.selectOption('#cropRatioSelect', 'free');
  await page.waitForTimeout(300);
  ok('crop ratio free is selectable', (await page.evaluate(() => document.getElementById('cropRatioSelect').value)) === 'free');
  const freeRatioText = async () => page.evaluate(() => document.getElementById('cropRatioValue')?.textContent.trim() ?? '');
  const freeRatioBefore = await freeRatioText();
  ok('free ratio readout shows a width to height fraction', /^\d+:\d+$/.test(freeRatioBefore), freeRatioBefore);
  const freeBefore = await page.evaluate(() => {
    const r = document.querySelector('.crop-box').getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  const topHandle = await page.locator('.handle-top').boundingBox();
  await page.evaluate(({ x, y }) => {
    const el = document.querySelector('.handle-top');
    const ev = (type, cx, cy) => new PointerEvent(type, {
      pointerId: 79, pointerType: 'touch', clientX: cx, clientY: cy,
      bubbles: true, cancelable: true, isPrimary: true,
    });
    el.dispatchEvent(ev('pointerdown', x, y));
    el.dispatchEvent(ev('pointermove', x, y - 28));
    el.dispatchEvent(ev('pointerup', x, y - 28));
  }, { x: topHandle.x + topHandle.width / 2, y: topHandle.y + topHandle.height / 2 });
  await page.waitForTimeout(350);
  const freeAfterTop = await page.evaluate(() => {
    const r = document.querySelector('.crop-box').getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  ok('freeform top handle changes height only', freeAfterTop.h > freeBefore.h + 10 && Math.abs(freeAfterTop.w - freeBefore.w) <= 3, JSON.stringify({ freeBefore, freeAfterTop }));
  const leftHandle = await page.locator('.handle-left').boundingBox();
  await page.evaluate(({ x, y }) => {
    const el = document.querySelector('.handle-left');
    const ev = (type, cx, cy) => new PointerEvent(type, {
      pointerId: 80, pointerType: 'touch', clientX: cx, clientY: cy,
      bubbles: true, cancelable: true, isPrimary: true,
    });
    el.dispatchEvent(ev('pointerdown', x, y));
    el.dispatchEvent(ev('pointermove', x + 36, y));
    el.dispatchEvent(ev('pointerup', x + 36, y));
  }, { x: leftHandle.x + leftHandle.width / 2, y: leftHandle.y + leftHandle.height / 2 });
  await page.waitForTimeout(350);
  const freeAfterLeft = await page.evaluate(() => {
    const r = document.querySelector('.crop-box').getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  ok('freeform left handle changes width only', freeAfterLeft.w < freeAfterTop.w - 10 && Math.abs(freeAfterLeft.h - freeAfterTop.h) <= 3, JSON.stringify({ freeAfterTop, freeAfterLeft }));
  const freeRatioAfter = await freeRatioText();
  ok('free ratio readout updates while dragging', /^\d+:\d+$/.test(freeRatioAfter) && freeRatioAfter !== freeRatioBefore, `${freeRatioBefore} -> ${freeRatioAfter}`);
  await page.selectOption('#cropRatioSelect', { label: '2:3' });
  await page.waitForTimeout(300);
  const aspect23 = await boxAspect();
  ok('crop ratio size option 2:3 locks the box', aspect23 > 0.62 && aspect23 < 0.72, String(aspect23));
  await page.selectOption('#cropRatioSelect', 'native');
  await page.waitForTimeout(300);
  const aspectNative = await boxAspect();
  ok('crop ratio native locks back to the photo aspect', aspectNative > 0.7 && aspectNative < 0.8 &&
    (await page.evaluate(() => document.getElementById('cropRatioSelect').value)) === 'native', String(aspectNative));
  await page.selectOption('#cropRatioSelect', '43');
  await page.waitForTimeout(300);
  await page.click('#cropResetBtn');
  await page.waitForTimeout(300);
  const aspectAfterReset = await boxAspect();
  ok('reset keeps the chosen crop ratio', (await page.evaluate(() => document.getElementById('cropRatioSelect').value)) === '43' &&
    aspectAfterReset > 1.27 && aspectAfterReset < 1.4, String(aspectAfterReset));
  const masksInsidePhoto = await page.evaluate(() => {
    const img = document.getElementById('cropImg').getBoundingClientRect();
    return [...document.querySelectorAll('.crop-mask')].every((m) => {
      const r = m.getBoundingClientRect();
      return r.left >= img.left - 1 && r.top >= img.top - 1 && r.right <= img.right + 1 && r.bottom <= img.bottom + 1;
    });
  });
  ok('crop masks dim only the photo, never the frame margins', masksInsidePhoto);

  // Phase 47: a size added after cropping inherits the current crop
  await page.selectOption('#cropRatioSelect', '34');
  await page.waitForTimeout(300);
  await page.locator('.preset-size-btn[data-w-cm="4"][data-h-cm="3"]').click();
  await page.waitForTimeout(450);
  const seededRatio = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('photoSheetMaker.v1'));
    const sz = st.sizes.find((x) => x.wCm === 4 && x.hCm === 3);
    return sz ? st.crop.boxes[sz.id]?.ratio : null;
  });
  ok('size added after cropping inherits the crop ratio', seededRatio === '34', String(seededRatio));
  await page.evaluate(() => {
    const r = [...document.querySelectorAll('.size-row')].find(
      (x) => x.querySelector('.size-label').textContent === '4×3',
    );
    r.querySelector('.remove-size').click();
  });
  await page.selectOption('#cropRatioSelect', 'native');
  await page.waitForTimeout(250);

  // Phase 49: cropping works with no photo sizes at all
  await page.waitForTimeout(500);
  const savedSettings = await page.evaluate(() => localStorage.getItem('photoSheetMaker.v1'));
  while ((await page.locator('.size-row').count()) > 0) {
    await page.locator('.size-row .remove-size').first().click();
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
  ok('crop still available with no sizes', await page.evaluate(() =>
    !!document.querySelector('.crop-box') && !document.getElementById('cropRatioSelect').disabled));
  await page.locator('#cropCard').scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  const noSizeBefore = await page.evaluate(() => document.querySelector('.crop-box').getBoundingClientRect().width);
  const noSizeHandle = await page.locator('.handle-left').boundingBox();
  await page.mouse.move(noSizeHandle.x + noSizeHandle.width / 2, noSizeHandle.y + noSizeHandle.height / 2);
  await page.mouse.down();
  await page.mouse.move(noSizeHandle.x + noSizeHandle.width / 2 + 40, noSizeHandle.y + noSizeHandle.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  const noSizeAfter = await page.evaluate(() => document.querySelector('.crop-box').getBoundingClientRect().width);
  ok('crop drag works with no sizes', noSizeAfter < noSizeBefore - 10, `${noSizeBefore} -> ${noSizeAfter}`);
  await page.evaluate((s) => localStorage.setItem('photoSheetMaker.v1', s), savedSettings);
  await page.reload();
  await page.waitForSelector('.size-row');
  await page.click('#sampleBtn');
  await page.waitForSelector('.tile img');
  await page.waitForTimeout(400);

  // Phase 26: grayscale mode desaturates preview tiles (sampled pixels)
  // Phase 70: the color mode is one obvious switch toggle.
  await page.click('#colorModeToggleBtn');
  await page.waitForTimeout(300);
  const grayCheck = await page.evaluate(async () => {
    const img = document.querySelector('.tile img');
    const c = document.createElement('canvas');
    c.width = 40; c.height = 40;
    c.getContext('2d').drawImage(img, 0, 0, 40, 40);
    const d = c.getContext('2d').getImageData(8, 8, 24, 24).data;
    let maxDiff = 0;
    for (let i = 0; i < d.length; i += 4) {
      maxDiff = Math.max(maxDiff, Math.abs(d[i] - d[i + 1]), Math.abs(d[i + 1] - d[i + 2]));
    }
    return {
      maxDiff,
      filter: getComputedStyle(img).filter,
      pressed: document.getElementById('colorModeToggleBtn').getAttribute('aria-checked'),
      knobX: document.querySelector('.color-toggle-knob').getBoundingClientRect().left,
      trackX: document.querySelector('.color-toggle-track').getBoundingClientRect().left,
      cropFilter: getComputedStyle(document.getElementById('cropImg')).filter,
    };
  });
  ok('grayscale mode desaturates tile pixels', grayCheck.maxDiff <= 2 && grayCheck.filter.includes('grayscale') && grayCheck.pressed === 'true' && grayCheck.knobX > grayCheck.trackX + 12, JSON.stringify(grayCheck));
  // Phase 71: the crop preview shows the chosen colour mode too.
  ok('grayscale mode desaturates the crop preview', grayCheck.cropFilter.includes('grayscale'), JSON.stringify(grayCheck));
  await page.click('#colorModeToggleBtn');
  await page.waitForTimeout(200);
  ok('colour mode restores the colour crop preview', await page.evaluate(() => getComputedStyle(document.getElementById('cropImg')).filter === 'none'));

  // Phase 56: background colour fills transparent areas of the photo
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 200; c.height = 200;
    const x = c.getContext('2d');
    x.fillStyle = '#0000ff'; x.fillRect(75, 75, 50, 50); // rest stays transparent
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], 'transparent.png', { type: 'image/png' });
    const dt = new DataTransfer(); dt.items.add(file);
    document.getElementById('dropZone').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  });
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('transparent.png'));
  await page.waitForSelector('.tile img');
  await page.waitForTimeout(300);
  const cornerPixel = () => page.evaluate(async () => {
    const img = document.querySelector('.tile img');
    const c = document.createElement('canvas'); c.width = 40; c.height = 40;
    c.getContext('2d').drawImage(img, 0, 0, 40, 40);
    const d = c.getContext('2d').getImageData(2, 2, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2] };
  });
  const whiteCorner = await cornerPixel();
  ok('transparent photo starts on white', whiteCorner.r > 200 && whiteCorner.g > 200 && whiteCorner.b > 200, JSON.stringify(whiteCorner));
  await page.selectOption('#bgSelect', 'red');
  await page.waitForTimeout(300);
  const redCorner = await cornerPixel();
  ok('red background fills transparent photo areas', redCorner.r > 200 && redCorner.g < 80 && redCorner.b < 80, JSON.stringify(redCorner));
  const cropBg = await page.evaluate(() => {
    const bg = document.querySelector('.crop-photo-bg');
    const img = document.getElementById('cropImg');
    const win = document.querySelector('.crop-window');
    const br = bg?.getBoundingClientRect();
    const ir = img?.getBoundingClientRect();
    return {
      bgColor: bg ? getComputedStyle(bg).backgroundColor : null,
      rectMatchesImg: !!br && !!ir && Math.abs(br.left - ir.left) < 1 && Math.abs(br.top - ir.top) < 1 &&
        Math.abs(br.width - ir.width) < 1 && Math.abs(br.height - ir.height) < 1,
      winHasChecker: getComputedStyle(win).backgroundImage.includes('conic-gradient'),
      isPng: img?.src.startsWith('data:image/png') ?? false,
    };
  });
  ok('crop editor shows the chosen background only behind the photo', cropBg.bgColor === 'rgb(255, 0, 0)' && cropBg.rectMatchesImg && cropBg.winHasChecker && cropBg.isPng, JSON.stringify(cropBg));
  await page.locator('#whiteBgToggle').click();
  await page.waitForTimeout(200);
  const paperOff = await page.evaluate(() => ({
    photoBg: document.querySelector('.crop-photo-bg') ? getComputedStyle(document.querySelector('.crop-photo-bg')).backgroundColor : null,
    pageChecker: getComputedStyle(document.getElementById('page')).backgroundImage.includes('conic-gradient'),
  }));
  ok('white paper off keeps photo background and checks the sheet', paperOff.photoBg === 'rgb(255, 0, 0)' && paperOff.pageChecker, JSON.stringify(paperOff));
  await page.locator('#whiteBgToggle').click();
  await page.waitForTimeout(200);
  await page.selectOption('#bgSelect', 'custom');
  ok('custom background shows colour and hex inputs', await page.locator('#bgCustomColor').isVisible() && await page.locator('#bgHex').isVisible());
  await page.fill('#bgHex', '#00ff00');
  await page.waitForTimeout(300);
  const greenCorner = await cornerPixel();
  ok('custom hex background fills transparent photo areas', greenCorner.g > 200 && greenCorner.r < 80 && greenCorner.b < 80, JSON.stringify(greenCorner));
  ok('remove background link points to removebg.net', (await page.locator('a[href="https://removebg.net/"]').count()) === 1);
  // Phase 62: combined privacy note lives only in Other, remover relabelled with a one sentence warning
  ok('combined privacy note is in Other only', await page.evaluate(() =>
    document.querySelector('#otherCard').textContent.includes('never uploaded anywhere and settings are saved in this browser only.') &&
    !document.querySelector('#uploadCard').textContent.includes('never uploaded anywhere') &&
    !document.querySelector('.privacy-row')));
  // Phase 70: the local remover and its warning are gone. Only the
  // alternative remover link to removebg.net remains.
  ok('no local background remover button or warning', await page.evaluate(() =>
    !document.getElementById('removeSolidBgBtn') &&
    ![...document.querySelectorAll('#uploadCard .hint')].some(e => e.textContent.includes('local remover'))));
  await page.selectOption('#bgSelect', 'white');
  await page.click('#sampleBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('.png'));
  await page.waitForTimeout(200);

  // Phase 57: paste an image, export the edited photo, remove a solid bg
  ok('paste photo button present beside choose and take', await page.locator('#pastePhotoBtn').isVisible());
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40;
    const x = c.getContext('2d'); x.fillStyle = '#ff0000'; x.fillRect(0, 0, 40, 40);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], 'pasted.png', { type: 'image/png' });
    const ev = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'clipboardData', {
      value: { items: [{ type: 'image/png', getAsFile: () => file }] },
    });
    window.dispatchEvent(ev);
  });
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('pasted.png'));
  ok('paste event loads the clipboard image', true);
  // Phase 69: the paste panel and sink are deleted, so pasting is only
  // the direct clipboard read and the global Ctrl+V paste event.
  ok('no paste panel or sink in the page', await page.evaluate(() => !document.querySelector('.paste-panel') && !document.getElementById('pasteSink')));
  // Phase 66: the Paste photo button reads the clipboard directly in one
  // tap instead of focusing a field and opening the keyboard.
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40;
    const x = c.getContext('2d'); x.fillStyle = '#00aacc'; x.fillRect(0, 0, 40, 40);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg'));
    window.__origClipboard = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { read: async () => [{ types: ['image/jpeg'], getType: async () => blob }] },
    });
  });
  await page.click('#pastePhotoBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('pasted.jpg'));
  ok('Paste photo button reads a clipboard image directly', await page.evaluate(() => !document.querySelector('.paste-panel')));
  // Phase 69: an empty, text only, or refused read shows the no image
  // notice and opens nothing.
  for (const [label, items] of [['empty', []], ['html only', [{ types: ['text/html'] }]]]) {
    await page.evaluate((list) => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { read: async () => list } });
    }, items);
    await page.click('#pastePhotoBtn');
    await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('No image found on the clipboard.'));
    ok(`an ${label} clipboard read shows the no image notice without a panel`, await page.evaluate(() => !document.querySelector('.paste-panel')));
  }
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { read: async () => { throw new DOMException('denied', 'NotAllowedError'); } },
    });
  });
  await page.click('#pastePhotoBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('No image found on the clipboard.'));
  ok('a refused clipboard read shows the no image notice without a panel', await page.evaluate(() => !document.querySelector('.paste-panel')));
  {
    const touch = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    const phone = await touch.newPage();
    await phone.goto(url);
    await phone.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { read: async () => [] } });
    });
    await phone.locator('.mobile-nav-btn').nth(0).click();
    await phone.click('#pastePhotoBtn');
    await phone.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('No image found on the clipboard.'));
    ok('touch tap with no clipboard image opens no panel', await phone.evaluate(() => !document.querySelector('.paste-panel') && !document.getElementById('pasteSink')));
    await phone.screenshot({ path: path.join(downloadsDir, 'paste-mobile.png') });
    await touch.close();
  }
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: window.__origClipboard });
  });
  await page.click('#sampleBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('.png'));
  await page.waitForTimeout(250);
  const [photoDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.click('#exportPhotoBtn'),
  ]);
  const photoPath = path.join(downloadsDir, 'edited-photo.png');
  await photoDownload.saveAs(photoPath);
  const photoBuf = fs.readFileSync(photoPath);
  const photoW = photoBuf.readUInt32BE(16), photoH = photoBuf.readUInt32BE(20);
  ok('export photo button downloads the full sample as PNG', photoW === 1200 && photoH === 1600, `got ${photoW}x${photoH}`);
  await page.click('#viewPhotoBtn');
  await page.waitForSelector('.photo-viewer img');
  const viewerW = await page.evaluate(() => document.querySelector('.photo-viewer img').naturalWidth);
  ok('view button opens the edited photo large', viewerW === 1200, `got ${viewerW}`);
  await page.click('.viewer-close');
  await page.waitForTimeout(150);
  ok('viewer close button closes the overlay', (await page.locator('.photo-viewer').count()) === 0);
  await page.click('#sampleBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('.png'));
  await page.waitForTimeout(200);

  // Phase 59 regression: a saved colour must show on a newly inserted
  // photo after reload even when the white paper toggle was left off
  await page.selectOption('#bgSelect', 'red');
  await page.locator('#whiteBgToggle').click();
  await page.waitForTimeout(400);
  await page.reload();
  await page.waitForSelector('.size-row');
  await page.waitForTimeout(300);
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 200; c.height = 200;
    const x = c.getContext('2d');
    x.fillStyle = '#0000ff'; x.fillRect(75, 75, 50, 50);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], 'transparent2.png', { type: 'image/png' });
    const dt = new DataTransfer(); dt.items.add(file);
    document.getElementById('dropZone').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  });
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('transparent2.png'));
  await page.waitForSelector('.tile img');
  await page.waitForTimeout(300);
  const reloadedCorner = await cornerPixel();
  ok('saved background colour shows after reload with white paper off', reloadedCorner.r > 200 && reloadedCorner.g < 80 && reloadedCorner.b < 80, JSON.stringify(reloadedCorner));
  await page.locator('#whiteBgToggle').click();
  await page.selectOption('#bgSelect', 'white');
  await page.click('#sampleBtn');
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('.png'));
  await page.waitForTimeout(200);

  // language switch to Indonesian
  await page.selectOption('#langSelect', 'id');
  await page.waitForTimeout(100);
  ok('Indonesian UI', (await page.locator('#uploadCard h2').innerText()).includes('Foto'));
  ok('html lang=id', (await page.evaluate(() => document.documentElement.lang)) === 'id');
  await page.selectOption('#langSelect', 'ar');
  await page.waitForTimeout(120);
  ok('Arabic sets RTL', (await page.evaluate(() => document.documentElement.dir)) === 'rtl');
  await page.selectOption('#langSelect', 'ja');
  await page.waitForTimeout(120);
  ok('Japanese UI', (await page.locator('#uploadCard h2').innerText()).includes('写真'));
  await page.selectOption('#langSelect', 'en');
  await page.waitForTimeout(120);
  ok('back to English LTR', (await page.evaluate(() => document.documentElement.dir)) === 'ltr');

  // Phase 64: PDF and PNG now sit behind one Download dropdown
  ok('download button present and menu closed at start', await page.locator('#downloadBtn').isVisible() && (await page.locator('#pdfBtn').count()) === 0);
  await openDownloadMenu(page);
  ok('download dropdown shows PDF and PNG options', await page.locator('#pdfBtn').isVisible() && await page.locator('#pngBtn').isVisible());

  // PNG export at 300 DPI: A4 = 2480 x 3508 px
  const [pngDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.click('#pngBtn'),
  ]);
  const pngPath = path.join(downloadsDir, 'sheet.png');
  await pngDownload.saveAs(pngPath);
  const pngBuf = fs.readFileSync(pngPath);
  const pngW = pngBuf.readUInt32BE(16), pngH = pngBuf.readUInt32BE(20);
  ok('PNG is A4 @300DPI (2480x3508)', pngW === 2480 && pngH === 3508, `got ${pngW}x${pngH}`);
  ok('PNG non-trivial size', pngBuf.length > 50000, `${pngBuf.length} bytes`);

  // Phase 74: export resolution in Other drives the sheet PNG and PDF raster
  await page.selectOption('#exportResolutionSelect', '600');
  await openDownloadMenu(page);
  ok('PNG menu label is just PNG at 600 DPI', (await page.locator('#pngBtn').innerText()).trim() === 'PNG');
  const [png600Download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.click('#pngBtn'),
  ]);
  ok('PNG filename carries 600dpi', png600Download.suggestedFilename().includes('_600dpi.'));
  const png600Path = path.join(downloadsDir, 'sheet600.png');
  await png600Download.saveAs(png600Path);
  const png600Buf = fs.readFileSync(png600Path);
  const png600W = png600Buf.readUInt32BE(16), png600H = png600Buf.readUInt32BE(20);
  ok('PNG is A4 @600DPI (4961x7016)', png600W === 4961 && png600H === 7016, `got ${png600W}x${png600H}`);

  // Phase 76: only 300 and 600 DPI remain, no 150 DPI and no Native sheet mode
  ok('export resolution offers only 300 and 600 DPI', await page.evaluate(() =>
    JSON.stringify([...document.getElementById('exportResolutionSelect').options].map((o) => o.value)) === JSON.stringify(['300', '600'])));

  // Phase 77: the Other label is just Resolution, and Print swaps in tiles
  // at the chosen resolution (600 DPI here, so a 4cm tile is 945px wide)
  ok('Other label says Resolution', (await page.locator('label[for="exportResolutionSelect"]').innerText()).trim() === 'Resolution');
  await page.evaluate(() => {
    window.__origPrint77 = window.print;
    window.__printTileW = 0;
    window.print = () => {
      const tile = [...document.querySelectorAll('.tile')].find((el) => el.title === '4×6 cm');
      const img = tile && tile.querySelector('img');
      window.__printTileW = img ? img.naturalWidth : -1;
    };
  });
  await page.click('#printBtn');
  await page.waitForTimeout(500);
  const printTileW = await page.evaluate(() => window.__printTileW);
  ok('Print uses tiles at the chosen 600 DPI (945px for 4cm)', printTileW === 945, String(printTileW));
  await page.evaluate(() => { window.print = window.__origPrint77; });
  await page.waitForTimeout(200);
  ok('preview tiles restored after print', await page.evaluate(() => {
    const tile = [...document.querySelectorAll('.tile')].find((el) => el.title === '4×6 cm');
    const img = tile && tile.querySelector('img');
    return !!img && img.naturalWidth === 600;
  }));
  await page.selectOption('#exportResolutionSelect', '300');

  // PDF export: page MediaBox must be 595.28 x 841.89 pt (210x297mm)
  await openDownloadMenu(page);
  const [pdfDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.click('#pdfBtn'),
  ]);
  const pdfPath = path.join(downloadsDir, 'sheet.pdf');
  await pdfDownload.saveAs(pdfPath);
  const pdfText = fs.readFileSync(pdfPath).toString('latin1');
  ok('PDF header', pdfText.startsWith('%PDF'));
  ok('PDF MediaBox = A4 points', /MediaBox\s*\[\s*0\s+0\s+595\.2[0-9]*\s+841\.8[0-9]*\s*\]/.test(pdfText),
    (pdfText.match(/MediaBox[^]]*\]/) || ['<none>'])[0]);

  // guides toggle off/on doesn't break preview
  await page.uncheck('#guidesToggle');
  ok('guides off', (await page.locator('.tile.guides').count()) === 0);
  await page.check('#guidesToggle');

  // Phase 51: gap cut guides ring every photo at half the gap on all
  // four sides in preview and print. Edge guides print again as before
  // Phase 50 (reverted at the user request in Phase 51).
  ok('gap guides off by default', (await page.locator('.gap-guide').count()) === 0);
  await page.check('#gapGuidesToggle');
  await page.waitForTimeout(100);
  const gapGuideCount = await page.locator('.gap-guide').count();
  ok('gap guides shown when enabled', gapGuideCount > 0, `count ${gapGuideCount}`);
  ok('gap guides include mid-gap and outer lines on all sides', await page.evaluate(() => {
    const lefts = [...document.querySelectorAll('.gap-guide.vertical')].map(el => parseFloat(el.style.left));
    const tops = [...document.querySelectorAll('.gap-guide.horizontal')].map(el => parseFloat(el.style.top));
    const near = (vals, v) => vals.some(x => Math.abs(x - v) < 0.01);
    // Default sheet: tiles start at 10mm with a 2mm gap, so the ring sits
    // at 9mm outside, 41mm mid-gap, and the matching right and bottom lines.
    return near(lefts, 9) && near(lefts, 41) && near(tops, 9) && tops.length >= 2 && lefts.length >= 3;
  }));
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(80);
  ok('edge guides printed again', await page.evaluate(() => {
    const tile = document.querySelector('.tile.guides');
    return !!tile && getComputedStyle(tile, '::after').display !== 'none';
  }));
  ok('gap guides still printed', await page.evaluate(() =>
    [...document.querySelectorAll('.gap-guide')].some(el => getComputedStyle(el).display !== 'none')));
  // Phase 78 regressions: the preview pane border must not push the sheet
  // down in print (that spilled a blank second page), and print guides
  // must use the stronger print border, not the faint screen one.
  ok('print sheet starts at the page top (no blank second page)', await page.evaluate(() => {
    const r = document.getElementById('page').getBoundingClientRect();
    return Math.abs(r.top) < 0.5 && Math.abs(r.bottom - r.height) < 0.5;
  }));
  ok('print guides use the stronger print border', await page.evaluate(() => {
    const tile = document.querySelector('.tile.guides');
    const cs = getComputedStyle(tile, '::after');
    return cs.borderTopColor === 'rgb(82, 98, 124)' && cs.borderTopStyle === 'dashed';
  }));
  const printPdf = await page.pdf({ printBackground: true, preferCSSPageSize: true });
  const printPdfText = printPdf.toString('latin1');
  ok('browser print output is one page', (printPdfText.match(/\/Type\s*\/Page[^s]/g) || []).length === 1,
    `pages=${(printPdfText.match(/\/Type\s*\/Page[^s]/g) || []).length}`);
  await page.emulateMedia({ media: 'screen' });
  await page.uncheck('#gapGuidesToggle');

  // camera capture input exists for mobile
  ok('camera capture input', await page.evaluate(() => document.getElementById('cameraInput').getAttribute('capture') === 'environment'));

  // print emulation: chrome hidden, page unscaled at true mm size
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(100);
  const printState = await page.evaluate(() => ({
    toolbarVisible: getComputedStyle(document.querySelector('.toolbar')).display !== 'none',
    transform: getComputedStyle(document.getElementById('page')).transform,
    pageWmm: document.getElementById('page').style.width,
  }));
  ok('print media hides controls', printState.toolbarVisible === false);
  ok('print media removes preview scale', printState.transform === 'none');
  ok('print page still in mm', printState.pageWmm === '210mm');
  ok('print media keeps fitting tiles visible', await page.evaluate(() =>
    [...document.querySelectorAll('.tile')].every(t => getComputedStyle(t).display !== 'none')));
  ok('fitting tiles have no red overflow outline', await page.evaluate(() =>
    [...document.querySelectorAll('.tile')].every(t => !t.classList.contains('not-fit') || getComputedStyle(t).display === 'none') &&
    document.querySelectorAll('.tile.not-fit').length === 0));

  // Phase 31: at print widths (under 900 px) the mobile centered grid must
  // not push the sheet to the middle of the printed page.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const printOrigin = await page.evaluate(() => {
    const pageR = document.getElementById('page').getBoundingClientRect();
    const scrollR = document.getElementById('previewScroll').getBoundingClientRect();
    return { topOffset: pageR.top - scrollR.top, leftOffset: pageR.left - scrollR.left };
  });
  ok('printed sheet starts at the page corner at mobile print widths', printOrigin.topOffset <= 2 && printOrigin.leftOffset <= 2, JSON.stringify(printOrigin));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(200);

  await page.emulateMedia({ media: 'screen' });

  // Phase 27: beforeprint converts mm dimensions to reference px, afterprint restores mm
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const pxWidth = await page.evaluate(() => parseFloat(document.getElementById('page').style.width));
  ok('beforeprint converts page width from mm to px', Math.abs(pxWidth - (210 * 96) / 25.4) < 0.5, String(pxWidth));
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  ok('afterprint restores mm page width', (await page.locator('#page').evaluate(e => e.style.width)) === '210mm');

  // Phase 29: Android print uses the original print prompt again, and the
  // Via app button hands the exact-size PDF to the system share sheet.
  await page.evaluate(() => {
    window.__origUA = navigator.userAgent;
    window.__origPrint = window.print;
    window.__printCalls = 0;
    window.print = () => { window.__printCalls += 1; };
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)', configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', {
      value: async (data) => { window.__sharedFile = data.files && data.files[0]; },
      configurable: true,
    });
  });
  await page.click('#printBtn');
  await page.waitForTimeout(250);
  const printCalls = await page.evaluate(() => window.__printCalls);
  ok('Android print uses the original print prompt', printCalls === 1, String(printCalls));
  ok('Via app button hidden on desktop', await page.evaluate(() => getComputedStyle(document.getElementById('sharePrintBtn')).display === 'none'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.click('#sharePrintBtn');
  await page.waitForTimeout(700);
  const shared = await page.evaluate(() => ({
    name: window.__sharedFile ? window.__sharedFile.name : null,
    type: window.__sharedFile ? window.__sharedFile.type : null,
    notice: document.getElementById('photoInfo').textContent,
  }));
  ok('Via app shares the exact-size PDF file', !!shared.name && shared.name.endsWith('.pdf') && shared.type === 'application/pdf' && shared.notice.includes('share sheet'), JSON.stringify(shared));
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'userAgent', { value: window.__origUA, configurable: true });
    window.print = window.__origPrint;
    delete navigator.canShare;
    delete navigator.share;
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(200);

  // (offline fallback PDF writer is unit-tested in tests/pdf.test.mjs;
  //  jsPDF is now bundled by Vite instead of loaded from a CDN)

  // jsPDF landscape page: MediaBox must stay 200x100mm (566.93 x 283.46 pt)
  await page.goto(url);
  await page.waitForSelector('.size-row');
  await page.selectOption('#paperSelect', 'Custom');
  await page.fill('#customW', '200'); await page.dispatchEvent('#customW', 'change');
  await page.fill('#customH', '100'); await page.dispatchEvent('#customH', 'change');
  await openDownloadMenu(page);
  const [pdf3] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.click('#pdfBtn'),
  ]);
  const pdf3Path = path.join(downloadsDir, 'sheet-landscape.pdf');
  await pdf3.saveAs(pdf3Path);
  const pdf3Text = fs.readFileSync(pdf3Path).toString('latin1');
  ok('landscape PDF MediaBox = 200x100mm', /MediaBox\s*\[\s*0\s+0\s+566\.9[0-9]*\s+283\.4[0-9]*\s*\]/.test(pdf3Text),
    (pdf3Text.match(/MediaBox[^]]*\]/) || ['<none>'])[0]);
  await page.selectOption('#paperSelect', 'A4');

  // Phase 4: no header, language lives at the bottom of the sidebar
  ok('no app header / h1', (await page.locator('.app-header').count()) === 0 && (await page.locator('h1').count()) === 0);
  ok('language select inside sidebar panel', await page.evaluate(() =>
    document.getElementById('controlsPanel').contains(document.getElementById('langSelect'))));

  // Phase 4: landscape orientation swaps paper dims (A4 -> 297mm wide)
  await page.evaluate(() => document.getElementById('controlsPanel').scrollTop = 0);
  await page.click('#orientationLandscapeBtn');
  await page.waitForTimeout(120);
  ok('landscape A4 width 297mm', (await page.locator('#page').evaluate(e => e.style.width)) === '297mm');
  await page.click('#orientationPortraitBtn');
  await page.waitForTimeout(120);
  ok('portrait A4 width 210mm restored', (await page.locator('#page').evaluate(e => e.style.width)) === '210mm');

  // Phase 4: sidebar drag resize
  const panelW0 = await page.locator('#controlsPanel').boundingBox().then(b => b.width);
  const handle = await page.locator('.sidebar-resizer').boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + 200);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 90, handle.y + 200, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const panelW1 = await page.locator('#controlsPanel').boundingBox().then(b => b.width);
  ok('sidebar drag grows panel', panelW1 >= panelW0 + 60, `${panelW0} -> ${panelW1}`);

  // Phase 4: preview zoom controls
  await page.click('#zoomInBtn'); await page.click('#zoomInBtn');
  await page.waitForTimeout(150);
  const zoomText = await page.locator('#zoomLevel').innerText();
  ok('zoom in twice reads 156%', zoomText.includes('156'), zoomText);
  await page.click('#fitZoomBtn');
  await page.waitForTimeout(150);
  ok('fit resets zoom to 100%', (await page.locator('#zoomLevel').innerText()).includes('100'));

  // Phase 8: trackpad pinch (ctrl+wheel) zooms the paper
  await page.evaluate(() => {
    const el = document.getElementById('previewScroll');
    el.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -100, clientX: 600, clientY: 400, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(250);
  const zoomAfterCtrlWheel = await page.locator('#zoomLevel').innerText();
  ok('ctrl+wheel trackpad pinch zooms in', Number(zoomAfterCtrlWheel.replace('%', '')) > 200, zoomAfterCtrlWheel);
  await page.click('#fitZoomBtn');
  await page.waitForTimeout(150);

  // Phase 8: two-pointer touchscreen pinch zooms the paper
  await page.evaluate(() => {
    const el = document.getElementById('previewScroll');
    const ev = (type, id, x, y) => new PointerEvent(type, {
      pointerId: id, pointerType: 'touch', clientX: x, clientY: y,
      bubbles: true, cancelable: true, isPrimary: id === 1,
    });
    el.dispatchEvent(ev('pointerdown', 41, 500, 400));
    el.dispatchEvent(ev('pointerdown', 42, 600, 400));
    el.dispatchEvent(ev('pointermove', 42, 700, 400));
    el.dispatchEvent(ev('pointermove', 42, 800, 400));
    el.dispatchEvent(ev('pointerup', 42, 800, 400));
    el.dispatchEvent(ev('pointerup', 41, 500, 400));
  });
  await page.waitForTimeout(300);
  const zoomAfterPinch = await page.locator('#zoomLevel').innerText();
  ok('touchscreen pinch zooms paper (2x distance -> about 300%)', Number(zoomAfterPinch.replace('%', '')) >= 250, zoomAfterPinch);
  await page.click('#fitZoomBtn');
  await page.waitForTimeout(150);

  // Phase 5 polish: SVG icons (no emoji), solid section rules, short gap label
  await openDownloadMenu(page);
  ok('toolbar buttons use SVG icons', await page.evaluate(() =>
    ['#printBtn', '#pdfBtn', '#pngBtn', '#downloadBtn'].every(s => document.querySelector(s + ' svg'))));
  await page.click('#downloadBtn');
  ok('dropzone uses an SVG icon', await page.evaluate(() =>
    !!document.querySelector('.dz-icon svg')));
  ok('no emoji in toolbar buttons', await page.evaluate(() =>
    !/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/u.test(document.querySelector('.toolbar').innerText)));
  ok('section heading rule is solid', await page.evaluate(() =>
    getComputedStyle(document.querySelector('#uploadCard h2')).borderBottomStyle === 'solid'));
  ok('gap label shortened', (await page.locator('label[for="gapInput"]').innerText()).trim() === 'Gap (mm)');

  // Phase 6: preset size buttons restore a removed size with one click
  const countOf = async (label) => page.evaluate((lab) => {
    const r = [...document.querySelectorAll('.size-row')].find(x => x.querySelector('.size-label').textContent === lab);
    return r ? Number(r.querySelector('.count-input').value) : null;
  }, label);
  await page.evaluate(() => {
    const r = [...document.querySelectorAll('.size-row')].find(x => x.querySelector('.size-label').textContent === '3×5');
    r.querySelector('.remove-size').click();
  });
  await page.waitForTimeout(120);
  ok('3x5 row removed', (await countOf('3×5')) === null);
  const rowsBefore = await page.locator('.size-row').count();
  await page.locator('.preset-size-btn[data-w-cm="3"][data-h-cm="5"]').click();
  await page.waitForTimeout(120);
  ok('preset button re-adds 3x5', (await page.locator('.size-row').count()) === rowsBefore + 1 && (await countOf('3×5')) === 1);
  const c34 = await countOf('3×4');
  await page.locator('.preset-size-btn[data-w-cm="3"][data-h-cm="4"]').click();
  await page.waitForTimeout(120);
  ok('preset button on existing size adds a copy', (await countOf('3×4')) === c34 + 1);
  await page.locator('.preset-size-btn[data-w-cm="4"][data-h-cm="3"]').click();
  await page.waitForTimeout(120);
  ok('preset button adds a 4x3 size', (await countOf('4×3')) === 1);

  // Phase 12: common-size presets and full-page presets (A4, m10 g2 at this point)
  await page.getByRole('button', { name: 'Wallet', exact: true }).click();
  await page.waitForTimeout(120);
  ok('Wallet preset -> 8 tiles of 2x3', (await page.locator('.tile').count()) === 8);
  await page.getByRole('button', { name: '4x6 Full Page', exact: true }).click();
  await page.waitForTimeout(120);
  ok('4x6 full page preset fills A4 with 16 tiles and no warning',
    (await page.locator('.tile').count()) === 16 && (await page.locator('#warningBar').count()) === 0);
  await page.getByRole('button', { name: 'ID Full Page', exact: true }).click();
  await page.waitForTimeout(120);
  ok('ID full page preset fills A4 with 36 tiles and no warning',
    (await page.locator('.tile').count()) === 36 && (await page.locator('#warningBar').count()) === 0);
  // Phase 52: mixed sizes share rows
  await page.getByRole('button', { name: 'ID Mix', exact: true }).click();
  await page.waitForTimeout(120);
  const mixedRows = await page.evaluate(() => {
    const byTop = new Map();
    for (const t of document.querySelectorAll('.tile')) {
      const top = Math.round(t.getBoundingClientRect().top);
      if (!byTop.has(top)) byTop.set(top, []);
      byTop.get(top).push(t.getAttribute('title') || '');
    }
    return [...byTop.values()];
  });
  ok('mixed sizes share a row (4x6 beside 3x4)',
    mixedRows.some(labels => labels.includes('4×6 cm') && labels.includes('3×4 cm')), JSON.stringify(mixedRows));
  // Phase 54: used strip height bracket on the left of the sheet (12.2 cm here)
  const bracket = await page.evaluate(() => {
    const el = document.getElementById('usedHeightBracket');
    const tile = [...document.querySelectorAll('.tile')]
      .find(t => (t.getAttribute('title') || '') === '3×4 cm');
    if (!el || !tile) return null;
    const b = el.getBoundingClientRect();
    const t = tile.getBoundingClientRect();
    return {
      text: el.innerText.trim(),
      ratio: b.height / t.height,
      leftOfTile: b.left < t.left,
      topAboveTile: b.top < t.top,
    };
  });
  ok('used height bracket spans the strip on the left of the paper',
    bracket !== null && bracket.text === '12.2 cm' && Math.abs(bracket.ratio - 122 / 40) < 0.15 &&
      bracket.leftOfTile && bracket.topAboveTile, JSON.stringify(bracket));
  // Phase 53: short copies stack in a column beside tall ones (regression
  // for 2x1 copies each taking a fresh row under a 3x4 photo).
  // Phase 79 removed the default 2x1 size, so add it as a custom size here
  // to keep exercising short-copy column stacking through the UI.
  await page.click('#addSizeBtn');
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    const row = [...document.querySelectorAll('.size-row')].at(-1);
    const setDim = (sel, value) => {
      const inp = row.querySelector(sel);
      setter.call(inp, String(value));
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('blur', { bubbles: true }));
    };
    setDim('.dim-w', '2');
    setDim('.dim-h', '1');
  });
  await page.waitForTimeout(150);
  ok('custom 2x1 size added for stacking test', await page.evaluate(() =>
    [...document.querySelectorAll('.size-row')].some(x => x.querySelector('.size-label').textContent === '2×1')));
  await page.evaluate(() => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    const setCount = (label, value) => {
      const row = [...document.querySelectorAll('.size-row')]
        .find(x => x.querySelector('.size-label').textContent === label);
      const inp = row.querySelector('.count-input');
      setter.call(inp, String(value));
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setCount('3×4', 1); setCount('2×3', 2); setCount('4×6', 0);
    setCount('3×5', 0); setCount('2×1', 6);
  });
  await page.waitForTimeout(150);
  const stacked = await page.evaluate(() => {
    const minis = [...document.querySelectorAll('.tile')]
      .filter(t => (t.getAttribute('title') || '') === '2×1 cm')
      .map(t => t.getBoundingClientRect());
    const tall = [...document.querySelectorAll('.tile')]
      .find(t => (t.getAttribute('title') || '') === '3×4 cm').getBoundingClientRect();
    const byLeft = new Map();
    for (const r of minis) {
      const left = Math.round(r.left);
      if (!byLeft.has(left)) byLeft.set(left, []);
      byLeft.get(left).push(r);
    }
    const cols = [...byLeft.values()].filter(c => c.length === 3);
    return {
      miniCount: minis.length,
      colCount: cols.length,
      colTopsDiffer: cols.length > 0 && new Set(cols[0].map(r => Math.round(r.top))).size === 3,
      fitsTallBand: cols.length > 0 && Math.max(...cols[0].map(r => r.bottom)) <= tall.bottom + 2,
      tiles: document.querySelectorAll('.tile').length,
    };
  });
  ok('2x1 copies stack three high in columns beside the tall photos',
    stacked.miniCount === 6 && stacked.colCount === 2 && stacked.colTopsDiffer && stacked.fitsTallBand && stacked.tiles === 9,
    JSON.stringify(stacked));
  // Phase 55: bracket sits outside the paper, label left of its line
  const bracketOutside = await page.evaluate(() => {
    const el = document.getElementById('usedHeightBracket');
    const pageEl = document.getElementById('page');
    const label = el ? el.querySelector('.used-height-bracket-label') : null;
    if (!el || !pageEl || !label) return null;
    const b = el.getBoundingClientRect();
    const p = pageEl.getBoundingClientRect();
    const l = label.getBoundingClientRect();
    return { bracketRight: b.right, pageLeft: p.left, labelRight: l.right, bracketLeft: b.left, labelText: label.innerText.trim() };
  });
  ok('used height bracket and label sit outside the left paper edge',
    bracketOutside !== null && bracketOutside.bracketRight <= bracketOutside.pageLeft + 1 &&
      bracketOutside.labelRight <= bracketOutside.bracketLeft + 1 && bracketOutside.labelText === '6 cm',
    JSON.stringify(bracketOutside));
  // Phase 56: paper stays centred in the workspace at fit zoom (regression
  // for the scaler margin that snapped the sheet to the left)
  await page.click('#fitZoomBtn');
  await page.waitForTimeout(250);
  const centered = await page.evaluate(() => {
    const ws = document.getElementById('previewScroll').getBoundingClientRect();
    const p = document.getElementById('page').getBoundingClientRect();
    return {
      pageCenter: (p.left + p.right) / 2,
      wsCenter: (ws.left + ws.right) / 2,
      pageLeft: p.left,
      wsLeft: ws.left,
    };
  });
  ok('paper is centred in the workspace at fit zoom',
    Math.abs(centered.pageCenter - centered.wsCenter) < 12, JSON.stringify(centered));
  // Phase 55: unchecking optimize packing restores one row per size group
  await page.locator('#optimizePackingToggle').click();
  await page.waitForTimeout(150);
  const grouped = await page.evaluate(() => {
    const minis = [...document.querySelectorAll('.tile')]
      .filter(t => (t.getAttribute('title') || '') === '2×1 cm');
    const tops = new Set(minis.map(t => Math.round(t.getBoundingClientRect().top)));
    return {
      summary: document.getElementById('layoutSummary').innerText.trim(),
      miniTops: tops.size,
      stripLabel: document.querySelector('.used-height-bracket-label')?.innerText.trim(),
      saved: JSON.parse(localStorage.getItem('photoSheetMaker.v1') || '{}').optimizePacking,
    };
  });
  ok('optimize packing off gives one row per size and persists',
    grouped.summary.includes('3 row') && grouped.miniTops === 1 && grouped.stripLabel === '10.4 cm' && grouped.saved === false,
    JSON.stringify(grouped));
  await page.locator('#optimizePackingToggle').click();
  await page.waitForTimeout(150);
  ok('paper size readout shows paper width and height',
    (await page.locator('#paperInfo').innerText()).includes('210 × 297 mm'));
  await page.getByRole('button', { name: 'Passport', exact: true }).click();
  await page.waitForTimeout(120);

  // Phase 11 polish: title underline hugs the text, short labels
  const h2w = await page.evaluate(() => {
    const h = document.querySelector('#uploadCard h2');
    const card = document.getElementById('uploadCard');
    return { hw: h.getBoundingClientRect().width, cw: card.getBoundingClientRect().width };
  });
  ok('section title underline is text width only', h2w.hw < h2w.cw * 0.6, JSON.stringify(h2w));
  ok('save button just says Save', (await page.locator('#savePresetBtn').innerText()).trim() === 'Save');
  ok('sizes heading is just Photo size', (await page.locator('#sizesCard h2').innerText()).trim() === 'Photo size');

  // Phase 3 shell (desktop viewport still active): sidebar scrolls
  // independently while the paper stays fixed in the workspace.
  const shell = await page.evaluate(() => {
    const panel = document.getElementById('controlsPanel');
    const scroll = document.getElementById('previewScroll');
    const page = document.getElementById('page');
    return {
      panelScrollable: panel.scrollHeight > panel.clientHeight + 40,
      panelOverflowY: getComputedStyle(panel).overflowY,
      pageH: page.getBoundingClientRect().height,
      workspaceH: scroll.getBoundingClientRect().height,
      rootH: document.getElementById('root').getBoundingClientRect().height,
      innerH: window.innerHeight,
    };
  });
  ok('sidebar has its own overflow', shell.panelScrollable && shell.panelOverflowY === 'auto', JSON.stringify(shell));
  ok('app shell fills viewport height', Math.abs(shell.rootH - shell.innerH) <= 2, `${shell.rootH} vs ${shell.innerH}`);
  ok('whole sheet fitted into workspace height', shell.pageH <= shell.workspaceH + 2, `${shell.pageH} vs ${shell.workspaceH}`);
  const pageTopBefore = await page.locator('#page').boundingBox().then(b => b.y);
  await page.evaluate(() => { document.getElementById('controlsPanel').scrollTop = 500; });
  await page.waitForTimeout(150);
  const pageTopAfter = await page.locator('#page').boundingBox().then(b => b.y);
  const scrollAfter = await page.evaluate(() => ({
    panel: document.getElementById('controlsPanel').scrollTop,
    win: window.scrollY,
  }));
  ok('sidebar scrolled', scrollAfter.panel > 100, JSON.stringify(scrollAfter));
  ok('paper did not move while sidebar scrolled', Math.abs(pageTopAfter - pageTopBefore) <= 1, `${pageTopBefore} -> ${pageTopAfter}`);
  ok('window did not scroll', scrollAfter.win === 0);

  // mobile viewport smoke test
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForSelector('.tile');
  await page.waitForTimeout(800);
  ok('mobile: app nudges scroll so the URL bar can minimize', await page.evaluate(() => window.scrollY >= 1));
  ok('mobile: viewport-fit cover for safe areas', (await page.evaluate(() => document.querySelector('meta[name="viewport"]').content)).includes('viewport-fit=cover'));
  await openDownloadMenu(page);
  ok('mobile: toolbar visible', await page.locator('#pngBtn').isVisible());
  const ddRect = await page.evaluate(() => {
    const r = document.querySelector('.download-options').getBoundingClientRect();
    return { left: r.left, right: r.right, iw: window.innerWidth };
  });
  ok('mobile: download dropdown stays inside the screen edges', ddRect.left >= 8 && ddRect.right <= ddRect.iw - 8, JSON.stringify(ddRect));
  ok('mobile: PNG button drops the 300 DPI wording', !(await page.locator('#pngBtn').innerText()).includes('300 DPI'));
  const zoomBtnH = await page.locator('#zoomInBtn').boundingBox().then(b => b.height);
  ok('mobile: zoom buttons are compact', zoomBtnH <= 36, String(zoomBtnH));
  const toolbarRow = await page.evaluate(() => {
    const bar = document.querySelector('.toolbar');
    const zl = document.getElementById('zoomLevel').getBoundingClientRect();
    const zi = document.getElementById('zoomInBtn').getBoundingClientRect();
    const png = document.getElementById('pngBtn').getBoundingClientRect();
    const info = document.querySelector('.toolbar-info').getBoundingClientRect();
    const zo = document.getElementById('zoomOutBtn').getBoundingClientRect();
    const fit = document.getElementById('fitZoomBtn').getBoundingClientRect();
    const print = document.getElementById('printBtn').getBoundingClientRect();
    const share = document.getElementById('sharePrintBtn').getBoundingClientRect();
    const barRect = bar.getBoundingClientRect();
    return {
      zoomWordingVisible: zl.left >= 0 && zl.right <= window.innerWidth && document.getElementById('zoomLevel').textContent.includes('%'),
      detailsAboveButtons: info.bottom <= zi.top + 2,
      exportsBelowZoom: png.top >= zi.bottom - 2,
      zoomRowFullWidth: Math.abs(zo.left - (barRect.left + 10)) < 6 && Math.abs(fit.right - (barRect.right - 10)) < 6,
      exportsRowFullWidth: Math.abs(print.left - (barRect.left + 10)) < 6 && Math.abs(share.right - (barRect.right - 10)) < 6,
      barH: barRect.height,
    };
  });
  ok('mobile: details, full-width zoom row, then full-width print row', toolbarRow.detailsAboveButtons && toolbarRow.exportsBelowZoom && toolbarRow.zoomRowFullWidth && toolbarRow.exportsRowFullWidth && toolbarRow.barH <= 155, JSON.stringify(toolbarRow));
  await page.click('#downloadBtn');
  ok('mobile: zoom percentage wording stays visible', toolbarRow.zoomWordingVisible, JSON.stringify(toolbarRow));
  // Phase 66: at 360px the Download icon, label, and chevron stay inside
  // the button and the button never overlaps Print or App.
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(200);
  const exportFit = await page.evaluate(() => {
    const btn = document.getElementById('downloadBtn');
    const b = btn.getBoundingClientRect();
    const kids = [...btn.querySelectorAll('svg, span')].map(e => e.getBoundingClientRect());
    const print = document.getElementById('printBtn').getBoundingClientRect();
    const share = document.getElementById('sharePrintBtn').getBoundingClientRect();
    const menu = document.querySelector('.download-menu').getBoundingClientRect();
    const row = document.querySelector('.export-ctrls').getBoundingClientRect();
    return {
      inside: kids.every(k => k.left >= b.left - 0.5 && k.right <= b.right + 0.5 && k.top >= b.top - 0.5 && k.bottom <= b.bottom + 0.5),
      noScrollOverflow: btn.scrollWidth <= btn.clientWidth + 1,
      noOverlap: print.right <= menu.left + 0.5 && menu.right <= share.left + 0.5,
      inRow: print.left >= row.left - 1 && share.right <= row.right + 1,
      sameRow: Math.abs(print.top - b.top) < 1 && Math.abs(share.top - b.top) < 1,
      btnW: b.width,
    };
  });
  ok('mobile 360: download content stays inside the button without overlapping neighbours', exportFit.inside && exportFit.noScrollOverflow && exportFit.noOverlap && exportFit.inRow && exportFit.sameRow, JSON.stringify(exportFit));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const fillInfo = await page.evaluate(() => {
    const ws = document.getElementById('previewScroll').getBoundingClientRect();
    const nav = document.querySelector('.mobile-nav').getBoundingClientRect();
    const pageR = document.getElementById('page').getBoundingClientRect();
    return {
      gapToNav: nav.top - ws.bottom,
      wsH: ws.height,
      innerH: window.innerHeight,
      pageInWorkspace: pageR.top >= ws.top - 1 && pageR.bottom <= ws.bottom + 1,
    };
  });
  ok('mobile: paper workspace fills remaining height to the navbar', fillInfo.gapToNav >= 0 && fillInfo.gapToNav <= 16 && fillInfo.wsH >= fillInfo.innerH * 0.55, JSON.stringify(fillInfo));
  ok('mobile: whole sheet fitted inside workspace at zoom 100%', fillInfo.pageInWorkspace, JSON.stringify(fillInfo));

  // Phase 9: bottom navbar opens the controls sheet over the lower
  // viewport while the paper stays visible above it. Closed via backdrop.
  const navVisible = await page.locator('.mobile-nav').isVisible();
  ok('mobile bottom nav visible', navVisible);

  // Phase 40: on mobile Take Photo delegates to the system camera app
  // through the capture file input, instead of the in-app camera.
  await page.locator('.mobile-nav-btn').nth(0).click();
  await page.waitForTimeout(400);
  const [mobileChooser] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 10000 }),
    page.click('#cameraBtn'),
  ]);
  const chooserElement = await mobileChooser.element();
  const chooserInputId = await chooserElement.getAttribute('id');
  ok('mobile Take Photo opens the native capture input', chooserInputId === 'cameraInput', String(chooserInputId));
  await mobileChooser.setFiles(tinyPngPath);
  await page.waitForFunction(() => document.getElementById('photoInfo').textContent.includes('tiny.png'), null, { timeout: 10000 });
  ok('native camera result loads as the photo', true);
  await page.click('#mobileCloseSheetBtn');
  await page.waitForTimeout(350);
  const navSize = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.mobile-nav-btn')];
    const first = btns[0];
    return {
      fontPx: parseFloat(getComputedStyle(first).fontSize),
      iconW: first.querySelector('svg').getBoundingClientRect().width,
      noOverflow: btns.every(b => b.scrollWidth <= b.clientWidth + 1) &&
        document.querySelector('.mobile-nav').scrollWidth <= document.querySelector('.mobile-nav').clientWidth + 1,
    };
  });
  ok('mobile navbar font and icons are larger without overflow', navSize.fontPx >= 12.5 && navSize.iconW >= 22 && navSize.noOverflow, JSON.stringify(navSize));
  const navH = await page.locator('.mobile-nav').boundingBox().then(b => b.height);
  ok('mobile navbar height is fixed regardless of URL bar state', navH >= 60 && navH <= 76, String(navH));
  await page.locator('.mobile-nav-btn').nth(1).click(); // Paper
  await page.waitForTimeout(450);
  const sheet = await page.evaluate(() => {
    const panel = document.getElementById('controlsPanel');
    const paperCard = document.getElementById('paperCard');
    const page = document.getElementById('page');
    const pr = panel.getBoundingClientRect();
    const cr = paperCard.getBoundingClientRect();
    const pg = page.getBoundingClientRect();
    const disp = (id) => getComputedStyle(document.getElementById(id)).display;
    return {
      open: panel.classList.contains('sheet-open'),
      panelTop: pr.top, panelH: pr.height, panelBottom: pr.bottom,
      cardInView: cr.top >= 0 && cr.top < window.innerHeight * 0.75,
      pageAboveSheet: pg.top < pr.top,
      photoHidden: disp('uploadCard') === 'none' && disp('cropCard') === 'none',
      sizesHidden: disp('sizesCard') === 'none',
      innerH: window.innerHeight,
    };
  });
  ok('sheet opens from bottom nav', sheet.open && sheet.panelH <= sheet.innerH * 0.75 + 2, JSON.stringify(sheet));
  ok('paper section scrolled into sheet view', sheet.cardInView, JSON.stringify(sheet));
  ok('paper still visible above the sheet', sheet.pageAboveSheet, JSON.stringify(sheet));
  ok('sheet shows only the paper section', sheet.photoHidden && sheet.sizesHidden, JSON.stringify(sheet));
  ok('sheet bottom sits above the navbar', sheet.panelBottom <= sheet.innerH - 40, JSON.stringify(sheet));
  ok('Controls sheet header restored with close button inside it', await page.evaluate(() => {
    const head = document.querySelector('.sheet-head');
    const btn = document.getElementById('mobileCloseSheetBtn');
    return !!head && head.textContent.includes('Controls') && !!btn && head.contains(btn);
  }));
  await page.locator('.mobile-nav-btn').nth(0).click();
  await page.waitForTimeout(350);
  await page.click('#sampleBtn');
  await page.waitForSelector('.tile img');
  await page.waitForTimeout(300);
  const stackZ = await page.evaluate(() => ({
    headZ: parseInt(getComputedStyle(document.querySelector('.sheet-head')).zIndex, 10),
    handleZ: parseInt(getComputedStyle(document.querySelector('.crop-handle')).zIndex, 10),
  }));
  ok('sheet header stacks above crop handles on mobile', stackZ.headZ > stackZ.handleZ, JSON.stringify(stackZ));

  // Photo nav shows Photo plus Crop together, nothing else.
  await page.locator('.mobile-nav-btn').nth(0).click();
  await page.waitForTimeout(350);
  const photoGroups = await page.evaluate(() => ({
    upload: getComputedStyle(document.getElementById('uploadCard')).display,
    crop: getComputedStyle(document.getElementById('cropCard')).display,
    paper: getComputedStyle(document.getElementById('paperCard')).display,
  }));
  ok('photo nav shows photo and crop only', photoGroups.upload !== 'none' && photoGroups.crop !== 'none' && photoGroups.paper === 'none', JSON.stringify(photoGroups));
  ok('mobile photo section has a paste button', await page.locator('#pastePhotoBtn').isVisible());

  // Other nav holds language, device note, and the GitHub link.
  await page.locator('.mobile-nav-btn').nth(3).click();
  await page.waitForTimeout(350);
  const otherInfo = await page.evaluate(() => {
    const lang = document.getElementById('langSelect').getBoundingClientRect();
    const link = document.querySelector('.other-links a');
    return {
      langInView: lang.top >= 0 && lang.bottom < window.innerHeight,
      href: link ? link.getAttribute('href') : null,
      text: link ? link.textContent.trim() : null,
      sizesHidden: getComputedStyle(document.getElementById('sizesCard')).display === 'none',
      linkSameColor: link ? getComputedStyle(link).color === getComputedStyle(link.parentElement).color : false,
      linkUnderlined: link ? getComputedStyle(link).textDecorationLine.includes('underline') : false,
    };
  });
  ok('other nav shows language unobstructed by navbar', otherInfo.langInView && otherInfo.sizesHidden, JSON.stringify(otherInfo));
  ok('GitHub link present in other section', otherInfo.href === 'https://github.com/VictoSN/Photo-Sheet-Maker' && otherInfo.text === 'GitHub', JSON.stringify(otherInfo));
  ok('GitHub link uses text color with underline only', otherInfo.linkSameColor && otherInfo.linkUnderlined, JSON.stringify(otherInfo));

  // Flip button stays inside the sheet on mobile (crop controls wrap).
  await page.locator('.mobile-nav-btn').nth(0).click();
  await page.waitForTimeout(300);
  const flipBox = await page.locator('#cropFlipBtn').boundingBox();
  ok('flip button inside viewport on mobile', !!flipBox && flipBox.x >= 0 && flipBox.x + flipBox.width <= 390, JSON.stringify(flipBox));
  const mobileHandle = await page.evaluate(() => {
    const h = document.querySelector('.handle-left');
    if (!h) return null;
    const r = h.getBoundingClientRect();
    return { w: r.width, opacity: getComputedStyle(h).opacity };
  });
  ok('mobile crop handles are slim and translucent', !!mobileHandle && mobileHandle.w <= 14 && Number(mobileHandle.opacity) < 0.9, JSON.stringify(mobileHandle));
  const mobileCropLayout = await page.evaluate(() => {
    const vp = document.getElementById('cropViewport').getBoundingClientRect();
    const zoom = document.getElementById('cropZoom').getBoundingClientRect();
    const zoomLabel = document.querySelector('label[for="cropZoom"]');
    const card = document.getElementById('cropCard').getBoundingClientRect();
    return {
      controlsBelowPreview: zoom.top >= vp.bottom - 2,
      zoomLabelShown: !!zoomLabel && getComputedStyle(zoomLabel).display !== 'none' && zoomLabel.textContent.trim().length > 0,
      viewportNarrower: vp.width < card.width * 0.9 && vp.left > card.left + 12,
      dropHintHidden: getComputedStyle(document.querySelector('.drop-hint')).display === 'none',
      dropIconHidden: getComputedStyle(document.querySelector('.dz-icon')).display === 'none',
    };
  });
  ok('mobile crop controls below preview with zoom label and narrower editor', mobileCropLayout.controlsBelowPreview && mobileCropLayout.zoomLabelShown && mobileCropLayout.viewportNarrower && mobileCropLayout.dropHintHidden && mobileCropLayout.dropIconHidden, JSON.stringify(mobileCropLayout));

  // Tapping the active navbar item again closes the sheet.
  await page.locator('.mobile-nav-btn').nth(0).click();
  await page.waitForTimeout(350);
  ok('tapping active navbar item toggles sheet closed', !(await page.evaluate(() => document.getElementById('controlsPanel').classList.contains('sheet-open'))));

  await page.locator('.mobile-nav-btn').nth(0).click();
  await page.waitForTimeout(350);
  ok('navbar reopens sheet after toggle close', await page.evaluate(() => document.getElementById('controlsPanel').classList.contains('sheet-open')));

  // Phase 70: the system back button closes the sheet instead of
  // leaving the app, and the photo stays loaded.
  await page.goBack();
  await page.waitForTimeout(400);
  ok('back button closes the sheet without leaving the app', !(await page.evaluate(() => document.getElementById('controlsPanel').classList.contains('sheet-open'))) && (await page.locator('.tile img').count()) > 0);

  // Phase 70: even a full reload (an accidental exit and reopen)
  // restores the photo saved on this device.
  await page.reload();
  await page.waitForTimeout(600);
  ok('photo survives a reload', (await page.locator('.tile img').count()) > 0 && (await page.locator('#photoInfo').innerText()).length > 0);

  await page.locator('.mobile-nav-btn').nth(0).click();
  await page.waitForTimeout(350);
  await page.mouse.click(30, 30); // visible backdrop strip above the sheet
  await page.waitForTimeout(350);
  ok('backdrop closes the sheet', !(await page.evaluate(() => document.getElementById('controlsPanel').classList.contains('sheet-open'))));

  // Phase 24: PWA manifest and service worker registration (production build)
  const swRegistered = await page.waitForFunction(
    () => navigator.serviceWorker.getRegistration().then((r) => !!r && r.scope.includes('4173')),
    null,
    { timeout: 15000 },
  ).then(() => true).catch(() => false);
  ok('PWA service worker registered', swRegistered);
  const manifest = await page.evaluate(async () => {
    const res = await fetch('./manifest.webmanifest');
    const data = await res.json();
    return { name: data.name, display: data.display, has192: data.icons.some((i) => i.sizes === '192x192'), has512: data.icons.some((i) => i.sizes === '512x512') };
  });
  ok('PWA manifest with standalone display and icons', manifest.name === 'Photo Sheet Maker' && manifest.display === 'standalone' && manifest.has192 && manifest.has512, JSON.stringify(manifest));
  ok('version label shown in Other section', (await page.locator('#otherCard').innerText()).includes('v1.80'));

  const fatal = consoleErrors.filter(e => !/favicon|ERR_/i.test(e));
  ok('no console errors', fatal.length === 0, fatal.join(' | '));

  console.log(`\n${passed} e2e checks passed. Downloads in ${downloadsDir}`);
} finally {
  await browser.close();
  try {
    if (process.platform === 'win32') execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: 'ignore' });
    else server.kill();
  } catch { /* already gone */ }
}
