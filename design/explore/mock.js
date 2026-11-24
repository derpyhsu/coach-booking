// Renders the Today screen in three directions, light and dark, at 390x844.
// node mock.js <outdir>
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const NM = path.resolve(__dirname, '../../app/node_modules/@expo-google-fonts');
const fonts = `
@font-face{font-family:Num;font-weight:800;font-style:italic;src:url(file://${NM}/barlow-condensed/800ExtraBold_Italic/BarlowCondensed_800ExtraBold_Italic.ttf)}
@font-face{font-family:Num;font-weight:700;font-style:italic;src:url(file://${NM}/barlow-condensed/700Bold_Italic/BarlowCondensed_700Bold_Italic.ttf)}
@font-face{font-family:Num;font-weight:600;font-style:normal;src:url(file://${NM}/barlow-condensed/600SemiBold/BarlowCondensed_600SemiBold.ttf)}
@font-face{font-family:Icon;src:url(file://${NM}/material-symbols/400Regular/MaterialSymbols_400Regular.ttf)}
*{box-sizing:border-box;margin:0;padding:0}
body{width:390px;height:844px;overflow:hidden;font-family:'Noto Sans TC',sans-serif;background:var(--bg);color:var(--text);-webkit-font-smoothing:antialiased;position:relative}
.i{font-family:Icon;font-size:22px;line-height:1;font-weight:400;display:inline-block;vertical-align:middle}
.num{font-family:Num;font-style:italic;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.2px}
.tabs{position:absolute;left:0;right:0;bottom:0;height:72px;background:var(--card);border-top:1px solid var(--border);display:flex}
.tabs div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;color:var(--sub)}
.tabs .on{color:var(--text);font-weight:700}
.tabs .on:before{content:'';width:20px;height:3px;border-radius:2px;background:var(--accent);margin-bottom:4px}
.status{height:28px}
`;
const light = { bg: '#F3F5F9', card: '#FFFFFF', text: '#10172A', sub: '#586274', border: '#E3E7EE', outline: '#D5DBE5', ink: '#16223A', inkSub: '#AEB8CC', accent: '#FF6A2B', onAccent: '#16223A', accentText: '#B03A0A', accentSoft: '#FFE3D4', primary: '#16223A', onPrimary: '#FFFFFF', raised: '#FFFFFF', tint: '#E9EDF4' };
const dark = { bg: '#0C1220', card: '#161E30', text: '#EEF1F6', sub: '#A3ADBF', border: '#252F45', outline: '#36425C', ink: '#1C2A4A', inkSub: '#B4BED2', accent: '#FF7A3D', onAccent: '#16223A', accentText: '#FF9C6B', accentSoft: '#3A2418', primary: '#EEF1F6', onPrimary: '#10172A', raised: '#1B2438', tint: '#1E273B' };
const vars = (p) => ':root{' + Object.entries(p).map(([k, v]) => `--${k}:${v}`).join(';') + '}';
const tabs = `<div class="tabs"><div class="on"><span class="i">today</span>今日</div><div><span class="i">calendar_month</span>課表</div><div><span class="i">group</span>學生</div></div>`;

// Shared pieces (round 2): 48 high buttons; tab indicator does not push icons.
const shared = `<style>
.btns{display:flex;gap:8px}.btn{flex:1;height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700}
.b1{border:1.5px solid var(--outline);background:var(--card);color:var(--text)}.b2{background:var(--primary);color:var(--onPrimary)}
.tabs .on:before{position:absolute;top:0}.tabs div{position:relative}
.t{font-variant-numeric:tabular-nums;font-weight:500}
.ask{background:var(--accentSoft);border-radius:14px;padding:16px}
.ask .h{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--accentText)}
.ask .m{font-size:17px;font-weight:700;margin-top:6px;line-height:24px}.ask .s{font-size:14px;color:var(--sub);margin:2px 0 14px}
</style>`;
const ask = `<div class="ask"><div class="h"><span class="i" style="font-size:18px">pending_actions</span>等您回覆・1</div><div class="m">王小明想取消今天 19:00</div><div class="s">原因：臨時要加班，抱歉</div><div class="btns"><div class="btn b1">不同意</div><div class="btn b2">同意取消</div></div></div>`;

// ---------- A. 起跑線: the next class as a hero card ----------
const A = shared + `<style>
.hd{display:flex;justify-content:space-between;align-items:flex-end;padding:8px 20px 16px}
.date{font-size:13px;color:var(--sub)} h1{font-size:24px;font-weight:900;line-height:30px}
.av{width:44px;height:44px;border-radius:22px;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700}
.hero{margin:0 20px;border-radius:16px;background:var(--ink);position:relative;overflow:hidden;color:#fff;padding:18px 20px 20px 40px}
.hero .line{position:absolute;left:4px;top:-10px;bottom:-10px;width:8px;background:var(--accent);transform:skewX(-14deg)}
.eb{display:flex;justify-content:space-between;font-size:13px;font-weight:700;color:var(--inkSub)}.eb b{color:#FF9C6B}
.tm{display:flex;align-items:baseline;gap:8px;margin-top:4px}.big{font-size:60px;line-height:64px}.until{font-size:17px;color:var(--inkSub)}
.who{font-size:17px;font-weight:700;margin-top:2px}.where{font-size:14px;color:var(--inkSub);margin-top:2px}
.sec{display:flex;justify-content:space-between;padding:28px 20px 4px;font-size:15px;font-weight:700}.sec span{font-weight:400;color:var(--sub);font-size:13px}
.wrap{margin:16px 20px 0}
.row{display:flex;align-items:center;gap:16px;margin:0 20px;height:60px;border-bottom:1px solid var(--border)}
.row .t{width:48px;font-size:15px}.row .t small{display:block;font-size:12px;color:var(--sub);font-weight:400}.row .nm{flex:1;font-size:15px}.row .lc{font-size:13px;color:var(--sub)}
</style><div class="status"></div>
<div class="hd"><div><div class="date">11 月 24 日 星期二</div><h1>今日</h1></div><div class="av">陳</div></div>
<div class="hero"><div class="line"></div><div class="eb"><span>下一堂</span><b>83 分鐘後</b></div><div class="tm"><span class="num big">18:00</span><span class="until">到 19:00</span></div><div class="who">Amy</div><div class="where">大安館・重訓區</div></div>
<div class="wrap">${ask}</div>
<div class="sec">之後的課<span>本週還有 4 堂</span></div>
<div class="row"><span class="t">19:00<small>今天</small></span><span class="nm">王小明・申請取消中</span><span class="lc">大安館</span></div>
<div class="row"><span class="t">19:00<small>11/25 三</small></span><span class="nm">Amy</span><span class="lc">大安館</span></div>
<div class="row"><span class="t">18:00<small>11/26 四</small></span><span class="nm">王小明</span><span class="lc">大安館</span></div>
${tabs}`;

// ---------- B. 日程: the day as a timeline, no hero card ----------
const B = shared + `<style>
.hd{padding:8px 20px 0;display:flex;justify-content:space-between;align-items:center}
.d{font-size:15px;font-weight:700}.d span{color:var(--sub);font-weight:400}
.av{width:40px;height:40px;border-radius:20px;border:1.5px solid var(--outline);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px}
.sum{padding:4px 20px 16px;font-size:22px;font-weight:900;line-height:30px}.sum em{font-style:normal;color:var(--accentText)}
.wrap{margin:0 20px 20px}
.it{display:flex;position:relative;padding-left:20px}
.it .tm{width:96px;flex:none}.it .bd{flex:1;padding:0 20px 20px 0;border-left:2px solid var(--border);padding-left:18px;position:relative}
.it:last-child .bd{border-left-color:transparent}
.it .bd:before{content:'';position:absolute;left:-7px;top:10px;width:8px;height:8px;border-radius:6px;border:2px solid var(--sub);background:var(--bg)}
.it.next .bd:before{border-color:var(--accent);background:var(--accent);width:10px;height:10px;left:-8px;top:14px}
.it .nm{font-size:15px;font-weight:700;line-height:22px}.it .s{font-size:13px;color:var(--sub)}
.it.next .tm .num{font-size:36px;line-height:40px}.it.next .nm{font-size:17px;margin-top:8px}
.it .tm .t{font-size:15px;line-height:22px;color:var(--sub);padding-top:2px;display:block}
.tag{font-size:12px;font-weight:700;color:var(--accentText);background:var(--accentSoft);padding:2px 6px;border-radius:6px;margin-left:6px}
.h2{display:flex;align-items:baseline;gap:8px;margin:12px 20px 0;padding-bottom:8px;border-bottom:1px solid var(--border);font-size:15px;font-weight:700}.h2 span{font-size:13px;color:var(--sub);font-weight:400}
.r{display:flex;margin:0 20px;height:52px;align-items:center;font-size:15px;border-bottom:1px solid var(--border)}.r .t{width:96px}.r .lc{margin-left:auto;font-size:13px;color:var(--sub)}
</style><div class="status"></div>
<div class="hd"><div class="d">11 月 24 日 <span>星期二</span></div><div class="av">陳</div></div>
<div class="sum">今天 2 堂課，<br>下一堂 <em>83 分鐘後</em>。</div>
<div class="wrap">${ask}</div>
<div class="it next"><span class="tm"><span class="num">18:00</span></span><div class="bd"><div class="nm">Amy</div><div class="s">到 19:00・大安館・重訓區</div></div></div>
<div class="it"><span class="tm"><span class="t">19:00</span></span><div class="bd"><div class="nm">王小明<span class="tag">申請取消中</span></div><div class="s">到 20:00・大安館・重訓區</div></div></div>
<div class="h2">明天<span>11/25 星期三</span></div>
<div class="r"><span class="t">19:00</span>Amy<span class="lc">大安館・重訓區</span></div>
${tabs}`;

// ---------- C. 週條: a week strip drives the page; days as grouped cards ----------
const C = shared + `<style>
.hd{display:flex;justify-content:space-between;align-items:center;padding:8px 20px 12px}
h1{font-size:24px;font-weight:900;line-height:30px}.hi{font-size:13px;color:var(--sub)}
.av{width:44px;height:44px;border-radius:22px;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700}
.wk{display:flex;gap:4px;padding:0 20px 16px}
.wk div{flex:1;height:68px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:12px;color:var(--sub)}
.wk b{font-size:17px;color:var(--text);font-weight:700;font-variant-numeric:tabular-nums}
.wk i{width:5px;height:5px;border-radius:3px;background:var(--sub);opacity:.6}.wk .x i{opacity:0}
.wk .on{background:var(--primary);color:var(--onPrimary)}.wk .on b{color:var(--onPrimary)}.wk .on i{background:var(--accent);opacity:1}
.card{margin:0 20px 12px;background:var(--card);border-radius:16px;padding:4px 16px}
.wrap{margin:0 20px 12px}
.st{display:flex;justify-content:space-between;align-items:center;margin:8px 20px 8px;font-size:15px;font-weight:700}.st span{font-size:13px;color:var(--sub);font-weight:400}
.c1{display:flex;gap:14px;align-items:center;padding:14px 0}.c1+.c1{border-top:1px solid var(--border)}
.blk{width:56px;height:56px;border-radius:12px;background:var(--tint);display:flex;flex-direction:column;align-items:center;justify-content:center}
.blk .num{font-size:24px;line-height:26px}.blk small{font-size:11px;color:var(--sub)}
.c1.next .blk{background:var(--accent);color:var(--onAccent)}.c1.next .blk small{color:var(--onAccent)}
.c1 .nm{font-size:15px;font-weight:700}.c1 .s{font-size:13px;color:var(--sub)}.c1 .in{margin-left:auto;font-size:13px;font-weight:700;color:var(--accentText)}
</style><div class="status"></div>
<div class="hd"><div><div class="hi">陳教練</div><h1>11 月 第 4 週</h1></div><div class="av">陳</div></div>
<div class="wk"><div>一<b>23</b><i></i></div><div class="on">二<b>24</b><i></i></div><div>三<b>25</b><i></i></div><div>四<b>26</b><i></i></div><div>五<b>27</b><i></i></div><div class="x">六<b>28</b><i></i></div><div class="x">日<b>29</b><i></i></div></div>
<div class="wrap">${ask}</div>
<div class="st">今天・2 堂<span>11/24 星期二</span></div>
<div class="card"><div class="c1 next"><span class="blk"><span class="num">18</span><small>:00</small></span><div><div class="nm">Amy</div><div class="s">到 19:00・大安館</div></div><span class="in">83 分鐘後</span></div>
<div class="c1"><span class="blk"><span class="num">19</span><small>:00</small></span><div><div class="nm">王小明</div><div class="s">到 20:00・申請取消中</div></div></div></div>
${tabs}`;

(async () => {
  const out = process.argv[2];
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  for (const [name, html] of Object.entries({ A, B, C }))
    for (const [tn, p] of Object.entries({ light, dark })) {
      const f = path.join(out, `today-${name}-${tn}.html`);
      require('fs').writeFileSync(f, `<!doctype html><meta charset=utf-8><style>${fonts}${vars(p)}</style>${html}`);
      await page.goto('file://' + path.resolve(f));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/today-${name}-${tn}.png` });
    }
  await b.close();
})();
