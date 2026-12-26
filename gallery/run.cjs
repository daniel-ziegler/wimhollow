const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 400)));
  await p.goto('http://localhost:5199/' + (process.argv[3] || '')); await p.waitForFunction('window.ready', null, { timeout: 60000 });
  for (const job of JSON.parse(fs.readFileSync(process.argv[2]))) {
    const t = Date.now();
    if (job.shot) { const u = await p.evaluate(s => window[s.r === undefined ? 'shot' : 'seen'](s), job.shot); fs.writeFileSync(job.out, Buffer.from(u.split(',')[1], 'base64')); console.log(job.out, Date.now() - t); }
    else console.log(job.fn, JSON.stringify(await p.evaluate(([f, a]) => window[f](a), [job.fn, job.arg])));
  }
  await b.close();
})();
