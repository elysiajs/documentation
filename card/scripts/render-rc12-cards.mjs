import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const logo = readFileSync(join(root, '../public/assets/elysia_v.svg')).toString('base64');

// Numbers: ../../../hyper-bench/RC12.md
const cards = [
	{
		file: 'rc12-throughput-vs-rc11.png',
		title: 'Throughput',
		subtitle: 'Elysia 2.0.0-rc.12 vs rc.11 · requests per second, higher is better',
		names: ['rc.11', 'rc.12'],
		kinds: ['old', 'new'],
		unit: 'req/s',
		digits: 0,
		rows: [
			{ title: 'Plain Text', tag: 'GET /plaintext', values: [158233, 180551] },
			{ title: 'Parse JSON body', tag: 'POST /users', values: [65932, 76875] },
			{ title: 'Params + Query', tag: 'GET /users/:id?name=', values: [81088, 88001] },
			{ title: 'Response Schema', tag: 'GET /response', values: [81495, 85386] },
		],
		changeColor: 'color-mix(in oklab, var(--color-success-deep) 72%, var(--color-success))',
		note: 'medians of 48 alternating rounds · Bun AOT + trim · Bun 1.5 canary · M1 Max · plain text pipelined ×16',
	},
	{
		file: 'rc12-memory-vs-1.4.png',
		title: 'Memory usage',
		subtitle: 'Elysia 2.0.0-rc.12 vs 1.4.34 · resident memory (RSS), lower is better',
		names: ['1.4', 'rc.12'],
		kinds: ['oldest', 'new'],
		vertical: true,
		unit: 'MB',
		digits: 1,
		rows: [
			{ title: 'Idle', tag: '4 routes, no schema', values: [22.0, 18.1] },
			{ title: 'After 150k requests', tag: '4 routes, no schema', values: [33.9, 29.0] },
			{ title: '1,000 schema routes', tag: 'after each is hit once', values: [99.8, 58.8] },
		],
		note: 'medians of 9 rounds, 6 for the 1,000 routes · Bun AOT + trim · Bun 1.5 canary · M1 Max',
	},
];

// Content for the card app's own template, src/card.tsx
const binarySize = {
	title: 'Elysia 2 binary size',
	claim: '~38MB',
	claimRest: 'from 67MB',
	featured: ['rc12'],
	rows: [
		{ id: 'rc12', label: '2.0.0-rc.12', value: '37.8MB', sub: 'Elysia AOT + Bun AOT + trim' },
		{ id: 'rc11-aot', label: '2.0.0-rc.11', value: '59.5MB', sub: 'Elysia AOT + Bun AOT + trim' },
		{ id: 'rc11', label: '2.0.0-rc.11', value: '67.4MB', sub: 'Bun AOT' },
	],
	caption: 'The same four-route app, lower is better',
	method: 'Bun 1.5 canary · macOS arm64',
};
// Build names sit under the version, rows spread over the free height
const binarySizeStyle = `
	[aria-label="Claim text"] { color: var(--color-ink-muted); }
	#artboard > svg path:first-child { transform: translate(650px, 50px) scale(.5); }
	[data-clip] .auto-rows-\\[minmax\\(auto\\,72px\\)\\] { row-gap: 18px; column-gap: 28px; }
	[data-clip] .grid-cols-subgrid { grid-template-rows: 1fr 1fr; row-gap: 3px; }
	.grid-cols-subgrid > :nth-child(1) { grid-area: 1 / 1; align-self: end; line-height: 1.2; }
	.grid-cols-subgrid > :nth-child(2) { grid-area: 1 / 2 / 3; height: 44px; max-height: none; }
	.grid-cols-subgrid > :nth-child(3) { display: contents; }
	.grid-cols-subgrid > :nth-child(3) > :nth-child(1) { grid-area: 1 / 3 / 3; font-size: 36px; text-align: right; }
	.grid-cols-subgrid > :nth-child(3) > :nth-child(2) { grid-area: 2 / 1; align-self: start; text-align: left; margin: 0; font-size: 14px; }
`;

const change = ([before, after]) => {
	const percent = Math.round((after / before - 1) * 100);
	return `${percent < 0 ? '−' : '+'}${Math.abs(percent)}%`;
};

const render = ({ title, subtitle, names, kinds, unit, digits, rows, vertical, changeColor = 'var(--color-primary-deep)', note }) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/src/index.css"><style>
	* { box-sizing: border-box; }
	html, body { margin: 0; width: 2000px; height: 1125px; }
	#artboard { position: relative; width: 2000px; height: 1125px; overflow: hidden; background: var(--surface-wash); color: var(--color-ink); padding: 52px 96px 0; display: flex; flex-direction: column; }
	header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 34px; }
	.eyebrow { font: 700 22px var(--font-sans); color: var(--color-primary-deep); margin: 0 0 12px; }
	h1 { font: 400 112px/.95 var(--font-display); color: var(--color-ink); margin: 0; }
	.subtitle { font: 400 27px var(--font-sans); color: var(--color-ink-soft); margin: 19px 0 0; }
	.logo { display: block; width: 225px; height: auto; margin: -24px 8px 0 0; }
	.panels { display: grid; gap: 20px; height: 722px; }
	.panel { display: grid; grid-template-columns: 410px 1fr 290px; align-items: center; gap: 0 44px; min-width: 0; border: 1px solid color-mix(in oklab, var(--color-harmony-center-line) 65%, white); border-radius: 36px; background: color-mix(in oklab, white 81%, transparent); box-shadow: 0 18px 55px color-mix(in oklab, var(--color-harmony-center) 17%, transparent); padding: 0 48px; }
	h2 { font: 400 42px/1.15 var(--font-display); margin: 0 0 12px; color: var(--color-ink); white-space: nowrap; }
	.tag { display: inline-block; border-radius: 12px; background: var(--color-primary-soft); color: var(--color-primary-deep); font: 700 20px var(--font-sans); padding: 4px 13px; white-space: nowrap; }
	.change { font: 400 92px/1 var(--font-display); color: ${changeColor}; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.bars { display: grid; gap: 14px; min-width: 0; }
	.bar { display: grid; grid-template-columns: 66px 1fr 190px; align-items: center; gap: 0 18px; }
	.name { font: 700 25px/1 var(--font-sans); color: var(--color-ink-soft); white-space: nowrap; }
	.new .name { color: var(--color-primary-deep); }
	.track { height: 44px; border-radius: 999px; padding: 5px; border: 1px solid var(--color-border); background: color-mix(in oklab, white 88%, var(--color-harmony-center-soft)); min-width: 0; }
	.fill { width: var(--size); height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--color-harmony-left-soft), var(--color-harmony-center)); }
	.oldest .fill { background: color-mix(in oklab, var(--color-ink-muted) 38%, white); }
	.new .fill { background: linear-gradient(90deg, var(--color-primary), var(--color-harmony-right)); box-shadow: 0 4px 16px color-mix(in oklab, var(--color-primary) 23%, transparent); }
	.value { font: 400 36px/1.1 var(--font-display); color: var(--color-ink); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.value small { font: 400 20px var(--font-sans); color: var(--color-ink-muted); margin-left: 7px; }
	footer { display: flex; align-items: center; justify-content: space-between; flex: 1; color: var(--color-ink-muted); font: 400 21px var(--font-sans); white-space: nowrap; }
	footer strong { color: var(--color-primary-deep); }
	.vertical .panels { grid-template-columns: repeat(3, 1fr); }
	.vertical .panel { grid-template-columns: 1fr auto; grid-template-rows: auto 1fr; gap: 36px 0; padding: 44px 48px 40px; }
	.vertical .panel > :first-child { grid-column: 1 / -1; }
	.vertical .change { grid-area: 2 / 1; align-self: end; text-align: left; font-size: 84px; }
	.vertical .bars { grid-area: 2 / 2; grid-template-columns: repeat(2, 112px); gap: 24px; height: 100%; }
	.vertical .bar { display: flex; flex-direction: column-reverse; gap: 14px; }
	.vertical .track { flex: 1; width: 100%; border-radius: 30px; display: flex; align-items: flex-end; }
	.vertical .fill { width: 100%; height: var(--size); border-radius: 24px; }
	.vertical .new .fill { background: linear-gradient(0deg, var(--color-primary), var(--color-harmony-right)); }
</style></head><body><main id="artboard" class="${vertical ? 'vertical' : ''}">
	<header>
		<div>
			<p class="eyebrow">Compiled binary benchmarks</p>
			<h1>${title}</h1>
			<p class="subtitle">${subtitle}</p>
		</div>
		<img class="logo" src="data:image/svg+xml;base64,${logo}" alt="Elysia">
	</header>
	<div class="panels">${rows.map((row) => {
		const heading = `<div><h2>${row.title}</h2><span class="tag">${row.tag}</span></div>`;
		const bars = `<div class="bars">${row.values.map((value, index) => `
			<div class="bar ${kinds[index]}">
				<span class="name">${names[index]}</span>
				<div class="track"><div class="fill" style="--size:${(value / Math.max(...row.values)) * 100}%"></div></div>
				<span class="value">${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}<small>${unit}</small></span>
			</div>`).join('')}</div>`;
		const focal = `<div class="change">${change(row.values)}</div>`;
		return `<section class="panel">${heading + bars + focal}</section>`;
	}).join('')}</div>
	<footer><span><strong>Bars start at zero, each ${vertical ? 'panel' : 'row'} has its own scale.</strong></span><span>${note}</span></footer>
</main></body></html>`;

const server = await createServer({ root, server: { port: 5206 }, logLevel: 'error' });
await server.listen();
const browser = await puppeteer.launch({
	executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	headless: true,
	args: ['--force-color-profile=srgb', '--hide-scrollbars'],
	defaultViewport: { width: 2000, height: 1125, deviceScaleFactor: 1 },
});
try {
	mkdirSync(join(root, 'out'), { recursive: true });
	const page = await browser.newPage();
	await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' });
	for (const card of cards) {
		await page.setContent(render(card), { waitUntil: 'load' });
		await page.evaluate(() => document.fonts.ready);
		const layout = await page.evaluate(() => {
			const inside = (element) => {
				const box = element.getBoundingClientRect();
				const parent = element.parentElement.getBoundingClientRect();
				return box.left >= parent.left - 1 && box.right <= parent.right + 1;
			};
			return {
				barCount: document.querySelectorAll('.fill').length,
				logoLoaded: document.querySelector('.logo').naturalWidth > 0,
				fontsLoaded: document.fonts.check('400 40px Alice') && document.fonts.check('700 22px Nunito'),
				overflow: [
					...[...document.querySelectorAll('h2, .tag, .change, .subtitle, footer span')].filter((element) => !inside(element)),
					...[...document.querySelectorAll('#artboard, .panel, .name, .value, .change, footer')].filter((element) => element.scrollWidth > element.clientWidth || (element.matches('.panel') && element.scrollHeight > element.clientHeight)),
				].map((element) => element.textContent.trim().slice(0, 40)),
				footerHeight: document.querySelector('footer').getBoundingClientRect().height,
			};
		});
		const output = join(root, 'out', card.file);
		writeFileSync(output, await (await page.$('#artboard')).screenshot({ type: 'png' }));
		if (layout.barCount !== card.rows.length * 2 || !layout.logoLoaded || !layout.fontsLoaded || layout.overflow.length || layout.footerHeight < 50) {
			throw new Error(`Layout of ${card.file} failed: ${JSON.stringify(layout)}`);
		}
		console.log(card.file, card.rows.map(({ values }) => change(values)).join(' '), `footer ${layout.footerHeight.toFixed(0)}px`);
	}

	const app = await browser.newPage();
	await app.evaluateOnNewDocument((card) => {
		localStorage.setItem('card:theme', 'light');
		localStorage.setItem('card:benchmark:v3', card);
	}, JSON.stringify(binarySize));
	await app.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' });
	await app.waitForSelector('#artboard');
	await app.addStyleTag({ content: binarySizeStyle });
	const { png, overflow, bars, title } = await app.evaluate(async () => {
		await document.fonts.ready;
		const { capture } = await import('/src/export.ts');
		return {
			png: await capture(),
			overflow: [...document.querySelectorAll('#artboard, [data-clip]')].some((element) => element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1),
			bars: document.querySelectorAll('.grid-cols-subgrid [style*="width"]').length,
			title: document.querySelector('[aria-label="Title"]').textContent,
		};
	});
	if (overflow || bars !== binarySize.rows.length || title !== binarySize.title) throw new Error(`rc12-binary-size.png failed: ${JSON.stringify({ overflow, bars, title })}`);
	writeFileSync(join(root, 'out/rc12-binary-size.png'), Buffer.from(png.split(',')[1], 'base64'));
	console.log('rc12-binary-size.png');
} finally {
	await browser.close();
	await server.close();
}
