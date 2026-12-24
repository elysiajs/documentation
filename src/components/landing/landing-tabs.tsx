import {
	IconAlertTriangle,
	IconArrowsExchange,
	IconBolt,
	IconCpu,
	IconFileCode,
	IconPackage,
	IconPuzzle,
	IconRouteAltLeft,
	IconTestPipe
} from '@tabler/icons-react'
import { motion, MotionConfig } from 'motion/react'
import { useCallback, useState } from 'react'
import { Tabs, whiteTabPill } from '../ui/tabs'

const icons = {
	eden: IconArrowsExchange,
	macro: IconPuzzle,
	errors: IconRouteAltLeft,
	'on-error': IconAlertTriangle,
	openapi: IconFileCode,
	test: IconTestPipe,
	throughput: IconBolt,
	memory: IconCpu,
	'bundle size': IconPackage
}

interface Props {
	children?: (active: string) => React.ReactNode
	prefix: string
	label: string
	tabs: { value: string; label: string; icon: keyof typeof icons }[]
}

export default function LandingTabs({ prefix, label, tabs, children }: Props) {
	const [wrapped, setWrapped] = useState(false)
	const [active, setActive] = useState(tabs[0].value)

	const fitTabs = useCallback((track: HTMLDivElement | null) => {
		const list = track?.querySelector('[role="tablist"]')
		const wrapper = track?.parentElement
		if (!track || !list || !wrapper) return
		const buttons = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'))
		const resize = new ResizeObserver(() => {
			// Wrap at the available width before trimming the widest row’s margins.
			track.style.width = ''
			const multiline = buttons[0].offsetTop !== buttons[buttons.length - 1].offsetTop
			setWrapped(multiline)
			if (!multiline) return

			const left = Math.min(...buttons.map((button) => button.getBoundingClientRect().left))
			const margin = Math.floor(left - list.getBoundingClientRect().left)
			if (margin > 0)
				track.style.width = `${track.getBoundingClientRect().width - 2 * margin}px`
		})
		resize.observe(wrapper)
		for (const button of buttons) resize.observe(button, { box: 'border-box' })
		return () => {
			resize.disconnect()
			track.style.width = ''
		}
	}, [])

	const controls = (
		<div className="@container -mx-4 flex overflow-x-auto px-4 py-3">
			<Tabs
				ref={fitTabs}
				aria-label={label}
				size="lg"
				value={active}
				data-wrapped={wrapped || undefined}
				activeIndicator={wrapped && (
					<MotionConfig reducedMotion="user">
						<motion.span
							aria-hidden="true"
							className={`pointer-events-none absolute -inset-px -z-10 rounded-full border ${whiteTabPill}`}
							layoutId={`${prefix}-pill`}
							transition={{ type: 'spring', stiffness: 420, damping: 38 }}
						/>
					</MotionConfig>
				)}
				className="mx-auto h-auto w-max max-w-full shrink-0 rounded-3xl
					[&_[role=tablist]]:w-full [&_[role=tablist]]:flex-wrap [&_[role=tablist]]:justify-center
					[&_[role=tab]]:h-[34px] data-[wrapped]:[&_[role=tab]]:h-11
					[&_[role=tab]]:px-[clamp(12px,3cqi,18px)] [&_[role=tab]]:text-[length:clamp(14px,2.5cqi,15px)]
					[&_[role=presentation]]:h-(--active-tab-height) [&_[role=presentation]]:translate-y-(--active-tab-top)"
				tabs={tabs.map(({ value, label, icon }) => {
					const Icon = icons[icon]
					return {
						value,
						label: icon === 'throughput' ? (
							<>{label}<span className="sr-only"> throughput</span></>
						) : label,
						id: `${prefix}-tab-${value}`,
						'aria-controls': `${prefix}-panel-${value}`,
						icon: <Icon size={18} strokeWidth={1.5} />
					}
				})}
				onChange={(next) => {
					setActive(next)
					for (const { value } of tabs) {
						const panel = document.getElementById(`${prefix}-panel-${value}`)
						if (panel) panel.hidden = value !== next
					}
				}}
			/>
		</div>
	)
	return <>{controls}{children?.(active)}</>
}
