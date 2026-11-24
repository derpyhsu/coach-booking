const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { C, NAVY } = require('./concepts');
const dir = __dirname;
const svg = (k, { bg = true, mono = false, size = 1024 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${bg ? `<rect width="1024" height="1024" fill="${NAVY}"/>` : ''}${C[k](mono)}</svg>`;
(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  const shoot = async (html, file, w = 1024, h = 1024, transparent = false) => {
    await page.setViewportSize({ width: w, height: h });
    fs.writeFileSync(path.join(dir, '_t.html'), `<html><body style="margin:0;background:${transparent ? 'transparent' : '#fff'}">${html}</body></html>`);
    await page.goto('file://' + path.join(dir, '_t.html'));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(dir, file), omitBackground: transparent });
  };
  const keys = process.argv[2] ? process.argv[2].split(',') : Object.keys(C);
  if (process.argv[3] === 'final') {
    const k = keys[0];
    await shoot(svg(k), 'icon.png');
    await shoot(svg(k, { bg: false }), 'android-icon-foreground.png', 1024, 1024, true);
    await shoot(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${NAVY}"/></svg>`, 'android-icon-background.png');
    await shoot(svg(k, { bg: false, mono: true }), 'android-icon-monochrome.png', 1024, 1024, true);
    await shoot(svg(k, { bg: false }), 'splash-icon.png', 1024, 1024, true);
    await shoot(svg(k, { size: 48 }), 'favicon.png', 48, 48);
  } else {
    // preview sheet: each concept as full square, circle mask, squircle, and small sizes
    const rows = keys.map((k) => `
      <div style="display:flex;align-items:center;gap:28px;margin-bottom:28px">
        <b style="font:700 40px sans-serif;width:50px">${k}</b>
        <div style="width:240px;height:240px">${svg(k, { size: 240 })}</div>
        <div style="width:240px;height:240px;border-radius:50%;overflow:hidden">${svg(k, { size: 240 })}</div>
        <div style="width:240px;height:240px;border-radius:30%;overflow:hidden">${svg(k, { size: 240 })}</div>
        <div style="width:96px;height:96px;border-radius:50%;overflow:hidden">${svg(k, { size: 96 })}</div>
        <div style="width:48px;height:48px;border-radius:50%;overflow:hidden">${svg(k, { size: 48 })}</div>
        <div style="width:96px;height:96px;border-radius:50%;overflow:hidden;background:#C9D3E6">${svg(k, { bg: false, mono: true, size: 96 })}</div>
      </div>`).join('');
    await shoot(`<div style="padding:28px;background:#F3F5F9">${rows}</div>`, 'preview.png', 1240, 28 + keys.length * 268 + 28);
  }
  await b.close();
})();
