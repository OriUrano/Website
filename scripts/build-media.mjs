#!/usr/bin/env node
/**
 * Converts the raw portfolio exports in ./portfolio into web-sized media in
 * ./src/lib/media, and writes a manifest with the real pixel dimensions.
 *
 *   npm run media            convert whatever is new or changed
 *   npm run media -- --force reconvert everything
 *   npm run media -- <id>    reconvert a single work
 *
 * The raw folder is not committed (it holds uncompressed 700 MB renders); the
 * converted files are. Requires ffmpeg + ffprobe on PATH.
 *
 * What gets made, per entry in src/lib/data/works.json:
 *   still      <id>.webp            up to 2200px on the long edge
 *              <id>.thumb.webp      900px wide, for the grid
 *   animation  <id>.mp4             up to 1920px wide, H.264, no audio
 *              <id>.thumb.mp4       800px wide, for the grid
 *              <id>.poster.webp     one frame, shown before the video loads
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'portfolio', 'Dima CDA Submission Folder');
const DERIVED = join(ROOT, 'portfolio', '_derived');
const OUT = join(ROOT, 'src', 'lib', 'media');
const STATIC = join(ROOT, 'static');
const DATA = join(ROOT, 'src', 'lib', 'data', 'works.json');
const MANIFEST = join(OUT, 'manifest.json');
const TMP = join(OUT, '.tmp');

/** Bump when the encoding settings below change, to invalidate every output. */
const PIPELINE_VERSION = 5;

const STILL_MAX = 2200;
const THUMB_W = 900;
const VIDEO_MAX_W = 1920;
const VIDEO_THUMB_W = 800;
const MOTION_EXT = new Set(['.gif', '.mp4', '.mov', '.avi', '.webm', '.mkv']);

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = new Set(args.filter((a) => !a.startsWith('--')));

function run(bin, argv) {
  try {
    return execFileSync(bin, argv, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  } catch (err) {
    const detail = err.stderr ? err.stderr.toString().trim().split('\n').slice(-6).join('\n') : err.message;
    throw new Error(`${bin} failed:\n${detail}`);
  }
}
const ffmpeg = (argv) => run('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...argv]);

function probe(file) {
  const raw = run('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,r_frame_rate,pix_fmt:format=duration',
    '-of', 'json', file
  ]);
  const json = JSON.parse(raw.toString());
  const stream = json.streams?.[0];
  if (!stream) throw new Error(`no video/image stream in ${file}`);
  const [num, den] = String(stream.r_frame_rate ?? '0/1').split('/').map(Number);
  const duration = Number(json.format?.duration);
  return {
    width: stream.width,
    height: stream.height,
    fps: den ? num / den : 0,
    duration: Number.isFinite(duration) ? duration : 0
  };
}

function sourcePath(source) {
  return source.startsWith('@derived/') ? join(DERIVED, source.slice('@derived/'.length)) : join(RAW, source);
}

function cropFilter(crop) {
  return crop ? [`crop=${crop.w}:${crop.h}:${crop.x}:${crop.y}`] : [];
}

/** Fit inside a box without ever upscaling. */
const fitBox = (max) =>
  `scale='min(${max},iw)':'min(${max},ih)':force_original_aspect_ratio=decrease:flags=lanczos`;
const fitWidth = (w) => `scale='min(${w},iw)':-2:flags=lanczos`;
/**
 * H.264 needs even dimensions. Everything is written as BT.709, the standard
 * for HD video, so RGB sources keep their colour. Sources that are already
 * video carry no colour tag here and are HD, so they are read as BT.709 too.
 */
const fitWidthEven = (w) =>
  `scale='trunc(min(${w},iw)/2)*2':'trunc(ow/a/2)*2':flags=lanczos+accurate_rnd` +
  `:in_color_matrix=bt709:out_color_matrix=bt709:out_range=tv`;

function webp(input, output, filters, { quality = 88, preset = 'drawing' } = {}) {
  ffmpeg([
    '-i', input, '-frames:v', '1',
    ...(filters.length ? ['-vf', filters.join(',')] : []),
    '-c:v', 'libwebp', '-preset', preset, '-q:v', String(quality), '-compression_level', '6',
    output
  ]);
}

function buildStill(work, input, base) {
  const pre = cropFilter(work.crop);
  // Transparent art (the logos) stays transparent unless a backing colour is asked for.
  const flat = work.flatten ? flattenStill(work, input) : null;
  const src = flat ?? input;
  const filters = flat ? [] : pre;
  webp(src, `${base}.webp`, [...filters, fitBox(STILL_MAX)], { quality: 90 });
  webp(src, `${base}.thumb.webp`, [...filters, fitWidth(THUMB_W)], { quality: 84 });
  if (flat) rmSync(flat, { force: true });
  const { width, height } = probe(`${base}.webp`);
  return { kind: 'image', width, height, files: [`${work.id}.webp`, `${work.id}.thumb.webp`] };
}

function flattenStill(work, input) {
  const info = probe(input);
  const w = work.crop?.w ?? info.width;
  const h = work.crop?.h ?? info.height;
  // Optional breathing room around artwork that runs to the edge of its canvas.
  const margin = Math.round(Math.max(w, h) * (work.margin ?? 0));
  const tmp = join(TMP, `${work.id}.flat.png`);
  ffmpeg([
    '-f', 'lavfi', '-i', `color=c=${work.flatten}:s=${w + margin * 2}x${h + margin * 2}`,
    '-i', input,
    '-filter_complex',
    `[1:v]${[...cropFilter(work.crop), 'format=rgba'].join(',')}[fg];[0:v][fg]overlay=${margin}:${margin}:format=auto`,
    '-frames:v', '1', tmp
  ]);
  return tmp;
}

function buildMotion(work, input, base) {
  const info = probe(input);
  const isGif = extname(input).toLowerCase() === '.gif';
  // GIF frame delays are multiples of 1/100s. Most exports here divide 25fps evenly;
  // one that does not (a 20fps frame-by-frame piece) keeps its own rate so every
  // drawing stays on screen for the same length of time.
  const offGrid = info.fps > 0 && Math.abs(25 / info.fps - Math.round(25 / info.fps)) > 1e-6;
  const fps = isGif ? (offGrid ? info.fps : 25) : Math.min(30, Math.round(info.fps) || 24);
  const w = work.crop?.w ?? info.width;
  const h = work.crop?.h ?? info.height;
  const duration = work.trim?.duration ?? info.duration;
  const seek = work.trim?.start ? ['-ss', String(work.trim.start)] : [];

  const chain = (width) => {
    const tail = [`fps=${fps}`, fitWidthEven(width), 'format=yuv420p'];
    if (work.flatten) {
      // Composite transparent frames over a solid colour, holding the final frame for its full delay.
      const fg = [...cropFilter(work.crop), 'format=rgba'].join(',');
      return [
        '-f', 'lavfi', '-i', `color=c=${work.flatten}:s=${w}x${h}:r=${fps}`,
        ...seek, '-i', input,
        '-filter_complex',
        `[1:v]${fg}[fg];[0:v][fg]overlay=format=auto:eof_action=repeat,${tail.join(',')}[v]`,
        '-map', '[v]'
      ];
    }
    // tpad keeps the last GIF frame on screen for its real delay so loops keep their timing.
    const hold = isGif ? ['tpad=stop_mode=clone:stop_duration=2'] : [];
    return [...seek, '-i', input, '-vf', [...cropFilter(work.crop), ...hold, ...tail].join(',')];
  };

  const encode = (width, crf, output) =>
    ffmpeg([
      ...chain(width),
      '-t', duration.toFixed(3),
      '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf),
      '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-movflags', '+faststart',
      output
    ]);

  encode(VIDEO_MAX_W, 21, `${base}.mp4`);
  encode(VIDEO_THUMB_W, 26, `${base}.thumb.mp4`);

  const posterAt = Math.min(Math.max(work.poster ?? duration * 0.5, 0), Math.max(duration - 0.05, 0));
  ffmpeg([
    '-ss', posterAt.toFixed(3), '-i', `${base}.mp4`, '-frames:v', '1',
    // WebP is always BT.601; convert from the clip's BT.709 so the still matches the video.
    '-vf', `${fitWidth(THUMB_W)}:in_color_matrix=bt709:out_color_matrix=bt601`,
    '-c:v', 'libwebp', '-preset', 'drawing', '-q:v', '84', '-compression_level', '6',
    `${base}.poster.webp`
  ]);

  const out = probe(`${base}.mp4`);
  return {
    kind: 'animation',
    width: out.width,
    height: out.height,
    duration: Number(out.duration.toFixed(2)),
    files: [`${work.id}.mp4`, `${work.id}.thumb.mp4`, `${work.id}.poster.webp`]
  };
}

/** Sidebar logo + favicon, cut from the personal logo exports. */
function buildBrand(brand, previous) {
  const entries = {};
  for (const [name, spec] of Object.entries(brand ?? {})) {
    const input = sourcePath(spec.source);
    if (!existsSync(input)) {
      if (previous?.[name]) {
        entries[name] = previous[name];
        continue;
      }
      throw new Error(`brand.${name}: missing source ${spec.source}`);
    }
    const hash = fingerprint(spec, input);
    const prev = previous?.[name];
    const target = spec.output.startsWith('static/')
      ? join(STATIC, spec.output.slice('static/'.length))
      : join(OUT, spec.output);
    if (!force && prev?.hash === hash && existsSync(target)) {
      entries[name] = prev;
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    const pre = cropFilter(spec.crop);
    if (spec.pad) {
      // Square icon: artwork centred on a tile, see-through unless a background is given.
      const { size, background, inset, outline } = spec.pad;
      const inner = Math.round(size * (1 - 2 * inset));
      const art = [...pre, `scale=${inner}:${inner}:force_original_aspect_ratio=decrease:flags=lanczos`, 'format=rgba'];
      const placed = `[0:v][fg]overlay=(W-w)/2:(H-h)/2:format=auto`;
      // The mark is half black and half white, so on a see-through tile one half would
      // vanish into a dark or a light browser tab. A white keyline around the whole
      // silhouette (the artwork's own shape, grown by `outline` pixels) keeps both visible.
      const keyline = outline
        ? `[art];[art]split[top][shape];` +
          `[shape]alphaextract,${Array(outline).fill('dilation').join(',')},gblur=sigma=0.7[grown];` +
          `color=c=white:s=${size}x${size},format=rgba[white];[white][grown]alphamerge[line];` +
          `[line][top]overlay=format=auto`
        : '';
      ffmpeg([
        '-f', 'lavfi', '-i', `color=c=${background ?? 'black@0'}:s=${size}x${size},format=rgba`,
        '-i', input,
        '-filter_complex', `[1:v]${art.join(',')}[fg];${placed}${keyline}`,
        '-frames:v', '1', '-pix_fmt', 'rgba', target
      ]);
    } else {
      webp(input, target, [...pre, fitWidth(spec.width ?? 640)], { quality: 92 });
    }
    const { width, height } = probe(target);
    entries[name] = { hash, width, height, file: spec.output };
    console.log(`  brand  ${name} → ${spec.output} (${width}×${height})`);
  }
  return entries;
}

function fingerprint(spec, input) {
  const stat = statSync(input);
  return createHash('sha1')
    .update(JSON.stringify([PIPELINE_VERSION, spec, stat.size, Math.round(stat.mtimeMs)]))
    .digest('hex')
    .slice(0, 16);
}

function main() {
  // Fail before touching anything if the tools are missing.
  run('ffmpeg', ['-version']);
  run('ffprobe', ['-version']);

  const data = JSON.parse(readFileSync(DATA, 'utf8'));
  const previous = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { works: {}, brand: {} };
  mkdirSync(OUT, { recursive: true });
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  const seen = new Set();
  const works = {};
  const problems = [];
  let built = 0;

  for (const work of data.works) {
    if (seen.has(work.id)) throw new Error(`duplicate work id "${work.id}"`);
    seen.add(work.id);

    const input = sourcePath(work.source);
    const prev = previous.works?.[work.id];
    const spec = {
      source: work.source,
      crop: work.crop,
      flatten: work.flatten,
      margin: work.margin,
      poster: work.poster,
      trim: work.trim
    };

    if (!existsSync(input)) {
      // No raw folder (fresh clone): keep the committed outputs as they are.
      if (prev && prev.files.every((f) => existsSync(join(OUT, f)))) {
        works[work.id] = prev;
      } else {
        problems.push(`${work.id}: source not found (${work.source}) and no converted copy exists`);
      }
      continue;
    }

    const hash = fingerprint(spec, input);
    const fresh = prev && prev.hash === hash && prev.files.every((f) => existsSync(join(OUT, f)));
    if (fresh && !force && !only.has(work.id)) {
      works[work.id] = prev;
      continue;
    }
    if (only.size && !only.has(work.id) && prev) {
      works[work.id] = prev;
      continue;
    }

    // Convert into a scratch folder and move the files in only once they are all
    // made, so a failed run never damages the copies that are already there.
    const base = join(TMP, work.id);
    const started = Date.now();
    try {
      const result = MOTION_EXT.has(extname(input).toLowerCase())
        ? buildMotion(work, input, base)
        : buildStill(work, input, base);
      for (const file of result.files) renameSync(join(TMP, file), join(OUT, file));
      works[work.id] = { hash, ...result };
      built += 1;
      const size = result.files.reduce((n, f) => n + statSync(join(OUT, f)).size, 0);
      console.log(
        `  ${result.kind.padEnd(9)} ${work.id.padEnd(28)} ${result.width}×${result.height}` +
          `  ${(size / 1024).toFixed(0).padStart(6)} kB  ${((Date.now() - started) / 1000).toFixed(1)}s`
      );
    } catch (err) {
      problems.push(`${work.id}: ${err.message}`);
      // Keep showing the last good version; its old fingerprint means the next run retries.
      if (prev) works[work.id] = prev;
    }
  }
  rmSync(TMP, { recursive: true, force: true });

  const brand = buildBrand(data.brand, previous.brand);

  // Drop converted files that no longer belong to any work — but only after a clean
  // run, so a typo in works.json cannot take good files with it.
  if (!problems.length) {
    const keep = new Set(['manifest.json', ...Object.values(works).flatMap((w) => w.files)]);
    for (const b of Object.values(brand)) if (!b.file.startsWith('static/')) keep.add(b.file);
    for (const file of readdirSync(OUT)) {
      if (!keep.has(file)) {
        rmSync(join(OUT, file), { force: true });
        console.log(`  removed  ${file}`);
      }
    }
  }

  writeFileSync(MANIFEST, JSON.stringify({ works, brand }, null, 2) + '\n');

  const total = readdirSync(OUT).reduce((n, f) => n + statSync(join(OUT, f)).size, 0);
  console.log(
    `\n${Object.keys(works).length} works in manifest, ${built} converted this run, ` +
      `${(total / 1024 / 1024).toFixed(1)} MB in src/lib/media`
  );
  if (problems.length) {
    console.error(`\n${problems.length} problem(s):\n` + problems.map((p) => `  ✗ ${p}`).join('\n'));
    process.exit(1);
  }
}

main();
