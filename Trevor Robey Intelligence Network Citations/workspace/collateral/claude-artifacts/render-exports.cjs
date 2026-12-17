#!/usr/bin/env node
'use strict';
// Renders the Phase 3 design exports (PNG, PDF and outlined SVG) from local HTML with
// chrome-headless-shell, which opens no window and adds no Dock icon.
//
//   node render-exports.cjs [manifest.json] [--only <text>]
//
// The manifest (default: phase3-exports.json beside this file) lists jobs. Every path in it is
// relative to the engine folder, "Trevor Robey Intelligence Network Citations/", three levels up.
//
// A job: { "src": "<page>.html", "out": "<file>.png|.svg|.pdf", "select": "[data-export]",
//          "width": 1584, "height": 396, "transparent": false, "paper": "letter", "fonts": [...] }
//   .png  a screenshot of the selected element. With "width", the device scale factor is width
//         divided by the element's CSS width; "width" and "height" are then checked against the PNG.
//   .svg  the selected element printed to a PDF page of its own size, then converted by
//         pdftocairo, so its text becomes outlines and the file needs no font.
//   .pdf  the page printed at US Letter ("paper": "letter"), or at the element's own size.
// "fonts" lists the families that must have loaded (default: IBM Plex Sans). A job stops with an
// error when one has not. A family can load and still lack a glyph (the ALS sample once drew one
// arrow in Arial), so every PDF, and the PDF each SVG is made from, is also read back with pdffonts,
// and the job stops if it embeds any face that is not IBM Plex. A PNG is not read back.
// "transparent" leaves the page's own ground out (a PNG's or an SVG's background stays empty); the
// element's colours still print exactly, the accent bar and light ink included.
//
// Canvas boards (.dc.html) render here too, outside the canvas, with these fields:
//   "append": [b, ...]  each file's selected element is added after the last one on the page (at
//                       the end of the body when there is none yet), so boards print as one tagged
//                       PDF: a Fixed series (one board per page, with a page break after each in
//                       "css") or a flow document split across boards. The pitch deck uses it too:
//                       its print.html holds no slide, and each slide file's <section> is appended.
//   "css": "..."        CSS added once the page has loaded: "x-dc{display:block}helmet{display:none}"
//                       for a board, plus the PDF's @page rules.
//   "title", "outline"  the PDF's title, and bookmarks built from its headings.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const PUPPETEER = process.env.PUPPETEER_CORE || '/Users/myhome/.local/share/mermaid-cli/node_modules/puppeteer-core';
const CHROME = process.env.CHROME_HEADLESS_SHELL ||
  '/Users/myhome/.local/share/mermaid-cli/browsers/chrome-headless-shell/mac_arm-158.0.8127.88/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const PDFTOCAIRO = process.env.PDFTOCAIRO || '/opt/homebrew/bin/pdftocairo';
const PDFFONTS = process.env.PDFFONTS || '/opt/homebrew/bin/pdffonts';
const ROOT = path.resolve(__dirname, '..', '..', '..');

// The faces a PDF embeds that are not IBM Plex, from pdffonts' table (two header lines, then one
// font a line, its name first, with a six-letter subset tag such as "MAAAAA+").
function nonPlexFonts(pdf) {
  const table = execFileSync(PDFFONTS, [pdf], { encoding: 'utf8' });
  const names = table.split('\n').slice(2).map((line) => line.trim().split(/\s+/)[0]).filter(Boolean);
  return [...new Set(names.map((n) => n.replace(/^[A-Z]{6}\+/, '')).filter((n) => !n.startsWith('IBMPlex')))];
}

function checkPdfFonts(pdf, label) {
  const others = nonPlexFonts(pdf);
  if (others.length) throw new Error(`${label} embeds faces other than IBM Plex: ${others.join(', ')}`);
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 1, 4) !== 'PNG') throw new Error(`${file} is not a PNG`);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

async function fontsLoaded(page, families) {
  return page.evaluate(async (wanted) => {
    document.body.getBoundingClientRect(); // lay out appended parts, so their faces start loading
    await document.fonts.ready;
    const loaded = new Set();
    document.fonts.forEach((face) => {
      if (face.status === 'loaded') loaded.add(face.family.replace(/["']/g, ''));
    });
    return wanted.filter((f) => !loaded.has(f));
  }, families);
}

// Loads one source, applies the job's css, appended parts and title, and checks its fonts.
async function openPage(browser, job, srcRel) {
  const src = path.resolve(ROOT, srcRel);
  if (!fs.existsSync(src)) throw new Error(`missing source ${srcRel}`);
  const select = job.select || '[data-export]';
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: job.viewportWidth || 2000, height: job.viewportHeight || 1400, deviceScaleFactor: 1 });
    await page.goto(`file://${src}`, { waitUntil: 'networkidle0', timeout: 60000 });
    if (job.css) await page.addStyleTag({ content: job.css });
    for (const extra of job.append || []) {
      const html = fs.readFileSync(path.resolve(ROOT, extra), 'utf8');
      const added = await page.evaluate((h, sel) => {
        const node = new DOMParser().parseFromString(h, 'text/html').querySelector(sel);
        if (!node) return false;
        const here = document.querySelectorAll(sel);
        const copy = document.importNode(node, true);
        if (here.length) here[here.length - 1].after(copy);
        else document.body.append(copy);
        return true;
      }, html, select);
      if (!added) throw new Error(`no element ${select} in ${extra}`);
    }
    if (job.title) await page.evaluate((t) => { document.title = t; }, job.title);
    const missing = await fontsLoaded(page, job.fonts || ['IBM Plex Sans']);
    if (missing.length) throw new Error(`fonts not loaded (${missing.join(', ')}) for ${srcRel}`);
    const el = await page.$(select);
    if (!el) throw new Error(`no element ${select} in ${srcRel}`);
    return { page, el, box: await el.boundingBox() };
  } catch (err) {
    await page.close();
    throw err;
  }
}

async function runJob(browser, job) {
  const out = path.resolve(ROOT, job.out);
  const ext = path.extname(out).toLowerCase();
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const { page, el, box } = await openPage(browser, job, job.src);
  try {
    if (ext === '.png') {
      const scale = job.width ? job.width / box.width : 1;
      await page.setViewport({
        width: Math.ceil(Math.max(box.x + box.width, job.viewportWidth || 2000)),
        height: Math.ceil(Math.max(box.y + box.height, job.viewportHeight || 1400)),
        deviceScaleFactor: scale,
      });
      const b = await el.boundingBox();
      await page.screenshot({
        path: out,
        clip: { x: b.x, y: b.y, width: b.width, height: b.height },
        omitBackground: !!job.transparent,
      });
      const got = pngSize(out);
      if ((job.width && got.width !== job.width) || (job.height && got.height !== job.height)) {
        throw new Error(`${job.out} is ${got.width}x${got.height}, expected ${job.width}x${job.height}`);
      }
      return `${got.width}x${got.height}`;
    }

    if (ext === '.svg') {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'render-exports-'));
      const pdf = path.join(tmp, 'page.pdf');
      // printBackground stays on: with it off, Chromium's print path drops background colours (the
      // accent bar came out white) and darkens light text (#e8e8ec came out #959598). omitBackground
      // keeps a transparent job's page ground empty instead.
      await page.pdf({
        path: pdf,
        width: `${Math.ceil(box.width)}px`,
        height: `${Math.ceil(box.height)}px`,
        printBackground: true,
        omitBackground: !!job.transparent,
        pageRanges: '1',
      });
      try {
        checkPdfFonts(pdf, job.out);
        execFileSync(PDFTOCAIRO, ['-svg', pdf, out]);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
      return `${Math.ceil(box.width)}x${Math.ceil(box.height)} css px, outlined`;
    }

    if (ext === '.pdf') {
      const opts = { path: out, printBackground: true, outline: !!job.outline };
      if (job.paper === 'letter') Object.assign(opts, { format: 'Letter', preferCSSPageSize: true });
      else Object.assign(opts, { width: `${Math.ceil(box.width)}px`, height: `${Math.ceil(box.height)}px` });
      await page.pdf(opts);
      checkPdfFonts(out, job.out);
      return job.paper === 'letter' ? 'US Letter' : `${Math.ceil(box.width)}x${Math.ceil(box.height)} css px`;
    }

    throw new Error(`unknown output type ${ext} for ${job.out}`);
  } finally {
    await page.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const onlyAt = args.indexOf('--only');
  const only = onlyAt >= 0 ? args[onlyAt + 1] : null;
  // The manifest is the first argument that is neither a flag nor the value after --only.
  const manifestArg = args.find((a, i) => !a.startsWith('--') && (onlyAt < 0 || i !== onlyAt + 1));
  const manifest = JSON.parse(fs.readFileSync(manifestArg || path.join(__dirname, 'phase3-exports.json'), 'utf8'));
  const jobs = manifest.jobs.filter((j) => !only || j.out.includes(only) || j.src.includes(only));
  if (!jobs.length) throw new Error('no job matches');

  const puppeteer = require(PUPPETEER);
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'shell',
    args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
      '--force-color-profile=srgb', '--allow-file-access-from-files'],
  });
  let failed = 0;
  try {
    for (const job of jobs) {
      try {
        const what = await runJob(browser, job);
        const bytes = fs.statSync(path.resolve(ROOT, job.out)).size;
        console.log(`ok    ${job.out}  (${what}, ${bytes} bytes)`);
      } catch (err) {
        failed += 1;
        console.error(`FAIL  ${job.out}: ${err.message}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (failed) process.exit(1);
}

main().catch((err) => { console.error(err.stack || err.message); process.exit(1); });
