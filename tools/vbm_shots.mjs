import { chromium } from '/home/claude/.npm-global/lib/node_modules/playwright/index.mjs';
const O='/home/claude/work/shots/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const auth = () => { localStorage.setItem('biw-auth', JSON.stringify({ app: 'admin', username: 'hoadmin', token: 'tok-hoadmin' })); };
// HTML dashboard mobile
let c = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
let p = await c.newPage(); await p.goto('file:///home/claude/site-branch/vbm-dashboard.html'); await p.waitForTimeout(2500);
for (const pg of ['home', 'man', 'sales', 'wod', 'tbl', 'more']) {
  await p.click(`#nav [data-p="${pg}"]`); await p.waitForTimeout(900);
  await p.screenshot({ path: O + 'm_' + pg + '.png' }); await p.screenshot({ path: O + 'f_' + pg + '.png', fullPage: true });
}
await c.close();
c = await b.newContext({ viewport: { width: 1440, height: 900 } }); p = await c.newPage();
await p.goto('file:///home/claude/site-branch/vbm-dashboard.html'); await p.waitForTimeout(2500);
await p.screenshot({ path: O + 'd_home.png' });
await p.click('#nav [data-p="man"]'); await p.waitForTimeout(900); await p.screenshot({ path: O + 'd_man.png' });
await p.click('#nav [data-p="wod"]'); await p.waitForTimeout(900); await p.screenshot({ path: O + 'd_wod.png' });
await c.close();
// app tool + agile bi
c = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 }); await c.addInitScript(auth);
p = await c.newPage(); await p.goto('http://localhost:8795/vbmmis.html'); await p.waitForTimeout(2500); await p.screenshot({ path: O + 'a_mis.png' });
const tabs = await p.$$eval('button', bs => bs.map(x => x.textContent.trim()).filter(t => t.length < 30)); console.log(tabs.slice(0, 30).join(' | '));
for (const [t, f] of [['Upload', 'a_upload'], ['Formulas', 'a_formulas'], ['Settings', 'a_settings']]) {
  const el = await p.$(`button:has-text("${t}")`); if (el) { await el.click(); await p.waitForTimeout(900); await p.screenshot({ path: O + f + '.png' }); }
}
p = await c.newPage(); await p.goto('http://localhost:8795/agilesql.html'); await p.waitForTimeout(2000);
const v = await p.$('[data-t="vbm"]'); if (v) { await v.click(); await p.waitForTimeout(1200); }
await p.screenshot({ path: O + 'a_agile.png' });
await b.close();
