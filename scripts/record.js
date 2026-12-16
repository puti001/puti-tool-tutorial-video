const { chromium } = require('playwright-core');
const { serve } = require('./serve');
const fs = require('fs');
const EXE = './browsers/chrome-headless-shell/linux-159.0.8154.107/chrome-headless-shell-linux64/chrome-headless-shell';
const ALLOC = { s02: 6.5, s03: 7.5, s04: 6.5, s05: 6.5, s06: 9.5, s07: 8.0, s08: 7.0, s09: 5.5, s10: 6.5, s11: 7.0, s12: 6.5 };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const OVERLAY = `
(() => {
  const mk = () => {
    if (document.getElementById('robot-cursor')) return;
    const cur = document.createElement('div');
    cur.id = 'robot-cursor';
    cur.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 2 L20 12 L12.5 13.5 L16 21 L13 22.5 L9.5 15 L4 19 Z" fill="#fff" stroke="#111" stroke-width="1.6"/></svg>';
    cur.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 0 6px rgba(245,176,65,.95)) drop-shadow(0 2px 3px rgba(0,0,0,.45));transition:none;';
    const halo = document.createElement('div');
    halo.id = 'robot-halo';
    halo.style.cssText = 'position:fixed;left:0;top:0;width:56px;height:56px;border-radius:50%;z-index:2147483644;pointer-events:none;background:radial-gradient(circle,rgba(245,176,65,.38) 0%,rgba(245,176,65,.14) 55%,rgba(245,176,65,0) 72%);';
    document.documentElement.appendChild(halo);
    document.documentElement.appendChild(cur);
    const ring = document.createElement('div');
    ring.id = 'robot-ring';
    ring.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;border:4px solid #E53935;border-radius:14px;box-shadow:0 0 0 3px rgba(255,255,255,.85),0 0 18px rgba(229,57,53,.55);display:none;transition:all .35s ease;';
    const tag = document.createElement('div');
    tag.id = 'robot-tag';
    tag.style.cssText = 'position:absolute;left:-4px;top:-40px;background:#E53935;color:#fff;font:700 19px "Noto Sans CJK TC",sans-serif;padding:4px 14px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.3);';
    ring.appendChild(tag);
    document.documentElement.appendChild(ring);
    const __move = e => { cur.style.transform = 'translate(' + (e.clientX - 3) + 'px,' + (e.clientY - 2) + 'px)'; const h = document.getElementById('robot-halo'); if (h) h.style.transform = 'translate(' + (e.clientX - 28) + 'px,' + (e.clientY - 28) + 'px)'; }; addEventListener('mousemove', __move, true); addEventListener('pointermove', __move, true);
    addEventListener('mousedown', e => {
      [[64, '#E53935', 0], [96, '#F5B041', 110]].forEach(([size, color, delay]) => {
        const r = document.createElement('div');
        r.style.cssText = 'position:fixed;z-index:2147483645;pointer-events:none;border:4px solid ' + color + ';border-radius:50%;width:16px;height:16px;left:' + (e.clientX - 8) + 'px;top:' + (e.clientY - 8) + 'px;transition:all .55s ease-out;opacity:.95;box-shadow:0 0 14px ' + color + ';';
        document.documentElement.appendChild(r);
        setTimeout(() => requestAnimationFrame(() => { r.style.width = size + 'px'; r.style.height = size + 'px'; r.style.left = (e.clientX - size / 2) + 'px'; r.style.top = (e.clientY - size / 2) + 'px'; r.style.opacity = '0'; }), delay);
        setTimeout(() => r.remove(), 760 + delay);
      });
    }, true);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mk); else mk();
  window.__ring = (x, y, w, h, label) => {
    mk();
    const ring = document.getElementById('robot-ring');
    ring.style.display = 'block';
    ring.style.left = (x - 6) + 'px'; ring.style.top = (y - 6) + 'px';
    ring.style.width = (w + 4) + 'px'; ring.style.height = (h + 4) + 'px';
    document.getElementById('robot-tag').textContent = label || '';
    document.getElementById('robot-tag').style.display = label ? 'block' : 'none';
  };
  window.__unring = () => { const r = document.getElementById('robot-ring'); if (r) r.style.display = 'none'; };
  window.__marker = (on) => {
    let m = document.getElementById('robot-marker');
    if (!m) { m = document.createElement('div'); m.id = 'robot-marker'; m.style.cssText = 'position:fixed;inset:0;background:#FF00FF;z-index:2147483647;pointer-events:none;'; document.documentElement.appendChild(m); }
    m.style.display = on ? 'block' : 'none';
  };
})();
`;

(async () => {
  const server = await serve('/home/hatch/workspace/ts-spaces/puti-ai-ke-tang-bai-ban', 8321);
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  fs.rmSync('whiteboard-pilot/rec', { recursive: true, force: true });
  const ctx = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    recordVideo: { dir: 'whiteboard-pilot/rec', size: { width: 1600, height: 900 } },
    acceptDownloads: true,
  });
  await ctx.addInitScript(OVERLAY);
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8321/', { waitUntil: 'load' });
  await page.waitForTimeout(1800);
  await page.mouse.move(800, 620);

  const scenes = [];
  const events = [];
  let boardT0 = null;
  const nowT = () => boardT0 ? (Date.now() - boardT0) / 1000 : 0;
  let offset = 0;
  async function scene(id, fn) {
    const t0 = Date.now();
    await fn();
    const used = (Date.now() - t0) / 1000;
    const alloc = ALLOC[id];
    if (used < alloc) await sleep((alloc - used) * 1000);
    else console.log('WARN overrun', id, used.toFixed(2), '>', alloc);
    const dur = Math.max(used, alloc);
    scenes.push({ id, start: Math.round(offset*100)/100, alloc: Math.round(dur*100)/100 });
    offset += dur;
    console.log(id, 'used', used.toFixed(2), 'alloc', alloc);
  }
  async function ringOf(locator, label) {
    const box = await locator.boundingBox();
    if (!box) throw new Error('no box for ' + label);
    await page.evaluate(([x, y, w, h, l]) => window.__ring(x, y, w, h, l), [box.x, box.y, box.width, box.height, label]);
    events.push({ type: 'focus', t: nowT(), cx: box.x + box.width / 2, cy: box.y + box.height / 2, w: box.width, h: box.height });
    return box;
  }
  async function moveTo(box, steps = 26) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps });
  }
  async function clickLoc(locator, label, holdMs = 700) {
    const box = await ringOf(locator, label);
    await moveTo(box);
    await sleep(holdMs);
    events.push({ type: 'click', t: nowT() });
    await page.mouse.down(); await sleep(120); await page.mouse.up();
    await sleep(350);
    return box;
  }
  async function dragPath(points, stepMs = 55) {
    await page.mouse.move(points[0][0], points[0][1], { steps: 18 });
    await sleep(250);
    await page.mouse.down();
    for (const [x, y] of points.slice(1)) {
      await page.mouse.move(x, y);
      await sleep(stepMs);
    }
    await page.mouse.up();
    await sleep(400);
  }
  const ellipse = (cx, cy, rx, ry, n = 26) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
    });

  // marker flash = board video t0
  await page.evaluate(() => window.__marker(true));
  await sleep(500);
  await page.evaluate(() => window.__marker(false));
  boardT0 = Date.now();

  await scene('s02', async () => {
    const btn = page.getByRole('button', { name: /開啟 PDF/ });
    const box = await ringOf(btn, '1 開啟檔案');
    await moveTo(box, 34);
    await sleep(1400);
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser', { timeout: 10000 }),
      (async () => { events.push({ type: 'click', t: nowT() }); await page.mouse.down(); await sleep(120); await page.mouse.up(); })(),
    ]);
    await page.evaluate(() => window.__unring());
    await chooser.setFiles('whiteboard-pilot/demo-page.png');
    await page.waitForTimeout(1600);
    await page.evaluate(() => window.__unring());
    await page.mouse.move(800, 620, { steps: 16 });
  });

  await scene('s03', async () => {
    for (const name of ['筆', '螢光筆', '橡皮擦', '雷射筆']) {
      const box = await ringOf(page.getByRole('button', { name, exact: true }), '');
      await moveTo(box, 16);
      await sleep(1050);
    }
    await page.evaluate(() => window.__unring());
  });

  await scene('s04', async () => {
    await clickLoc(page.locator('button[title="顏色 #dc2626"]'), '2 選紅筆', 600);
    await page.evaluate(() => window.__unring());
    events.push({ type: 'focus', t: nowT(), cx: 680, cy: 500, w: 700, h: 160, hold: 2.6, zoom: 1.45 });
    await dragPath(ellipse(680, 500, 320, 54), 38);
  });

  await scene('s05', async () => {
    await clickLoc(page.getByRole('button', { name: '螢光筆', exact: true }), '3 螢光筆', 600);
    await clickLoc(page.locator('button[title="顏色 #facc15"]'), '', 450);
    await page.evaluate(() => window.__unring());
    events.push({ type: 'focus', t: nowT(), cx: 665, cy: 720, w: 700, h: 150, hold: 2.2, zoom: 1.45 });
    await dragPath([[385, 722], [560, 718], [760, 724], [945, 720]], 160);
  });

  await scene('s06', async () => {
    await clickLoc(page.getByRole('button', { name: '雷射筆', exact: true }), '4 雷射筆', 600);
    await page.evaluate(() => window.__unring());
    await dragPath(ellipse(745, 330, 195, 56, 24), 45);
    await sleep(1600);
  });

  await scene('s07', async () => {
    await clickLoc(page.getByRole('button', { name: '橡皮擦', exact: true }), '5 橡皮擦', 600);
    await page.evaluate(() => window.__unring());
    await dragPath([[640, 722], [700, 720]], 200);
    await sleep(800);
    await clickLoc(page.locator('button[title="復原（Ctrl+Z）"]'), '復原救回', 800);
    await page.evaluate(() => window.__unring());
  });

  await scene('s08', async () => {
    await clickLoc(page.getByRole('button', { name: '空白頁', exact: true }), '6 加空白頁', 700);
    await page.evaluate(() => window.__unring());
    await page.waitForTimeout(600);
    await clickLoc(page.getByRole('button', { name: '筆', exact: true }), '', 400);
    await clickLoc(page.locator('button[title="顏色 #2563eb"]'), '', 400);
    await page.evaluate(() => window.__unring());
    // draw a big check mark as board writing
    events.push({ type: 'focus', t: nowT(), cx: 800, cy: 510, w: 560, h: 380, hold: 2.4, zoom: 1.4 });
    await dragPath([[620, 520], [730, 640], [980, 380]], 90);
  });

  await scene('s09', async () => {
    await clickLoc(page.locator('button[title="上一頁（←）"]'), '7 翻頁', 800);
    await page.evaluate(() => window.__unring());
    await page.mouse.move(800, 620, { steps: 14 });
  });

  await scene('s10', async () => {
    await clickLoc(page.getByRole('button', { name: '收合工具列', exact: true }), '8 收合工具列', 900);
    await page.evaluate(() => window.__unring());
    await page.waitForTimeout(2000);
    const expand = page.getByRole('button', { name: /展開工具列|工具列/ }).first();
    if (await expand.count()) { await expand.click().catch(() => {}); }
    await page.waitForTimeout(800);
    const pdfVisible = await page.getByRole('button', { name: 'PDF', exact: true }).isVisible().catch(() => false);
    console.log('after expand, PDF visible:', pdfVisible);
  });

  await scene('s11', async () => {
    const pdfBtn = page.getByRole('button', { name: 'PDF', exact: true });
    const box = await ringOf(pdfBtn, '9 匯出 PDF');
    await moveTo(box, 22);
    await sleep(1300);
    const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    events.push({ type: 'click', t: nowT() });
    await page.mouse.down(); await sleep(120); await page.mouse.up();
    const download = await dl;
    console.log('download:', download ? await download.suggestedFilename() : 'none');
    await sleep(900);
    await ringOf(page.getByRole('button', { name: '本頁 PNG', exact: true }), '或存圖片');
    await sleep(1200);
    await page.evaluate(() => window.__unring());
  });

  await scene('s12', async () => {
    await clickLoc(page.getByRole('button', { name: '首頁', exact: true }), '10 自動保存', 800);
    await page.waitForTimeout(1100);
    const note = page.getByText('demo-page').last();
    if (await note.count()) {
      const box = await note.boundingBox();
      if (box && box.y > 200) {
        await page.evaluate(([x, y, w, h]) => window.__ring(x, y, w, h, '最近的筆記'), [box.x - 8, box.y - 8, Math.min(box.width + 16, 560), box.height + 16]);
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 20 });
      }
    }
    await sleep(1400);
    await page.evaluate(() => window.__unring());
  });

  await sleep(400);
  await ctx.close();
  await browser.close();
  server.close();
  fs.writeFileSync('whiteboard-pilot/events.json', JSON.stringify(events, null, 1));
  fs.writeFileSync('whiteboard-pilot/scenes.json', JSON.stringify({ scenes, boardDur: offset }, null, 1));
  console.log('board duration', offset);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
