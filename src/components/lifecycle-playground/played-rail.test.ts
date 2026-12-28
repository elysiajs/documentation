import { expect, test } from 'bun:test'
import { buildTrace } from './model'
import { stageBranches } from './played-rail'

test('a successful request passes the inactive error stage without lighting its branch', () => {
	const trace = buildTrace([])
	const mapper = trace.findIndex((step) => step.id === 'mapResponse')
	const before = stageBranches(
		trace,
		trace.findIndex((step) => step.id === 'afterHandle')
	)
	expect(
		before.find((branch) => branch.stage.id === 'error')?.connected
	).toBe(false)
	const branches = stageBranches(trace, mapper)
	expect(
		branches.find((branch) => branch.stage.id === 'error')
	).toMatchObject({
		connected: true,
		played: false,
		events: [{ id: 'error-default', inactive: true }]
	})
	expect(
		branches.find((branch) => branch.stage.id === 'mapResponse')
	).toMatchObject({ connected: true, played: true })
})

test('a short circuit leaves a gap across the skipped handler', () => {
	const trace = buildTrace([
		{ id: 'before', stage: 'beforeHandle', action: 'return' }
	])
	const branches = stageBranches(trace, trace.length - 1)
	expect(
		branches.find((branch) => branch.stage.id === 'handler')
	).toMatchObject({ played: false, connected: false })
	expect(
		branches.find((branch) => branch.stage.id === 'afterHandle')
	).toMatchObject({ played: true, connected: false })
})

test('an error skips the route and the mapper but still sends the response', () => {
	const trace = buildTrace([
		{ id: 'before', stage: 'beforeHandle', action: 'error' },
		{ id: 'error', stage: 'error', action: 'continue' }
	])
	expect(
		stageBranches(trace, trace.length - 1)
			.filter((branch) => branch.played)
			.map((branch) => branch.stage.id)
	).toEqual([
		'request',
		'parse',
		'bodyParser',
		'transform',
		'validation',
		'beforeHandle',
		'error',
		'sent',
		'afterResponse'
	])
})

test('mapper retries keep each visit and its hooks on a distinct branch', () => {
	const trace = buildTrace([
		{ id: 'mapper', stage: 'mapResponse', action: 'error' },
		{ id: 'recover', stage: 'error', action: 'return' }
	])
	const visits = stageBranches(trace, trace.length - 1).filter(
		(branch) =>
			branch.stage.stage === 'error' ||
			branch.stage.stage === 'mapResponse'
	)
	expect(visits.map((branch) => branch.stage.id)).toEqual([
		'mapResponse',
		'error',
		'mapResponse:visit:2',
		'error:visit:2',
		'mapResponse:visit:3'
	])
	for (const { stage, events } of visits) {
		expect(events[0].visit).toBe(stage.visit)
		expect(events[0].stage).toBe(stage.stage)
	}
})
