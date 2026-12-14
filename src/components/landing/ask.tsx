import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { IconArrowUp, IconMessageCircle } from '@tabler/icons-react'
import {
	send,
	setDraft,
	setOpen,
	takeOpener,
	useAssistant
} from '../assistant/store'

const Panel = lazy(() => import('../assistant/panel'))

export default function Ask() {
	const { draft, open, busy } = useAssistant()
	const input = useRef<HTMLInputElement>(null)
	const [ready, setReady] = useState(false)
	const [loaded, setLoaded] = useState(false)
	const submit = !busy && draft.trim().length > 0

	useEffect(() => {
		setReady(true)
		if (open) setLoaded(true)
		else takeOpener()?.focus({ preventScroll: true })
	}, [open])

	return (
		<>
			<form
				aria-label="Ask the docs assistant"
				className="field-ring flex items-center gap-2 rounded-full border border-solid border-border-strong bg-base p-1.5 ps-5 shadow-md light:shadow-glow-soft"
				onSubmit={(event) => {
					event.preventDefault()
					setOpen(true, input.current)
					if (submit && send(draft)) setDraft('')
				}}
			>
				<input
					aria-label="Ask the AI docs assistant"
					placeholder="Ask the AI assistant…"
					ref={input}
					value={draft}
					maxLength={4096}
					disabled={!ready || open}
					onChange={(event) => setDraft(event.target.value)}
					className="min-w-0 grow border-0 bg-transparent p-0 font-sans text-[16px] text-ink outline-none placeholder:text-ink-soft"
				/>
				<button
					type="submit"
					aria-label={submit ? 'Send question' : 'Open assistant'}
					disabled={!ready || open}
					className="focus-ring grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-primary text-on-primary shadow-primary hover:bg-primary-cta-deep disabled:cursor-default"
				>
					{submit ? (
						<IconArrowUp size={21} stroke={2} aria-hidden="true" />
					) : (
						<IconMessageCircle
							size={22}
							stroke={1.75}
							aria-hidden="true"
						/>
					)}
				</button>
			</form>
			{loaded && (
				<Suspense
					fallback={<p role="status">Opening the assistant…</p>}
				>
					<Panel />
				</Suspense>
			)}
		</>
	)
}
