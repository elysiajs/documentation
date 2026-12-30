import { Tabs } from '@base-ui/react/tabs'
import TabOutline from './tab-outline'

const syntaxTabs = [
	['routing', 'Routing', 'Use familiar routing syntax with added type safety.'],
	['validation', 'Validation', 'Define schemas to enforce the exact shape of your requests and responses.'],
	['hooks', 'Hooks', 'Use lifecycle hooks to intercept requests and return early.'],
	['plugins', 'Plugins', 'Reuse Elysia instances to build one monolithic server or many microservices.'],
	['stream', 'Stream', 'Stream responses to the client without buffering the entire response in memory.'],
	['makeItYours', 'Make it yours', 'Use production-ready plugins for industry-standard solutions.']
] as const

export default function SyntaxTabs() {
	return (
		<Tabs.Root
			orientation="vertical"
			defaultValue={syntaxTabs[0][0]}
			onValueChange={(next) => {
				for (const [value] of syntaxTabs) {
					const panel = document.getElementById(`syntax-panel-${value}`)
					if (panel) panel.hidden = value !== next
				}
			}}
		>
			<Tabs.List
				activateOnFocus
				aria-label="Elysia syntax examples"
				className="flex flex-col gap-2 mt-1.5"
			>
				{syntaxTabs.map(([value, title, description]) => (
					<Tabs.Tab
						key={value}
						value={value}
						id={`syntax-tab-${value}`}
						aria-controls={`syntax-panel-${value}`}
						className="group focus-ring relative isolate flex flex-col gap-0.5 rounded-2xl border-0 bg-transparent px-5 py-3 text-left font-sans text-ink cursor-pointer hover:bg-surface data-[active]:text-primary-ink data-[active]:[background:var(--surface-wash-rose)] transition-colors"
					>
						<TabOutline />
						<span className="text-lg font-bold">{title}</span>
						<span className="text-sm text-ink-soft">{description}</span>
					</Tabs.Tab>
				))}
			</Tabs.List>
		</Tabs.Root>
	)
}
