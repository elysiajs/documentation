import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('./quality.astro', import.meta.url), 'utf8')
const script = new Bun.Transpiler({ loader: 'ts' })
	.transformSync(source.match(/<script>([\s\S]*?)<\/script>/)![1])
	.replace(/^import\b.*;$/gm, '')

function loadTrace() {
	let now = 0
	let id = 0
	const frames = new Map<number, (time: number) => void>()
	const reduce = Object.assign(new EventTarget(), { matches: false })
	const label = { textContent: '' }
	const elapsed = { textContent: '' }
	const replay = Object.assign(new EventTarget(), {
		hidden: true,
		dataset: {},
		querySelector: (selector: string) =>
			selector === 'span' ? label : null
	})
	const properties = new Map([['--total', '12']])
	const trace = {
		style: {
			getPropertyValue: properties.get.bind(properties),
			setProperty: properties.set.bind(properties),
			removeProperty: properties.delete.bind(properties)
		},
		querySelector: (selector: string) =>
			selector === 'button'
				? replay
				: selector === '.elapsed'
					? elapsed
					: null
	}
	runInNewContext(script, {
		document: {
			querySelector: (selector: string) =>
				selector === '#example-trace' ? trace : null
		},
		matchMedia: (query: string) =>
			query === '(prefers-reduced-motion: reduce)' ? reduce : null,
		performance: { now: () => now },
		requestAnimationFrame(callback: (time: number) => void) {
			frames.set(++id, callback)
			return id
		},
		cancelAnimationFrame: (frame: number) => frames.delete(frame)
	})

	return {
		replay,
		reduce,
		frames,
		label,
		elapsed,
		properties,
		click: () => replay.dispatchEvent(new Event('click')),
		advance(ms: number) {
			now += ms
			for (const [frame, callback] of [...frames]) {
				frames.delete(frame)
				callback(now)
			}
		}
	}
}

test('time spent paused does not advance the request trace', () => {
	const trace = loadTrace()
	trace.click()
	trace.advance(900)
	trace.click()
	expect(trace.label.textContent).toBe('Resume')
	expect(trace.frames.size).toBe(0)
	trace.advance(7200)
	expect(trace.elapsed.textContent).toBe('3.0')
	trace.click()
	expect(trace.label.textContent).toBe('Pause')
	expect(trace.properties.get('--time')).toBe('3')
	trace.advance(900)
	expect(trace.elapsed.textContent).toBe('6.0')
	trace.advance(1800)
	expect(trace.label.textContent).toBe('Replay')
	expect(trace.elapsed.textContent).toBe('12.0')
	expect(trace.frames.size).toBe(0)
})

test('enabling reduced motion mid-replay restores the full trace and cancels playback', () => {
	const trace = loadTrace()
	trace.click()
	trace.advance(900)
	expect(trace.frames.size).toBe(1)
	expect(trace.properties.get('--time')).toBe('3')
	trace.reduce.matches = true
	trace.reduce.dispatchEvent(new Event('change'))
	expect(trace.frames.size).toBe(0)
	expect(trace.properties.has('--time')).toBe(false)
	expect(trace.elapsed.textContent).toBe('12.0')
	expect(trace.replay.hidden).toBe(true)
	trace.reduce.matches = false
	trace.reduce.dispatchEvent(new Event('change'))
	expect(trace.replay.hidden).toBe(false)
	expect(trace.label.textContent).toBe('Replay')
	expect(trace.frames.size).toBe(0)
})
