// Builds the share picture and the app icon from the game's own art. usage: node tools/art/og.js
import { createRequire } from 'node:module';
import { serve } from '../serve.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve(0);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${base}/404-none`);
await page.setContent(`<base href="${base}/"><link rel="stylesheet" href="src/ui/style.css"><body dir="rtl" style="position:static;width:1200px;height:630px;background:url(assets/ui/title-landscape.webp) center 32%/cover">
<div style="position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:6px;padding-bottom:18px">
<img src="assets/ui/logo.webp" style="width:500px;filter:drop-shadow(0 10px 14px rgba(18,22,70,.4))">
<div style="padding:8px 30px 11px;border-radius:32px;background:#1b2150;color:#fff;box-shadow:0 0 0 5px #fff;font:600 36px Fredoka">הוא מכריז, אתם גוררים.</div>
<div style="margin-top:12px;padding:3px 18px 5px;border-radius:16px;background:rgba(255,250,238,.92);font:500 20px Rubik">משחק סאטירי · רעיון ויצירה: <b>שרי אייזנבך</b></div></div>`);
await page.waitForLoadState('networkidle');
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'assets/ui/og.jpg', type: 'jpeg', quality: 86 });
await page.setViewportSize({ width: 192, height: 192 });
await page.setContent(`<base href="${base}/"><body style="margin:0;width:192px;height:192px;overflow:hidden;background:radial-gradient(circle at 50% 35%,#4c7fd8,#1b2150)"><div style="position:absolute;left:-26px;top:10px;width:370px;height:463px;transform:scale(.62);transform-origin:16% 0;background:url(assets/sprites/trump.webp) 0 0 no-repeat"></div>`);
await page.waitForLoadState('networkidle');
await page.screenshot({ path: 'assets/ui/icon-192.png' });
await browser.close();
server.close();
