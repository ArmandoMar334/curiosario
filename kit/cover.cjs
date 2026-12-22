const { chromium } = require('/home/claude/datos/node_modules/playwright-core'); const fs = require('fs');
const jobs = JSON.parse(process.argv[2]);
(async () => { const b = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] }); const p = await b.newPage();
  p.on('pageerror', e => console.error(e.message)); await p.goto('file://' + __dirname + '/cover.html'); await p.evaluate(() => window.ready());
  for (const j of jobs) { await p.evaluate(j => window[j.fn](j.o), j); const d = await p.evaluate(() => window.out()); fs.writeFileSync(j.file, Buffer.from(d.split(',')[1], 'base64')); console.log(j.file); }
  await b.close(); })();
