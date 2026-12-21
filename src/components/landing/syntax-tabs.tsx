import { Tabs } from '@base-ui/react/tabs'
import {
	IconArrowsExchange,
	IconPuzzle,
	IconAlertTriangle,
	IconRouteAltLeft,
	IconFileCode,
	IconTestPipe
} from '@tabler/icons-react'
import { useState } from 'react'
import TabOutline, { SlidingTabOutline } from './tab-outline'

const icons: Record<string, typeof IconPuzzle> = {
	eden: IconArrowsExchange,
	macro: IconPuzzle,
	errors: IconRouteAltLeft,
	'on-error': IconAlertTriangle,
	openapi: IconFileCode,
	test: IconTestPipe
}

const syntaxTabs = [
	['routing', 'Routing', 'Familiar routing syntax you already know but with additional type safety.'],
	['validation', 'Validation', 'Define schema to enforce exact shape of your request/response.'],
	['hooks', 'Hooks', 'Using lifecycle event to intercept and short circuit Elysia behavior.'],
	['plugins', 'Plugins', 'Reusing Elysia instances to build one monolithic server or many microservice.'],
	['makeItYours', 'Make it yours', 'Using a production-ready plugin for industry standard solutions.']
] as const

interface Props {
	tabs?: readonly (readonly [string, string, string?])[]
	prefix?: string
	label?: string
	horizontal?: boolean
}

export default function SyntaxTabs({
	tabs = syntaxTabs,
	prefix = 'syntax',
	label = 'Elysia syntax examples',
	horizontal = false
}: Props) {
	const [active, setActive] = useState(tabs[0][0])

	return (
		<Tabs.Root
			orientation={horizontal ? 'horizontal' : 'vertical'}
			value={active}
			onValueChange={(next) => {
				setActive(next)
				for (const [value] of tabs) {
					const panel = document.getElementById(
						`${prefix}-panel-${value}`
					)
					if (panel) panel.hidden = value !== next
				}
			}}
		>
			<Tabs.List
				activateOnFocus
				aria-label={label}
				className={horizontal
					? 'mx-auto flex max-w-xs flex-wrap justify-center gap-1 sm:max-w-none md:gap-2'
					: 'flex flex-col gap-2 mt-1.5'}
			>
				{tabs.map(([value, title, description]) => {
					const Icon = icons[value]
					return <Tabs.Tab
						key={value}
						value={value}
						id={`${prefix}-tab-${value}`}
						aria-controls={`${prefix}-panel-${value}`}
						className={horizontal
							? 'group focus-ring relative inline-flex min-h-12 items-center justify-center gap-1.5 cursor-pointer rounded-2xl border-0 bg-transparent max-sm:px-2 px-3 lg:px-4 whitespace-nowrap font-sans text-sm sm:text-[1rem] font-semibold text-ink-soft hover:text-ink data-[active]:text-primary-ink'
							: 'group focus-ring relative isolate flex flex-col gap-0.5 rounded-2xl border-0 bg-transparent px-5 py-3 text-left font-sans text-ink cursor-pointer hover:bg-surface data-[active]:text-primary-ink data-[active]:[background:var(--surface-wash-rose)] transition-colors'}
					>
						{horizontal ? (<>
							{active === value && <SlidingTabOutline layoutId={`${prefix}-outline`} />}
							{Icon && <Icon size={18} strokeWidth={1.5} aria-hidden="true" className="hidden sm:block" />}
							{title}
						</>) : (<>
							<TabOutline />
							<span className="text-lg font-bold">{title}</span>
							<span className="text-sm text-ink-soft">{description}</span>
						</>)}
					</Tabs.Tab>
				})}
			</Tabs.List>
		</Tabs.Root>
	)
}
