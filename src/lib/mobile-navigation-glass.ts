import {
	createMorph,
	morphFrame,
	retarget,
	stepMorph,
	type GlassScene,
	type Rect
} from '@moerat/liquid-glass'
import { acquirePageGlass, releasePageGlass } from './page-glass'

function glassLayer() {
	const element = document.createElement('div')
	element.className = 'docs-nav-glass-layer'
	element.setAttribute('aria-hidden', 'true')
	return element
}

// Keep both capture regions stationary while the spring animates their contents.
function position(element: HTMLElement, rect: Rect) {
	element.style.left = `${rect.x}px`
	element.style.top = `${rect.y}px`
	element.style.width = `${rect.width}px`
	element.style.height = `${rect.height}px`
}

function attach(toolbar: HTMLElement) {
	const enabled = matchMedia('(width < 80rem) and (prefers-reduced-motion: no-preference) and (forced-colors: none)')
	const opaque = matchMedia('(prefers-reduced-transparency: reduce)')
	const expanded = () => toolbar.matches('[data-sidebar-expanded], [data-outline-open]')
	const appearance = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
	const layer = glassLayer()
	const seed = glassLayer()
	seed.classList.add('docs-nav-glass-trigger')
	let motion = createMorph()
	let trigger = toolbar.getBoundingClientRect()
	let panel = trigger
	let open = expanded()
	let frame = 0
	let last = 0
	let scene: GlassScene | undefined
	let resizeFrame = 0
	let warmTimer = 0
	let waitingUntil = 0

	function glass() {
		return scene ??= acquirePageGlass(document.querySelector<HTMLElement>('.main-frame') ?? document.body)
	}

	function showTrigger() {
		position(seed, trigger)
		seed.style.removeProperty('--nav-trigger-transform')
		if (!seed.isConnected) {
			if (layer.isConnected) layer.before(seed)
			else toolbar.before(seed)
			if (!opaque.matches)
				glass().addSurface(seed, { material: 'clear', tint: 'var(--nav-glass-tint)', floating: false, specular: !open, radius: 16 })
		} else if (toolbar.dataset.navGlass !== 'compact') {
			scene?.surfaceOf(seed)?.update({ specular: !open })
		}
	}

	function compact() {
		if (open || frame || toolbar.hidden || document.hidden || !enabled.matches) return
		trigger = toolbar.getBoundingClientRect()
		if (!trigger.width || opaque.matches) return
		showTrigger()
		toolbar.dataset.navGlass = 'compact'
	}

	function releasePanel() {
		clearTimeout(warmTimer)
		layer.removeAttribute('data-warming')
		scene?.surfaceOf(layer)?.remove()
		layer.remove()
	}

	function warm() {
		if (open || frame || toolbar.hidden || document.hidden || !enabled.matches || opaque.matches) return
		if (!layer.isConnected) {
			layer.style.cssText = ''
			layer.setAttribute('data-warming', '')
			toolbar.before(layer)
			glass().addSurface(layer, { floating: true, radius: 24 })
		}
		clearTimeout(warmTimer)
		warmTimer = window.setTimeout(releasePanel, 4000)
	}

	function finish() {
		releasePanel()
		waitingUntil = 0
		cancelAnimationFrame(frame)
		cancelAnimationFrame(resizeFrame)
		frame = 0
		resizeFrame = 0
		toolbar.style.removeProperty('opacity')
		toolbar.style.removeProperty('clip-path')
		motion = createMorph()
	}

	function reset() {
		finish()
		scene?.surfaceOf(seed)?.remove()
		seed.remove()
		toolbar.removeAttribute('data-nav-glass')
		if (scene) releasePageGlass(scene)
		scene = undefined
	}

	function measure() {
		panel = toolbar.getBoundingClientRect()
		position(layer, panel)
	}

	function draw(now: number) {
		if (waitingUntil) {
			if (!layer.hasAttribute('data-lg-entered') && !layer.hasAttribute('data-lg-fallback')) {
				if (now < waitingUntil) {
					frame = requestAnimationFrame(draw)
					return
				}
				scene?.surfaceOf(layer)?.remove()
			}
			waitingUntil = 0
			last = now
		}
		const moving = stepMorph(motion, Math.min(1 / 30, Math.max(0, now - last) / 1000))
		last = now
		// Match GlassMenuPopup's cutoff once its trigger has sprung back.
		if (!open && (!moving || (motion.open.value <= 0.006 && Math.abs(1 - motion.trigger.value) < 0.012))) {
			if (opaque.matches) return reset()
			finish()
			return compact()
		}
		const state = morphFrame(motion, {
			panel, button: trigger, seedless: false, side: 'bottom', radius: 24
		})
		const box = state.panel
		// Stop subpixel spring updates and start the next close from rest.
		if (!moving || (open && state.contentAlpha === 1 && Math.max(
			Math.abs(box.x - panel.x), Math.abs(box.y - panel.y),
			Math.abs(box.width - panel.width), Math.abs(box.height - panel.height),
			Math.abs(state.corner - 24)
		) <= 0.5)) {
			retarget(motion, true, true)
			seed.style.setProperty('--nav-trigger-transform', 'scale(0)')
			layer.style.clipPath = toolbar.style.clipPath = ''
			toolbar.style.opacity = ''
			toolbar.dataset.navGlass = ''
			frame = 0
			return
		}
		seed.style.setProperty('--nav-trigger-transform',
			`translate3d(${state.tx}px, ${state.ty}px, 0) scale(${state.buttonScale}, ${state.buttonScaleY})`)
		// Reveal Moerat's 68px shadow bleed as the corners settle, then retract it on close.
		const settled = Math.max(0, Math.min(1, 1 - motion.round.value, state.grown))
		const shadow = 68 * settled ** 4
		const clip = (outset: number) =>
			`inset(${box.y - panel.y - outset}px ${panel.right - box.x - box.width - outset}px ${panel.bottom - box.y - box.height - outset}px ${box.x - panel.x - outset}px round ${state.corner + outset}px)`
		layer.style.clipPath = clip(shadow)
		toolbar.style.opacity = String(open ? state.contentAlpha : state.iconAlpha)
		toolbar.style.clipPath = open ? clip(0) : ''
		if (open && motion.round.value <= 0.02 && toolbar.dataset.navGlass === 'opening')
			toolbar.dataset.navGlass = ''
		frame = requestAnimationFrame(draw)
	}

	function update() {
		const next = expanded()
		if (open === next) return
		open = next
		if (!enabled.matches || toolbar.hidden || !trigger.width || (!open && !layer.isConnected))
			return reset()
		clearTimeout(warmTimer)
		if (!open && waitingUntil) {
			finish()
			return compact()
		}
		cancelAnimationFrame(frame)
		toolbar.dataset.navGlass = open ? 'opening' : ''
		if (open) {
			const dormant = layer.getBoundingClientRect()
			layer.removeAttribute('data-warming')
			measure()
			if (!frame) {
				showTrigger()
				if (!layer.isConnected) toolbar.before(layer)
				layer.style.clipPath = 'inset(100%)'
				toolbar.style.opacity = '0'
			}
			// The outline can have a different size from the preloaded drawer.
			if (!opaque.matches && (!scene?.surfaceOf(layer) || dormant.width !== panel.width || dormant.height !== panel.height)) {
				scene?.surfaceOf(layer)?.remove()
				glass().addSurface(layer, { floating: true, radius: 24 })
			}
			if (scene && !layer.hasAttribute('data-lg-entered')) waitingUntil = performance.now() + 320
		}
		retarget(motion, open, false)
		last = performance.now()
		draw(last)
	}

	const state = new MutationObserver(update)
	state.observe(toolbar, { attributeFilter: ['data-sidebar-expanded', 'data-outline-open'] })
	const resize = new ResizeObserver(() => {
		if (resizeFrame) return
		resizeFrame = requestAnimationFrame(() => {
			resizeFrame = 0
			if (open && layer.isConnected) measure()
			else compact()
		})
	})
	resize.observe(toolbar)
	const theme = new MutationObserver(() => scene?.configure({ appearance: appearance() }))
	theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
	const intent = new AbortController()
	const sidebarButton = toolbar.querySelector('[data-sidebar-open]')
	sidebarButton?.addEventListener('pointerenter', warm, { signal: intent.signal })
	sidebarButton?.addEventListener('pointerdown', warm, { signal: intent.signal })
	document.addEventListener('scroll', () => {
		if (layer.hasAttribute('data-warming')) releasePanel()
	}, { signal: intent.signal })
	function sync() {
		reset()
		compact()
	}
	document.addEventListener('visibilitychange', sync, { signal: intent.signal })
	const visible = new IntersectionObserver(([entry]) => {
		if (entry.isIntersecting && matchMedia('(hover: none) and (pointer: coarse)').matches) warm()
	})
	visible.observe(toolbar)
	opaque.addEventListener('change', sync)
	enabled.addEventListener('change', sync)
	return () => {
		state.disconnect()
		resize.disconnect()
		theme.disconnect()
		intent.abort()
		visible.disconnect()
		opaque.removeEventListener('change', sync)
		enabled.removeEventListener('change', sync)
		reset()
	}
}

let detach: (() => void) | undefined
function init() {
	const toolbar = document.querySelector<HTMLElement>('.docs-floating')
	if (toolbar && !detach) detach = attach(toolbar)
}
function teardown() {
	detach?.()
	detach = undefined
}

init()
// The persisted shell accepts taps before the destination's scripts finish loading.
document.addEventListener('astro:after-swap', init)
document.addEventListener('astro:page-load', init)
document.addEventListener('astro:before-swap', teardown)
window.addEventListener('pagehide', teardown)
window.addEventListener('pageshow', init)
