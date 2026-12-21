import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { decodePng, diffPng } from './png.mjs';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) {
      out[key] = true;
      continue;
    }
    out[key] = val;
    i += 1;
  }
  return out;
}

const HELP = `responsive snapshot comparator

Usage:
  node scripts/responsive/compare.mjs --baseline <dir> --current <dir> [options]

Options:
  --json <file>        Write detailed report (default <current>/compare.json)
  --tolerance <ratio>  Allowed differing-pixel ratio for tolerated noise (default 0.0005)
  --max-delta <n>      Allowed max channel delta for tolerated noise (default 32)
  --strict             Only byte-identical captures pass
  --help               Show this help

Exit codes: 0 = no drift, 1 = drift, 2 = usage error.
`;

function loadCaptures(dir) {
  const manifestPath = path.join(dir, 'manifest.json');
  if (existsSync(manifestPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const captures = new Map();
    for (const c of manifest.captures) captures.set(c.file, { ...c, dir });
    return { manifest, captures };
  }

  const captures = new Map();
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.png'))) {
    const buf = readFileSync(path.join(dir, file));
    captures.set(file, {
      file,
      name: file.replace(/\.png$/, ''),
      bytes: buf.length,
      sha256: createHash('sha256').update(buf).digest('hex'),
      dir,
    });
  }
  return { manifest: null, captures };
}

function readPng(dir, file) {
  return decodePng(readFileSync(path.join(dir, file)));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  if (typeof args.baseline !== 'string' || typeof args.current !== 'string') {
    process.stderr.write('missing --baseline and --current\n\n' + HELP);
    process.exitCode = 2;
    return;
  }

  const strict = Boolean(args.strict);
  const tolerance = strict ? 0 : Number(typeof args.tolerance === 'string' ? args.tolerance : 0.0005);
  const maxDeltaTol = strict ? 0 : Number(typeof args.maxDelta === 'string' ? args.maxDelta : 32);

  const baseDir = path.resolve(args.baseline);
  const curDir = path.resolve(args.current);
  const jsonOut = path.resolve(typeof args.json === 'string' ? args.json : path.join(curDir, 'compare.json'));

  const base = loadCaptures(baseDir);
  const cur = loadCaptures(curDir);

  const identical = [];
  const tolerated = [];
  const changed = [];
  const missing = [];
  const extra = [];

  for (const [file, b] of base.captures) {
    const c = cur.captures.get(file);
    if (!c) {
      missing.push(file);
      continue;
    }

    const sameDims = b.cssWidth === undefined || c.cssWidth === undefined
      || (b.cssWidth === c.cssWidth && b.cssHeight === c.cssHeight);

    if (b.sha256 === c.sha256 && sameDims) {
      identical.push(file);
      continue;
    }

    const entry = {
      file,
      baseBytes: b.bytes,
      curBytes: c.bytes,
      baseDims: b.cssWidth === undefined ? null : `${b.cssWidth}x${b.cssHeight}`,
      curDims: c.cssWidth === undefined ? null : `${c.cssWidth}x${c.cssHeight}`,
      vp: b.vp ?? null,
      theme: b.theme ?? null,
      url: b.url ?? null,
    };

    if (!sameDims) {
      changed.push({ ...entry, reason: 'dimensions changed' });
      continue;
    }

    let pixelDiff = null;
    try {
      pixelDiff = diffPng(readPng(baseDir, file), readPng(curDir, file));
    } catch (err) {
      changed.push({ ...entry, reason: `pixel diff failed: ${err.message}` });
      continue;
    }

    entry.pixelDiff = pixelDiff;
    if (!strict && pixelDiff.diffPixels > 0 && pixelDiff.ratio <= tolerance && pixelDiff.maxDelta <= maxDeltaTol) {
      tolerated.push({ ...entry, reason: 'tolerated subpixel noise' });
    } else {
      changed.push({
        ...entry,
        reason: pixelDiff.diffPixels === 0 ? 'png encoding only' : 'pixel drift',
      });
    }
  }

  for (const file of cur.captures.keys()) {
    if (!base.captures.has(file)) extra.push(file);
  }

  for (const t of tolerated) {
    console.log(
      `[ok-noise] ${t.file} ${(t.pixelDiff.ratio * 100).toFixed(4)}% px, maxDelta=${t.pixelDiff.maxDelta}, bbox=${JSON.stringify(t.pixelDiff.bbox)}`
    );
  }
  for (const d of changed) {
    const px = d.pixelDiff
      ? ` diff=${(d.pixelDiff.ratio * 100).toFixed(4)}% (${d.pixelDiff.diffPixels}px, maxDelta=${d.pixelDiff.maxDelta}, bbox=${JSON.stringify(d.pixelDiff.bbox)})`
      : '';
    console.log(`[DIFF] ${d.file} ${d.reason}${px}`);
  }
  for (const m of missing) console.log(`[MISSING] ${m} (in baseline, not captured)`);
  for (const x of extra) console.log(`[EXTRA] ${x} (captured, not in baseline)`);

  const drift = changed.length + missing.length + extra.length;
  const report = {
    comparedAt: new Date().toISOString(),
    baselineDir: baseDir,
    currentDir: curDir,
    strict,
    tolerance,
    maxDeltaTol,
    totals: {
      baseline: base.captures.size,
      current: cur.captures.size,
      identical: identical.length,
      tolerated: tolerated.length,
      changed: changed.length,
      missing: missing.length,
      extra: extra.length,
    },
    tolerated,
    changed,
    missing,
    extra,
  };
  writeFileSync(jsonOut, JSON.stringify(report, null, 2));

  console.log(
    `\n[compare] ${identical.length} identical, ${tolerated.length} tolerated-noise, ${changed.length} changed, ${missing.length} missing, ${extra.length} extra -> ${jsonOut}`
  );

  if (drift > 0) {
    console.log('[compare] DRIFT DETECTED');
    process.exitCode = 1;
  } else {
    console.log('[compare] PASS: frozen laptop widths unchanged');
  }
}

main();
