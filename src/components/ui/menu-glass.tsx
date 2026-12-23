import {
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
	type FocusEvent,
	type PointerEvent,
	type ReactNode,
	type RefObject
} from 'react'
import { GlassScene, useGlassScene } from '@moerat/liquid-glass/react'
import { acquirePageGlass, activePageGlass, releasePageGlass } from '../../lib/page-glass'
import './menu-glass.css'

export const glassMenuPanel =
	'spica-surface spica-menu-panel font-sans text-sm text-ink dark:[--spica-menu-surface:var(--color-surface-2)]'
export const glassMenuTint =
	'color-mix(in srgb, var(--spica-menu-surface, var(--color-surface)) 90%, transparent)'

const menuSurface = {
	material: 'clear',
	tint: glassMenuTint,
	floating: true,
	specular: true,
	radius: 16
} as const

type PageScene = ReturnType<typeof acquirePageGlass>

// Moerat wraps children in the label. The ripple needs the entire row as its host.
export function menuRippleRef(row: HTMLElement | null) {
	if (!row) return
	const ripple = document.createElement('spica-ripple')
	ripple.setAttribute('aria-hidden', 'true')
	ripple.setAttribute('finish-on-blur', '')
	ripple.append(document.createElement('span'))
	row.append(ripple)
	return () => ripple.remove()
}

// Touch has no hover interval. After the first tap, keep only the touched menu warm.
export function useTouchMenuWarmup(group: RefObject<HTMLElement | null>, enabled = true) {
	const [warmIndex, setWarmIndex] = useState<number | 'visible' | null>(null)
	const timer = useRef<number | undefined>(undefined)

	const warm = useCallback((index: number | 'visible' | null) => {
		window.clearTimeout(timer.current)
		setWarmIndex(index)
		if (index !== null) timer.current = window.setTimeout(() => setWarmIndex(null), 4000)
	}, [])

	useEffect(() => {
		const element = group.current
		let observer: IntersectionObserver | undefined
		if (element && enabled && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
			observer = new IntersectionObserver(([entry]) => {
				warm(entry.isIntersecting && !activePageGlass(element) ? 'visible' : null)
			})
			observer.observe(element)
		}
		return () => {
			observer?.disconnect()
			window.clearTimeout(timer.current)
		}
	}, [group, enabled, warm])

	return (index = 0, preload = true) => ({
		keepSceneMounted: warmIndex === 'visible' ? preload : warmIndex === index,
		onPointerDownCapture(event: PointerEvent<HTMLElement>) {
			if (event.isPrimary && event.pointerType === 'touch' && !activePageGlass(group.current)) warm(index)
		}
	})
}

export function useMenuGlass() {
	const button = useRef<HTMLButtonElement>(null)
	const clip = useRef<HTMLElement>(null)
	const rimId = `spica-menu-rim-${useId()}`
	const [phase, setPhase] = useState<'idle' | 'warm' | 'mounted' | PageScene>('idle')
	const timer = useRef<number | undefined>(undefined)
	const shared = typeof phase === 'object' ? phase : undefined
	const mounted = phase === 'mounted' || !!shared

	useEffect(() => () => window.clearTimeout(timer.current), [])

	function warm() {
		if (activePageGlass(button.current)) return
		window.clearTimeout(timer.current)
		timer.current = window.setTimeout(() => setPhase('warm'), 90)
	}

	function cancelWarm() {
		window.clearTimeout(timer.current)
		setPhase((current) => current === 'warm' ? 'idle' : current)
	}

	// Moerat removes the popup after its closing animation. Keep the renderer until then.
	const popupRef = useCallback((popup: HTMLDivElement | null) => {
		if (!popup) return
		clip.current = popup.querySelector(':scope > [data-lg-menu-clip]')
		// Keep Moerat's popup motion, but let its clip reveal a stationary surface.
		if (clip.current) popup.setAttribute('data-lg-hidden', '')
		popup.style.setProperty('--spica-menu-rim', `url(#${rimId})`)
		return () => queueMicrotask(() => {
			if (!popup.isConnected) {
				clip.current = null
				setPhase('idle')
			}
		})
	}, [rimId])

	// Side submenus move their entire popup, so their glass follows that element.
	const submenuRef = useCallback((popup: HTMLDivElement | null) => {
		if (!popup || !shared) return
		const surface = shared.addSurface(popup, menuSurface)
		return () => surface.remove()
	}, [shared])

	return {
		mounted,
		button,
		popupRef,
		submenuRef,
		sceneProps: { mounted, clip, rimId, shared, button },
		sceneMounted: phase !== 'idle',
		triggerProps: mounted ? undefined : {
			onPointerEnter(event: PointerEvent<HTMLElement>) {
				if (event.pointerType !== 'touch') warm()
			},
			onFocus(event: FocusEvent<HTMLElement>) {
				if (event.currentTarget.matches(':focus-visible')) warm()
			},
			onPointerLeave: cancelWarm,
			onBlur: cancelWarm
		},
		onOpenChange(open: boolean) {
			window.clearTimeout(timer.current)
			if (open) setPhase(activePageGlass(button.current) ?? 'mounted')
		}
	}
}

interface MenuSurfaceProps {
	clip: RefObject<HTMLElement | null>
	button: RefObject<HTMLButtonElement | null>
	shared?: PageScene
}

function MenuSurface({ clip, button, shared }: MenuSurfaceProps) {
	const local = useGlassScene()
	useLayoutEffect(() => {
		if (!clip.current) return
		const scene = shared ? acquirePageGlass(shared.root) : local
		if (!scene) return
		const trigger = shared && button.current
		trigger?.setAttribute('data-lg-hidden', '')
		const surface = scene.addSurface(clip.current, { ...menuSurface, bleed: 0 })
		return () => {
			surface.remove()
			trigger?.removeAttribute('data-lg-hidden')
			if (shared) releasePageGlass(scene)
		}
	}, [local, shared, button, clip])
	return null
}

export function MenuGlassScene({
	mounted,
	rimId,
	children,
	...surface
}: MenuSurfaceProps & {
	mounted: boolean
	rimId: string
	children: ReactNode
}) {
	const popup = mounted && (
		<>
			<svg width="0" height="0" className="absolute" aria-hidden>
				{/* Trace the moving glass edge without outlining its shadow. */}
				<filter id={rimId} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
					<feComponentTransfer in="SourceAlpha" result="body">
						<feFuncA type="linear" slope="1.5" intercept="-0.5" />
					</feComponentTransfer>
					<feMorphology in="body" operator="erode" radius="1" result="inner" />
					<feComposite in="body" in2="inner" operator="out" result="rim" />
					<feFlood floodColor="var(--color-border-strong)" floodOpacity="0.75" />
					<feComposite in2="rim" operator="in" />
					<feComposite in2="SourceGraphic" operator="over" />
				</filter>
			</svg>
			{children}
			<MenuSurface {...surface} />
		</>
	)

	if (surface.shared) return popup
	return (
		<GlassScene
			className="contents"
			captureClosest=".docs-sidebar-pane, .main-frame, body"
			appearance={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
			material="clear"
			specular
			adaptive={false}
		>
			{popup}
		</GlassScene>
	)
}
