const { chromium } = require('playwright');
const out = process.argv[2];
const API = 'http://localhost:8080/v1';
const call = async (method, path, token, body) => {
  const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  if (!r.ok) throw new Error(method + ' ' + path + ' ' + r.status + ' ' + t);
  return t ? JSON.parse(t) : null;
};
const user = async (id, name, role) => { const tok = (await call('POST', '/auth/dev', null, { id_token: `dev:${id}:${name}` })).access_token; await call('POST', '/me/onboarding', tok, { display_name: name, role, locale: 'zh-TW' }); return tok; };
const range = () => `from=${new Date().toISOString()}&to=${new Date(Date.now() + 14 * 864e5).toISOString()}`;
const PLACE = '城東運動中心 2F';
(async () => {
  const coach = await user('demo-coach', '陳教練', 'provider');
  await call('PATCH', '/provider/settings', coach, { title: '教練', require_approval: false });
  for (const wd of [0, 1, 2, 3, 4, 5, 6]) await call('POST', '/provider/templates', coach, { weekday: wd, start_time: '18:00', end_time: '21:00', slot_minutes: 60, location: PLACE });
  const pil = await user('demo-coach2', '林老師', 'provider');
  await call('PATCH', '/provider/settings', pil, { title: '老師', require_approval: false });
  for (const wd of [0, 1, 2, 3, 4, 5, 6]) await call('POST', '/provider/templates', pil, { weekday: wd, start_time: '09:00', end_time: '12:00', slot_minutes: 60, location: '河濱皮拉提斯教室' });
  const an = await user('demo-an', '小安', 'client');
  const ming = await user('demo-ming', '王小明', 'client');
  const mei = await user('demo-mei', '李小美', 'client');
  const cc = (await call('GET', '/me/invite', coach)).code;
  for (const t of [an, ming, mei]) await call('POST', '/pairings', t, { code: cc });
  await call('POST', '/pairings', an, { code: (await call('GET', '/me/invite', pil)).code });
  const cps = await call('GET', '/pairings', coach);
  for (const [name, n] of [['小安', 10], ['王小明', 8], ['李小美', 1]]) await call('POST', `/pairings/${cps.find((x) => x.display_name === name).id}/credits`, coach, { set: n, note: '示範資料' });
  const coachId = (await call('GET', '/pairings', an)).find((x) => x.display_name === '陳教練').user_id;
  const slots = (await call('GET', `/providers/${coachId}/slots?${range()}`, ming)).filter((s) => s.available);
  const mei1 = await call('POST', '/bookings', mei, { slot_id: slots[1].id });
  await call('POST', `/bookings/${mei1.id}/cancel`, mei, { reason: '臨時要加班，抱歉' });
  await call('POST', '/bookings', ming, { slot_id: slots[0].id });
  await call('POST', '/bookings', ming, { slot_id: slots[5].id });
  await call('POST', '/bookings', mei, { slot_id: slots[7].id });
  const pid = (await call('GET', '/pairings', an)).find((x) => x.display_name === '林老師').user_id;
  const ps = (await call('GET', `/providers/${pid}/slots?${range()}`, an)).filter((s) => s.available);
  await call('POST', '/bookings', an, { slot_id: ps[4].id });

  const b = await chromium.launch({ args: ['--force-device-scale-factor=2'] });
  const login = async (id, name, opts = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'zh-TW', colorScheme: 'light', ...opts });
    const page = await ctx.newPage();
    await page.goto('http://localhost:8081/'); await page.waitForTimeout(1500);
    await page.getByPlaceholder('coach1').fill(id); await page.getByPlaceholder(/陳教練|Coach/).fill(name);
    await page.getByRole('button', { name: /^(登入|Sign in)$/ }).click(); await page.waitForTimeout(2500);
    // the in-app notification ask is not part of the demo
    const x = page.getByRole('button', { name: '以後再說' });
    if (await x.count()) { await x.first().click(); await page.waitForTimeout(600); }
    return { ctx, page };
  };
  const shot = async (page, n) => { await page.waitForTimeout(1000); await page.screenshot({ path: `${out}/${n}.png` }); };
  const pickCoach = async (page) => { await page.getByRole('button', { name: '陳教練' }).first().click(); await page.waitForTimeout(1500); };

  // screenshots 1-2: the list and the confirm sheet (not confirmed here)
  const s = await login('demo-an', '小安');
  await s.page.goto('http://localhost:8081/schedule'); await s.page.waitForTimeout(2500);
  await pickCoach(s.page);
  await shot(s.page, 'coach-1');
  await s.page.getByRole('button', { name: /到/ }).nth(1).click();
  await shot(s.page, 'coach-2');
  await s.page.getByRole('button', { name: '先不要' }).click();

  // video: the whole flow, confirmed
  // video: screencast frames at 2x, so the app fills the whole video
  const v = await login('demo-an', '小安');
  const fs = require('fs');
  fs.mkdirSync(out + '/frames', { recursive: true });
  const cdp = await v.ctx.newCDPSession(v.page);
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => {
    const n = String(frames.length).padStart(5, '0');
    fs.writeFileSync(`${out}/frames/${n}.jpg`, Buffer.from(f.data, 'base64'));
    frames.push({ n, t: f.metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
  // reopen the app: a cold start plays the logo intro
  await v.page.goto('http://localhost:8081/');
  await v.page.waitForTimeout(4200);
  await v.page.getByRole('button', { name: '約下一堂' }).click(); await v.page.waitForTimeout(1800);
  await pickCoach(v.page);
  await v.page.waitForTimeout(800);
  await v.page.getByRole('button', { name: /到/ }).nth(1).click(); await v.page.waitForTimeout(2200);
  await v.page.getByRole('button', { name: '預約這堂課' }).click(); await v.page.waitForTimeout(2200);
  await v.page.getByText('今日', { exact: true }).last().click(); await v.page.waitForTimeout(3000);
  await cdp.send('Page.stopScreencast');
  // ffmpeg concat list: each frame shown until the next one arrived
  const end = frames[frames.length - 1].t + 0.5;
  const list = frames.map((f, i) => `file '${out}/frames/${f.n}.jpg'\nduration ${((i + 1 < frames.length ? frames[i + 1].t : end) - f.t).toFixed(4)}`).join('\n');
  fs.writeFileSync(out + '/frames.txt', list + `\nfile '${out}/frames/${frames[frames.length - 1].n}.jpg'\n`);
  await v.ctx.close();

  // screenshot 3: Today after booking
  await s.page.goto('http://localhost:8081/'); await s.page.waitForTimeout(2500);
  await shot(s.page, 'coach-3');
  // screenshot 4: the coach's day
  const c = await login('demo-coach', '陳教練');
  await c.page.goto('http://localhost:8081/'); await c.page.waitForTimeout(2500);
  await shot(c.page, 'coach-4');
  await c.page.goto('http://localhost:8081/people'); await c.page.waitForTimeout(2500);
  await shot(c.page, 'extra-people');
  await b.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
