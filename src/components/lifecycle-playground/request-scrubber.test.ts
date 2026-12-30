import { expect, test } from 'bun:test'
import { buildTrace, nextEvent } from './model'
import { nearestEvent, scrubPoints } from './request-scrubber'

test('the preview passes an inactive error branch without breaking the successful path', () => {
	expect(scrubPoints(buildTrace([])).gaps).toEqual([])
})

test('the preview reaches the returning hook and skips the handler', () => {
	const trace = buildTrace([
		{ id: 'early', stage: 'beforeHandle', action: 'return' }
	])
	expect(scrubPoints(trace).gaps).toEqual([{ start: 5.5, end: 7 }])
})

test('the preview leaves the skipped route and mapper gray but keeps error handling', () => {
	const trace = buildTrace([
		{ id: 'fail', stage: 'beforeHandle', action: 'error' },
		{ id: 'catch', stage: 'error', action: 'continue' }
	])
	expect(scrubPoints(trace).gaps).toEqual([
		{ start: 5.5, end: 8 },
		{ start: 8 + 2 / 3, end: 10 }
	])
})

test('releasing between stages chooses the nearest playable hook or built-in event', () => {
	const trace = buildTrace([
		{ id: 'cleanup', stage: 'afterResponse', action: 'continue' }
	])
	const { points, span } = scrubPoints(trace)
	expect(nearestEvent(points, 1.1).stage).toBe('parse')
	expect(nearestEvent(points, 1.6).label).toBe('Body parser')
	expect(nearestEvent(points, span + 0.45).hookId).toBe('cleanup')
	expect(nearestEvent(points, 8).stage).not.toBe('error')
})

test('fractional branch positions select the closer event on either side of a skipped row', () => {
	const trace = buildTrace([
		{ id: 'returned', stage: 'mapResponse', action: 'return' },
		{ id: 'skipped', stage: 'mapResponse', action: 'continue' }
	])
	const { points } = scrubPoints(trace)
	const mapper = points.filter(
		({ step }) => step.stage === 'mapResponse' && step.kind !== 'stage'
	)
	const rows = mapper.map(({ step }) => ({
		step,
		position: step.index - mapper[0].step.index
	}))
	expect(nearestEvent(rows, 0.9).hookId).toBe('returned')
	expect(nearestEvent(rows, 1.1).label).toBe('Finalize response')
})

test('seeking follows playback through skipped stages, inactive errors and mapper retries', () => {
	for (const trace of [
		buildTrace([{ id: 'early', stage: 'beforeHandle', action: 'return' }]),
		buildTrace([
			{ id: 'fail', stage: 'mapResponse', action: 'error' },
			{ id: 'recover', stage: 'error', action: 'return' }
		])
	]) {
		const { points } = scrubPoints(trace)
		let previous = -1
		let position = -1
		for (const point of points) {
			expect(point.step.index).toBe(nextEvent(trace, previous))
			expect(point.position).toBeGreaterThan(position)
			previous = point.step.index
			position = point.position
		}
		expect(nextEvent(trace, previous)).toBe(-1)
	}
})

test('stage stops stay centered and cleanup hooks fit after the final stage', () => {
	const trace = buildTrace([
		{ id: 'cleanup', stage: 'afterResponse', action: 'continue' }
	])
	const { points, span } = scrubPoints(trace)
	const stages = trace.filter((step) => step.kind === 'stage')
	expect(span).toBe(stages.length - 1)
	for (const { position, step } of points) {
		if (step.kind === 'stage') expect(position).toBe(stages.indexOf(step))
	}
	expect(points.at(-1)?.position).toBe(span + 0.5)
})
