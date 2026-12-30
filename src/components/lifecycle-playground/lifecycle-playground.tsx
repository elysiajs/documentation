import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { motion, useReducedMotion } from 'motion/react'
import {
	IconAlertTriangle,
	IconArrowDown,
	IconArrowUp,
	IconCheck,
	IconCornerUpRight,
	IconFocus2,
	IconMaximize,
	IconMinimize,
	IconPlayerSkipForward,
	IconPlus,
	IconRotate,
	IconX
} from '@tabler/icons-react'
import { cn } from '../../lib/cn'
import { StoryText } from '../plugin-tree/primitives'
import { Button } from '../ui/button'
import { IconButton } from '../ui/icon-button'
import { PlaybackLabel } from '../ui/playback-label'
import { Dropdown, DropdownChevron } from '../ui/dropdown'
import { Tooltip } from '../ui/tooltip'
import { RequestTrack } from './request-track'
import { BranchRail, RequestScrubber } from './request-scrubber'
import { stageBranches } from './played-rail'
import {
	buildTrace,
	eventDelay,
	isRevealed,
	nextEvent,
	remapProgress,
	returnEffects,
	stages,
	type Hook,
	type HookStage,
	type Stage,
	type StageOutcomes,
	type TraceStep
} from './model'

const stageDescriptions: Record<Stage, string> = {
	request: 'Receive the request before parsing its body.',
	parse: 'Try custom parsers before the built-in JSON body parser.',
	bodyParser:
		'Parse the JSON request body when no custom parser returns a value.',
	transform:
		'Transform the parsed request before validation. Return values are ignored.',
	validation: 'Check the parsed request against the route schema.',
	beforeHandle:
		'Run hooks before the handler. Returning a value skips the handler.',
	handler: 'Run the route handler to produce a response value.',
	afterHandle:
		'Inspect or replace the response value before response mapping.',
	error: 'Handle a thrown error. Return a value to recover.',
	mapResponse: 'Convert the response value into a Response.',
	sent: 'Send the finalized response to the client.',
	afterResponse:
		'Run cleanup or logging after sending the response. The sent response cannot change.'
}

const builtinDescriptions: Record<string, string> = {
	'Finalize response': 'Finalize the Response and merge response headers.',
	'Default error response':
		'Prepare an error response when no error hook recovers.',
	'Fallback response':
		'Send the development 500 response when error handling itself fails.'
}

function ActionMenu<T extends string>({
	label,
	value,
	onChange,
	options
}: {
	label: string
	value: T
	onChange: (value: T) => void
	options: {
		value: T
		label: string
		description: string
		icon: typeof IconArrowDown
	}[]
}) {
	const selected = options.find((option) => option.value === value)!
	return (
		<Dropdown
			className="flex-none"
			trigger={
				<Button
					variant="ghost"
					size="sm"
					className="group h-7 gap-1 rounded-full bg-surface-2 px-2"
					aria-label={`${label}, ${selected.label}`}
				>
					<selected.icon size={14} aria-hidden />
					<DropdownChevron />
				</Button>
			}
			items={options.map((option) => ({
				icon: <option.icon size={20} stroke={1.5} aria-hidden />,
				label: (
					<span className="block max-w-[min(14rem,56vw)]">
						<span
							className={cn(
								'flex items-center gap-1',
								option === selected &&
									'font-bold text-primary-deep'
							)}
						>
							{option.label}
							{option === selected && (
								<>
									<IconCheck size={14} aria-hidden />
									<span className="sr-only">Selected</span>
								</>
							)}
						</span>
						<span className="block text-xs font-normal text-ink-soft">
							{option.description}
						</span>
					</span>
				),
				onSelect: () => {
					if (value !== option.value) onChange(option.value)
				}
			}))}
		/>
	)
}

const requestCard =
	'min-w-0 cursor-text select-text rounded-2xl border border-border bg-surface-raised px-4 py-3 [overflow-wrap:anywhere] dark:border-border-strong dark:bg-surface'

const statusText: Record<number, string> = {
	200: 'OK',
	400: 'Bad Request',
	418: "I'm a teapot",
	422: 'Unprocessable Content',
	500: 'Internal Server Error'
}

export function durationMs(value: string) {
	const time = value.trim()
	return Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
}

export function LifecyclePlayground() {
	const [hooks, setHooks] = useState<Hook[]>([
		{ id: 'hook-1', stage: 'beforeHandle', action: 'continue' },
		{ id: 'hook-2', stage: 'beforeHandle', action: 'continue' },
		{ id: 'hook-3', stage: 'afterHandle', action: 'continue' },
		{ id: 'hook-4', stage: 'error', action: 'continue' }
	])
	const nextId = useRef(5)
	const enteringHooks = useRef(new Set<string>())
	const exitingHooks = useRef(new Set<string>())
	const hookAnimations = useRef(new Map<string, Animation>())
	const [exitCount, setExitCount] = useState(0)
	const [handler, setHandler] = useState<'return' | 'throw'>('return')
	const [outcomes, setOutcomes] = useState<StageOutcomes>({})
	const [previewIndex, setPreview] = useState<number | null>(null)
	const [playing, setPlaying] = useState(false)
	const [following, setFollowing] = useState(true)
	const [announcement, setAnnouncement] = useState('')
	const meter = useRef<HTMLSpanElement>(null)
	const clock = useRef<Animation | null>(null)
	const railRoot = useRef<HTMLOListElement>(null)
	const [expanded, setExpanded] = useState(false)
	const playground = useRef<HTMLDivElement>(null)
	const expandButton = useRef<HTMLButtonElement>(null)
	const inline = useRef<{ cursor: number; left: number; top: number } | null>(
		null
	)
	const addButtons = useRef<
		Partial<Record<HookStage, HTMLButtonElement | null>>
	>({})
	const trace = useMemo(
		() => buildTrace(hooks, handler, outcomes),
		[hooks, handler, outcomes]
	)
	const [progress, setProgress] = useState({ trace, cursor: -1, selected: 0 })
	const position =
		progress.trace === trace ? progress : remapProgress(progress, trace)
	if (position !== progress) setProgress(position)
	const { cursor, selected } = position
	const preview =
		previewIndex !== null && trace[previewIndex] ? previewIndex : null
	const active = preview ?? cursor
	const branches = stageBranches(trace, active)
	const complete = active >= 0 && nextEvent(trace, active) === -1
	const inspected = trace[preview ?? selected]
	const reducedMotion = useReducedMotion()
	const snapshot = trace[active]?.snapshot
	const response = snapshot?.sent ? snapshot.response : null

	const cause =
		inspected.skippedBy != null ? trace[inspected.skippedBy] : null
	const log = cause
		? `Skipped by ${cause.kind === 'hook' ? `${cause.stage} ${cause.label}` : cause.label}.`
		: inspected.log

	function failed(stage: keyof StageOutcomes) {
		return (
			outcomes[stage] === 'fail' &&
			trace.some(
				(step) =>
					step.stage === stage &&
					step.skippedBy === null &&
					step.index <= inspected.index
			)
		)
	}

	const { body, validated, responseValue, headers, sent, error } = inspected.snapshot
	const values = {
		body: body
			? JSON.stringify(body)
			: failed('bodyParser')
				? 'Failed to parse'
				: 'Not parsed yet',
		validation: validated
			? 'Passed'
			: failed('validation')
				? 'Failed'
				: 'Not run yet',
		responseValue:
			responseValue === null
				? sent
					? 'Not available'
					: 'Not returned yet'
				: typeof responseValue === 'object' &&
					  responseValue.kind === 'Response'
					? `Response { status: ${responseValue.status}, body: ${JSON.stringify(responseValue.response)} }`
					: JSON.stringify(responseValue),
		headers: JSON.stringify(headers),
		error
	}

	function clearClock() {
		clock.current?.cancel()
		clock.current = null
	}

	function stop() {
		clearClock()
		setPlaying(false)
	}

	function reset() {
		stop()
		setPreview(null)
		setProgress({ trace, cursor: -1, selected: 0 })
		setAnnouncement('Ready for a new request.')
	}

	function pauseForEdit() {
		stop()
		setPreview(null)
		setFollowing(false)
		setAnnouncement('')
	}

	function addHook(stage: HookStage, button: HTMLButtonElement) {
		pauseForEdit()
		const id = `hook-${nextId.current++}`
		enteringHooks.current.add(id)
		setHooks((current) => [...current, { id, stage, action: 'continue' }])
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
			return
		const style = getComputedStyle(button)
		button.animate(
			{ transform: ['scale(0.82)', 'scale(1)'] },
			{
				duration: durationMs(style.getPropertyValue('--dur-base')),
				easing: style.getPropertyValue('--ease-spring').trim()
			}
		)
	}

	function finishRemoval(id: string) {
		setPreview(null)
		exitingHooks.current.delete(id)
		setExitCount(exitingHooks.current.size)
		setHooks((current) => current.filter((item) => item.id !== id))
	}

	function animateHook(id: string, removing = false) {
		const node = railRoot.current?.querySelector<HTMLElement>(
			`[data-hook-id="${id}"]`
		)
		if (
			!node ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			hookAnimations.current.get(id)?.cancel()
			hookAnimations.current.delete(id)
			node?.style.removeProperty('overflow')
			if (removing) finishRemoval(id)
			return
		}
		const style = getComputedStyle(node)
		const height = `${node.getBoundingClientRect().height}px`
		const from = removing
			? {
					height,
					opacity: style.opacity,
					filter: style.filter
				}
			: { height: '0px', opacity: '0', filter: 'blur(4px)' }
		const to = removing
			? { height: '0px', opacity: '0', filter: 'blur(4px)' }
			: {
					height,
					opacity: '1',
					filter: 'blur(0px)'
				}
		hookAnimations.current.get(id)?.cancel()
		node.style.overflow = 'hidden'
		const animation = node.animate([from, to], {
			duration: durationMs(style.getPropertyValue('--dur-base')),
			easing: style.getPropertyValue('--ease-out').trim(),
			fill: 'both'
		})
		hookAnimations.current.set(id, animation)
		animation.onfinish = () => {
			if (hookAnimations.current.get(id) !== animation) return
			if (removing) finishRemoval(id)
			else {
				hookAnimations.current.delete(id)
				animation.cancel()
				node.style.removeProperty('overflow')
			}
		}
	}

	function removeHook(hook: Hook) {
		if (exitingHooks.current.has(hook.id)) return
		pauseForEdit()
		addButtons.current[hook.stage]?.focus()
		exitingHooks.current.add(hook.id)
		enteringHooks.current.delete(hook.id)
		setExitCount(exitingHooks.current.size)
		const node = railRoot.current?.querySelector<HTMLElement>(
			`[data-hook-id="${hook.id}"]`
		)
		if (node) node.inert = true
		animateHook(hook.id, true)
	}

	function seek(index: number, follow: boolean) {
		if (exitingHooks.current.size || !trace[index]) return
		stop()
		setFollowing(follow)
		setProgress({ trace, cursor: index, selected: index })
		setAnnouncement(`${trace[index].label}. ${trace[index].log}`)
	}

	function step() {
		seek(nextEvent(trace, cursor), true)
	}

	function play() {
		if (exitingHooks.current.size) return
		if (playing) {
			if (complete) clearClock()
			else clock.current?.pause()
			setPlaying(false)
			setAnnouncement(`Paused at ${trace[cursor].label}.`)
			return
		}
		setFollowing(true)
		if (cursor === -1 || nextEvent(trace, cursor) === -1)
			setProgress({ trace, cursor: 0, selected: 0 })
		setPlaying(true)
		setAnnouncement('Request running.')
	}

	useLayoutEffect(() => {
		for (const [id, animation] of hookAnimations.current) {
			if (hooks.some((hook) => hook.id === id)) continue
			animation.cancel()
			hookAnimations.current.delete(id)
		}
		for (const id of enteringHooks.current) {
			enteringHooks.current.delete(id)
			animateHook(id)
		}
	}, [hooks])

	useEffect(
		() => () => {
			clearClock()
			for (const animation of hookAnimations.current.values())
				animation.cancel()
			hookAnimations.current.clear()
			enteringHooks.current.clear()
			exitingHooks.current.clear()
		},
		[]
	)

	useEffect(() => {
		if (!playing) return
		// The fill is the playback clock, so pausing preserves the remaining time.
		const animation = (clock.current ??= meter.current!.animate(
			{ transform: ['scaleX(0)', 'scaleX(1)'] },
			{
				duration: eventDelay,
				easing: matchMedia('(prefers-reduced-motion: reduce)').matches
					? 'steps(5, end)'
					: 'linear',
				fill: 'forwards'
			}
		))
		animation.onfinish = () => {
			if (clock.current !== animation) return
			clearClock()
			const next = nextEvent(trace, cursor)
			if (next === -1) {
				setPlaying(false)
				setAnnouncement(
					`Request complete. Status ${trace[cursor].snapshot.response!.status}.`
				)
				return
			}
			setProgress({ trace, cursor: next, selected: next })
		}
		animation.play()
		return () => {
			animation.onfinish = null
		}
	}, [playing, cursor, trace])

	function toggleExpanded() {
		if (!expanded)
			inline.current = {
				cursor,
				left: railRoot.current!.parentElement!.scrollLeft,
				top: window.scrollY
			}
		if (reducedMotion || !document.startViewTransition) {
			setExpanded(!expanded)
			return
		}

		const root = playground.current!
		const direction = expanded ? 'close' : 'open'
		root.dataset.playgroundTransition = direction
		const transition = document.startViewTransition(() => {
			flushSync(() => setExpanded(!expanded))
		})
		void transition.finished.then(() => {
			if (root.dataset.playgroundTransition === direction)
				delete root.dataset.playgroundTransition
		})
	}

	useLayoutEffect(() => {
		if (!expanded) {
			if (!inline.current) return
			if (inline.current.cursor === cursor)
				railRoot.current!.parentElement!.scrollLeft =
					inline.current.left
			window.scrollTo({ top: inline.current.top, behavior: 'instant' })
			inline.current = null
			expandButton.current!.focus({ preventScroll: true })
			return
		}

		// Keep body-portaled menus and tooltips available above the playground.
		const root = playground.current!
		const background: Element[] = []
		let node: Element = root
		while (node !== document.body) {
			const parent = node.parentElement!
			for (const sibling of parent.children) {
				if (sibling === node || sibling.hasAttribute('inert')) continue
				sibling.setAttribute('inert', '')
				background.push(sibling)
			}
			node = parent
		}
		expandButton.current!.focus({ preventScroll: true })
		function dismiss(event: KeyboardEvent) {
			if (
				event.key === 'Escape' &&
				!event.defaultPrevented &&
				!root.querySelector(
					'[aria-haspopup="menu"][aria-expanded="true"]'
				)
			)
				toggleExpanded()
		}
		document.addEventListener('keydown', dismiss)
		return () => {
			document.removeEventListener('keydown', dismiss)
			for (const sibling of background) sibling.removeAttribute('inert')
		}
	}, [expanded])

	function renderEvent(entry: TraceStep, above: boolean) {
		const revealed = isRevealed(entry, active)
		const skipped = revealed && entry.skippedBy !== null
		const status = entry.inactive
			? 'Inactive'
			: skipped
				? 'Skipped'
				: !revealed
					? 'Waiting'
					: active === entry.index && !complete
						? 'Current'
						: 'Done'
		const hook =
			entry.kind === 'hook'
				? hooks.find((item) => item.id === (entry.hookId ?? entry.id))!
				: null
		const stage = stages.find((item) => item.id === entry.stage)!
		const editable = entry.visit === 1
		const label = `${entry.label}${entry.kind === 'stage' && entry.visit > 1 ? ' again' : ''}`
		const ignored =
			hook?.stage === 'transform' || hook?.stage === 'afterResponse'
		const returnLabel = ignored
			? 'Return value (ignored)'
			: stage.id === 'parse'
				? 'Return parsed body'
				: stage.id === 'error'
					? 'Recover with 200'
					: 'Short circuit (200)'
		const selectedEvent = revealed && inspected.id === entry.id
		const current = status === 'Current'
		const played = status === 'Done' || current
		const description =
			entry.kind === 'builtin'
				? builtinDescriptions[entry.label]
				: `${hook ? `${label} runs during ${stage.label.toLowerCase()}. ` : ''}${stageDescriptions[entry.stage]}`
		return (
			<div
				className="relative ml-7 mr-1 rounded-xl"
				data-event-index={entry.index}
				data-selected={selectedEvent || undefined}
			>
				{(entry.kind === 'stage' || trace[entry.index - 1].kind === 'stage') && (
					<span
						aria-hidden
						className={cn(
							'absolute -left-3 -translate-x-1/2 border-l-2 transition-colors duration-(--dur-base)',
							above ? 'top-1/2' : 'bottom-1/2',
							entry.kind === 'stage'
								? 'h-9 border-control-border'
								: 'h-8 border-transparent',
							entry.inactive && '[border-left-style:dashed]',
							played && 'border-primary'
						)}
					/>
				)}
				<div className="flex min-h-8 items-center gap-0.5">
					{entry.kind === 'stage' && stage.hook && editable ? (
						<IconButton
							ref={(node) => {
								addButtons.current[stage.id] = node
							}}
							size="sm"
							variant="surface"
							className="absolute -left-3 top-1/2 z-10 size-6 -translate-1/2 rounded-lg bg-surface-raised duration-250 ease-spring hover:bg-surface-raised motion-safe:hover:scale-105 motion-safe:focus-visible:scale-105 active:scale-100"
							label={`Add ${stage.id} hook`}
							onClick={(event) =>
								addHook(stage.id, event.currentTarget)
							}
						>
							<IconPlus size={15} aria-hidden />
						</IconButton>
					) : (
						<span
							className={cn(
								'absolute -left-3 top-1/2 z-1 size-1 -translate-1/2 rounded-full border border-control-border bg-border-strong transition-colors duration-100 ease-out',
								played && 'border-primary-ink bg-primary-ink',
								current &&
									'shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-primary)_16%,transparent)]',
								status === 'Skipped' && 'border-dashed'
							)}
							aria-hidden
						/>
					)}
					<Tooltip label={description}>
						<button
							type="button"
							className="relative flex min-h-8 min-w-0 flex-1 cursor-inherit touch-manipulation items-center rounded-xl border-0 bg-transparent py-1 pr-0.5 pl-1 text-left [color:inherit] [font:inherit] focus-ring"
							aria-disabled={!revealed}
							aria-label={`${entry.kind === 'stage' ? '' : `${stage.label}, `}${label}, ${status.toLowerCase()}. Inspect event`}
							aria-pressed={selectedEvent}
							onClick={() => {
								if (!revealed) return
								stop()
								setProgress({
									trace,
									cursor,
									selected: entry.index
								})
							}}
						>
							<span
								className={cn(
									'font-semibold text-ink',
									(entry.kind === 'hook' ||
										entry.kind === 'builtin') &&
										'text-[0.8125rem] font-medium text-ink-soft',
									selectedEvent && 'text-ink dark:text-primary-ink',
									skipped && 'text-ink-muted line-through',
									'leading-[1.3]'
								)}
							>
								{label}
							</span>
						</button>
					</Tooltip>
					{hook && editable ? (
						<>
							<ActionMenu
								label={`${stage.label} ${entry.label.toLowerCase()} action`}
								value={hook.action}
								onChange={(action) => {
									pauseForEdit()
									setHooks((current) =>
										current.map((item) =>
											item.id === hook.id
												? { ...item, action }
												: item
										)
									)
								}}
								options={[
									{
										value: 'continue',
										label: 'Continue',
										description:
											'Continue to the next hook or lifecycle stage.',
										icon: above
											? IconArrowUp
											: IconArrowDown
									},
									{
										value: 'return',
										label: returnLabel,
										description: returnEffects[hook.stage],
										icon: IconCornerUpRight
									},
									{
										value: 'error',
										label: 'Error 418',
										description:
											hook.stage === 'parse'
												? 'Throw error 418; parsing wraps it as ParseError (400).'
												: hook.stage === 'afterResponse'
													? 'Throw error 418 and log it. The sent response cannot change.'
													: 'Throw error 418 and enter error handling.',
										icon: IconAlertTriangle
									}
								]}
							/>
							<Button
								variant="ghost"
								size="sm"
								className="min-h-8 w-8 flex-none p-0"
								aria-label={`Remove ${stage.id} ${entry.label.toLowerCase()}`}
								title={`Remove ${entry.label.toLowerCase()}`}
								onClick={() => removeHook(hook)}
							>
								<IconX size={14} aria-hidden />
							</Button>
						</>
					) : entry.stage === 'bodyParser' ||
					  entry.stage === 'validation' ? (
						<ActionMenu
							label={`${stage.label} outcome`}
							value={outcomes[entry.stage] ?? 'success'}
							onChange={(value) => {
								pauseForEdit()
								setOutcomes({
									...outcomes,
									[entry.stage]: value
								})
							}}
							options={[
								{
									value: 'success',
									label: 'Success',
									description:
										entry.stage === 'bodyParser'
											? 'Parse the JSON request body.'
											: 'Check that name is a string.',
									icon: IconCheck
								},
								{
									value: 'fail',
									label: 'Fail',
									description:
										entry.stage === 'bodyParser'
											? 'Reject malformed JSON (400).'
											: 'Reject names shorter than 12 characters (422).',
									icon: IconAlertTriangle
								}
							]}
						/>
					) : entry.stage === 'handler' && editable ? (
						<ActionMenu
							label="Handler action"
							value={handler}
							onChange={(value) => {
								pauseForEdit()
								setHandler(value)
							}}
							options={[
								{
									value: 'return',
									label: 'Return greeting',
									description:
										'Return a greeting using the parsed name.',
									icon: IconCornerUpRight
								},
								{
									value: 'throw',
									label: 'Error 418',
									description:
										'Throw error 418 instead of returning a greeting.',
									icon: IconAlertTriangle
								}
							]}
						/>
					) : null}
				</div>
			</div>
		)
	}

	const showFollow = playing && !following
	const canContinue = active >= 0 && !complete
	const playLabel = playing ? 'Pause' : canContinue ? 'Continue' : 'Request'
	const controlLabel = showFollow
		? '@max-[30rem]/lifecycle:sr-only'
		: '@max-[22rem]/lifecycle:sr-only'
	const ExpandIcon = expanded ? IconMinimize : IconMaximize

	return (
		<div
			className="spica-surface not-content @container/lifecycle my-6 w-full min-w-0 font-sans text-sm leading-[1.5] text-ink [&_:is(code,pre)]:whitespace-pre-wrap [&_:is(code,pre)]:font-mono [&_:is(code,pre)]:text-xs [&_:is(code,pre)]:leading-[1.6] [&_:is(code,pre)]:[overflow-wrap:anywhere] motion-reduce:[&_*]:[animation:none] motion-reduce:[&_*]:[scale:none] motion-reduce:[&_*]:[transition:none] motion-reduce:[&_*::after]:[animation:none] motion-reduce:[&_*::after]:[scale:none] motion-reduce:[&_*::after]:[transition:none] motion-reduce:[&_*::before]:[animation:none] motion-reduce:[&_*::before]:[scale:none] motion-reduce:[&_*::before]:[transition:none]"
			data-playground
			ref={playground}
			role={expanded ? 'dialog' : undefined}
			aria-modal={expanded || undefined}
			aria-label={expanded ? 'Request lifecycle playground' : undefined}
		>
			<div className="spica-code-frame min-w-0 font-sans!">
				<RequestTrack
					cursor={cursor}
					following={
						preview === null &&
						following &&
						(playing || cursor >= 0)
					}
					onDetach={() => setFollowing(false)}
				>
					<div
						data-lg-ignore=""
						className="sticky top-0 left-0 z-20 flex w-full justify-end px-2.5 pt-2.5"
					>
						<div
							role="group"
							aria-label="Request playback"
							className="inline-flex gap-1 rounded-full border border-border bg-base p-1 [&>button]:min-h-9 [&>button]:px-1.5 [&>button:disabled]:bg-transparent @min-[20rem]/lifecycle:[&>button]:px-2.5"
						>
							<Button
								variant="secondary"
								pill
								className="min-w-[6.25rem]"
								size="sm"
								aria-label={playLabel}
								onClick={play}
								disabled={exitCount > 0}
							>
								<PlaybackLabel
									label={playLabel}
									playing={playing}
									size={15}
								/>
								{(playing || canContinue) && (
									<span
										aria-hidden
										className="pointer-events-none absolute inset-x-4 bottom-1 h-0.5 rounded-full bg-primary/15"
									>
										<span
											ref={meter}
											className="block h-full origin-left rounded-full bg-primary [transform:scaleX(0)]"
										/>
									</span>
								)}
							</Button>
							<Button
								variant="ghost"
								pill
								size="sm"
								onClick={step}
								disabled={playing || complete || exitCount > 0}
							>
								<IconPlayerSkipForward size={15} aria-hidden />
								<span className={controlLabel}>Step</span>
							</Button>
							<Button
								variant="ghost"
								pill
								size="sm"
								onClick={reset}
								disabled={active === -1}
							>
								<IconRotate size={15} aria-hidden />
								<span className={controlLabel}>Reset</span>
							</Button>
							{showFollow ? (
								<Button
									variant="ghost"
									pill
									size="sm"
									onClick={() => setFollowing(true)}
								>
									<IconFocus2
										size={15}
										className="@min-[22rem]/lifecycle:hidden"
										aria-hidden
									/>
									<span className="@max-[22rem]/lifecycle:sr-only">
										Follow
										<span className="@max-[25rem]/lifecycle:sr-only">
											{' '}
											request
										</span>
									</span>
								</Button>
							) : null}
							<IconButton
								ref={expandButton}
								className="rounded-full px-0!"
								label={
									expanded
										? 'Exit full screen'
										: 'Expand playground'
								}
								onClick={toggleExpanded}
							>
								<ExpandIcon size={16} aria-hidden />
							</IconButton>
						</div>
					</div>
					{/* Each side needs a 1.25rem gap plus four 2rem rows for the stage, two hooks and a built-in. */}
					<ol
						ref={railRoot}
						className="m-0 grid w-max list-none auto-cols-[7rem] grid-rows-[repeat(2,minmax(9.25rem,auto))] px-2 py-5"
						role="list"
						aria-label="Request lifecycle stages"
					>
						<RequestScrubber
							trace={trace}
							cursor={cursor}
							onPause={stop}
							onPreview={setPreview}
							onSeek={seek}
						/>
						{branches.map(({ stage, events, played }, index) => {
							const above = index % 2 === 0
							const row = inspected.index - stage.index
							const highlighted =
								row >= 0 &&
								row <= events.length &&
								isRevealed(inspected, active)
							return (
								<li
									key={stage.id}
									data-stage={stage.stage}
									data-branch={above ? 'up' : 'down'}
									style={{
										gridColumn: `${index + 1} / span 2`
									}}
									className={cn(
										'relative flex pr-5',
										above
											? 'row-start-1 flex-col-reverse self-end pb-5'
											: 'row-start-2 flex-col self-start pt-5'
									)}
								>
									<span
										aria-hidden
										className={cn(
											'absolute left-4 z-10 size-1.5 -translate-x-1/2 rounded-full bg-control-border transition-colors duration-(--dur-base)',
											above
												? 'bottom-0 translate-y-1/2'
												: 'top-0 -translate-y-1/2',
											played && 'bg-primary'
										)}
									/>
									{highlighted && (
										<motion.span
											aria-hidden
											initial={false}
											className={cn(
												'pointer-events-none absolute left-7 right-6 h-8 rounded-xl bg-primary-soft dark:border dark:border-primary-line',
												above ? 'bottom-5' : 'top-5'
											)}
											animate={{
												y: `${row * (above ? -100 : 100)}%`
											}}
											transition={{
												duration: reducedMotion
													? 0
													: 0.22,
												ease: [0.22, 0.61, 0.36, 1]
											}}
										/>
									)}
									{events.length > 0 && (
										<span
											aria-hidden
											className={cn(
												'pointer-events-none absolute left-4 -translate-x-1/2 border-l-2 border-control-border',
												above ? 'bottom-9 top-4' : 'top-9 bottom-4',
												stage.inactive && 'border-dashed'
											)}
										/>
									)}
									<BranchRail
										stage={stage}
										events={events}
										above={above}
										cursor={active}
										onSeek={seek}
									/>
									{renderEvent(stage, above)}
									{events.length > 0 && (
										<ol
											className={cn(
												'relative m-0 flex list-none p-0',
												above ? 'flex-col-reverse' : 'flex-col'
											)}
											role="list"
											aria-label={`${stage.label} events`}
										>
											{events.map((entry) => (
												<li
													key={entry.id}
													data-hook-id={
														entry.kind === 'hook' &&
														entry.visit === 1
															? entry.hookId
															: undefined
													}
													inert={
														exitingHooks.current.has(
															entry.hookId ?? ''
														) || undefined
													}
												>
													{renderEvent(entry, above)}
												</li>
											))}
										</ol>
									)}
								</li>
							)
						})}
					</ol>
					<div
						data-lg-ignore=""
						className="sticky left-0 grid w-full gap-3 px-2.5 pb-2.5 @min-[44rem]/lifecycle:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]"
					>
						<section data-request-card="" className={requestCard}>
							<div className="mb-3 flex flex-wrap items-baseline gap-x-2">
								<strong>
									{inspected.kind === 'stage'
										? ''
										: `${stages.find((item) => item.id === inspected.stage)!.label} · `}
									{inspected.label}
								</strong>
								<code>{log}</code>
							</div>
							<dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3 text-xs [&_dd]:m-0 [&_dd]:mt-0.5 [&_dt]:text-ink-soft">
								<div>
									<dt>body</dt>
									<dd>
										<code>
											<StoryText instant>{values.body}</StoryText>
										</code>
									</dd>
								</div>
								<div>
									<dt>Request validation</dt>
									<dd>
										<StoryText instant>{values.validation}</StoryText>
									</dd>
								</div>
								<div>
									<dt>responseValue</dt>
									<dd>
										<code>
											<StoryText instant>{values.responseValue}</StoryText>
										</code>
									</dd>
								</div>
								<div>
									<dt>set.headers</dt>
									<dd>
										<code>
											<StoryText instant>{values.headers}</StoryText>
										</code>
									</dd>
								</div>
								{values.error ? (
									<div>
										<dt>error</dt>
										<dd>
											<code>
												<StoryText instant highlightOnMount>{values.error}</StoryText>
											</code>
										</dd>
									</div>
								) : null}
							</dl>
						</section>
						<div data-request-card="" className={requestCard}>
							<span className="block text-xs text-ink-soft">
								Client response
							</span>
							<div
								className={
									response
										? 'my-1.5 text-sm font-bold'
										: 'mt-1.5 text-[0.8125rem] text-ink-soft'
								}
							>
								<StoryText instant>
									{response
										? `${response.status} ${statusText[response.status]}`
										: 'No response yet.'}
								</StoryText>
							</div>
							{response && (
								<pre className="m-0">
									<StoryText instant highlightOnMount>
										{response.headers['content-type'] ===
										'application/problem+json'
											? JSON.stringify(
													JSON.parse(response.body),
													null,
													2
												)
											: response.body}
									</StoryText>
								</pre>
							)}
						</div>
					</div>
				</RequestTrack>
			</div>
			<span className="sr-only" role="status" aria-atomic="true">
				{announcement}
			</span>
		</div>
	)
}
