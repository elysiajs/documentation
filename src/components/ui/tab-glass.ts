import {
	createGlassScene,
	createLensMachine,
	lensRoom,
	lensShapes,
	type GlassScene,
	type LensLayout,
	type LensMachine
} from '@moerat/liquid-glass'

const appearance = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'

function createScene(list: HTMLElement) {
	return createGlassScene({
		root: list.parentElement ?? list,
		material: 'clear',
		appearance: appearance(),
		adaptive: false
	})
}

// Base UI owns selection and the resting pill. Only the lifted lens refracts the track.
function lift(
	list: HTMLElement,
	scene: GlassScene,
	layout: LensLayout,
	lens: LensMachine,
	onSettle: () => void
) {
	const layer = document.createElement('span')
	layer.className = 'pointer-events-none absolute inset-0 z-10'
	layer.setAttribute('aria-hidden', 'true')
	list.append(layer)
	if (scene.appearance !== appearance()) scene.configure({ appearance: appearance() })
	const surface = scene.addSurface(layer, {
		body: false,
		specular: true,
		...lensRoom(layout, 'segmented')
	})
	const radius = { bar: 'capsule', segment: null, restBar: layout.bar } as const
	let opacity = 1
	let last = performance.now()
	let frame = requestAnimationFrame(draw)
	list.setAttribute('data-tab-motion', '')

	function draw(now: number) {
		// A cold renderer can take longer than the entire lift to present its first frame.
		const dt = Math.max(0, now - last) / 1000
		const ready = layer.hasAttribute('data-lg-entered')
		const state = lens.advance(ready ? dt : Math.min(dt, 1 / 120), now)
		last = now
		if (!lens.touching && (!state.moving || scene.error)) return onSettle()
		const alpha = scene.error ? 1 : state.pillAlpha
		if (alpha !== opacity) {
			opacity = alpha
			list.style.setProperty('--tab-pill-alpha', String(alpha))
			list.toggleAttribute('data-tab-lifted', alpha < 0.5)
		}
		surface.setShapes(
			lensShapes({ ...state, magnify: 1 + 0.29 * state.lift }, radius).filter(
				(shape) => shape.role === 'lens'
			)
		)
		// The renderer keeps the final shape and owns specular motion while held.
		frame = ready && !state.moving ? 0 : requestAnimationFrame(draw)
	}

	function wake() {
		if (frame) return
		last = performance.now()
		frame = requestAnimationFrame(draw)
	}

	function dispose() {
		cancelAnimationFrame(frame)
		list.style.removeProperty('--tab-pill-alpha')
		list.removeAttribute('data-tab-lifted')
		list.removeAttribute('data-tab-motion')
		scene.destroy()
		layer.remove()
	}
	return { dispose, wake }
}

export function tabGlassRef(list: HTMLDivElement | null) {
	if (!list) return
	let dispose: (() => void) | undefined
	let warmScene: GlassScene | undefined
	let warmTimer: number | undefined
	let touchHeld = false
	const skipGlass = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)')

	// Let swipes scroll normally until a single finger has held the glass.
	const touchMove = (event: TouchEvent) => {
		if (touchHeld && event.cancelable && event.touches.length === 1)
			event.preventDefault()
	}

	const warm = (event: PointerEvent) => {
		if (event.pointerType === 'touch' || skipGlass.matches || dispose) return
		window.clearTimeout(warmTimer)
		warmTimer = window.setTimeout(() => {
			warmScene ??= createScene(list)
		}, 90)
	}
	const cancelWarm = () => {
		window.clearTimeout(warmTimer)
		warmScene?.destroy()
		warmScene = undefined
	}
	const reset = () => {
		cancelWarm()
		dispose?.()
	}

	const press = (event: PointerEvent) => {
		if (!event.isPrimary || event.button !== 0 || event.defaultPrevented) return
		const target = event.target instanceof Element && event.target.closest('[role="tab"]')
		if (!target) return
		const tabs = Array.from(list.querySelectorAll<HTMLElement>(':scope > [role="tab"]'))
		const pressed = tabs.findIndex((tab) => tab === target)
		const selected = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true')
		if (pressed < 0 || selected < 0 || tabs.length < 2) return

		const layout = {
			bar: { x: 0, y: 0, width: list.offsetWidth, height: list.offsetHeight },
			segments: tabs.map((tab) => ({
				x: tab.offsetLeft,
				y: tab.offsetTop,
				width: tab.offsetWidth,
				height: tab.offsetHeight
			})),
			dpr: window.devicePixelRatio
		}
		if (layout.segments.some((segment) => segment.y !== layout.segments[0].y)) return

		window.clearTimeout(warmTimer)
		dispose?.()
		const rect = list.getBoundingClientRect()
		const point = (e: PointerEvent) => ({
			x: (e.clientX - rect.left) * layout.bar.width / rect.width,
			y: (e.clientY - rect.top) * layout.bar.height / rect.height
		})
		const lens = createLensMachine(layout, selected, { profile: 'segmented' })
		lens.press(pressed, point(event))
		event.preventDefault()
		list.setPointerCapture(event.pointerId)
		let lifted: ReturnType<typeof lift> | undefined
		const start = () => {
			if (lifted || skipGlass.matches) return
			const scene = warmScene ?? createScene(list)
			warmScene = undefined
			lifted = lift(list, scene, layout, lens, () => dispose?.())
		}
		const hold = window.setTimeout(() => {
			start()
			touchHeld = event.pointerType === 'touch' && !!lifted
		}, event.pointerType === 'mouse' ? 50 : 150)

		const gesture = new AbortController()
		const options = { signal: gesture.signal }
		const release = (e: PointerEvent) => {
			if (e.pointerId !== event.pointerId) return
			touchHeld = false
			gesture.abort()
			window.clearTimeout(hold)
			if (!lifted) reset()
			const commit = e.type === 'pointerup'
			const next = tabs[lens.release(commit)]
			lifted?.wake()
			if (!commit) return
			// activateOnFocus commits once. An already focused tab needs a click instead.
			if (document.activeElement === next) next.click()
			else next.focus({ preventScroll: true, focusVisible: false })
		}
		list.addEventListener('pointermove', (e) => {
			if (e.pointerId !== event.pointerId) return
			lens.move(point(e))
			if (lens.dragging) start()
			lifted?.wake()
		}, options)
		list.addEventListener('pointerup', release, options)
		list.addEventListener('pointercancel', release, options)
		list.addEventListener('lostpointercapture', release, options)
		dispose = () => {
			touchHeld = false
			window.clearTimeout(hold)
			gesture.abort()
			lifted?.dispose()
			dispose = undefined
		}
	}

	list.addEventListener('pointerdown', press)
	list.addEventListener('touchmove', touchMove, { passive: false })
	list.addEventListener('pointerenter', warm)
	list.addEventListener('pointerleave', cancelWarm)
	window.addEventListener('blur', reset)
	return () => {
		list.removeEventListener('pointerdown', press)
		list.removeEventListener('touchmove', touchMove)
		list.removeEventListener('pointerenter', warm)
		list.removeEventListener('pointerleave', cancelWarm)
		window.removeEventListener('blur', reset)
		reset()
	}
}
