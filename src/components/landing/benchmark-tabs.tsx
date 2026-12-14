import { Tabs } from '@base-ui/react/tabs'
import { IconBolt, IconCpu, IconPackage } from '@tabler/icons-react'
import { motion, MotionConfig } from 'motion/react'
import { useState } from 'react'
import TabOutline from './tab-outline'

const icons = {
	throughput: IconBolt,
	memory: IconCpu,
	'bundle size': IconPackage
}

interface Props {
	tabs: { label: string; metric: keyof typeof icons }[]
}

export default function BenchmarkTabs({ tabs }: Props) {
	const [active, setActive] = useState(0)

	return (
		<Tabs.Root
			value={active}
			onValueChange={(next) => {
				setActive(next)
				for (const index of tabs.keys()) {
					const panel = document.getElementById(
						`benchmark-panel-${index}`
					)
					if (panel) panel.hidden = index !== next
				}
			}}
		>
			<MotionConfig reducedMotion="user">
				<Tabs.List
					activateOnFocus
					aria-label="Benchmark metrics"
					className="mt-7 mb-10 flex flex-wrap justify-center gap-1 md:gap-2"
				>
					{tabs.map(({ label, metric }, index) => {
						const Icon = icons[metric]
						return (
							<Tabs.Tab
								key={label}
								value={index}
								id={`benchmark-tab-${index}`}
								aria-label={metric === 'throughput' ? `${label} throughput` : undefined}
								aria-controls={`benchmark-panel-${index}`}
								className="focus-ring relative inline-flex min-h-12 items-center justify-center gap-1.5 cursor-pointer rounded-2xl border-0 bg-transparent px-3 lg:px-4 whitespace-nowrap font-sans text-sm sm:text-[1rem] font-semibold text-ink-soft hover:text-ink data-[active]:text-primary-ink"
							>
								{active === index && (
									<motion.span
										aria-hidden="true"
										className="pointer-events-none absolute inset-0 [&>svg]:text-primary"
										layoutId="benchmark-outline"
										transition={{
											type: 'spring',
											stiffness: 420,
											damping: 38
										}}
									>
										<TabOutline />
									</motion.span>
								)}
								<Icon size={18} strokeWidth={1.5} aria-hidden="true" />
								{label}
							</Tabs.Tab>
						)
					})}
				</Tabs.List>
			</MotionConfig>
		</Tabs.Root>
	)
}
