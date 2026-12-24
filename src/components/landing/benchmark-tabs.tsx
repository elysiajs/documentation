import NumberFlow from '@number-flow/react'
import LandingTabs from './landing-tabs'

const numberTiming = { duration: 450, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }

interface Benchmark {
	value: string
	label: string
	icon: 'throughput' | 'memory' | 'bundle size'
	ratios: { peer: string; ratio: number }[]
}

const comparison = {
	throughput: 'faster than ',
	memory: 'more memory with ',
	'bundle size': 'larger bundle with '
}

export function BenchmarkRatios({ tab, animated = false }: {
	tab: Benchmark
	animated?: boolean
}) {
	return (
		<div className="mx-auto mt-8 mb-4 grid max-w-2xl grid-cols-2 gap-3 text-center" aria-live="polite">
			{tab.ratios.map(({ peer, ratio }) => (
				<p key={peer} className="m-0 text-sm text-ink-soft sm:text-[1rem]">
					{tab.icon === 'throughput' && <span className="sr-only">Elysia is </span>}
					<strong className="mb-1 block font-mono text-[clamp(2rem,10vw,4.5rem)] leading-tight font-semibold">
						{animated ? (
							<NumberFlow
								value={ratio}
								locales="en-US"
								format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
								suffix="×"
								respectMotionPreference
								transformTiming={numberTiming}
								spinTiming={numberTiming}
								className="text-harmony-center [&::part(integer)]:text-harmony-left [&::part(suffix)]:text-harmony-right"
							/>
						) : (
							<span className="bg-linear-to-r from-harmony-left to-harmony-right bg-clip-text text-transparent forced-colors:text-current">
								{ratio.toFixed(2)}×
							</span>
						)}
					</strong>
					{comparison[tab.icon]}<span className="font-bold">{peer}</span>
					{tab.icon !== 'throughput' && <span className="sr-only"> compared with Elysia</span>}
				</p>
			))}
		</div>
	)
}

export default function BenchmarkTabs({ tabs }: { tabs: Benchmark[] }) {
	return (
		<LandingTabs prefix="benchmark" label="Benchmark metrics" tabs={tabs}>
			{(active) => <BenchmarkRatios tab={tabs[Number(active)]} animated />}
		</LandingTabs>
	)
}
