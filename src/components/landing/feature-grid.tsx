import {
	IconArrowUpRight,
	IconArrowsMinimize,
	IconBrandGraphql,
	IconBrandHtml5,
	IconBroadcast,
	IconClockHour4,
	IconCookie,
	IconFileUpload,
	IconFlask,
	IconKey,
	IconPlugConnected,
	IconShieldCheck,
	IconSignature,
	IconSparkle,
	IconSparkles,
	IconStopwatch,
	IconWand,
	IconWorld
} from '@tabler/icons-react'
import { animate, motion, MotionConfig, useMotionValue } from 'motion/react'
import { useEffect, useState } from 'react'

const features = [
	[
		'Typed Client',
		'/eden/',
		'/landing/stack/eden.svg',
		'Call your API with end-to-end type safety without code generation.'
	],
	[
		'Validation',
		'/essential/validation/',
		IconShieldCheck,
		'Support industry standard validation libraries of your choice.'
	],
	[
		'OpenAPI',
		'/plugins/openapi/',
		'/landing/stack/openapi.svg',
		'Generate interactive API docs from your types.'
	],
	[
		'OpenTelemetry',
		'/plugins/opentelemetry/',
		'/landing/stack/opentelemetry.svg',
		'Trace requests across your services.'
	],
	[
		'WebSocket',
		'/patterns/websocket/',
		IconPlugConnected,
		'Build real-time apps with typed messages.'
	],
	[
		'Response Streaming',
		'/essential/handler/#server-sent-events',
		IconBroadcast,
		'Stream your API responses to client, eg. AI response, logs, image file.'
	],
	[
		'Server-sent events',
		'/essential/handler/#server-sent-events',
		IconBroadcast,
		'Stream live updates to the browser over HTTP.'
	],
	[
		'Agent Skill',
		'/table-of-content/#agentic-coding',
		IconSparkles,
		'Skill for your AI agent for writing Elysia with best practices.'
	],
	[
		'Cookie Signing',
		'/patterns/cookie/',
		IconCookie,
		'Read, update, and sign cookies with type safety.'
	],
	[
		'CORS',
		'/plugins/cors/',
		IconWorld,
		'Choose which origins can access your API.'
	],
	[
		'Cron',
		'/plugins/cron/',
		IconClockHour4,
		'Schedule recurring tasks with cron expressions.'
	],
	[
		'Compression',
		'/plugins/compress/',
		IconArrowsMinimize,
		'Reduce the size of HTTP responses.'
	],
	[
		'Authentication',
		'/integrations/better-auth/',
		IconKey,
		'Add sign-in and sessions with Better Auth.'
	],
	[
		'GraphQL',
		'/plugins/graphql-yoga/',
		IconBrandGraphql,
		'Build a GraphQL API with Yoga.'
	],
	[
		'HTML & JSX',
		'/plugins/html/',
		IconBrandHtml5,
		'Render HTML and JSX directly from your routes.'
	],
	[
		'Bun Fullstack',
		'/patterns/fullstack-dev-server/',
		'/landing/runtime/bun.svg',
		'Run your frontend and API on one dev server.'
	],
	[
		'File uploads',
		'/essential/validation/#file',
		IconFileUpload,
		'Validate the size and type of uploaded files.'
	],
	['JWT', '/plugins/jwt/', IconSignature, 'Sign and verify JSON Web Tokens.'],
	[
		'Server Timing',
		'/plugins/server-timing/',
		IconStopwatch,
		'Inspect server timings in your browser’s dev tools.'
	],
	[
		'Type Safe Testing',
		'/patterns/unit-test/',
		IconFlask,
		'Test your routes without starting a server.'
	]
] as const

const sparkles: Record<number, string> = {
	1: 'xl:block',
	3: 'sm:block',
	6: 'xl:block',
	7: 'sm:max-xl:block',
	10: 'xl:block',
	13: 'sm:block',
	15: 'xl:block',
	17: 'sm:max-xl:block'
} as const

export default function FeatureGrid() {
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

	return (
		<MotionConfig reducedMotion="user">
			<nav
				aria-label="Features and plugins"
				className="mx-auto mt-12 w-full max-w-7xl px-2 font-sans 2xl:px-0"
			>
				<div className="relative rounded-3xl rounded-bl-none border border-border p-2">
					<IconSparkle
						size={28}
						strokeWidth={1}
						aria-hidden="true"
						className="pointer-events-none absolute -bottom-3.5 -left-3.5 rounded-tr-2xl bg-base p-1 stroke-border-strong"
					/>
					<div
						onPointerLeave={() => {
							if (hovered !== null) setLast(hovered)
							setHovered(null)
						}}
						className="isolate grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 overflow-hidden rounded-2xl rounded-bl-lg outline outline-border-strong -outline-offset-1 [background:var(--surface-wash)]"
					>
						{features.map(
							([title, href, Icon, description], index) => (
								<a
									key={href}
									href={href}
									onPointerEnter={(event) => {
										if (
											event.pointerType !== 'touch' &&
											matchMedia(
												'(hover: hover) and (pointer: fine)'
											).matches
										)
											setHovered(index)
									}}
									onFocus={(event) => {
										if (
											event.currentTarget.matches(
												':focus-visible'
											)
										) {
											setHovered(null)
											setFocused(index)
										}
									}}
									onBlur={() => {
										if (focused !== null) setLast(focused)
										setFocused(null)
									}}
									className="group focus-ring [--focus-bracket-offset:0px] flex flex-col items-start border-r border-b border-border-strong px-5 py-6 text-ink-soft no-underline focus-visible:z-10"
								>
									{(active ?? last) === index && (
										<motion.span
											aria-hidden="true"
											style={{ opacity }}
											className="pointer-events-none absolute inset-0 -z-10 bg-primary-tint"
											layoutId="feature-highlight"
											transition={{
												type: 'spring',
												stiffness: 420,
												damping: 38
											}}
										/>
									)}
									{typeof Icon === 'string' ? (
										<img
											src={Icon}
											alt=""
											width="28"
											height="28"
											className={
												Icon.endsWith('/eden.svg')
													? 'object-contain dark:invert'
													: 'object-contain'
											}
										/>
									) : (
										<Icon
											size={28}
											strokeWidth={1.5}
											aria-hidden="true"
										/>
									)}
									<IconArrowUpRight
										size={18}
										strokeWidth={1.5}
										aria-hidden="true"
										className="absolute top-6 right-6 text-primary-ink opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
									/>
									<span className="mt-3 font-display text-xl text-ink">
										{title}
									</span>
									<span className="mt-1 text-pretty text-sm sm:text-[1rem] leading-6 text-ink-soft">
										{description}
									</span>
									{sparkles[index + 1] && (
										<IconSparkle
											size={22}
											strokeWidth={1.5}
											aria-hidden="true"
											className={`pointer-events-none absolute -right-3 -bottom-3 z-1 hidden rounded-full bg-base p-0.5 stroke-border-strong ${sparkles[index + 1]}`}
										/>
									)}
								</a>
							)
						)}
					</div>
				</div>
			</nav>
		</MotionConfig>
	)
}
