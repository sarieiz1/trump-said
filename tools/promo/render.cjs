// Renders the two promo videos from the recorded shots.
// usage: node tools/promo/render.cjs <rawDir> <workDir> [sq|v|all|sq-calm,v-calm] [--stills n,n,...]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const [raw, work, which = 'all'] = process.argv.slice(2);
const si = process.argv.indexOf('--stills');
const stills = si > 0 ? process.argv[si + 1].split(',').map(Number) : null;
const NAMES = { sq: 'trump-said-linkedin-1x1', v: 'trump-said-whatsapp-9x16', 'sq-calm': 'trump-said-linkedin-1x1-calm', 'v-calm': 'trump-said-whatsapp-9x16-calm' };
const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.css': 'text/css' };
const FONTS = fs.readdirSync(path.join(root, 'assets/fonts')).filter((f) => f.endsWith('.woff2'));
const css = fs.readFileSync(path.join(root, 'src/ui/style.css'), 'utf8').match(/@font-face\s*{[^}]*}/g).join('\n').replace(/url\(["']?\.\.\/\.\.\//g, 'url(/');

async function openPage(browser, file, html) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.log('page error', e.message); process.exitCode = 1; });
  await page.route('http://promo.local/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname);
    if (p === '/') return route.fulfill({ contentType: 'text/html', body: html });
    const f = p.startsWith('/raw/') ? path.join(raw, p.slice(5)) : p === '/edit.js' ? path.join(__dirname, 'edit.js') : path.join(root, p);
    route.fulfill({ contentType: TYPES[path.extname(f)] ?? 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.goto('http://promo.local/');
  return page;
}
const HTML = `<!doctype html><meta charset="utf-8"><style>${css}</style><canvas></canvas><script src="/edit.js"></script>`;

/** The game's own synthesiser, rendered offline: its music and the sounds heard during recording. */
async function audio(page, plan) {
  return page.evaluate(async ({ events, seconds, music }) => {
    const { Audio } = await import('/src/audio.js');
    const rate = 48000;
    const off = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    let now = 0;
    Object.defineProperty(off, 'currentTime', { get: () => now });
    Object.defineProperty(off, 'state', { get: () => 'running' });
    window.AudioContext = function () { return off; };
    let tick = null;
    window.setInterval = (fn) => { tick = fn; return 1; };
    window.clearInterval = () => {};
    const a = new Audio({});
    a.unlock();
    a.bus.gain.value = 0.2;
    a.startMusic(music);
    for (now = 0; now < seconds - 0.5; now += 0.12) tick();
    for (const e of events) {
      now = e.t;
      if (e.name === 'talk') { a.stopTalk = null; a.talk(e.ms); }
      else if (e.name === 'whoosh') a.noise({ f: 500, to: 3200, ms: 220, v: 0.09 });
      else a.play(e.name);
    }
    a.master.gain.setValueAtTime(0.9, seconds - 0.8);
    a.master.gain.linearRampToValueAtTime(0.0001, seconds - 0.05);
    const buf = await off.startRendering();
    const [l, r] = [buf.getChannelData(0), buf.getChannelData(1)];
    const data = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
      data[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767;
      data[i * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767;
    }
    const bytes = new Uint8Array(data.buffer);
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(s);
  }, plan);
}

async function make(browser, fmt) {
  const dir = path.join(work, fmt);
  fs.mkdirSync(dir, { recursive: true });
  const pages = [await openPage(browser, '', HTML), await openPage(browser, '', HTML)];
  const [total] = await Promise.all(pages.map((p) => p.evaluate((f) => window.setup(f), fmt)));
  const list = stills?.filter((n) => n < total) ?? [...Array(total).keys()];
  await Promise.all(pages.map(async (page, k) => {
    for (let i = k; i < list.length; i += pages.length) {
      const url = await page.evaluate((n) => window.render(n), list[i]);
      fs.writeFileSync(path.join(dir, `${String(list[i]).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }));
  if (stills) return console.log(fmt, 'stills', total);
  const plan = await pages[0].evaluate(() => window.soundtrack());
  const pcm = path.join(work, `${fmt}.pcm`);
  fs.writeFileSync(pcm, Buffer.from(await audio(await openPage(browser, '', HTML), plan), 'base64'));
  const mp4 = path.join(process.env.OUT ?? path.join(root, 'marketing'), `${NAMES[fmt]}.mp4`);
  fs.mkdirSync(path.dirname(mp4), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '30', '-i', path.join(dir, '%04d.jpg'),
    '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', pcm,
    '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', ...(fmt.startsWith('v') ? ['-crf', '23', '-maxrate', '5M', '-bufsize', '10M'] : ['-crf', '19']), '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k',
    '-t', String(total / 30), '-movflags', '+faststart', mp4]);
  console.log(fmt, 'frames', total, 'seconds', (total / 30).toFixed(1), mp4);
}

(async () => {
  const browser = await chromium.launch();
  await Promise.all((which === 'all' ? ['sq', 'v'] : which.split(',')).map((f) => make(browser, f)));
  await browser.close();
})();
