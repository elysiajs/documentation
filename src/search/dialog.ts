import { initSearch } from './ui'

export function initSearchDialog(
	shell: HTMLElement,
	signal?: AbortSignal,
	fallbackFocus?: () => HTMLElement
) {
	const dialog = shell.querySelector<HTMLDialogElement>('.docs-search')!
	const input = shell.querySelector<HTMLInputElement>(
		'[data-docs-search-input]'
	)!
	const preloadSearch = initSearch(shell, signal)

	let searchReturn: HTMLElement | null = null
	const openSearch = () => {
		if (dialog.open) return

		document.dispatchEvent(new Event('docs:close-outline'))
		searchReturn = document.activeElement as HTMLElement

		dialog.showModal()
		preloadSearch()
		input.focus()
	}

	document.addEventListener(
		'keydown',
		(event) => {
			if (
				!event.isComposing &&
				!event.defaultPrevented &&
				(event.metaKey || event.ctrlKey) &&
				event.key.toLowerCase() === 'k'
			) {
				event.preventDefault()
				openSearch()
			}
		},
		{ signal }
	)

	for (const button of shell.querySelectorAll<HTMLButtonElement>(
		'[data-docs-search]'
	)) {
		button.hidden = false
		button.addEventListener('click', openSearch)
		button.addEventListener('pointerenter', preloadSearch, {
			passive: true
		})
		button.addEventListener('focus', preloadSearch)
	}

	shell
		.querySelector('[data-search-close]')!
		.addEventListener('click', () => dialog.close())

	dialog.addEventListener('close', () => {
		if (
			searchReturn &&
			searchReturn.getClientRects().length &&
			!searchReturn.closest('[inert]')
		)
			searchReturn.focus()
		else fallbackFocus?.().focus()
	})

	dialog.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && !event.isComposing) {
			event.preventDefault()
			event.stopPropagation()
			dialog.close()
		}
	})

	dialog.addEventListener('click', (event) => {
		if (Reflect.has(dialog, 'closedBy') || event.target !== dialog)
			return

		const box = dialog.getBoundingClientRect()
		if (
			event.clientX < box.left ||
			event.clientX > box.right ||
			event.clientY < box.top ||
			event.clientY > box.bottom
		)
			dialog.close()
	})

	return dialog
}
