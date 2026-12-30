import type { ISelection } from 'monaco-editor'
import { editCommand, type InitialEdit } from './initial-edit'

export const edits = new WeakMap<HTMLButtonElement, InitialEdit & { paneFile?: string }>()
const loadDialog = () => import('./code-dialog')
let preload: Promise<typeof import('./code-dialog') | undefined> | undefined

export function preloadPlayground() {
	preload ??= loadDialog().catch(() => {
		preload = undefined
		return undefined
	})
	// Warm the module cache only. Editor prepares Monaco after the opening transition.
	void import('../tutorial/playground-monaco').catch(() => {})
}

export async function loadPlaygroundDialog() {
	return await preload ?? loadDialog()
}

function codeSelection(pre: HTMLElement): ISelection {
	const tokens = pre.querySelector('[data-code-tokens]')
	const lines = pre.querySelectorAll('.ec-line > .code, [data-code-line]')
	function position(node: Node | null, offset: number) {
		if (!node || !pre.contains(node)) return { line: 1, column: 1 }
		const range = document.createRange()
		if (tokens) {
			range.selectNodeContents(tokens)
			const side = range.comparePoint(node, offset)
			if (side < 0) return { line: 1, column: 1 }
			if (!side) range.setEnd(node, offset)
			const prefix = range.cloneContents()
			for (const br of prefix.querySelectorAll('br')) br.replaceWith('\n')
			const rows = prefix.textContent!.split('\n')
			return { line: rows.length, column: rows.at(-1)!.length + 1 }
		}
		for (const [index, line] of lines.entries()) {
			range.selectNodeContents(line)
			const side = range.comparePoint(node, offset)
			if (side > 0 && index + 1 < lines.length) continue
			if (!side) range.setEnd(node, offset)
			// Expressive Code renders a newline as the placeholder for a blank row.
			const length = side < 0 || line.textContent === '\n' ? 0 : range.toString().length
			return { line: index + 1, column: length + 1 }
		}
		return { line: 1, column: 1 }
	}
	const selection = window.getSelection()
	const anchor = position(selection?.anchorNode ?? null, selection?.anchorOffset ?? 0)
	const focus = position(selection?.focusNode ?? null, selection?.focusOffset ?? 0)
	return {
		selectionStartLineNumber: anchor.line, selectionStartColumn: anchor.column,
		positionLineNumber: focus.line, positionColumn: focus.column
	}
}

export function editInPlayground(pre: HTMLElement, play: HTMLButtonElement) {
	const edit = (event: Event) => {
		event.preventDefault()
		let command: InitialEdit['command']
		if (event instanceof InputEvent && !event.isComposing)
			command = editCommand(event.inputType, event.data ?? event.dataTransfer?.getData('text/plain'))
		else if (event instanceof ClipboardEvent)
			command = editCommand('insertFromPaste', event.clipboardData?.getData('text/plain'))
		else if (event instanceof DragEvent)
			command = editCommand('insertFromDrop', event.dataTransfer?.getData('text/plain'))
		edits.set(play, { selection: codeSelection(pre), command, paneFile: pre.dataset.paneFile })
		// End IME composition before its non-cancelable input can change the example.
		pre.blur()
		play.click()
		edits.delete(play)
	}
	pre.contentEditable = 'true'
	pre.spellcheck = false
	pre.addEventListener('focus', preloadPlayground)
	// Native cut copies the selection before dispatching deleteByCut.
	const events = ['beforeinput', 'paste', 'drop', 'compositionstart']
	for (const type of events) pre.addEventListener(type, edit)
	return () => {
		pre.removeEventListener('focus', preloadPlayground)
		for (const type of events) pre.removeEventListener(type, edit)
		pre.removeAttribute('contenteditable')
		pre.removeAttribute('spellcheck')
	}
}
