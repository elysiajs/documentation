import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { GlassScene } from '@moerat/liquid-glass/react'
import { followScrollTarget } from './follow-request'

const controls =
	'button:not([aria-pressed]), [aria-haspopup="menu"], [role="menu"], [data-lg-slider]'

export function RequestTrack({
	cursor,
	following,
	onDetach,
	children
}: {
	cursor: number
	following: boolean
	onDetach: () => void
	children: ReactNode
}) {
	const viewport = useRef<HTMLDivElement>(null)
	const drag = useRef<{ id: number; x: number; left: number } | null>(null)
	const [maxScroll, setMaxScroll] = useState(0)

	function endDrag() {
		drag.current = null
	}

	useLayoutEffect(() => {
		const track = viewport.current!
		const measure = () =>
			setMaxScroll(track.scrollWidth - track.clientWidth)
		const observer = new ResizeObserver(measure)
		observer.observe(track)
		observer.observe(track.querySelector(':scope > ol')!)
		measure()
		return () => observer.disconnect()
	}, [])

	useLayoutEffect(() => {
		if (!following || !maxScroll) return
		const track = viewport.current!
		const stage = track
			.querySelector(`[data-event-index="${cursor}"]`)
			?.closest('[data-stage]')
			?.getBoundingClientRect()
		if (!stage) return
		const bounds = track.getBoundingClientRect()
		const left = followScrollTarget(
			stage.left,
			stage.right,
			bounds.left + 8,
			bounds.right - 8,
			track.scrollLeft,
			maxScroll
		)
		if (left === null) return
		track.scrollTo({
			left,
			behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
				.matches
				? 'instant'
				: 'smooth'
		})
	}, [cursor, following, maxScroll])

	return (
		<GlassScene
			ref={viewport}
			role="region"
			aria-label="Request timeline"
			tabIndex={0}
			className="request-track spica-code-surface overflow-x-auto overscroll-x-contain select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink cursor-grab data-[dragging]:cursor-grabbing data-[dragging]:[&_*]:cursor-grabbing!"
			onPointerDown={(event) => {
				if (
					!maxScroll ||
					event.pointerType === 'touch' ||
					event.button !== 0 ||
					(event.target as Element).closest(
						`${controls}, [data-request-card]`
					)
				)
					return
				drag.current = {
					id: event.pointerId,
					x: event.clientX,
					left: event.currentTarget.scrollLeft
				}
			}}
			onPointerMove={(event) => {
				const start = drag.current
				if (start?.id !== event.pointerId || !(event.buttons & 1))
					return
				const track = event.currentTarget
				const delta = event.clientX - start.x
				if (track.dataset.dragging === undefined) {
					if (Math.abs(delta) < 5) return
					track.setPointerCapture(event.pointerId)
					track.dataset.dragging = ''
					onDetach()
				}
				track.scrollLeft = start.left - delta
			}}
			onPointerUp={endDrag}
			onPointerCancel={endDrag}
			onPointerLeave={endDrag}
			onLostPointerCapture={(event) => {
				delete event.currentTarget.dataset.dragging
			}}
			onWheel={(event) => {
				if (event.deltaX || event.shiftKey) onDetach()
			}}
			onTouchMove={(event) => {
				if (!(event.target as Element).closest(controls)) onDetach()
			}}
			onKeyDown={(event) => {
				const track = event.currentTarget
				if (event.target !== track) return
				const positions: Record<string, number> = {
					ArrowLeft: track.scrollLeft - 80,
					ArrowRight: track.scrollLeft + 80,
					Home: 0,
					End: maxScroll
				}
				if (!(event.key in positions)) return
				event.preventDefault()
				onDetach()
				track.scrollLeft = positions[event.key]
			}}
		>
			{children}
		</GlassScene>
	)
}
