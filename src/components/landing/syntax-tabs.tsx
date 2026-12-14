import { Tabs } from '@base-ui/react/tabs'
import TabOutline from './tab-outline'

const tabs = [
	['routing', 'Routing', 'Familiar routing syntax you already know but with additional type safety.'],
	['validation', 'Validation', 'Define schema to enforce exact shape of your request/response.'],
	['hooks', 'Hooks', 'Using lifecycle event to intercept and short circuit Elysia behavior.'],
	['plugins', 'Plugins', 'Reusing Elysia instances to build one monolithic server or many microservice.'],
	['makeItYours', 'Make it yours', 'Using a production-ready plugin for industry standard solutions.']
] as const

export default function SyntaxTabs() {
	return (
		<Tabs.Root
			orientation="vertical"
			defaultValue="routing"
			onValueChange={(next) => {
				for (const [value] of tabs) {
					const panel = document.getElementById(
						`syntax-panel-${value}`
					)
					if (panel) panel.hidden = value !== next
				}
			}}
		>
			<Tabs.List
				activateOnFocus
				aria-label="Elysia syntax examples"
				className="flex flex-col gap-2 mt-1.5"
			>
				{tabs.map(([value, title, description]) => (
					<Tabs.Tab
						key={value}
						value={value}
						id={`syntax-tab-${value}`}
						aria-controls={`syntax-panel-${value}`}
						className="group focus-ring relative isolate flex flex-col gap-0.5 rounded-2xl border-0 bg-transparent px-5 py-3 text-left font-sans text-ink cursor-pointer hover:bg-surface data-[active]:text-primary-ink data-[active]:[background:var(--surface-wash-rose)] transition-colors"
					>
						<TabOutline />
						<span className="text-lg font-bold">{title}</span>
						<span className="text-sm text-ink-soft">
							{description}
						</span>
					</Tabs.Tab>
				))}
			</Tabs.List>
		</Tabs.Root>
	)
}
