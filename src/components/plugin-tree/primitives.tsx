import { useEffect, useRef, useState } from 'react'
import { TextMorph } from 'torph/react'
import { cn } from '../../lib/cn'
import './story-text.css'

export function FlowConnector({ label, active }: { label: string; active: boolean }) {
	return <div className="plugin-story__connector" data-active={active}>
		<code>{label}</code><span aria-hidden="true" />
	</div>
}

export function StoryText({ children, instant, highlightOnMount, className }: {
	children: string
	instant: boolean
	highlightOnMount?: boolean
	className?: string
}) {
	const initial = useRef<string | null>(highlightOnMount ? null : children)
	const [highlighted, setHighlighted] = useState(false)

	useEffect(() => {
		if (children === initial.current) return
		initial.current = null
		setHighlighted(children.length > 0)
		if (!children) return
		const timer = setTimeout(() => setHighlighted(false), 900)
		return () => clearTimeout(timer)
	}, [children])

	const classes = cn('plugin-story__text', highlighted && 'plugin-story__text--changed', className)
	if (instant) return <span className={classes}>{children}</span>

	return <TextMorph as="span" duration={260} scale={false} className={classes}>
		{children}
	</TextMorph>
}
