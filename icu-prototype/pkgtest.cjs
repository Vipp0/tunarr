// Runs a packaged Tunarr and checks that it sorts names with the ICU extension.
//   node pkgtest.cjs dir <unpacked release folder>
//   node pkgtest.cjs url <base url>   (server already running, e.g. in Docker)
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const [, , mode, target] = process.argv;
const NAMES = [
  'Zombie',
  'èlite',
  'Maratona 10',
  'commedie',
  'Àncora',
  'Maratona 2',
  'Azione',
  'Època',
  'Fantascienza',
  'Ùltima',
  'Western',
];
const ICU = [
  'Àncora',
  'Azione',
  'commedie',
  'èlite',
  'Època',
  'Fantascienza',
  'Maratona 2',
  'Maratona 10',
  'Ùltima',
  'Western',
  'Zombie',
];
const ASCII = [
  'Azione',
  'commedie',
  'Fantascienza',
  'Maratona 10',
  'Maratona 2',
  'Western',
  'Zombie',
  'Àncora',
  'Època',
  'Ùltima',
  'èlite',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitReady(base) {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${base}/api/custom-shows`)).ok) return;
    } catch {}
    await sleep(1000);
  }
  throw new Error('server did not become ready');
}
async function check(base, expected) {
  await waitReady(base);
  for (const name of NAMES) {
    const res = await fetch(`${base}/api/custom-shows`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name,
        programs: [],
        syncMediaSourceId: null,
        syncMediaSourceType: null,
        syncExternalPlaylistId: null,
      }),
    });
    if (!res.ok) throw new Error(`POST ${res.status}: ${await res.text()}`);
  }
  const got = (await (await fetch(`${base}/api/custom-shows`)).json()).map(
    (s) => s.name,
  );
  console.log('order:', got.join(' | '));
  if (JSON.stringify(got) !== JSON.stringify(expected))
    throw new Error(`expected: ${expected.join(' | ')}`);
}
async function runDir(dir, port, expected, wantLoaded) {
  const exe = path.join(
    dir,
    process.platform === 'win32' ? 'tunarr.exe' : 'tunarr',
  );
  const db = fs.mkdtempSync(path.join(os.tmpdir(), 'icu-pkg-'));
  let log = '';
  const child = spawn(
    exe,
    ['--database', db, 'server', '--port', String(port)],
    {
      cwd: dir,
      env: { ...process.env, TUNARR_SEARCH_PORT: String(port + 1) },
    },
  );
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  child.on('exit', (c, s) => (log += `\n[exit ${c} ${s}]\n`));
  try {
    await check(`http://127.0.0.1:${port}`, expected);
    for (
      let i = 0;
      i < 60 && !/Worker \d+ ready|failed to start all/.test(log);
      i++
    )
      await sleep(1000);
    await sleep(3000);
    const plain = log.replace(/\x1b\[[0-9;]*m/g, '');
    console.log(
      [...new Set(plain.match(/ICU PROTOTYPE: [^\n{]*/g))].join('\n'),
    );
    console.log(
      'workers ready:',
      (plain.match(/Worker \d+ ready/g) ?? []).length,
    );
    if (/failed to start all/.test(plain))
      throw new Error('worker pool failed');
    if (/ICU PROTOTYPE: loaded/.test(plain) !== wantLoaded)
      throw new Error('unexpected ICU state');
  } catch (e) {
    console.log(log.slice(-6000));
    throw e;
  } finally {
    child.kill();
    await sleep(2000);
  }
}
(async () => {
  if (mode === 'url') return check(target, ICU);
  const dir = path.resolve(target);
  console.log('files:', fs.readdirSync(dir).join(', '));
  console.log('== with the extension');
  await runDir(dir, 18200, ICU, true);
  const ext = fs.readdirSync(dir).find((f) => f.startsWith('sqlite_icu'));
  fs.renameSync(path.join(dir, ext), path.join(dir, `off-${ext}`));
  console.log('== without the extension');
  try {
    await runDir(dir, 18300, ASCII, false);
  } finally {
    fs.renameSync(path.join(dir, `off-${ext}`), path.join(dir, ext));
  }
})().then(
  () => {
    console.log('PASS');
    process.exit(0);
  },
  (e) => {
    console.error('FAIL', e);
    process.exit(1);
  },
);
