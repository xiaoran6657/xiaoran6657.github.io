import { readFile, stat, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const root = resolve('dist');
const groundAiPath = 'projects/battlewall/ground-ai-pathfinding/';
const paths = ['', 'projects/', 'projects/battlewall/', groundAiPath, 'projects/lumabough/', 'projects/uefoglab/', 'projects/firn/', 'about/', 'projects/xuilab/', 'projects/xuilab/list-lab/', 'projects/xuilab/gradient-lab/', 'projects/xuilab/benchmark-runner/'];
const pagePaths = ['/','/404.html', ...['zh','en'].flatMap(lang => paths.map(path => '/' + lang + '/' + path))];
const pages = new Map();
for (const path of pagePaths) {
  const html = await readFile(join(root, path.endsWith('/') ? path + 'index.html' : path), 'utf8');
  pages.set(path, html);
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, path + ': one h1');
  assert.match(html, /<meta name="description"/, path + ': description');
  assert.match(html, /<link rel="canonical"/, path + ': canonical');
  const lang = path.startsWith('/en/') ? 'en' : 'zh-CN';
  assert.match(html, new RegExp('<html lang="' + lang + '"'), path + ': document language');
  assert(!/[A-Za-z]:[\\/](?:Programming|Users)[\\/]/i.test(html), path + ': private path leak');
  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    assert.match(match[0], /\balt="[^"]+"/, path + ': image alt');
    assert.match(match[0], /\bwidth="/, path + ': image dimensions');
    assert.match(match[0], /\bheight="/, path + ': image dimensions');
  }
  for (const match of html.matchAll(/<video\b[^>]*>/g)) {
    assert.match(match[0], /\bcontrols\b/, path + ': video controls');
    assert.match(match[0], /preload="none"/, path + ': no automatic video transfer');
    assert(!/\bautoplay\b/.test(match[0]), path + ': no autoplay');
  }
}
for (const [path, html] of pages) {
  for (const match of html.matchAll(/(?:href|src|poster)="([^"]*)"/g)) {
    const value = match[1].replaceAll('&amp;', '&');
    if (!value || /^(https?:|mailto:|tel:|data:)/.test(value)) continue;
    const url = new URL(value, 'https://local.test' + path);
    const target = decodeURIComponent(url.pathname);
    const file = join(root, target.endsWith('/') ? target + 'index.html' : target);
    assert((await stat(file)).isFile(), path + ': missing ' + target);
    if (url.hash && pages.has(target)) {
      assert(pages.get(target).includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"'), path + ': missing anchor ' + value);
    }
  }
}
const manifest = JSON.parse(await readFile(join(root, 'media/xuilab/manifest.json'), 'utf8'));
assert.equal(manifest.files.length, 15);
for (const asset of manifest.files) {
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes, asset.path + ': length');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': hash');
}

const battlewallManifest = JSON.parse(await readFile(join(root, 'media/battlewall/manifest.json'), 'utf8'));
assert.equal(battlewallManifest.files.length, 2);
assert.deepEqual((await readdir(join(root, 'media/battlewall'))).sort(), ['NOTICE.txt', 'demo-dual.mp4', 'manifest.json', 'poster-dual.jpg']);
for (const asset of battlewallManifest.files) {
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256);
}
const groundAiMedia = 'media/battlewall-ground-ai';
const groundAiManifest = JSON.parse(await readFile(join(root, groundAiMedia, 'manifest.json'), 'utf8'));
assert.deepEqual((await readdir(join(root, groundAiMedia))).sort(), ['dual-gameplay.jpg', 'dual-gameplay.mp4', 'manifest.json']);
assert.deepEqual(groundAiManifest.files.map(asset => asset.path).sort(), [
  groundAiMedia + '/dual-gameplay.jpg',
  groundAiMedia + '/dual-gameplay.mp4',
]);
for (const asset of groundAiManifest.files) {
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes, asset.path + ': length');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': hash');
}
for (const lang of ['zh', 'en']) {
  const html = pages.get('/' + lang + '/projects/battlewall/');
  const casePath = '/' + lang + '/' + groundAiPath;
  const caseHtml = pages.get(casePath);
  assert.equal((caseHtml.match(/<video\b/g) || []).length, 1, casePath + ': one dual-player video');
  assert(caseHtml.includes('src="/' + groundAiMedia + '/dual-gameplay.mp4"'), casePath + ': paired capture source');
  assert(caseHtml.includes('poster="/' + groundAiMedia + '/dual-gameplay.jpg"'), casePath + ': paired capture poster');
  assert(!/<track\b/.test(caseHtml), casePath + ': no subtitle tracks');
  for (const page of [html, caseHtml]) {
    assert(!/InterviewQA|ResumeBullets|Assets\/Script|PersonalKnowledgeBase|<code[ >]|<pre[ >]/.test(page), 'Private preparation or implementation must not leak');
  }
  assert(html.includes(lang === 'zh' ? '非开源' : 'Closed source'), 'Closed-source label required');
  for (const entry of ['/' + lang + '/', '/' + lang + '/projects/', '/' + lang + '/projects/battlewall/']) {
    assert(pages.get(entry).includes('href="' + casePath + '"'), entry + ': ground AI case entry');
  }
  const otherLanguage = lang === 'zh' ? 'en' : 'zh';
  assert(caseHtml.includes('href="/' + otherLanguage + '/' + groundAiPath + '"'), casePath + ': paired language link');
}
const lb = JSON.parse(await readFile(join(root, 'media/lumabough/manifest.json'), 'utf8'));
assert.equal(lb.files.length, 6);
for (const asset of lb.files) { const bytes = await readFile(join(root, asset.path)); assert.equal(bytes.length, asset.bytes); assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256); }

const shadowRoot = 'media/lumabough/shadow-lab';
const shadow = JSON.parse(await readFile(join(root, shadowRoot, 'manifest.json'), 'utf8'));
const shadowNames = ['shadow-hard.png', 'shadow-pcf.png', 'shadow-pcss.png', 'shadow-pcss-diagnostic.png', 'shadow-light-small.png', 'shadow-light-large.png', 'shadow-bias-high.png', 'shadow-samples-low.png', 'cornell-direct.png', 'cornell-bounce.png'];
assert.equal(shadow.tag, 'v0.2.0-shadow-lab');
assert.match(shadow.tagCommit, /^[0-9a-f]{40}$/);
assert.equal(shadow.files.length, shadowNames.length);
assert.deepEqual((await readdir(join(root, shadowRoot))).sort(), ['manifest.json', ...shadowNames].sort());
assert.deepEqual(shadow.files.map(asset => asset.path).sort(), shadowNames.map(name => '/' + shadowRoot + '/' + name).sort());
const shadowBase = { scene: 'shadow-bench', shadow: 'pcss', lightSize: 0.65, bias: 0.004, samples: 64, indirect: 'direct', width: 960, height: 600 };
const shadowOverrides = {
  'shadow-hard.png': { shadow: 'hard' },
  'shadow-pcf.png': { shadow: 'pcf' },
  'shadow-light-small.png': { lightSize: 0.15 },
  'shadow-light-large.png': { lightSize: 1.2 },
  'shadow-bias-high.png': { bias: 0.3 },
  'shadow-samples-low.png': { samples: 8 },
  'cornell-direct.png': { scene: 'cornell' },
  'cornell-bounce.png': { scene: 'cornell', indirect: 'bounce' }
};
for (const asset of shadow.files) {
  const name = asset.path.split('/').at(-1);
  assert.equal(asset.sourcePath, 'docs/showcase/shadow-lab/media/' + name);
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes, asset.path + ': length');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': hash');
  assert.equal(bytes.subarray(0, 16).toString('hex'), '89504e470d0a1a0a0000000d49484452', asset.path + ': PNG IHDR');
  assert.equal(bytes.readUInt32BE(16), 960, asset.path + ': PNG width');
  assert.equal(bytes.readUInt32BE(20), 600, asset.path + ': PNG height');
  assert.equal(asset.width, 960);
  assert.equal(asset.height, 600);
  const expected = { ...shadowBase, ...shadowOverrides[name] };
  assert.deepEqual(Object.keys(asset.parameters).sort(), Object.keys(expected).sort(), asset.path + ': parameter allowlist');
  for (const [key, value] of Object.entries(expected)) {
    const actual = asset.parameters[key];
    if (key === 'lightSize' || key === 'bias') {
      assert.equal(typeof actual, 'number');
      assert(Number.isFinite(actual) && Math.abs(actual - value) <= Math.max(1e-7, Math.abs(value) * 1e-6), asset.path + ': ' + key);
    } else {
      assert.equal(actual, value, asset.path + ': ' + key);
    }
  }
}
const fog = JSON.parse(await readFile(join(root, 'media/uefoglab/manifest.json'), 'utf8'));
assert.equal(fog.files.length, 10);
for (const asset of fog.files) {
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes, asset.path + ': length');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': hash');
}
const fogSourceData = await readFile('src/data/uefoglab-results.json');
const fogPublicData = await readFile(join(root, 'media/uefoglab/results.json'));
assert.equal(createHash('sha256').update(fogSourceData).digest('hex'), createHash('sha256').update(fogPublicData).digest('hex'), 'UEFogLab source/public data drift');
const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8');
for (const path of pagePaths.filter(path => /^\/(zh|en)\//.test(path))) assert(sitemap.includes('https://xiaoran6657.github.io' + path), 'Sitemap missing ' + path);
const mediaCount = manifest.files.length + battlewallManifest.files.length + groundAiManifest.files.length + lb.files.length + shadow.files.length + fog.files.length + 2;
const firnRoot = 'media/firn';
const firnManifest = JSON.parse(await readFile(join(root, firnRoot, 'manifest.json'), 'utf8'));
assert.equal(firnManifest.candidate, '20261127-m5-r1-layout-r4');
assert.equal(firnManifest.historicalCandidate, '20261126-m4-05-panel-guard-r2');
const firnNames = ['cover.jpg', 'snow-bare.png', 'snow-covered.png', 'snow-falling.png', 'wpo-off.png', 'wpo-on.png',
  'melt-compacted.jpg', 'melt-bare.jpg', 'melt-new-snow.jpg', 'showcase.mp4'];
const firnClip = firnManifest.files.find(asset => asset.path === firnRoot + '/showcase.mp4');
assert(firnClip && firnClip.durationMs >= 30000 && firnClip.durationMs <= 45000, 'Firn clip duration');
assert.deepEqual((await readdir(join(root, firnRoot))).sort(), ['manifest.json', ...firnNames].sort());
assert.deepEqual(firnManifest.files.map(asset => asset.path).sort(), firnNames.map(name => firnRoot + '/' + name).sort());
for (const asset of firnManifest.files) {
  const bytes = await readFile(join(root, asset.path));
  const isHistorical = asset.path.startsWith(firnRoot + '/melt-');
  assert.equal(asset.candidate, isHistorical ? firnManifest.historicalCandidate : firnManifest.candidate, asset.path + ': candidate');
  assert.equal(bytes.length, asset.bytes, asset.path + ': length');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': hash');
  assert(asset.width > 0 && asset.height > 0, asset.path + ': dimensions');
  if (asset.path.endsWith('.png')) {
    assert.equal(bytes.readUInt32BE(16), asset.width, asset.path + ': PNG width');
    assert.equal(bytes.readUInt32BE(20), asset.height, asset.path + ': PNG height');
  }
}
for (const lang of ['zh', 'en']) {
  const path = '/' + lang + '/projects/firn/';
  const html = pages.get(path);
  assert(html.includes('href="https://github.com/xiaoran6657/Firn"'), path + ': source repository link');
  for (const entry of ['/' + lang + '/', '/' + lang + '/projects/']) {
    assert(pages.get(entry).includes('href="' + path + '"'), entry + ': Firn entry');
  }
  for (const anchor of ['demo', 'snowfall', 'footprints', 'melting', 'pipeline', 'firn-architecture', 'firn-snow-field', 'firn-clock', 'firn-footprint-model', 'firn-melt-model', 'firn-rendering', 'firn-verification', 'firn-limits']) {
    assert(html.includes('id="' + anchor + '"'), path + ': section ' + anchor);
  }
  for (const name of firnNames) {
    assert(html.includes('src="/' + firnRoot + '/' + name + '"'), path + ': media ' + name);
  }
}
console.log('Verified ' + pages.size + ' HTML pages: routes, links, fragments, languages, metadata, image descriptions, video policy, sitemap, and ' + (mediaCount + firnManifest.files.length) + ' media hashes.');

// Actual public UEFogLab source identity and pinned links.
const fogResults = JSON.parse(fogPublicData.toString('utf8'));
assert.equal(fogResults.sourcePublication.sourcePublished, true);
assert.equal(fogResults.sourcePublication.commit, 'e805a290fa8bc2ed94c64d85bfa02db31e256abc');
assert.equal(fogResults.sourcePublication.tag, 'v0.1.0-preview.1');
assert.equal(fog.sourcePublication.commit, 'e805a290fa8bc2ed94c64d85bfa02db31e256abc');
for (const lang of ['zh', 'en']) {
  const html = await readFile(join(root, lang, 'projects/uefoglab/index.html'), 'utf8');
  for (const url of ['https://github.com/xiaoran6657/UEFogLab', 'https://github.com/xiaoran6657/UEFogLab/tree/v0.1.0-preview.1', 'https://github.com/xiaoran6657/UEFogLab/blob/v0.1.0-preview.1/docs/QUICKSTART.md', 'https://github.com/xiaoran6657/UEFogLab/blob/v0.1.0-preview.1/LICENSE', 'https://github.com/xiaoran6657/UEFogLab/blob/v0.1.0-preview.1/NOTICE.md']) assert(html.includes('href="' + url + '"'), 'Missing pinned source link ' + url);
  assert(!html.includes('source repository has not been created') && !html.includes('源码仓库尚未创建'));
}

// M6 is a new motion edition; retain the ten historical media bindings above.
const motion = JSON.parse(await readFile(join(root, 'media/uefoglab/m6-dynamic-20261031/manifest.json'), 'utf8'));
assert.equal(motion.files.length, 2);
assert.equal(motion.source.commit, '9cffcfaab575903e5e472d29de3b260b8508d284');
assert.equal(motion.source.published, true);
assert.equal(motion.frames, 1080);
assert.equal(motion.durationSeconds, 36);
for (const asset of motion.files) {
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes, asset.path + ': motion bytes');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': motion SHA');
  if (asset.path.endsWith('.png')) {
    assert.equal(bytes.readUInt32BE(16), 1920);
    assert.equal(bytes.readUInt32BE(20), 1280);
  }
}
for (const lang of ['zh','en']) {
  const html = await readFile(join(root,lang,'projects/uefoglab/index.html'),'utf8');
  assert(html.includes('/media/uefoglab/m6-dynamic-20261031/dynamic-showcase.mp4'));
  assert(html.includes('/media/uefoglab/m6-dynamic-20261031/dynamic-poster.png'));
  assert(html.includes(motion.source.guide));
  assert(!html.includes('src="/media/uefoglab/showcase.mp4"'));
  assert(!html.includes('48-second still-image edit') && !html.includes('48 秒静帧剪辑'));
  assert.equal([...html.matchAll(/<video\b/g)].length, 1);
}
console.log('Verified M6 continuous-motion edition, source identity, 2 media hashes and bilingual single-player replacement.');

const repairPath = 'media/uefoglab/m8-mobile-fog/';
const repair = JSON.parse(await readFile(join(root, repairPath, 'manifest.json'), 'utf8'));
const repairPin = JSON.parse(await readFile('src/data/uefoglab-mobile-source.json', 'utf8'));
const repairDataBytes = await readFile(join(root, repairPath, 'results.json'));
assert(repairDataBytes.equals(await readFile('src/data/uefoglab-mobile-results.json')), 'M8 public data differs from the rendered data');
assert.deepEqual(repair.source, repairPin);
assert.equal(repair.source.repository, 'https://github.com/xiaoran6657/UEFogLab');
assert.match(repair.source.commit, /^[0-9a-f]{40}$/);
const repairData = JSON.parse(repairDataBytes);
assert.equal(repairData.experiment, 'M8-REPAIR-02R');
assert.equal(repairData.timing.authorTrials, 16);
assert.equal(repairData.timing.independentTrials, 4);
assert.equal(repairData.timing.diagnosticsEnabled, false);
assert.equal(repairData.quality.allRepairBudgetsPassed, true);
assert.equal(repairData.quality.originalHalfThinBudgetPassed, false);
assert.deepEqual(repair.files.map(file => file.path).sort(), ['repair-cost-quality.png', 'results.json', 'thinstripe-gpu-crop.png'].map(name => repairPath + name));
for (const asset of repair.files) {
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes, asset.path + ': M8 bytes');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': M8 SHA');
  if (asset.path.endsWith('.png')) {
    assert.equal(bytes.readUInt32BE(16), asset.width);
    assert.equal(bytes.readUInt32BE(20), asset.height);
  }
}
for (const lang of ['zh','en']) {
  const html = await readFile(join(root,lang,'projects/uefoglab/index.html'),'utf8');
  const before = 'href="' + repair.source.repository + '/blob/' + repair.source.commit + '/';
  assert.equal([...html.matchAll(/id="mobile-repair"/g)].length, 1);
  assert(html.includes(before + 'docs/mobile-fog/CASE.' + lang + '.md"'));
  assert(html.includes(before + 'Plugins/UEFog/Shaders/Private/UEFogMobileRepair.usf"'));
  assert(html.includes('href="/' + repairPath + 'results.json"'));
  for (const token of ['3.366', '1.396', '−58.5%', '0.3912', '1.63×10⁻⁵', '0.011%', 'EARLIER UNIFORM MOBILE BASELINE']) {
    assert(html.includes(token), lang + ' M8 missing ' + token);
  }
}
console.log('Verified M8 mobile repair, matched-source pin, mirrored results and 2 figures on both locales.');

const widePath = 'media/uefoglab/m8-repair-wide/';
const wide = JSON.parse(await readFile(join(root, widePath, 'manifest.json'), 'utf8'));
const widePin = JSON.parse(await readFile('src/data/uefoglab-mobile-wide-source.json', 'utf8'));
const wideBytes = await readFile(join(root, widePath, 'results.json'));
assert(wideBytes.equals(await readFile('src/data/uefoglab-mobile-wide-results.json')));
assert.deepEqual(wide.source, widePin);
assert.equal(widePin.repository, repairPin.repository);
assert.match(widePin.commit, /^[0-9a-f]{40}$/);
assert.notEqual(widePin.commit, repairPin.commit);
assert.equal(widePin.results, 'docs/mobile-fog/wide-results.json');
assert.deepEqual(wide.files.map(asset => asset.path).sort(), ['cost-quality.png', 'results.json'].map(name => widePath + name));
for (const asset of wide.files) {
  const bytes = await readFile(join(root, asset.path));
  assert.equal(bytes.length, asset.bytes, asset.path + ': WIDE bytes');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.path + ': WIDE SHA');
  if (asset.path.endsWith('.png')) {
    assert.equal(bytes.readUInt32BE(16), asset.width);
    assert.equal(bytes.readUInt32BE(20), asset.height);
  }
}
const wideData = JSON.parse(wideBytes);
assert.equal(wideData.experiment, 'M8-REPAIR-WIDE');
assert.equal(wideData.intermediateMeasurements, 0);
assert.equal(wideData.timing.authorTrials, 27);
assert.equal(wideData.timing.independentTrials, 9);
assert.equal(wideData.timing.diagnosticsEnabled, false);
assert.deepEqual(wideData.fixtures.map(row => row.positiveWorkPixels), [15360, 220106, 379914]);
for (const row of wideData.fixtures) {
  assert(row.profiles.FullN.qualityPassed && row.profiles.FusedHalfRepairN.qualityPassed);
  assert(!row.profiles.FusedHalfGN.qualityPassed);
  for (const ratio of Object.values(row.repairToFullRatio)) {
    assert(row.fixture === 'RepairCoverageWide712' ? ratio > wideData.timing.parityRatio : ratio <= wideData.timing.marginRatio);
  }
}
for (const lang of ['zh','en']) {
  const html = await readFile(join(root,lang,'projects/uefoglab/index.html'),'utf8');
  assert.equal([...html.matchAll(/id="mobile-repair-coverage"/g)].length, 1);
  assert(html.includes('href="' + widePin.repository + '/blob/' + widePin.commit + '/docs/mobile-fog/CASE.' + lang + '.md"'));
  for (const token of ['19.70%', '34.00%', '78.44%', '79.13%', '104.39%', '104.49%', widePath + 'cost-quality.png', widePath + 'results.json']) {
    assert(html.includes(token), lang + ' WIDE missing ' + token);
  }
}
console.log('Verified WIDE coverage endpoints, the separate source pin, mirrored results and original figure on both locales.');
