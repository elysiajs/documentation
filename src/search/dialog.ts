import type { GlassScene } from '@moerat/liquid-glass'
import { acquirePageGlass, releasePageGlass } from '../lib/page-glass'
import { initSearch } from './ui'

export function initSearchDialog(
	shell: HTMLElement,
	signal?: AbortSignal,
	fallbackFocus?: () => HTMLElement,
	heroGlass?: () => GlassScene | undefined
) {
	const dialog = shell.querySelector<HTMLDialogElement>('.docs-search')!
	const input = shell.querySelector<HTMLInputElement>(
		'[data-docs-search-input]'
	)!
	const preloadSearch = initSearch(shell, signal)
	const surface = shell.querySelector<HTMLElement>('.docs-search-glass')
	const opaque = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)')
	let glass: GlassScene | undefined

	const clearGlass = () => {
		if (!glass) return
		if (surface) glass.surfaceOf(surface)?.remove()
		if (glass !== heroGlass?.()) releasePageGlass(glass)
		glass = undefined
	}
	const syncGlass = () => {
		if (!surface || !dialog.open || opaque.matches) return clearGlass()
		if (glass) return
		const dark = document.documentElement.dataset.theme === 'dark'
		const color = dark ? 'var(--color-surface-2)' : 'var(--color-surface)'
		const hero = heroGlass?.()
		const stage = hero?.root.getBoundingClientRect()
		const shared = stage && stage.top <= 0 && stage.bottom >= dialog.getBoundingClientRect().bottom
		glass = shared && hero ? hero : acquirePageGlass(
			shell.querySelector<HTMLElement>('.main-frame, main') ?? document.body
		)
		glass.addSurface(surface, {
			material: 'regular',
			floating: true,
			specular: true,
			bleed: 0,
			tint: heroGlass
				? `color-mix(in srgb, ${color} 50%, transparent)`
				: null
		})
	}
	opaque.addEventListener('change', syncGlass, { signal })
	document.addEventListener('astro:before-swap', clearGlass, { signal })
	signal?.addEventListener('abort', clearGlass)

	let searchReturn: HTMLElement | null = null
	const openSearch = () => {
		if (dialog.open) return

		document.dispatchEvent(new Event('docs:close-outline'))
		searchReturn = document.activeElement as HTMLElement

		dialog.showModal()
		preloadSearch()
		input.focus()
		syncGlass()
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
		if (dialog.open) return
		// Keep the canvas through the dialog's native exit, including a quick reopen.
		if (glass) {
			const exit = dialog.getAnimations().map((animation) => animation.finished)
			void Promise.allSettled(exit).then(() => {
				if (!dialog.open) clearGlass()
			})
		}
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
