import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const logo = readFileSync(join(root, '../public/assets/elysia_v.svg')).toString('base64');
const apps = ['Elysia 1.4', 'Elysia 2', 'Elysia 2 <code>aot()</code>', 'Hono 5'];
const builds = ['bun compile', '+ Bun AOT'];
const series = apps.flatMap((app) => builds.map((build) => `${app} ${build}`));
const benchmarks = {
	startup: { title: 'Startup', unit: 'ms', better: 'lower', values: [29.2, 16.2, 29.5, 15.4, 22.6, 14.9, 23.0, 14.9], best: [5, 7], focal: [14.9, 1] },
	idle: { title: 'Idle', unit: 'MB RSS', better: 'lower', values: [29.2, 25.7, 27.8, 26.1, 23.6, 21.5, 22.8, 21.9], best: [5], focal: [21.5, 1] },
	load: { title: 'After 600k requests', unit: 'MB RSS', better: 'lower', values: [79.3, 40.3, 50.6, 36.1, 46.9, 32.6, 51.7, 34.6], best: [5], focal: [32.6, 1] },
	params: { route: 'GET /user/:id', title: 'Path parameter', unit: 'req/s', better: 'higher', values: [56261, 51353, 72354, 55718, 72726, 66448, 61278, 57050], best: [4], focal: [72726, 0] },
	json: { route: 'POST /json', title: 'JSON body', unit: 'req/s', better: 'higher', values: [58204, 53660, 57619, 51688, 60650, 58410, 52346, 52278], best: [4], focal: [60650, 0] },
	size: { title: 'Binary size', unit: 'MB', better: 'lower', values: [134.1, 63.0, 134.0, 64.4, 133.6, 62.8, 133.7, 58.0], best: [7], focal: [62.8, 1] },
};
const cards = [
	{ file: 'compile-aot-startup-size.png', title: 'Startup &amp; binary size', panels: ['startup', 'size'] },
	{ file: 'compile-aot-throughput.png', title: 'Throughput', panels: ['params', 'json'] },
	{ file: 'compile-aot-memory.png', title: 'Memory', panels: ['idle', 'load'] },
];

for (const benchmark of Object.values(benchmarks)) {
	const pick = benchmark.better === 'lower' ? Math.min : Math.max;
	const target = pick(...benchmark.values);
	benchmark.winners = benchmark.values.flatMap((value, index) => (value === target ? [index] : []));
	if (benchmark.winners.join() !== benchmark.best.join()) {
		throw new Error(`Best in ${benchmark.route ?? benchmark.title} is ${benchmark.winners.map((index) => series[index])}`);
	}
	const featured = benchmark.values.slice(4, 6);
	const mode = featured.indexOf(pick(...featured));
	if (featured[mode] !== benchmark.focal[0] || mode !== benchmark.focal[1]) {
		throw new Error(`Focal number in ${benchmark.title} is ${featured[mode]} (${builds[mode]})`);
	}
}

const format = (value, unit) => (unit === 'req/s' ? value.toLocaleString('en-US') : value.toFixed(1));

const panel = ({ route, title, unit, better, values, winners, focal }) => {
	const max = Math.max(...values);
	const rows = apps.map((app, row) => {
		const bars = builds.map((build, mode) => {
			const index = row * 2 + mode;
			return `
				<div class="bar">
					<span class="tag">${build}</span>
					<div class="track"><div class="fill ${mode ? 'aot' : 'compile'}" style="width:${(values[index] / max) * 100}%"></div></div>
					<span class="value">${format(values[index], unit)}</span><span class="best">${winners.includes(index) ? '✦' : ''}</span>
				</div>`;
		}).join('');
		return `<div class="row ${row === 2 ? 'featured' : ''}"><span class="app">${app}</span><div class="bars">${bars}</div></div>`;
	}).join('');
	return `
		<section class="panel ${unit === 'req/s' ? '' : 'short'}" aria-label="${route ?? title}">
			<div class="panel-heading">
				<div><h2>${title}</h2><p class="unit">${route ? `<span class="route">${route}</span>` : ''}${unit} · ${better} is better</p></div>
				<div class="focal"><strong>${format(focal[0], unit)}<small>${unit.split(' ')[0]}</small></strong><span>Elysia 2 <code>aot()</code> · ${builds[focal[1]]}</span></div>
			</div>
			<div class="rows">${rows}</div>
		</section>`;
};

const page = (card) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/src/index.css"><style>
	* { box-sizing: border-box; }
	html, body { margin: 0; width: 2000px; height: 1125px; }
	#artboard { position: relative; width: 2000px; height: 1125px; overflow: hidden; background: var(--surface-wash); color: var(--color-ink); padding: 52px 96px 0; display: flex; flex-direction: column; }
	#artboard::after { content: '✦'; position: absolute; right: 640px; top: 130px; color: var(--color-harmony-left); font-size: 32px; opacity: .7; }
	header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 40px; }
	.eyebrow { font: 700 22px var(--font-sans); color: var(--color-primary-deep); margin: 0 0 12px; }
	h1 { font: 400 112px/.95 var(--font-display); color: var(--color-ink); margin: 0; }
	.subtitle { font: 400 27px var(--font-sans); color: var(--color-ink-soft); margin: 19px 0 0; }
	code { font: 400 1em var(--font-mono); }
	.logo { display: block; width: 225px; height: auto; margin: -24px 8px 0 0; }
	.panels { display: grid; grid-template-columns: 1fr 1fr; gap: 52px; }
	.panel { min-width: 0; border: 1px solid color-mix(in oklab, var(--color-harmony-center-line) 65%, white); border-radius: 36px; background: color-mix(in oklab, white 81%, transparent); box-shadow: 0 18px 55px color-mix(in oklab, var(--color-harmony-center) 17%, transparent); padding: 48px; }
	.panel-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
	.route { display: inline-block; border-radius: 14px; background: var(--color-primary-soft); color: var(--color-primary-deep); font: 700 22px var(--font-sans); padding: 5px 14px; }
	h2 { font: 400 52px/1 var(--font-display); margin: 0; color: var(--color-ink); white-space: nowrap; }
	.unit { display: flex; align-items: center; gap: 12px; min-height: 40px; font: 400 22px var(--font-sans); color: var(--color-ink-muted); margin: 8px 0 0; white-space: nowrap; }
	.focal { color: var(--color-primary-deep); text-align: right; white-space: nowrap; }
	.focal strong { display: block; font: 400 72px/1 var(--font-display); font-variant-numeric: tabular-nums; }
	.focal small { font: 700 24px var(--font-sans); margin-left: 8px; }
	.focal span { display: block; margin-top: 8px; font: 700 22px var(--font-sans); color: var(--color-ink-muted); }
	.rows { display: grid; gap: 26px; margin-top: 30px; }
	.app { display: block; font: 700 26px/1.2 var(--font-sans); color: var(--color-ink-soft); white-space: nowrap; margin-bottom: 8px; }
	.featured .app { color: var(--color-primary-deep); }
	.bars { display: grid; gap: 5px; }
	.bar { display: grid; grid-template-columns: 140px 1fr 104px 26px; align-items: center; gap: 0 14px; }
	.short .bar { grid-template-columns: 140px 1fr 80px 26px; }
	.tag { font: 400 22px/1 var(--font-sans); color: var(--color-ink-muted); white-space: nowrap; }
	.track { height: 30px; border-radius: 999px; padding: 4px; border: 1px solid var(--color-border); background: color-mix(in oklab, white 88%, var(--color-harmony-center-soft)); min-width: 0; }
	.fill { height: 100%; border-radius: inherit; }
	.fill.compile { background: linear-gradient(90deg, var(--color-harmony-left-soft), var(--color-harmony-center)); }
	.fill.aot { background: linear-gradient(90deg, var(--color-harmony-left), color-mix(in oklab, var(--color-harmony-center-deep) 70%, var(--color-harmony-center))); }
	.featured .fill.compile { background: linear-gradient(90deg, var(--color-primary-line), var(--color-harmony-right-soft)); }
	.featured .fill.aot { background: linear-gradient(90deg, var(--color-primary), var(--color-harmony-right)); box-shadow: 0 4px 16px color-mix(in oklab, var(--color-primary) 23%, transparent); }
	.value { font: 400 30px/1 var(--font-display); color: var(--color-ink); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
	.best { font: 400 24px/1 var(--font-sans); color: var(--color-primary-deep); }
	footer { display: flex; align-items: center; justify-content: space-between; flex: 1; color: var(--color-ink-muted); font: 400 22px var(--font-sans); }
	footer strong { color: var(--color-primary-deep); }
	footer b { color: var(--color-primary-deep); font-weight: 400; }
</style></head><body><main id="artboard">
	<header>
		<div>
			<p class="eyebrow">Compiled binary benchmarks</p>
			<h1>${card.title}</h1>
			<p class="subtitle">Elysia 1.4.34, 2.0.0-rc.10 and Hono 5.0.3 · built with bun compile, with and without Bun 1.5's AOT compiler</p>
		</div>
		<img class="logo" src="data:image/svg+xml;base64,${logo}" alt="Elysia">
	</header>
	<div class="panels">${card.panels.map((key) => panel(benchmarks[key])).join('')}</div>
	<footer><span><strong>Each panel has its own scale.</strong> Bars start at zero. <code>aot()</code> is Elysia's plugin.</span><span><b>✦</b> best in panel · medians of 5 rounds · Bun 1.5 · gaps under about 5% are noise</span></footer>
</main></body></html>`;

const server = await createServer({ root, server: { port: 5204 }, logLevel: 'error' });
await server.listen();
const browser = await puppeteer.launch({
	executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	headless: true,
	args: ['--force-color-profile=srgb', '--hide-scrollbars'],
	defaultViewport: { width: 2000, height: 1125, deviceScaleFactor: 1 },
});
try {
	const tab = await browser.newPage();
	await tab.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' });
	mkdirSync(join(root, 'out'), { recursive: true });
	for (const card of cards) {
		await tab.setContent(page(card), { waitUntil: 'load' });
		await tab.evaluate(() => document.fonts.ready);
		const layout = await tab.evaluate(() => {
			const box = (element) => element.getBoundingClientRect();
			const inside = (inner, outer) => inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;
			const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
			const clipped = (element) => element.scrollWidth > element.clientWidth + 0.5;
			const spread = (numbers) => Math.max(...numbers) - Math.min(...numbers);
			const artboard = document.getElementById('artboard');
			const panels = [...document.querySelectorAll('.panel')];
			const labelProblems = [
				...[...document.querySelectorAll('.bar')].flatMap((bar, index) => {
					const [tag, track, value] = ['.tag', '.track', '.value'].map((selector) => bar.querySelector(selector));
					const panel = box(bar.closest('.panel'));
					return overlaps(box(value), box(track)) || overlaps(box(tag), box(track)) || clipped(value) || clipped(tag) || !inside(box(value), panel) ? [`bar ${index}`] : [];
				}),
				...[...document.querySelectorAll('.app')].flatMap((app, index) => (overlaps(box(app), box(app.nextElementSibling)) || clipped(app) || !inside(box(app), box(app.closest('.panel'))) ? [`app ${index}`] : [])),
				...panels.flatMap((panel, index) => (overlaps(box(panel.querySelector('.panel-heading > div')), box(panel.querySelector('.focal'))) || clipped(panel.querySelector('.panel-heading')) || clipped(panel.querySelector('.panel-heading > div')) ? [`heading ${index}`] : [])),
			];
			const misaligned = panels.some((panel) => spread([...panel.querySelectorAll('.track')].map((track) => box(track).left)) > 0.5 || spread([...panel.querySelectorAll('.value')].map((value) => box(value).right)) > 0.5);
			const rowGap = Math.min(...[...document.querySelectorAll('.rows')].flatMap((rows) => {
				const children = [...rows.children].map(box);
				return children.slice(1).map((child, index) => child.top - children[index].bottom);
			}));
			const nameGap = Math.max(...[...document.querySelectorAll('.app')].map((app) => box(app.nextElementSibling).top - box(app).bottom));
			const barGap = parseFloat(getComputedStyle(document.querySelector('.bars')).rowGap);
			const textSizes = [];
			const walker = document.createTreeWalker(artboard, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) {
				if (walker.currentNode.textContent.trim()) textSizes.push(parseFloat(getComputedStyle(walker.currentNode.parentElement).fontSize));
			}
			return {
				width: box(artboard).width,
				height: box(artboard).height,
				barCount: document.querySelectorAll('.fill').length,
				bestMarks: document.querySelectorAll('.best:not(:empty)').length,
				logoLoaded: document.querySelector('.logo').naturalWidth > 0,
				fonts: {
					alice: document.fonts.check('400 40px Alice'),
					nunito: document.fonts.check('700 22px Nunito'),
					mono: document.fonts.check('400 22px "JetBrains Mono"'),
				},
				minFontSize: Math.min(...textSizes),
				overflow: artboard.scrollWidth > artboard.clientWidth || artboard.scrollHeight > artboard.clientHeight,
				panelOverflow: panels.some((panel) => panel.scrollWidth > panel.clientWidth || panel.scrollHeight > panel.clientHeight || !inside(box(panel), box(artboard))),
				gaps: { rowGap, nameGap, barGap },
				spacingInverted: !(rowGap >= 2 * nameGap && nameGap > barGap),
				misaligned,
				labelProblems,
			};
		});
		const bestMarks = card.panels.reduce((total, key) => total + benchmarks[key].best.length, 0);
		if (layout.width !== 2000 || layout.height !== 1125 || layout.barCount !== 16 || layout.bestMarks !== bestMarks || !layout.logoLoaded || !Object.values(layout.fonts).every(Boolean) || layout.minFontSize < 22 || layout.overflow || layout.panelOverflow || layout.spacingInverted || layout.misaligned || layout.labelProblems.length) {
			throw new Error(`${card.file} layout failed: ${JSON.stringify(layout)}`);
		}
		const output = join(root, 'out', card.file);
		const bytes = await (await tab.$('#artboard')).screenshot({ type: 'png' });
		writeFileSync(output, bytes);
		console.log(JSON.stringify({ output, bytes: bytes.length, layout }));
	}
} finally {
	await browser.close();
	await server.close();
}
