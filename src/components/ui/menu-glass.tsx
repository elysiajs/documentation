import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type FocusEvent,
	type PointerEvent,
	type ReactNode
} from 'react'
import { GlassScene } from '@moerat/liquid-glass/react'
import './menu-glass.css'

export const glassMenuPanel = 'spica-surface spica-menu-panel font-sans text-sm text-ink'
export const glassMenuTint = 'color-mix(in srgb, var(--color-surface) 50%, transparent)'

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

export function useMenuGlass() {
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
		return () => queueMicrotask(() => {
			if (!popup.isConnected) setPhase('idle')
		})
	}, [])

	return {
		mounted,
		popupRef,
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

export function MenuGlassScene({
	mounted,
	children
}: {
	mounted: boolean
	children: ReactNode
}) {
	return (
		<GlassScene
			className="contents"
			captureClosest=".docs-sidebar-pane, .main-frame, body"
			appearance={document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}
			material="clear"
			adaptive={false}
		>
			{mounted && children}
		</GlassScene>
	)
}
