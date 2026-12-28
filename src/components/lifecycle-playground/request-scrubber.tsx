import {
	useEffect,
	useRef,
	useState,
	type CSSProperties,
	type PointerEvent
} from 'react'
import { GlassSlider, GlassSurface } from '@moerat/liquid-glass/react'
import type { TraceStep } from './model'
import { stageBranches } from './played-rail'
import './request-scrubber.css'

function playable(step: TraceStep) {
	return !step.inactive && step.skippedBy === null
}

export function scrubPoints(trace: readonly TraceStep[]) {
	const branches = stageBranches(trace, trace.length - 1)
	const gaps: { start: number; end: number }[] = []
	const points: { step: TraceStep; position: number }[] = []
	for (const [column, { stage, events, connected }] of branches.entries()) {
		if (column && !connected) {
			const start = Math.max(column - 1, points.at(-1)!.position)
			const previous = gaps.at(-1)
			if (previous?.end === start) previous.end = column
			else gaps.push({ start, end: column })
		}
		const steps = [stage, ...events].filter(playable)
		for (const [index, step] of steps.entries())
			points.push({ step, position: column + index / steps.length })
	}
	return { points, gaps, span: branches.length - 1 }
}

export function nearestEvent(
	points: ReturnType<typeof scrubPoints>['points'],
	x: number
) {
	return points.reduce((a, b) =>
		Math.abs(a.position - x) < Math.abs(b.position - x) ? a : b
	).step
}

// On iOS the glass drag pad continues the gesture until touchend or touchcancel.
function paddedTouch(event: PointerEvent<HTMLDivElement>) {
	return (
		event.pointerType === 'touch' &&
		event.currentTarget.hasAttribute('data-lg-padded')
	)
}

export function BranchRail({
	stage,
	events,
	above,
	cursor,
	onSeek
}: {
	stage: TraceStep
	events: TraceStep[]
	above: boolean
	cursor: number
	onSeek: (index: number, follow: boolean) => void
}) {
	const [held, setHeld] = useState(false)
	const [drag, setDrag] = useState<number | null>(null)
	function press(event: PointerEvent<HTMLElement>) {
		if (event.button !== 0 || !event.isPrimary) return
		if (
			!matchMedia(
				'(prefers-reduced-motion: reduce), (forced-colors: active)'
			).matches
		)
			setHeld(true)
	}
	function release() {
		setHeld(false)
		setDrag(null)
	}
	function cancelPointer(event: PointerEvent<HTMLDivElement>) {
		if (!paddedTouch(event)) release()
	}
	const children = events.filter(playable)
	const first = children[0]
	if (!first) return null
	const points = children.map((step) => ({
		step,
		position: step.index - first.index
	}))
	const label = `${stage.label}${stage.visit > 1 ? ' visit ' + stage.visit : ''}`
	// Each row is 2rem high. Align the capsule center with the first playable child.
	const offset = 1.25 + 1 + (first.index - stage.index) * 2 - 0.8125
	const edge = above ? 'bottom' : 'top'
	const position = { [edge]: `${offset}rem` }
	const current = Math.max(
		0,
		points.findLastIndex(({ step }) => step.index <= cursor)
	)
	const point = points[current]
	const max = points.at(-1)!.position
	// A finalizer can still run after skipped hooks. Keep that gap unfilled.
	const gap = points.findIndex(({ position }, index) => position !== index)
	// The slider increases upwards, while lower branches run downwards.
	const orient = (value: number) => (above ? value : max - value)
	return (
		<>
			{held && (
				<GlassSurface
					aria-hidden
					radius="capsule"
					material="clear"
					specular
					enter
					className="branch-lens pointer-events-none absolute left-4 z-10 h-[2.125rem] w-[1.625rem] -translate-x-1/2"
					style={{
						[edge]: `${offset - 0.25}rem`
					}}
				/>
			)}
			{points.length === 1 ? (
				<button
					type="button"
					data-lg-ignore=""
					className="branch-stop absolute left-0 z-10 grid w-8 cursor-pointer touch-manipulation place-items-center rounded-full border-0 bg-transparent p-0 focus-ring"
					style={position}
					aria-label={`Jump to ${label}, ${first.label}`}
					onPointerDown={press}
					onPointerUp={release}
					onPointerCancel={release}
					onPointerLeave={release}
					onClick={() => onSeek(first.index, false)}
				>
					<span aria-hidden />
				</button>
			) : (
				<GlassSlider
					orientation="vertical"
					data-scrubbing={drag !== null || undefined}
					className="branch-range absolute left-0 z-10 cursor-pointer active:cursor-grabbing [--lg-slider-thumb-width:1.125rem] [--lg-slider-thumb-height:1.625rem] [--lg-slider-track:transparent] [--lg-slider-fill:var(--color-primary)] [&_[data-lg-slider-thumb]]:cursor-grab"
					style={
						{
							...position,
							width: '2rem',
							height: 'calc(var(--branch-travel) + var(--lg-slider-thumb-height))',
							'--branch-travel': `${max * 2}rem`,
							'--branch-fill-limit': gap < 0 ? undefined : `${(gap - 1) * 2}rem`
						} as CSSProperties
					}
					aria-label={`${label} progress`}
					getValueText={() => point.step.label}
					max={max}
					step={0}
					value={drag ?? orient(point.position)}
					onPointerDownCapture={(event) => {
						if (event.button !== 0 || !event.isPrimary) return
						onSeek(point.step.index, false)
					}}
					onValueChange={(value) => {
						setDrag(value)
						const next = nearestEvent(points, orient(value))
						if (next.index !== cursor) onSeek(next.index, false)
					}}
					onValueCommit={release}
					onPointerCancel={cancelPointer}
					onLostPointerCapture={cancelPointer}
					onTouchCancel={release}
					onBlur={release}
					onKeyDownCapture={(event) => {
						const next: Record<string, number> = {
							ArrowUp: above ? 1 : -1,
							ArrowDown: above ? -1 : 1,
							ArrowRight: 1,
							ArrowLeft: -1,
							PageUp: 3,
							PageDown: -3,
							Home: -points.length,
							End: points.length
						}
						if (!(event.key in next)) return
						event.preventDefault()
						release()
						const index = current + next[event.key]
						onSeek(
							points[
								Math.max(0, Math.min(points.length - 1, index))
							].step.index,
							false
						)
					}}
				/>
			)}
		</>
	)
}

export function RequestScrubber({
	trace,
	cursor,
	onPause,
	onPreview,
	onSeek
}: {
	trace: readonly TraceStep[]
	cursor: number
	onPause: () => void
	onPreview: (index: number | null) => void
	onSeek: (index: number, follow: boolean) => void
}) {
	const { points, gaps, span } = scrubPoints(trace)
	const current = points.findIndex(({ step }) => step.index === cursor)
	const { step, position } = points[Math.max(0, current)]
	const max = points.at(-1)!.position
	const tail = ((max - span) * 100) / span
	const [drag, setDrag] = useState<number | null>(null)
	const pending = useRef<number | null>(null)
	const frame = useRef(0)

	useEffect(() => () => cancelAnimationFrame(frame.current), [])

	function preview(x: number) {
		const index = nearestEvent(points, x).index
		if (pending.current !== index) onPreview(index)
		pending.current = index
		setDrag(x)
	}

	function stopDrag() {
		cancelAnimationFrame(frame.current)
		pending.current = null
		onPreview(null)
		setDrag(null)
	}

	function commit() {
		const index = pending.current
		stopDrag()
		if (index !== null) onSeek(index, false)
	}

	function cancelPointer(event: PointerEvent<HTMLDivElement>) {
		if (!paddedTouch(event)) stopDrag()
	}

	function scrollEdge(slider: HTMLElement, clientX: number) {
		cancelAnimationFrame(frame.current)
		const viewport = slider.closest('[role="region"]')!
		const { left, right } = viewport.getBoundingClientRect()
		const speed = clientX < left + 32 ? -10 : clientX > right - 32 ? 10 : 0
		if (!speed) return
		const rail = slider.querySelector('[data-lg-slider-rail]')!
		function scroll() {
			const before = viewport.scrollLeft
			viewport.scrollLeft += speed
			if (viewport.scrollLeft === before) return
			const bounds = rail.getBoundingClientRect()
			const x = ((clientX - bounds.left) * max) / bounds.width
			preview(Math.max(0, Math.min(max, x)))
			frame.current = requestAnimationFrame(scroll)
		}
		frame.current = requestAnimationFrame(scroll)
	}

	return (
		<li
			role="presentation"
			className="request-scrubber relative left-4 z-20 row-start-1 h-10 translate-y-1/2 self-end"
			data-scrubbing={drag !== null || undefined}
			style={
				{
					gridColumn: `1 / span ${span}`,
					'--stage-width': `${100 / max}%`,
					'--scrub-gaps':
						gaps
							.map(({ start, end }) => {
								const from = `${(start * 100) / max}%`
								const to = `${(end * 100) / max}%`
								return `linear-gradient(to right, transparent ${from}, var(--color-control-border) ${from} ${to}, transparent ${to})`
							})
							.join(', ') || undefined
				} as CSSProperties
			}
		>
			<div
				className="absolute inset-y-0 -left-4"
				style={{ right: `calc(-1rem - ${tail}%)` }}
			>
				<GlassSlider
					aria-label="Request progress"
					className="cursor-pointer active:cursor-grabbing [--lg-slider-height:2.5rem] [--lg-slider-thumb-width:2rem] [--lg-slider-thumb-height:1.375rem] [--lg-slider-track:transparent] [--lg-slider-fill:transparent] [&_[data-lg-slider-thumb]]:cursor-grab [&_[data-lg-slider-thumb]]:-ms-4! [&_[data-lg-slider-thumb]]:my-auto!"
					value={drag ?? position}
					max={max}
					step={0}
					getValueText={(value) => {
						if (drag !== null)
							return `${Math.round((value * 100) / max)}%`
						return current < 0
							? 'Ready'
							: step.kind === 'stage'
								? step.label
								: `${step.stage}, ${step.label}`
					}}
					onPointerDownCapture={(event) => {
						if (event.button !== 0 || !event.isPrimary) return
						onPause()
						preview(position)
						scrollEdge(event.currentTarget, event.clientX)
					}}
					onPointerMove={(event) => {
						if (
							event.currentTarget.hasPointerCapture(
								event.pointerId
							)
						)
							scrollEdge(event.currentTarget, event.clientX)
					}}
					onTouchMove={(event) =>
						scrollEdge(
							event.currentTarget,
							event.touches[0].clientX
						)
					}
					onValueChange={preview}
					onValueCommit={commit}
					onPointerCancel={cancelPointer}
					onLostPointerCapture={cancelPointer}
					onTouchCancel={stopDrag}
					onKeyDownCapture={(event) => {
						const next: Record<string, number> = {
							Home: 0,
							PageUp: current + 3,
							PageDown: current - 3,
							End: points.length - 1,
							ArrowLeft: current - 1,
							ArrowDown: current - 1,
							ArrowRight: current + 1,
							ArrowUp: current + 1
						}
						if (!(event.key in next)) return
						event.preventDefault()
						const point =
							points[
								Math.max(
									0,
									Math.min(points.length - 1, next[event.key])
								)
							]
						stopDrag()
						onSeek(point.step.index, true)
					}}
				/>
			</div>
		</li>
	)
}
