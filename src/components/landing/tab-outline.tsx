import { motion, MotionConfig } from 'motion/react'

export function SlidingTabOutline({ layoutId }: { layoutId: string }) {
	return (
		<MotionConfig reducedMotion="user">
			<motion.span
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 [&>svg]:text-primary"
				layoutId={layoutId}
				transition={{ type: 'spring', stiffness: 420, damping: 38 }}
			>
				<TabOutline />
			</motion.span>
		</MotionConfig>
	)
}

export default function TabOutline() {
	return [0, 180].map((angle) => (
		<svg
			key={angle}
			aria-hidden="true"
			className="pointer-events-none absolute inset-[14px] h-[calc(100%-28px)] w-[calc(100%-28px)] overflow-visible text-border-strong group-data-[active]:text-primary/65 transition-colors"
			style={{ rotate: `${angle}deg` }}
			fill="none"
			stroke="currentColor"
		>
			<path d="M-12.5 0 V-1.5 Q-6.5 -1.5 -6.5 -7.5 V-12.5 Q-12.5 -12.5 -12.5 -6.5 H-7.5 Q-1.5 -6.5 -1.5 -12.5 H0" />
			<line y1="-12.5" x2="100%" y2="-12.5" />
			<line x1="-12.5" x2="-12.5" y2="100%" />
			<svg x="100%" overflow="visible">
				<path
					d="M-2.5 -12.5 0 -15 2.5 -12.5 0 -10Z"
					fill="currentColor"
					stroke="none"
				/>
			</svg>
			<svg y="100%" overflow="visible">
				<path
					d="M-12.5 -2.5 -15 0 -12.5 2.5 -10 0Z"
					fill="currentColor"
					stroke="none"
				/>
			</svg>
		</svg>
	))
}
