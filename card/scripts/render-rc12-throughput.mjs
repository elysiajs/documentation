import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(root, 'out/rc12-throughput.png');
const logo = readFileSync(join(root, '../public/assets/elysia_v.svg')).toString('base64');
const versions = ['rc.11', 'rc.12'];
const benchmarks = [
	{ title: 'Plaintext', route: 'GET /plaintext', values: [138030, 150746], changePercent: 9 },
	{ title: 'JSON', route: 'GET /json', values: [76119, 79861], changePercent: 5 },
	{ title: 'Params &amp; query', route: 'GET /users/:id', values: [68506, 74129], changePercent: 8 },
	{ title: 'JSON body', route: 'POST /users', values: [58391, 65297], changePercent: 12 },
];

for (const { route, values, changePercent } of benchmarks) {
	const actual = Math.round((values[1] / values[0] - 1) * 100);
	if (actual !== changePercent) throw new Error(`Percent change in ${route} is ${actual}`);
}

const panels = benchmarks.map(({ title, route, values, changePercent }) => {
	const max = Math.max(...values);
	const rows = versions.map((version, index) => `
		<div class="bar ${index ? 'current' : ''}">
			<span class="tag">${version}</span>
			<div class="track"><div class="fill" style="width:${(values[index] / max) * 100}%"></div></div>
			<span class="value">${values[index].toLocaleString('en-US')}</span>
		</div>`).join('');
	return `
		<section class="panel" aria-label="${route}">
			<div class="panel-heading">
				<div><h2>${title}</h2><p class="unit"><span class="route">${route}</span>req/s</p></div>
				<div class="focal"><strong>${changePercent < 0 ? '−' : '+'}${Math.abs(changePercent)}%</strong><span>rc.11 → rc.12</span></div>
			</div>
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
	.panels { display: grid; grid-template-columns: 1fr 1fr; gap: 40px 52px; }
	.panel { min-width: 0; border: 1px solid color-mix(in oklab, var(--color-harmony-center-line) 65%, white); border-radius: 36px; background: color-mix(in oklab, white 81%, transparent); box-shadow: 0 18px 55px color-mix(in oklab, var(--color-harmony-center) 17%, transparent); padding: 44px 48px 48px; }
	.panel-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
	.route { display: inline-block; border-radius: 14px; background: var(--color-primary-soft); color: var(--color-primary-deep); font: 700 22px var(--font-sans); padding: 5px 14px; }
	h2 { font: 400 52px/1 var(--font-display); margin: 0; color: var(--color-ink); white-space: nowrap; }
	.unit { display: flex; align-items: center; gap: 12px; min-height: 40px; font: 400 22px var(--font-sans); color: var(--color-ink-muted); margin: 12px 0 0; white-space: nowrap; }
	.focal { color: var(--color-primary-deep); text-align: right; white-space: nowrap; }
	.focal strong { display: block; font: 400 80px/1 var(--font-display); font-variant-numeric: tabular-nums; }
	.focal span { display: block; margin-top: 6px; font: 700 22px var(--font-sans); color: var(--color-ink-muted); }
	.rows { display: grid; gap: 16px; margin-top: 36px; }
	.bar { display: grid; grid-template-columns: 70px 1fr 132px; align-items: center; gap: 0 18px; }
	.tag { font: 700 25px/1 var(--font-sans); color: var(--color-ink-soft); white-space: nowrap; }
	.current .tag { color: var(--color-primary-deep); }
	.track { height: 43px; border-radius: 999px; padding: 4px; border: 1px solid var(--color-border); background: color-mix(in oklab, white 88%, var(--color-harmony-center-soft)); min-width: 0; }
	.fill { height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--color-harmony-left-soft), var(--color-harmony-center)); }
	.current .fill { background: linear-gradient(90deg, var(--color-primary), var(--color-harmony-right)); box-shadow: 0 4px 16px color-mix(in oklab, var(--color-primary) 23%, transparent); }
	.value { font: 400 36px/1 var(--font-display); color: var(--color-ink); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	footer { display: flex; align-items: center; justify-content: space-between; flex: 1; color: var(--color-ink-muted); font: 400 22px var(--font-sans); }
	footer strong { color: var(--color-primary-deep); }
</style></head><body><main id="artboard">
	<header>
		<div>
			<p class="eyebrow">Compiled binary benchmarks</p>
			<h1>Throughput</h1>
			<p class="subtitle">Elysia 2.0.0-rc.11 and 2.0.0-rc.12 · requests per second · higher is better</p>
		</div>
		<img class="logo" src="data:image/svg+xml;base64,${logo}" alt="Elysia">
	</header>
	<div class="panels">${panels}</div>
	<footer><span><strong>Each panel has its own scale.</strong> Bars start at zero.</span><span>medians of 48 alternating rounds · bun compile · Bun 1.5 · M1 Max · plaintext pipelined ×16</span></footer>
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
			overflow: [artboard, ...document.querySelectorAll('.panel, .panel-heading, .tag, .value, footer')].filter(clipped).map((element) => element.className || element.tagName),
			footerHeight: document.querySelector('footer').getBoundingClientRect().height,
		};
	});
	if (layout.barCount !== 8 || !layout.logoLoaded || !layout.fontsLoaded || layout.overflow.length || layout.footerHeight < 50) {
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
