import { createRef, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Dialog } from '@base-ui/react/dialog'
import { IconX } from '@tabler/icons-react'
import { Group, Panel, Separator, type Layout, type LayoutChangedMeta } from 'react-resizable-panels'
import monacoCss from '../../../node_modules/monaco-editor/min/vs/editor/editor.main.css?url'
import type { BufferedEdit } from './initial-edit'
import { mapDraftEdit } from './map-draft-edit'
import Editor, { type EditorHandle } from '../tutorial/editor'
import { openFile } from '../tutorial/file-operations'
import EditorLayout from '../tutorial/editor-layout'
import { ResetButton } from '../tutorial/reset-button'
import Result, {
	RequestFields,
	type Input,
	type Response,
	type ResultState,
	type ResultTab
} from '../tutorial/result'
import { buildUserRequest, type TutorialRoute } from '../tutorial/testcases'
import { IconButton } from '../ui/icon-button'
import { exampleFiles, loadDraft, saveDraft, type Draft } from './example-draft'

type Example = { code: string; files?: Draft['files']; method: string; path: string; preset?: Input; preview?: NodeListOf<Element>; edit?: BufferedEdit; editFile?: string; editSource?: string }

function usePaneSize(id: string, fallback: string) {
	const key = `elysia-playground:${id}`
	const defaultSize = useMemo(() => {
		try {
			const size = Number(localStorage.getItem(key))
			if (size > 0 && size < 100) return `${size}%`
		} catch {
			// Storage can be blocked in private browsing.
		}
		return fallback
	}, [key, fallback])

	function onLayoutChanged(layout: Layout, { isUserInteraction }: LayoutChangedMeta) {
		if (!isUserInteraction) return
		try {
			localStorage.setItem(key, String(layout[id]))
		} catch {
			// Resizing still works when storage is unavailable.
		}
	}

	return { id, defaultSize, onLayoutChanged }
}

const divider =
	'relative shrink-0 rounded-full focus-ring before:absolute before:rounded-full before:duration-(--dur-fast) before:ease-out motion-reduce:before:transition-none hover:before:bg-primary focus-visible:before:bg-primary data-[separator=active]:before:bg-primary'
const rowDivider = `${divider} mx-1 h-2 cursor-row-resize before:inset-x-3 before:top-1/2 before:h-px before:-translate-y-1/2 before:transition-[height,background-color] hover:before:h-0.5 focus-visible:before:h-0.5 data-[separator=active]:before:h-0.5`
const columnDivider = `${divider} w-2 cursor-col-resize before:inset-y-3 before:left-1/2 before:w-px before:-translate-x-1/2 before:transition-[width,background-color] hover:before:w-0.5 focus-visible:before:w-0.5 data-[separator=active]:before:w-0.5`

function Playground({ code, files: initialFiles, method, path, preset, preview, edit, editFile = 'index.ts', editSource = code, draftKey, ready }: Example & { draftKey: string; ready: boolean }) {
	const [desktop] = useState(() => matchMedia('(min-width: 48rem)'))
	const [wide, setWide] = useState(desktop.matches)
	const mode = wide ? 'wide' : 'stacked'
	const editor = usePaneSize(`docs-editor-${mode}`, wide ? '65%' : '40%')
	const request = usePaneSize(`docs-request-${mode}`, '35%')
	useEffect(() => {
		const update = () => setWide(desktop.matches)
		desktop.addEventListener('change', update)
		return () => desktop.removeEventListener('change', update)
	}, [desktop])

	const original: Draft = { files: initialFiles ?? exampleFiles(code), input: preset ?? { method, path, body: '', headers: [], cookie: [] } }
	const pendingEdit = useRef(edit)
	const [draft, setDraft] = useState(() => {
		const saved = loadDraft(draftKey, preset) ?? original
		if (!edit) return saved
		const files = openFile(saved.files, editFile)
		if (!Object.hasOwn(files.fs, editFile))
			files.fs = { ...files.fs, [editFile]: original.files.fs[editFile] }
		return { ...saved, files }
	})
	const latest = useRef(draft)
	const editorRef = useRef<EditorHandle>(null)
	const [generation, setGeneration] = useState(0)
	const [storageError, setStorageError] = useState(false)
	const [styles, setStyles] = useState(import.meta.env.PROD ? 'loading' : 'ready')
	const { files, input } = draft
	const activeFile = files.tabs.files[files.tabs.active]

	// Monaco can flush its last keystrokes during unmount, after React stops committing effects.
	function update(next: Draft | undefined) {
		latest.current = next ?? original
		setDraft(latest.current)
		setStorageError(!saveDraft(draftKey, next, preset))
	}
	const onInputChange = (patch: Partial<Input>) =>
		update({ ...latest.current, input: { ...latest.current.input, ...patch } })
	const [requestTab, setRequestTab] = useState('body')
	const [tab, setTab] = useState<ResultTab>('preview')
	const [routes, setRoutes] = useState<TutorialRoute[]>([])
	const [response, setResponse] = useState<Response>({
		body: null, status: null, headers: {}
	})
	const [result, setResult] = useState<ResultState>({
		console: [], error: null, isHTML: false
	})
	const [running, setRunning] = useState(true)
	const firstRun = useRef(true)

	function stopBuffering() {
		pendingEdit.current?.dispose()
		pendingEdit.current = undefined
	}

	function reset() {
		stopBuffering()
		editorRef.current?.flush()
		update(undefined)
		setGeneration((value) => value + 1)
		setRequestTab('body')
		setTab('preview')
	}

	useEffect(() => {
		if (!ready) return
		const controller = new AbortController()
		const { signal } = controller
		const timer = setTimeout(async () => {
			firstRun.current = false
			setRunning(true)
			const logs: ResultState['console'] = []
			try {
				const { execute } = await import('../tutorial/runner')
				if (signal.aborted) return
				const { url, init } = buildUserRequest(input)
				const [body, meta] = await execute(files.fs, url, { ...init, signal }, (values) => {
					for (const value of values)
						logs.push({
							data: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
							time: Date.now()
						})
				})
				if (signal.aborted) return
				setResponse({ body, status: meta.status, headers: meta.headers })
				setRoutes(meta.routes ?? [])
				setResult({ console: logs, error: null, isHTML: /<[^>]+>/.test(body) })
			} catch (cause) {
				if (signal.aborted) return
				const failure = cause as { syntax?: Error; message?: string } | null
				const error = failure?.syntax?.message ?? failure?.message ?? String(cause)
				setResponse({ body: null, status: null, headers: {} })
				setRoutes([])
				setResult({ console: logs, error, isHTML: false })
				setTab('preview')
			}
			setRunning(false)
		}, firstRun.current ? 0 : 200)
		return () => {
			clearTimeout(timer)
			controller.abort()
		}
	}, [ready, files.fs, input])

	return (
		<>
			<Dialog.Title className="sr-only">Playground</Dialog.Title>
			{import.meta.env.PROD && (
				<link rel="stylesheet" href={monacoCss} onLoad={() => setStyles('ready')} onError={() => { stopBuffering(); setStyles('error') }} />
			)}
			{styles === 'error' && (
				<p role="alert" className="m-0 pl-2 text-xs text-danger-deep">
					Couldn’t load editor styles. Reopen the playground to try again.
				</p>
			)}
			{storageError && (
				<p role="alert" className="m-0 pl-2 text-xs text-danger-deep">
					Couldn’t save changes in this browser.
				</p>
			)}
			<Group orientation={wide ? 'horizontal' : 'vertical'} onLayoutChanged={editor.onLayoutChanged} className="min-h-0 flex-1">
				<Panel
					id={editor.id}
					defaultSize={editor.defaultSize}
					minSize={wide ? '18rem' : '20%'}
					className="overflow-hidden rounded-2xl rounded-tl-xl dark:[--color-primary-soft:var(--color-surface-raised)] dark:[--color-primary-deep:var(--color-primary-ink)] dark:[--color-primary-line:var(--color-border-strong)] [&>div>header]:pt-0 [&>div>header]:pl-0 [&>div>header>button]:focus-inset [--explorer-inset:7px] [&_[role=treeitem]]:ml-0 [&_[role=treeitem]>svg]:size-4"
				>
					<EditorLayout
						key={generation}
						treeStorageKey={`elysia-playground:docs-explorer-${mode}`}
						defaultTreeOpen={wide}
						treeDivider={columnDivider}
						{...files}
						onFilesChange={(change) => {
							editorRef.current?.flush()
							const current = latest.current.files
							const next = change(current)
							if (next.tabs.files[next.tabs.active] !== editFile) stopBuffering()
							if (next !== current) update({ ...latest.current, files: next })
						}}
					>
						{activeFile ? (
							<Editor
								ref={editorRef}
								fs={files.fs}
								activeFile={activeFile}
								standalone
								preview={files.fs[activeFile] === code ? preview : undefined}
								defer={!ready || styles !== 'ready'}
								onLoadError={stopBuffering}
								onReady={(editor) => {
									const pending = pendingEdit.current
									if (!pending?.input.isConnected) return
									const focus = document.activeElement === pending.input
									stopBuffering()
									editor.applyEdit(mapDraftEdit(editSource, files.fs[editFile], pending), pending.commands, focus)
								}}
								onChange={(value, file) => {
									const current = latest.current.files
									if (!Object.hasOwn(current.fs, file) || current.fs[file] === value) return
									update({
										...latest.current,
										files: { ...current, fs: { ...current.fs, [file]: value } }
									})
								}}
							/>
						) : (
							<div className="p-4 text-sm text-ink-soft">Select a file to edit</div>
						)}
					</EditorLayout>
				</Panel>
				<Separator className={wide ? columnDivider : rowDivider} aria-label="Resize code editor and browser" />
				<Panel minSize={wide ? '20rem' : '45%'} className="dark:[&_.border-control-border:not(:focus-within)]:border-border-strong">
					<Group orientation="vertical" onLayoutChanged={request.onLayoutChanged}>
						<Panel id={request.id} defaultSize={request.defaultSize} minSize="6rem">
							<section
								aria-label="Request settings"
								className="spica-surface @container flex h-full flex-col overflow-hidden rounded-2xl border border-border-strong bg-surface @max-[440px]:[&_[role=tab]]:px-1 @max-[440px]:[&_[role=tab]]:text-xs @max-[302px]:[&_[role=tab]]:px-px"
							>
								<RequestFields
									standalone
									input={input}
									onInputChange={onInputChange}
									tab={requestTab}
									onTabChange={setRequestTab}
								>
									<div className="flex shrink-0 items-center gap-1 @max-[440px]:[&>button:first-of-type]:px-1">
										<span role="status" className="text-xs text-ink-soft @max-[390px]:sr-only">
											{running ? 'Running…' : response.status && `HTTP ${response.status}`}
										</span>
										<ResetButton onReset={reset} />
										<Dialog.Close render={<IconButton label="Close playground" size="sm" />}>
											<IconX size={18} stroke={1.5} aria-hidden />
										</Dialog.Close>
									</div>
								</RequestFields>
							</section>
						</Panel>
						<Separator className={rowDivider} aria-label="Resize request settings and response" />
						<Panel minSize="8rem">
							<Result
								hideRequestSettings
								input={input}
								onInputChange={onInputChange}
								routes={routes}
								response={response}
								result={result}
								resultTab={tab}
								onResultTabChange={setTab}
							/>
						</Panel>
					</Group>
				</Panel>
			</Group>
		</>
	)
}

export function openPlayground(example: Example, trigger: HTMLButtonElement, key: string) {
	if (!trigger.isConnected) return
	const host = document.body.appendChild(document.createElement('div'))
	const root = createRoot(host)
	const source = trigger.closest<HTMLElement>('.expressive-code .frame, .interactive-doc__code, [data-playground-source]')
	const popup = createRef<HTMLDivElement>()
	const input = example.edit?.input
	const mountPopup = (element: HTMLDivElement | null) => {
		popup.current = element
		if (element && input?.isConnected) {
			const focused = document.activeElement === input
			element.append(input)
			if (focused) input.focus({ preventScroll: true })
		}
	}

	function dispose() {
		example.edit?.dispose()
		document.removeEventListener('astro:before-swap', dispose)
		root.unmount()
		host.remove()
	}

	function change(open: boolean) {
		if (!open) example.edit?.dispose()
		const from = open ? source : popup.current
		if (!from || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			render(open)
			return
		}

		const direction = open ? 'open' : 'close'
		from.dataset.playgroundTransition = direction
		const transition = document.startViewTransition(() => {
			delete from.dataset.playgroundTransition
			if (!host.isConnected) return
			flushSync(() => render(open, false))
			const to = open ? popup.current : source
			if (to) to.dataset.playgroundTransition = direction
		})
		void transition.finished.then(() => {
			const to = open ? popup.current : source
			if (to?.dataset.playgroundTransition !== direction) return
			delete to.dataset.playgroundTransition
			// Keep Monaco and the worker off the opening animation's critical path.
			if (open && host.isConnected) render(true)
		})
	}

	function render(open: boolean, ready = true) {
		root.render(
			<Dialog.Root open={open} onOpenChange={change} onOpenChangeComplete={(open) => {
				if (!open) queueMicrotask(dispose)
			}}>
				<Dialog.Portal>
					<Dialog.Backdrop className="fixed inset-0 z-48 bg-surface data-closed:invisible" />
					<Dialog.Popup
						ref={mountPopup}
						initialFocus={input ? () => input : undefined}
						finalFocus={() => trigger}
						className="spica-surface spica-code-frame fixed inset-0 z-49 font-sans! text-ink outline-none data-closed:invisible"
					>
						<div className="spica-code-surface flex h-full min-h-0 flex-col gap-2 p-2">
							<Playground {...example} draftKey={key} ready={ready} />
						</div>
					</Dialog.Popup>
				</Dialog.Portal>
			</Dialog.Root>
		)
	}

	document.addEventListener('astro:before-swap', dispose)
	change(true)
}
