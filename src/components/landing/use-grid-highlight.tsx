import { animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useState, type FocusEvent, type PointerEvent } from 'react'

export function useGridHighlight(layoutId: string) {
	const [hovered, setHovered] = useState<number | null>(null)
	const [focused, setFocused] = useState<number | null>(null)
	const [last, setLast] = useState<number | null>(null)
	const opacity = useMotionValue(0)
	const active = hovered ?? focused
	const visible = active !== null

	useEffect(() => {
		const fade = animate(opacity, visible ? 1 : 0, {
			duration: 0.14,
			ease: 'easeOut',
			onComplete: () => {
				if (!visible) setLast(null)
			}
		})
		return () => fade.stop()
	}, [opacity, visible])

	function linkProps(index: number) {
		return {
			onPointerEnter(event: PointerEvent) {
				if (
					event.pointerType !== 'touch' &&
					matchMedia('(hover: hover) and (pointer: fine)').matches
				) setHovered(index)
			},
			onPointerLeave(event: PointerEvent) {
				if (event.pointerType === 'touch' || hovered !== index) return
				setLast(index)
				setHovered(null)
			},
			onFocus(event: FocusEvent) {
				if (!event.currentTarget.matches(':focus-visible')) return
				setHovered(null)
				setFocused(index)
			},
			onBlur() {
				if (focused !== index) return
				setLast(index)
				setFocused(null)
			}
		}
	}

	function highlight(index: number) {
		if ((active ?? last) !== index) return null
		return (
			<motion.span
				aria-hidden="true"
				style={{ opacity }}
				className="pointer-events-none absolute inset-0 -z-10 bg-primary-tint"
				layoutId={layoutId}
				transition={{ type: 'spring', stiffness: 420, damping: 38 }}
			/>
		)
	}

	return { linkProps, highlight }
}
