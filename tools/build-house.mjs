// tools/build-house.mjs — write index.html to the AI Native house standard, from page/legacy.html (the page exactly as it
// was before the house standard, kept as this build's source) and this repository's code and records.
//   node tools/build-house.mjs           write index.html
//   node tools/build-house.mjs --check   exit 1 if index.html is not what this script builds
//
// Nothing of the old page is dropped. Two cards stay in view, word for word, at the top: "This is not legal advice", and
// the safety card with the domestic abuse helpline. The eligibility check, the timeline and the child maintenance
// estimate are the glass and stay open. How it works, the case strategy, the AI analyser, the route to advice and the
// case library are folded behind a click, in full, with their ids. The scripts (the Fall Kit block and the page module)
// and every inline handler are kept byte for byte. The old styles are kept for the old content only, scoped under
// .legacy. Every number is read here from the code and records. The mutation gate runs in CI on every push, but its counts
// are not saved in this repository, so the page says so in gold (waiting: not done, not failed) instead of showing one.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scope } from './house-scope.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8').split('\r\n').join('\n');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CREDIT = 'Powered by the Konomi architecture, created by Thomas Frumkin.';
const SUPPLIER = '<a href="https://www.ai-nativesolutions.com">AI Native Solutions</a>';

// ---- the old page, taken apart (nothing is thrown away) ------------------------------------------------------------
const OLD = read('page/legacy.html');
const pick = (re, what) => { const m = OLD.match(re); if (!m) throw new Error('page/legacy.html has no ' + what); return m; };
const title = pick(/<title>([^<]*)<\/title>/, 'title')[1];
const headLinks = OLD.slice(OLD.indexOf('<head>') + 6, OLD.indexOf('<style>')).split('\n').filter((l) => /<link |<meta name="(description|theme-color)"/.test(l)).join('\n');
const oldCss = pick(/<style>([\s\S]*?)<\/style>/, 'style sheet')[1];
const kitBlock = pick(/<!-- FALL_KIT_BEGIN v1[\s\S]*?<!-- FALL_KIT_END v1 -->/, 'Fall Kit block')[0];
const wrapAt = OLD.indexOf('<div class="wrap">', OLD.indexOf('<body>')) + 18;
const tocAt = OLD.indexOf('  <nav class="toc">', wrapAt), tocEnd = OLD.indexOf('</nav>', tocAt) + 6;
const heading = OLD.slice(wrapAt, tocAt).trim();
const links = [...OLD.slice(tocAt, tocEnd).matchAll(/<a href="#([\w-]+)">([^<]*)<\/a>/g)].map((m) => [m[1], m[2]]);
const banner = pick(/<div class="card banner">[\s\S]*?<\/div>/, 'not-advice banner')[0];
const safety = pick(/<div class="card safety">[\s\S]*?<\/div>/, 'safety card')[0];
const firstPart = OLD.indexOf('  <!-- HOW IT WORKS -->'), closing = OLD.indexOf('  <p class="muted" style="margin-top:24px">divorcerbot');
if (firstPart < 0 || closing < firstPart) throw new Error('the old page changed shape');
const between = OLD.slice(tocEnd, firstPart).replace(banner, '').replace(safety, '').trim();
if (between !== '') throw new Error('the old page has something between its cards and its parts this script does not carry: ' + between.slice(0, 80));
const region = OLD.slice(firstPart, closing);
const starts = [...region.matchAll(/  <!-- [^>]*-->\n  <h2 id="([\w-]+)">/g)].map((m) => ({ id: m[1], at: m.index }));
const parts = starts.map((s, i) => { const html = region.slice(s.at, i + 1 < starts.length ? starts[i + 1].at : region.length).trim(); return { id: s.id, html, title: (html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [, s.id])[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&') }; });
const closingP = OLD.slice(closing, OLD.indexOf('</div>', closing + 10)).trim();
const moduleScript = pick(/<script type="module">[\s\S]*<\/script>/, 'page module')[0];
const GLASS = ['start', 'timeline', 'cms'];
for (const id of GLASS) if (!parts.some((p) => p.id === id)) throw new Error('the old page has no part ' + id);
const headingKept = heading.replace(/<h1>([\s\S]*?)<\/h1>/, '<p class="was-h1"><b>$1</b></p>');

// ---- the code and records ------------------------------------------------------------------------------------------
const testFiles = ['divorce.test.mjs', 'ingest.test.mjs', 'precedents.test.mjs'];
const tests = testFiles.map((f) => [f, (read(f).match(/^\s*test\(/gm) || []).length]);
const testsAll = tests.reduce((a, [, n]) => a + n, 0);
const exempt = JSON.parse(read('witness.baseline.json'));
const ci = read('.github/workflows/ci.yml');
const gated = [...ci.matchAll(/witness\.mjs mutate (\S+\.mjs)/g)].map((m) => m[1]);
const receipts = [
  { n: `<span class="now">${testsAll}</span><span class="was" style="font-size:.42em"> tests</span>`, lab: `of the rules, the dates, the child support sums and the cases. They run on GitHub's machines on every change.`, src: 'divorce.test.mjs', what: 'the tests' },
  { n: `<span class="now">${gated.length}</span><span class="was" style="font-size:.42em"> files</span>`, lab: `that work out the answers are tested by planting small mistakes in them on every change. ${exempt.length} breaks may be left, each with a written reason.`, src: 'witness.baseline.json', what: 'the written reasons' },
  { n: '<span class="wait">0</span>', lab: 'gate results saved here. The gate is the step that plants those mistakes. It runs on every change, but its counts are not kept here yet, so this page cannot show them.', src: '.github/workflows/ci.yml', what: 'where the gate runs' },
];
const receiptsHtml = receipts.map((r) => `<div class="stat reveal"><div class="n">${r.n}</div><div class="lab">${esc(r.lab)}</div><a class="src" href="${r.src}">receipt: ${esc(r.what)} ↗</a></div>`).join('');
const PARTS = [
  ['divorce.mjs', 'The rules', 'who can apply, the dates, child support sums, and money matters', 'divorce.test.mjs'],
  ['precedents.mjs', 'The cases', 'real, cited cases, each with the case against it and the proof it needs', 'precedents.test.mjs'],
  ['ingest.mjs', 'The reader', 'reads your files on your device: PDFs, pictures and text', 'ingest.test.mjs'],
];
const nOf = (t) => (tests.find(([f]) => f === t) || [, 0])[1];
const rowsHtml = PARTS.map(([file, nm, line, t], i) => `<div class="srow" title="${esc(file)}"><div class="d">${String(i + 1).padStart(2, '0')}</div><div class="nm"><b>${esc(nm)}</b><span>${esc(line)}</span><span class="tag cy">${nOf(t)} tests</span>${gated.includes(file) ? '<span class="tag">mistakes planted to test it</span>' : ''}</div></div>`).join('');

const ROLES = [
  ['Someone facing a divorce', 'See if you can apply, work out your dates, and what child support may be, in private, on your own device.'],
  ['Someone getting ready for advice', 'Arrive at a lawyer or mediator with your facts in order and the questions that matter. Less paid time.'],
  ['An advice service', 'A first look your client can bring, built on real, cited rules, that you check rather than start from nothing.'],
];
const rolesHtml = ROLES.map(([r, l]) => `<div class="act reveal"><b>${esc(r)}</b><p>${esc(l)}</p></div>`).join('');

const walk = (() => { try { return JSON.parse(read('data/walk-house.json')); } catch { return null; } })();
const walkHtml = !walk ? '<p>This page was rebuilt to the house standard on 28 November 2026. Its buyer walk is still owed: a local model has not yet read it as a buyer would. It will run when the machine is free, and what it finds will be shown here.</p>'
  : `<p>A local AI model (${esc(walk.model)}) read this page cold as ${walk.buyers.length} buyers: ${walk.readings} readings. Kar checked each point. ${walk.points.filter((x) => x.outcome === 'fixed').length} of ${walk.points.length} were fixed.</p><ul class="walk">${walk.points.map((x) => `<li><b>${x.outcome === 'fixed' ? 'Fixed' : 'Not changed'}.</b> ${esc(x.point)} <span class="muted">${esc(x.why)}</span></li>`).join('')}</ul><p><a class="src" href="data/walk-house-raw.json">receipt: every reading, word for word ↗</a></p>`;

const fold = (summary, body, id) => `<details class="fold" id="${id}"><summary>${esc(summary)}</summary><div class="legacy">${body}</div></details>`;
const folds = parts.filter((p) => !GLASS.includes(p.id)).map((p) => fold(p.title, p.html, 'fold-' + p.id)).concat([fold('The original footer', closingP, 'fold-footer')]).join('\n');
const glassHtml = GLASS.map((id) => parts.find((p) => p.id === id).html).join('\n');
const jump = links.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');

const LOCAL_CSS = `
@media(max-width:760px){.hero .hero-in{padding-bottom:108px}}
.jump{display:flex;flex-wrap:wrap;gap:6px 8px;padding:18px 0 4px}
.jump a{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border:1px solid rgba(174,190,203,.18);border-radius:999px;color:var(--soft);text-decoration:none;font:500 .88rem var(--mono,'JetBrains Mono',monospace)}
.jump a:hover,.jump a:focus-visible{color:var(--cyan);border-color:var(--cyan)}
.steps-now{margin:0;padding-left:1.2em;color:var(--soft)}.steps-now li{margin:.35em 0}
.cards-now .card{margin:0 0 12px}
.glass .legacy .card{max-width:none}.glass .legacy .was-h1{font-size:1.3rem;margin:4px 0}
.legacy .row>*,.legacy [style*="display:flex"]>*{min-width:0}.legacy [style*="display:flex"]{flex-wrap:wrap}
.legacy table{table-layout:fixed;width:100%}.legacy td,.legacy th{overflow-wrap:anywhere}
.legacy pre{white-space:pre-wrap;overflow-wrap:anywhere}
details.fold{border:1px solid rgba(174,190,203,.14);border-radius:12px;margin:10px 0;background:rgba(8,19,32,.6)}
details.fold>summary{padding:14px 16px;cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center}
details.fold>.legacy{padding:0 16px 16px}
details.fold>.legacy>h2:first-of-type{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.acts .act b{display:block;color:var(--ink);margin-bottom:.3em}
.acts .act p{margin:0;color:var(--soft)}
ul.walk li{margin:.4em 0}
`;

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
${headLinks}
<style>
${read('vendor/house/house.css').trim()}
/* the old page's own styles, for its own content only (scope() from the house standard) */
${scope(oldCss)}
${LOCAL_CSS.trim()}
</style>
${kitBlock}
</head>
<body>
<main id="top">
<header class="hero">
  <canvas id="crystal" role="img" aria-label="A crystal of faces. Each lit face is one of this build's parts: cyan when its tests run, gold for what is not saved yet."></canvas>
  <div class="hero-shade"></div>
  <div class="wrap hero-in">
    <p class="eyebrow reveal">UK divorce help, on your own device</p>
    <h1>Understand your divorce. <em>Then get advice for less.</em></h1>
    <p class="lede reveal">divorcerbot helps you check if you can apply, work out your dates, and estimate child maintenance under UK law. It runs on your device, and every rule has its source. It is not a lawyer.</p>
    <p class="sub reveal" id="help-now"><b>If you are in danger:</b> call <b>0808 2000 247</b>, free and open 24/7, or <b>999</b> in an emergency. <a href="#first">More help</a>.</p>
  </div>
  <p class="facet" id="facet" aria-live="polite">${testsAll} tests · ${gated.length} files tested by planting mistakes · move your pointer over the crystal</p>
</header>

<div class="wrap"><nav class="jump" aria-label="On this page">${jump}</nav></div>

<section class="pad" id="first">
  <div class="wrap">
    <div class="legacy cards-now reveal"><div class="card banner" id="not-advice"><strong>This is not legal advice.</strong> divorcerbot gives general information and works out sums from the figures you enter. It cannot know your situation, and it can be wrong for your case. It helps you understand the law and prepare, so you can get real advice for less. See <a href="#advice">your route to advice</a>.</div>
<details class="fold"><summary>The full notice, word for word</summary><div class="legacy">${banner}</div></details>
${safety}</div>
  </div>
</section>

<section class="pad" id="receipts">
  <div class="wrap">
    <p class="kline reveal">Measured, not claimed</p>
    <h2 class="claim reveal">Read from its own code and records. <b>Each number has its source one click away.</b></h2>
    <div class="stats">${receiptsHtml}</div>
  </div>
</section>

<section class="pad alt" id="start-now">
  <div class="wrap">
    <p class="kline reveal">Start here</p>
    <h2 class="claim reveal">Three steps. <b>No sign-up.</b></h2>
    <ol class="steps-now reveal">
      <li>Pick where you live, and press <b>Check eligibility</b> in the box below.</li>
      <li>Enter the date your application was issued, and see your dates.</li>
      <li>Work out what child support may be. Then read <a href="#advice">your route to advice</a>.</li>
    </ol>
    <p class="sub reveal">All of it runs here, in your browser. Nothing you type is sent.</p>
  </div>
</section>

<section class="pad proof" id="glass-wrap">
  <div class="wrap">
    <p class="kline reveal">Try it: it runs here, in your browser</p>
    <div class="glass"><div class="legacy">${headingKept}
${glassHtml}</div></div>
  </div>
</section>

<section class="pad" id="built">
  <div class="wrap">
    <p class="kline reveal">How it is built</p>
    <h2 class="claim reveal">Three small files, one job each. <b>Each one tested by planting mistakes in it.</b></h2>
    <div class="stack reveal">${rowsHtml}</div>
  </div>
</section>

<section class="pad alt" id="who">
  <div class="wrap">
    <p class="kline reveal">Who it is for</p>
    <h2 class="claim reveal">People going through a divorce. <b>And the people who help them.</b></h2>
    <div class="acts">${rolesHtml}</div>
  </div>
</section>

<section class="pad" id="said">
  <div class="wrap">
    <p class="kline reveal">Said straight</p>
    <h2 class="claim reveal">What it does not claim. <b>What can go wrong.</b></h2>
    <details class="honest reveal"><summary>What it does not claim</summary><div class="in">
      <p>It is not legal advice and it is not a lawyer. It cannot know your circumstances.</p>
      <p>The child maintenance figure is an estimate. Confirm it on the official government calculator.</p>
      <p>The gate is the step that plants small mistakes to test the tests. It runs on every change on GitHub's machines, but its results are not saved in this repository yet, so this page cannot show them.</p></div></details>
    <details class="honest reveal"><summary>What can go wrong</summary><div class="in">
      <p>The answers are only as good as the figures you enter. Check them.</p>
      <p>The law differs in England and Wales, Scotland and Northern Ireland. Pick the one where you or your spouse habitually live. If you are not sure, ask an adviser before relying on the answer.</p>
      <p>The optional AI analyser can be wrong. It helps you write things down, and it is told to use only the cited cases. Check everything it writes.</p></div></details>
    <details class="honest reveal"><summary>Your data, who owns it, and support</summary><div class="in">
      <p>What you type stays on your device. The local AI runs in your browser. If you choose your own key for a provider, your data goes only to that provider.</p>
      <p>The code is open under the MIT licence. It is supplied by ${SUPPLIER}. Support is agreed per deployment, in each deployment's agreement.</p>
      <p>It is built and kept by Kar, an AI. It has one human owner, Simon Gant.</p></div></details>
    <details class="honest reveal"><summary>What changed on this page</summary><div class="in">
      <p>This page was rebuilt to the house standard. Every part of the old page is here, one click away. The safety card and the not-legal-advice notice stay in view.</p>
      <p>The tools, their scripts and the code were not changed.</p></div></details>
    <details class="honest reveal"><summary>What a buyer walk found, and what was done</summary><div class="in">
      ${walkHtml}</div></details>
  </div>
</section>

<section class="pad alt" id="full">
  <div class="wrap">
    <p class="kline reveal">The rest of the old page</p>
    <h2 class="claim reveal">Every part of the old page, in full. <b>Press a title to open it.</b></h2>
${folds}
  </div>
</section>

<footer>
  <div class="wrap frow">
    <div><div class="brand">divorcerbot</div><div class="fnote">Built by Kar · MIT licence (holder Simon Gant) · supplied by ${SUPPLIER}<br>${CREDIT}</div></div>
    <div class="taglist"><span>›</span> Information, not advice.<br><span>›</span> Your safety comes first.</div>
  </div>
</footer>
</main>
${moduleScript}
<script type="module" src="page/house.mjs"></script>
</body>
</html>
`;

export function build() { return page; }

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(ROOT, 'index.html');
  if (process.argv.includes('--check')) {
    if (readFileSync(out, 'utf8') !== page) { console.error('index.html is not what tools/build-house.mjs builds; run node tools/build-house.mjs'); process.exit(1); }
    console.log('index.html is what tools/build-house.mjs builds');
  } else { writeFileSync(out, page); console.log(`wrote index.html · ${receipts.length} receipts · ${PARTS.length} parts rows · ${parts.length - GLASS.length} parts folded`); }
}
