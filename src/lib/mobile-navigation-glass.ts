import {
	createGlassScene,
	createMorph,
	morphFrame,
	retarget,
	stepMorph,
	type GlassScene,
	type Rect
} from '@moerat/liquid-glass'

function glassLayer() {
	const element = document.createElement('div')
	element.className = 'docs-nav-glass-layer'
	element.setAttribute('aria-hidden', 'true')
	return element
}

// Keep the rendered panel stationary and reveal it through the spring's clip.
function size(element: HTMLElement, rect: Rect) {
	element.style.width = `${rect.width}px`
	element.style.height = `${rect.height}px`
}

function place(element: HTMLElement, base: Rect, box: Rect) {
	element.style.transform = `translate3d(${box.x}px, ${box.y}px, 0) scale(${box.width / base.width}, ${box.height / base.height})`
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
		return scene ??= createGlassScene({
			root: document.querySelector<HTMLElement>('.main-frame') ?? document.body,
			material: 'regular',
			appearance: appearance(),
			adaptive: false
		})
	}

	function showTrigger() {
		size(seed, trigger)
		place(seed, trigger, trigger)
		if (!seed.isConnected) {
			if (layer.isConnected) layer.before(seed)
			else toolbar.before(seed)
			if (!opaque.matches)
				glass().addSurface(seed, { material: 'clear', tint: 'var(--nav-glass-tint)', floating: false, specular: true, radius: 16 })
		}
	}

	function compact() {
		if (open || frame || toolbar.hidden || document.hidden || !enabled.matches) return
		trigger = toolbar.getBoundingClientRect()
		if (!trigger.width || opaque.matches) return
		toolbar.dataset.navGlass = 'compact'
		showTrigger()
	}

	function releasePanel() {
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
		clearTimeout(warmTimer)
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
		layer.remove()
		seed.remove()
		toolbar.removeAttribute('data-nav-glass')
		scene?.destroy()
		scene = undefined
	}

	function measure() {
		panel = toolbar.getBoundingClientRect()
		size(layer, panel)
		layer.style.left = `${panel.x}px`
		layer.style.top = `${panel.y}px`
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
			compact()
			if (!scene?.surfaceOf(layer) || layer.hasAttribute('data-lg-fallback')) return releasePanel()
			layer.style.clipPath = 'inset(100%)'
			return warm()
		}
		const state = morphFrame(motion, {
			panel, button: trigger, seedless: false, side: 'bottom', radius: 24
		})
		const box = state.panel
		place(seed, trigger, state.button)
		// Reveal Moerat's 68px shadow bleed as the corners settle, then retract it on close.
		const settled = Math.max(0, Math.min(1, 1 - motion.round.value, state.grown))
		const shadow = 68 * settled ** 4
		const clip = (outset: number) => moving
			? `inset(${box.y - panel.y - outset}px ${panel.right - box.x - box.width - outset}px ${panel.bottom - box.y - box.height - outset}px ${box.x - panel.x - outset}px round ${state.corner + outset}px)`
			: ''
		layer.style.clipPath = clip(shadow)
		toolbar.style.opacity = String(open ? state.contentAlpha : state.iconAlpha)
		toolbar.style.clipPath = open ? clip(0) : ''
		if (open && motion.round.value <= 0.02 && toolbar.dataset.navGlass === 'opening')
			toolbar.dataset.navGlass = ''
		if (moving) frame = requestAnimationFrame(draw)
		else {
			frame = 0
			toolbar.style.opacity = ''
		}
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
			releasePanel()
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
	for (const event of ['pointerenter', 'focusin', 'pointerdown'])
		toolbar.addEventListener(event, warm, { signal: intent.signal })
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
