import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(root, 'out/rc12-release.png');
const logo = readFileSync(join(root, '../public/assets/elysia_v.svg')).toString('base64');
const versions = ['1.4', 'rc.11', 'rc.12'];
// change: rc.12 against [rc.11, 1.4]. clear: false when the 95% range includes zero.
const benchmarks = [
	{ title: 'Plaintext', tag: 'GET /plaintext', unit: 'req/s', values: [170212, 158233, 180551], change: [14, 6], clear: [true, true] },
	{ title: 'JSON', tag: 'GET /json', unit: 'req/s', values: [93220, 91521, 96963], change: [6, 4], clear: [true, true] },
	{ title: 'Params &amp; query', tag: 'GET /users/:id', unit: 'req/s', values: [84300, 81088, 88001], change: [9, 4], clear: [true, true] },
	{ title: 'JSON body', tag: 'POST /users', unit: 'req/s', values: [67206, 65932, 76875], change: [17, 14], clear: [true, true] },
	{ title: 'Validated body', tag: 'POST /body', unit: 'req/s', values: [66506, 65092, 64201], change: [-1, -3], clear: [false, true] },
	{ title: 'Binary size', tag: '4 routes, no schema', unit: 'MB', values: [59.4, 59.5, 52.9], change: [-11, -11], clear: [true, true] },
];

for (const { tag, values, change } of benchmarks) {
	const actual = [1, 0].map((index) => Math.round((values[2] / values[index] - 1) * 100));
	if (actual.join() !== change.join()) throw new Error(`Percent changes in ${tag} are ${actual}`);
}

const signed = (percent) => `${percent < 0 ? '−' : percent > 0 ? '+' : ''}${Math.abs(percent)}%`;
const panels = benchmarks.map(({ title, tag, unit, values, change, clear }) => {
	const max = Math.max(...values);
	const rows = versions.map((version, index) => `
		<div class="bar v${index}">
			<span class="tag">${version}</span>
			<div class="track"><div class="fill" style="width:${(values[index] / max) * 100}%"></div></div>
			<span class="value">${values[index].toLocaleString('en-US')}</span>
		</div>`).join('');
	const focals = ['rc.11', '1.4'].map((version, index) => {
		const slower = clear[index] && unit === 'req/s' && change[index] < 0;
		return `
		<div class="focal ${slower ? 'slower' : clear[index] ? '' : 'noise'}"><strong>${signed(change[index])}</strong><span>${slower ? 'slower than' : 'vs'} ${version}</span></div>`;
	}).join('');
	return `
		<section class="panel" aria-label="${tag}">
			<div class="panel-heading"><h2>${title}</h2><p class="unit"><span class="route">${tag}</span>${unit}</p></div>
			<div class="focals">${focals}</div>
			<div class="rows">${rows}</div>
		</section>`;
}).join('');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/src/index.css"><style>
	* { box-sizing: border-box; }
	html, body { margin: 0; width: 2000px; height: 1125px; }
	#artboard { position: relative; width: 2000px; height: 1125px; overflow: hidden; background: var(--surface-wash); color: var(--color-ink); padding: 52px 96px 0; display: flex; flex-direction: column; }
	#artboard::after { content: '✦'; position: absolute; right: 640px; top: 130px; color: var(--color-harmony-left); font-size: 32px; opacity: .7; }
	header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 36px; }
	.eyebrow { font: 700 22px var(--font-sans); color: var(--color-primary-deep); margin: 0 0 12px; }
	h1 { font: 400 112px/.95 var(--font-display); color: var(--color-ink); margin: 0; }
	.subtitle { font: 400 27px var(--font-sans); color: var(--color-ink-soft); margin: 19px 0 0; }
	.logo { display: block; width: 225px; height: auto; margin: -24px 8px 0 0; }
	.panels { display: grid; grid-template-columns: repeat(3, 1fr); gap: 30px; }
	.panel { min-width: 0; border: 1px solid color-mix(in oklab, var(--color-harmony-center-line) 65%, white); border-radius: 36px; background: color-mix(in oklab, white 81%, transparent); box-shadow: 0 18px 55px color-mix(in oklab, var(--color-harmony-center) 17%, transparent); padding: 30px 36px 34px; }
	.panel-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
	.route { display: inline-block; border-radius: 12px; background: var(--color-primary-soft); color: var(--color-primary-deep); font: 700 19px var(--font-sans); padding: 4px 12px; }
	h2 { font: 400 40px/1.1 var(--font-display); margin: 0; color: var(--color-ink); white-space: nowrap; }
	.unit { display: flex; align-items: center; gap: 10px; font: 400 19px var(--font-sans); color: var(--color-ink-muted); margin: 0; white-space: nowrap; }
	.focals { display: flex; gap: 44px; margin-top: 16px; }
	.focal { display: flex; align-items: baseline; gap: 12px; color: var(--color-primary-deep); white-space: nowrap; }
	.focal strong { font: 400 60px/1.1 var(--font-display); font-variant-numeric: tabular-nums; }
	.focal span { font: 700 20px var(--font-sans); color: var(--color-ink-muted); }
	.focal.noise strong { color: var(--color-ink-muted); }
	.focal.slower strong { color: var(--color-ink); }
	.rows { display: grid; gap: 11px; margin-top: 18px; }
	.bar { display: grid; grid-template-columns: 58px 1fr 104px; align-items: center; gap: 0 14px; }
	.tag { font: 700 22px/1 var(--font-sans); color: var(--color-ink-soft); white-space: nowrap; }
	.v2 .tag { color: var(--color-primary-deep); }
	.track { height: 34px; border-radius: 999px; padding: 4px; border: 1px solid var(--color-border); background: color-mix(in oklab, white 88%, var(--color-harmony-center-soft)); min-width: 0; }
	.fill { height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--color-harmony-left-soft), var(--color-harmony-center)); }
	.v0 .fill { background: color-mix(in oklab, var(--color-ink-muted) 38%, white); }
	.v2 .fill { background: linear-gradient(90deg, var(--color-primary), var(--color-harmony-right)); box-shadow: 0 4px 16px color-mix(in oklab, var(--color-primary) 23%, transparent); }
	.value { font: 400 29px/1.1 var(--font-display); color: var(--color-ink); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	footer { display: flex; align-items: center; justify-content: space-between; flex: 1; color: var(--color-ink-muted); font: 400 22px var(--font-sans); }
	footer strong { color: var(--color-primary-deep); }
</style></head><body><main id="artboard">
	<header>
		<div>
			<p class="eyebrow">Compiled binary benchmarks</p>
			<h1>2.0.0-rc.12</h1>
			<p class="subtitle">Against Elysia 2.0.0-rc.11 and 1.4.34 · more requests per second is better, a smaller binary is better</p>
		</div>
		<img class="logo" src="data:image/svg+xml;base64,${logo}" alt="Elysia">
	</header>
	<div class="panels">${panels}</div>
	<footer><span><strong>Each panel has its own scale.</strong> Bars start at zero. Grey change = within noise.</span><span>medians of 48 alternating rounds · bun compile --trim · Bun 1.5 · M1 Max · plaintext pipelined ×16</span></footer>
</main></body></html>`;

const server = await createServer({ root, server: { port: 5205 }, logLevel: 'error' });
await server.listen();
const browser = await puppeteer.launch({
	executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	headless: true,
	args: ['--force-color-profile=srgb', '--hide-scrollbars'],
	defaultViewport: { width: 2000, height: 1125, deviceScaleFactor: 1 },
});
try {
	const page = await browser.newPage();
	await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' });
	await page.setContent(html, { waitUntil: 'load' });
	await page.evaluate(() => document.fonts.ready);
	const layout = await page.evaluate(() => {
		const artboard = document.getElementById('artboard');
		const clipped = (element) => element.scrollWidth > element.clientWidth || (element.matches('#artboard, .panel') && element.scrollHeight > element.clientHeight);
		return {
			barCount: document.querySelectorAll('.fill').length,
			logoLoaded: document.querySelector('.logo').naturalWidth > 0,
			fontsLoaded: document.fonts.check('400 40px Alice') && document.fonts.check('700 22px Nunito'),
			overflow: [artboard, ...document.querySelectorAll('.panel, .panel-heading, .focals, .tag, .value, footer')].filter(clipped).map((element) => element.className || element.tagName),
			footerHeight: document.querySelector('footer').getBoundingClientRect().height,
		};
	});
	if (layout.barCount !== 18 || !layout.logoLoaded || !layout.fontsLoaded || layout.overflow.length || layout.footerHeight < 50) {
		throw new Error(`Card layout failed: ${JSON.stringify(layout)}`);
	}
	mkdirSync(join(root, 'out'), { recursive: true });
	const bytes = await (await page.$('#artboard')).screenshot({ type: 'png' });
	writeFileSync(output, bytes);
	console.log(JSON.stringify({ output, bytes: bytes.length, layout }));
} finally {
	await browser.close();
	await server.close();
}
