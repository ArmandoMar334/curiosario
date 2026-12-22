// Uso: node render.cjs spec.json snap t1,t2,... OUTDIR    |   node render.cjs spec.json video OUT.mp4 [--workers 4] [--bitrate 14M]
const { chromium } = require(process.env.PWC || '/home/claude/datos/node_modules/playwright-core');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const SPEC = JSON.parse(fs.readFileSync(a[0], 'utf8')), MODE = a[1], KIT = __dirname, EXE = process.env.CHROME || '/tmp/chromium';
const launch = () => chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
async function page(b) { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', e => console.error('error de página:', e.message)); await p.goto('file://' + KIT + '/page.html'); const ok = await p.evaluate(s => window.setup(s), SPEC); if (!ok) console.error('aviso: fuente Inter Display no cargó'); return p; }
(async () => {
  if (MODE === 'snap') { const ts = a[2].split(',').map(Number), out = a[3]; fs.mkdirSync(out, { recursive: true }); const b = await launch(), p = await page(b);
    for (const t of ts) { const d = await p.evaluate(t => window.snap(t), t); fs.writeFileSync(path.join(out, `f_${t.toFixed(2).padStart(6,'0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')); } await b.close();
    if (ts.length > 1) execFileSync('ffmpeg', ['-y', '-v', 'error', '-pattern_type', 'glob', '-i', path.join(out, 'f_*.jpg'), '-vf', `scale=270:480,tile=${Math.min(6, ts.length)}x${Math.ceil(ts.length / 6)}:padding=6`, '-frames:v', '1', '-update', '1', path.join(out, 'sheet.jpg')]);
    console.log('snaps listos'); return; }
  const OUT = path.resolve(a[2]), FPS = SPEC.fps, N = Math.round(SPEC.total * FPS), WK = parseInt(opt('workers', '4')), BRs = opt('bitrate', '14M'), br = parseFloat(BRs) * 1e6, per = Math.ceil(N / WK), parts = [], t0 = Date.now();
  await Promise.all([...Array(WK).keys()].map(async (w) => { const f0 = w * per, f1 = Math.min(N, f0 + per); if (f0 >= f1) return;
    const part = `${OUT}.p${w}.h264`; parts[w] = part; const fd = fs.openSync(part, 'w'); const b = await launch(), p = await page(b);
    await p.evaluate(([br, g, f0]) => { window.f0 = f0; window.startEncoder(br, g); }, [br, FPS * 2, f0]);
    for (let f = f0; f < f1; f += 30) { const s = await p.evaluate(([x, y]) => window.renderSpan(x, y), [f, Math.min(f1, f + 30)]); fs.writeSync(fd, Buffer.from(s, 'base64')); if (w === 0) process.stdout.write(`\r ${Math.round(100 * (f - f0 + 30) / (f1 - f0))}% ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
    fs.writeSync(fd, Buffer.from(await p.evaluate(() => window.finishEncoder()), 'base64')); fs.closeSync(fd); const e = await p.evaluate(() => window.encErr()); if (e) throw new Error(e); await b.close(); }));
  const all = OUT + '.all.h264'; fs.writeFileSync(all, Buffer.concat(parts.filter(Boolean).map(p => fs.readFileSync(p))));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-fflags', '+genpts', '-r', String(FPS), '-i', all, '-c', 'copy', '-movflags', '+faststart', OUT]); for (const p of parts.filter(Boolean)) fs.unlinkSync(p); fs.unlinkSync(all);
  console.log(`\nlisto ${OUT} ${N} cuadros en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
})().catch(e => { console.error(e); process.exit(1); });
