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
import './menu-glass.css'

export const glassMenuPanel =
	'spica-surface spica-menu-panel font-sans text-sm text-ink dark:[--spica-menu-surface:var(--color-surface-2)]'
export const glassMenuTint =
	'color-mix(in srgb, var(--spica-menu-surface, var(--color-surface)) 90%, transparent)'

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
				warm(entry.isIntersecting ? 'visible' : null)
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
			if (event.isPrimary && event.pointerType === 'touch') warm(index)
		}
	})
}

export function useMenuGlass() {
	const clip = useRef<HTMLElement>(null)
	const rimId = `spica-menu-rim-${useId()}`
	const [phase, setPhase] = useState<'idle' | 'warm' | 'mounted'>('idle')
	const timer = useRef<number | undefined>(undefined)
	const mounted = phase === 'mounted'

	useEffect(() => () => window.clearTimeout(timer.current), [])

	function warm() {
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

	return {
		mounted,
		popupRef,
		clip,
		rimId,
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
			if (open) setPhase('mounted')
		}
	}
}

function MenuSurface({ clip }: { clip: RefObject<HTMLElement | null> }) {
	const scene = useGlassScene()
	useLayoutEffect(() => {
		if (!scene || !clip.current) return
		const surface = scene.addSurface(clip.current, {
			material: 'clear',
			tint: glassMenuTint,
			floating: true,
			radius: 16,
			bleed: 0
		})
		return () => surface.remove()
	}, [scene, clip])
	return null
}

export function MenuGlassScene({
	clip,
	mounted,
	rimId,
	children
}: {
	clip: RefObject<HTMLElement | null>
	mounted: boolean
	rimId: string
	children: ReactNode
}) {
	return (
		<GlassScene
			className="contents"
			captureClosest=".docs-sidebar-pane, .main-frame, body"
			appearance={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
			material="clear"
			specular
			adaptive={false}
		>
			{mounted && (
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
			)}
			{mounted && children}
			{mounted && <MenuSurface clip={clip} />}
		</GlassScene>
	)
}
