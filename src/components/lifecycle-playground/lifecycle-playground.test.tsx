import { expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { durationMs, LifecyclePlayground } from './lifecycle-playground'
import { buildTrace, stages } from './model'
import { stageBranches } from './played-rail'
import { BranchRail } from './request-scrubber'

test('hook animations keep their duration when CSS minification converts milliseconds to seconds', () => {
	expect(durationMs('220ms')).toBe(220)
	expect(durationMs('.22s')).toBe(220)
	expect(durationMs(' 0.22s ')).toBe(220)
	expect(durationMs('0s')).toBe(0)
})

test('closed action menus announce their owning event and selected action', () => {
	const html = renderToString(<LifecyclePlayground />)
	const menus = html.match(/<button\b[^>]*aria-haspopup="menu"[^>]*>/g)!
	expect(menus).toHaveLength(7)
	for (const stage of ['Body parser', 'Validation'])
		expect(
			menus.some((menu) => menu.includes(`${stage} outcome, Success`))
		).toBe(true)
	expect(
		menus.some((menu) =>
			menu.includes('Before handle hook 2 action, Continue')
		)
	).toBe(true)
	expect(
		menus.some((menu) => menu.includes('Handler action, Return greeting'))
	).toBe(true)
})

test('the idle timeline shows the request snapshot without selecting a pending event', () => {
	const html = renderToString(<LifecyclePlayground />)
	expect(html).toMatch(/<button\b[^>]*aria-label="Request"/)
	const events = html.match(
		/<button\b[^>]*aria-label="[^"]*Inspect event"[^>]*>/g
	)!
	expect(events.length).toBeGreaterThan(0)
	for (const event of events) {
		expect(event).toContain('data-base-ui-tooltip-trigger')
		expect(event).toContain('aria-disabled="true"')
		expect(event).not.toMatch(/\sdisabled(?:\s|=|>)/)
	}
	expect(html).toContain('No response yet.')
	expect(html).not.toContain('plugin-story__text--changed')
	expect(html).not.toContain('data-selected=')
	expect(html).toContain(buildTrace([])[0].log)
	expect(html).toContain('Not parsed yet')
	expect(html).toContain('Not run yet')
	expect(html).toContain('Not returned yet')
	expect(html).toContain('set.headers')
})

test('alternating branches preserve lifecycle order for keyboard navigation', () => {
	const html = renderToString(<LifecyclePlayground />)
	const branches = [
		...html.matchAll(/data-stage="([^"]+)" data-branch="([^"]+)"/g)
	]
	expect(branches.map((match) => match[1])).toEqual(
		stages.map((stage) => stage.id)
	)
	expect(branches.map((match) => match[2])).toEqual(
		stages.map((_, index) => (index % 2 ? 'down' : 'up'))
	)
})

test('the timeline itself is a named keyboard target for horizontal scrolling', () => {
	const html = renderToString(<LifecyclePlayground />)
	expect(html).toMatch(
		/<div role="region" aria-label="Request timeline" tabindex="0"/i
	)
})

test('branch sliders begin at the first playable child and single children get jump buttons', () => {
	const html = renderToString(<LifecyclePlayground />)
	const ranges = html.match(/<div\b[^>]*aria-orientation="vertical"[^>]*>/g)!
	expect(ranges).toHaveLength(1)
	expect(ranges[0]).toContain('data-lg-slider-thumb')
	expect(ranges[0]).toContain('aria-label="Before handle progress"')
	expect(ranges[0]).toContain('aria-valuetext="Hook 1"')
	expect(ranges[0]).toContain('aria-valuemax="1"')
	expect(html).toContain('aria-label="Body parser, waiting. Inspect event"')
	expect(html).not.toContain('aria-label="Jump to Parse, Body parser"')
	expect(html).toContain('aria-label="Jump to After handle, Hook 1"')
	expect(html).toContain(
		'aria-label="Jump to Map response, Finalize response"'
	)
	expect(html).not.toContain('Jump to On error')
})

test('mapper rail reaches the finalizer without filling across a skipped hook', () => {
	const trace = buildTrace([
		{ id: 'returned', stage: 'mapResponse', action: 'return' },
		{ id: 'skipped', stage: 'mapResponse', action: 'continue' }
	])
	const branch = stageBranches(trace, -1).find(
		({ stage }) => stage.stage === 'mapResponse'
	)!
	const render = (cursor: number) =>
		renderToString(
			<BranchRail {...branch} above cursor={cursor} onSeek={() => {}} />
		)
	expect(render(branch.events[1].index)).toContain('aria-valuenow="0"')
	const end = render(branch.events[2].index)
	expect(end).toContain('--branch-travel:4rem')
	expect(end).toContain('--branch-fill-limit:0rem')
	expect(end).toContain('aria-valuenow="2"')
	expect(end).toContain('aria-valuetext="Finalize response"')
})

test('a downward glass slider covers only custom parsers', () => {
	const trace = buildTrace([
		{ id: 'first', stage: 'parse', action: 'continue' },
		{ id: 'second', stage: 'parse', action: 'continue' }
	])
	const branch = stageBranches(trace, -1).find(
		({ stage }) => stage.stage === 'parse'
	)!
	const render = (cursor: number) =>
		renderToString(
			<BranchRail
				{...branch}
				above={false}
				cursor={cursor}
				onSeek={() => {}}
			/>
		)
	expect(render(-1)).toContain('aria-valuenow="1"')
	const end = render(branch.events[1].index)
	expect(end).not.toContain('--branch-fill-limit')
	expect(end).toContain('aria-valuenow="0"')
	expect(end).toContain('aria-valuetext="Hook 2"')
})

test('the request line exposes a single keyboard-accessible glass thumb before playback', () => {
	const html = renderToString(<LifecyclePlayground />)
	expect(html.match(/data-lg-scene=/g)).toHaveLength(1)
	expect(html).not.toContain('branch-lens')
	const sliders = html.match(
		/<div\b[^>]*aria-orientation="horizontal"[^>]*>/g
	)!
	expect(sliders).toHaveLength(1)
	expect(sliders[0]).toContain('data-lg-slider-thumb')
	expect(sliders[0]).toMatch(/tabindex="0"/i)
	expect(sliders[0]).toContain('aria-label="Request progress"')
	expect(sliders[0]).toContain('aria-valuetext="Ready"')
})

test('compact add buttons expose each hook name to keyboard and screen reader users', () => {
	const html = renderToString(<LifecyclePlayground />)
	const buttons = html.match(
		/<button\b[^>]*aria-label="Add [^"]+ hook"[^>]*>/g
	)!
	expect(buttons).toHaveLength(stages.filter((stage) => stage.hook).length)
	for (const button of buttons)
		expect(button).toContain('data-base-ui-tooltip-trigger')
})
