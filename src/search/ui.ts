import type { SearchResult } from './types'

const makeQs =
	(root: HTMLElement) =>
	<T extends Element = HTMLElement>(selector: string) =>
		root.querySelector<T>(selector)

export function initSearch(shell: HTMLElement, signal?: AbortSignal) {
	const qs = makeQs(shell)

	const dialog = qs<HTMLDialogElement>('.docs-search')!
	const input = qs<HTMLInputElement>('[data-docs-search-input]')!
	const status = qs<HTMLElement>('.docs-search-status')!
	const results = qs<HTMLElement>('.docs-search-results')!
	const filters = qs<HTMLElement>('[data-search-products]')!

	type Search = Awaited<ReturnType<typeof import('./client').loadSearch>>

	let search: Search | undefined
	let pending: Promise<void> | undefined
	let product = filters.dataset.currentProduct ?? ''
	let active = -1
	let hovered = -1
	let composing = false
	let unmountTabs: (() => void) | undefined
	const entrances = new Map<HTMLElement, Animation>()
	const moves = new Map<HTMLElement, Animation>()
	let departures: { ghost: HTMLElement; animations: Animation[] } | undefined

	const track = (
		animations: Map<HTMLElement, Animation>,
		element: HTMLElement,
		animation: Animation
	) => {
		animations.set(element, animation)
		const done = () => {
			if (animations.get(element) === animation)
				animations.delete(element)
		}
		void animation.finished.then(done, done)
	}

	const clearMoves = () => {
		for (const animation of moves.values()) animation.cancel()
		moves.clear()
	}

	const clearDepartures = () => {
		if (!departures) return
		departures.ghost.remove()
		for (const animation of departures.animations) animation.cancel()
		departures = undefined
	}

	const clearTransition = () => {
		clearDepartures()
		clearMoves()
		for (const animation of entrances.values()) animation.cancel()
		entrances.clear()
	}

	const clearActive = () => {
		results.removeAttribute('data-active-marker')
		results.removeAttribute('data-animate-marker')
		input.removeAttribute('aria-activedescendant')

		if (active < 0 && hovered < 0) return
		const links = results.querySelectorAll('a')
		links[active]?.setAttribute('aria-selected', 'false')
		links[hovered]?.removeAttribute('data-hovered')
		active = hovered = -1
	}

	const offset = (element: HTMLElement) => {
		let top = element.offsetTop
		for (
			let parent = element.offsetParent as HTMLElement | null;
			parent && parent !== results;
			parent = parent.offsetParent as HTMLElement | null
		)
			top += parent.offsetTop
		return top
	}

	const placeMarker = (animate = false) => {
		const link =
			results.querySelectorAll<HTMLAnchorElement>('a')[
				hovered >= 0 ? hovered : active
			]

		if (!link) {
			results.removeAttribute('data-active-marker')
			results.removeAttribute('data-animate-marker')
			return
		}

		const top = offset(link)

		results.toggleAttribute(
			'data-animate-marker',
			animate && results.hasAttribute('data-active-marker')
		)
		results.style.setProperty('--search-marker-y', `${top}px`)
		results.style.setProperty(
			'--search-marker-height',
			`${link.offsetHeight}px`
		)
		results.setAttribute('data-active-marker', '')
	}

	const observer = new ResizeObserver(() => {
		placeMarker()
		if (dialog.open)
			results
				.querySelectorAll<HTMLAnchorElement>('a')
				[active]?.scrollIntoView({ block: 'nearest' })
	})

	observer.observe(results)
	signal?.addEventListener(
		'abort',
		() => {
			observer.disconnect()
			unmountTabs?.()
			clearTransition()
		},
		{ once: true }
	)

	const syncExpanded = () =>
		input.setAttribute(
			'aria-expanded',
			String(dialog.open && results.childElementCount > 0)
		)

	function createRow(ask: boolean) {
		const row = document.createElement('li')
		const link = document.createElement('a')
		const title = document.createElement('strong')
		const description = document.createElement('span')
		row.setAttribute('role', 'presentation')
		link.setAttribute('role', 'option')
		link.setAttribute('aria-selected', 'false')
		link.tabIndex = -1
		if (ask) {
			link.id = 'docs-search-ask'
			link.className = 'docs-search-ask'
			description.setAttribute('aria-hidden', 'true')
			description.textContent = '✦'
			link.append(description, title)
		} else link.append(title, description)
		row.append(link)
		return { row, link, title, description }
	}

	function createGroup() {
		const container = document.createElement('li')
		const heading = document.createElement('div')
		const title = document.createElement('strong')
		const context = document.createElement('span')
		const list = document.createElement('ul')
		container.className = 'docs-search-group'
		container.setAttribute('role', 'group')
		heading.className = 'docs-search-group-heading'
		heading.append(title, context)
		list.setAttribute('role', 'presentation')
		container.append(heading, list)
		return { container, heading, title, context, list }
	}

	const place = (parent: HTMLElement, child: HTMLElement, index: number) => {
		const current = parent.children[index]
		if (current !== child) parent.insertBefore(child, current ?? null)
	}

	const setText = (element: Element, text: string) => {
		if (element.textContent !== text) element.textContent = text
	}

	// A null key is reserved for Ask, independent of the result IDs and ranking.
	const rows = new Map<string | null, ReturnType<typeof createRow>>()
	const groups = new Map<string, ReturnType<typeof createGroup>>()
	let previous:
		| { query: string; product: string; ask: boolean; search?: Search }
		| undefined

	const render = () => {
		const query = input.value.trim()
		const ask = !!query && shell.hasAttribute('data-assistant-ready')
		if (
			previous?.query === query &&
			previous.product === product &&
			previous.ask === ask &&
			previous.search === search
		)
			return

		const found =
			query && search ? search.search(query, product || undefined) : []
		const matches = new Map<string, SearchResult[]>()
		const keys = new Set<string | null>()
		if (ask) keys.add(null)
		for (const match of found.slice(0, 20)) {
			keys.add(match.id)
			const href = match.href.split('#')[0]
			const group = matches.get(href)
			if (group) group.push(match)
			else matches.set(href, [match])
		}

		const overlap =
			previous?.product === product &&
			found.some(({ id }) => rows.has(id))
		previous = { query, product, ask, search }
		const scrollTop = results.scrollTop
		// Option IDs reflect the last rendered order, even after groups were moved.
		const changed =
			keys.size !== rows.size ||
			ask !== rows.has(null) ||
			[...matches.values()]
				.flat()
				.some(
					({ id }, index) =>
						rows.get(id)?.link.id !== `docs-search-option-${index}`
				)
		const animate = dialog.open && typeof results.animate === 'function'
		const reduced =
			animate && matchMedia('(prefers-reduced-motion: reduce)').matches
		const style = changed && animate ? getComputedStyle(results) : undefined
		const options = style && {
			duration: Number.parseFloat(style.getPropertyValue('--dur-fast')),
			easing: style.getPropertyValue('--ease-out').trim()
		}
		const moveOptions = style && {
			duration: Number.parseFloat(style.getPropertyValue('--dur-slow')),
			easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
		}
		const faded = {
			opacity: 0,
			...(reduced ? {} : { transform: 'translateY(6px)' })
		}
		const visible = {
			opacity: 1,
			...(reduced ? {} : { transform: 'none' })
		}

		// Measure in list coordinates so scroll clamping alone never moves a row.
		const before = new Map<HTMLElement, { top: number; shift: number }>()
		if (options && overlap && !reduced) {
			const measure = (element: HTMLElement) => {
				const translate = moves.has(element)
					? getComputedStyle(element).translate
					: ''
				const shift = parseFloat(translate.split(' ')[1]) || 0
				before.set(element, { top: offset(element), shift })
			}
			for (const [key, { row }] of rows) if (keys.has(key)) measure(row)
			for (const { heading } of groups.values()) measure(heading)
		}

		// Read old positions before changing the list or cancelling an interrupted entrance.
		const leaving = [...rows]
			.filter(([key]) => !keys.has(key))
			.map(([key, { row, link }]) => {
				const current =
					options && (entrances.has(row) || moves.has(row))
						? getComputedStyle(row)
						: null
				const from: Keyframe = { opacity: current?.opacity ?? 1 }
				if (!reduced) from.transform = current?.transform ?? 'none'
				if (!reduced && current && moves.has(row))
					from.translate = current.translate
				return {
					key,
					row,
					link,
					from,
					top: options ? offset(row) - scrollTop : 0,
					grouped: row.parentElement !== results
				}
			})
		const width = options && leaving.length ? results.clientWidth : 0
		if (!animate || reduced || !overlap) clearMoves()
		clearDepartures()
		clearActive()

		if (options && leaving.length) {
			const ghost = document.createElement('ul')
			ghost.className = results.className
			ghost.classList.remove('docs-search-results')
			ghost.inert = true
			ghost.setAttribute('aria-hidden', 'true')
			ghost.setAttribute('data-search-results-outgoing', '')
			Object.assign(ghost.style, {
				position: 'absolute',
				inset: '0',
				width: `${width}px`,
				pointerEvents: 'none',
				overflow: 'hidden'
			})
			results.before(ghost)
			departures = { ghost, animations: [] }
		}
		for (const { key, row, link, top, grouped, from } of leaving) {
			rows.delete(key)
			moves.get(row)?.cancel()
			entrances.get(row)?.cancel()
			entrances.delete(row)
			if (!departures) {
				row.remove()
				continue
			}
			row.removeAttribute('role')
			link.removeAttribute('id')
			link.removeAttribute('role')
			link.removeAttribute('aria-selected')
			if (grouped) row.className = 'docs-search-group'
			Object.assign(row.style, {
				position: 'absolute',
				top: `${top}px`,
				width: '100%'
			})
			departures.ghost.append(row)
			departures.animations.push(row.animate([from, faded], options))
		}
		if (departures) {
			const current = departures
			void Promise.allSettled(
				current.animations.map((animation) => animation.finished)
			).then(() => {
				if (departures !== current) return
				current.ghost.remove()
				departures = undefined
			})
		}

		for (const [href, group] of groups) {
			if (matches.get(href)?.some(({ kind }) => kind === 'heading'))
				continue
			before.delete(group.heading)
			moves.get(group.heading)?.cancel()
			group.container.remove()
			groups.delete(href)
		}

		const placeRow = (
			key: string | null,
			parent: HTMLElement,
			index: number
		) => {
			const existing = rows.get(key)
			const item = existing ?? createRow(key === null)
			place(parent, item.row, index)
			if (!existing) {
				rows.set(key, item)
				if (options) {
					const animation = item.row.animate(
						[faded, visible],
						options
					)
					track(entrances, item.row, animation)
				}
			}
			return item
		}

		let position = 0
		let optionIndex = 0
		if (ask) {
			const { title } = placeRow(null, results, position++)
			setText(title, `Ask Elysia about “${query}”`)
		}
		for (const [href, pages] of matches) {
			const first = pages[0]
			const label =
				search!.products.find(({ id }) => id === first.product)
					?.label ?? first.product
			const context = [label, first.section].filter(Boolean).join(' / ')
			let parent = results
			if (pages.some(({ kind }) => kind === 'heading')) {
				const group = groups.get(href) ?? createGroup()
				groups.set(href, group)
				const id = `docs-search-group-${optionIndex}`
				if (group.heading.id !== id) {
					group.heading.id = id
					group.container.setAttribute('aria-labelledby', id)
				}
				setText(
					group.title,
					first.kind === 'heading' ? first.pageTitle : first.title
				)
				setText(group.context, context)
				place(results, group.container, position++)
				parent = group.list
			}
			for (const [index, page] of pages.entries()) {
				const grouped = parent !== results
				const { link, title, description } = placeRow(
					page.id,
					parent,
					grouped ? index : position++
				)
				const id = `docs-search-option-${optionIndex++}`
				if (link.id !== id) link.id = id
				if (link.getAttribute('href') !== page.href)
					link.href = page.href
				setText(
					title,
					grouped && page.kind === 'page'
						? 'Page overview'
						: page.title
				)
				setText(description, page.description)
				const detail = link.children[2]
				if (grouped) detail?.remove()
				else if (detail) setText(detail, context)
				else {
					const span = document.createElement('span')
					span.textContent = context
					link.append(span)
				}
			}
		}

		if (!query) setText(status, 'Type to search the documentation.')
		else if (!search) setText(status, 'Loading search…')
		else
			setText(
				status,
				found.length
					? `${found.length} ${found.length === 1 ? 'result' : 'results'}${found.length === 20 ? ' · Showing up to 20' : ''}`
					: 'No results. Try another search or product.'
			)

		if (scrollTop) results.scrollTop = overlap ? scrollTop : 0
		syncExpanded()

		// Read all destinations before starting transforms. Entrances own transform,
		// so the independent translate property can move a row while it fades in.
		const deltas = new Map<HTMLElement, number>()
		for (const [element, { top, shift }] of before) {
			const delta = top - offset(element)
			if (delta) deltas.set(element, delta + shift)
		}
		for (const [element, delta] of deltas) {
			moves.get(element)?.cancel()
			if (!delta) continue
			const animation = element.animate(
				[{ translate: `0 ${delta}px` }, { translate: '0 0' }],
				moveOptions
			)
			track(moves, element, animation)
		}
	}

	const preload = () => {
		syncExpanded()
		if (search || pending) {
			if (dialog.open && !composing) render()
			return
		}
		if (dialog.open && input.value.trim())
			setText(status, 'Loading search…')

		pending = import('./client')
			.then(({ loadSearch }) => loadSearch())
			.then(async (loaded) => {
				if (signal?.aborted) return

				const { mountProductTabs } = await import('./product-tabs')
				if (signal?.aborted) return

				if (!loaded.products.some(({ id }) => id === product))
					product = ''

				unmountTabs = mountProductTabs(
					filters,
					loaded.products,
					product,
					(value) => {
						product = value
						update()
					}
				)
				search = loaded

				if (!composing) render()
			})
			.catch(() => {
				if (dialog.open)
					status.textContent =
						'Search is unavailable. Type to try again.'
			})
			.finally(() => {
				pending = undefined
			})
	}

	const update = () => {
		if (composing) return

		render()
		if (!search && !pending && input.value.trim()) preload()
	}

	input.addEventListener('input', update)
	input.addEventListener('compositionstart', () => {
		composing = true
	})
	input.addEventListener('compositionend', () => {
		composing = false
		update()
	})

	const setHovered = (index: number) => {
		if (hovered === index) return
		hovered = index
		for (const [index, link] of [
			...results.querySelectorAll('a')
		].entries())
			link.toggleAttribute('data-hovered', index === hovered)
		placeMarker(true)
	}

	const hoverResult = (event: PointerEvent) => {
		if (event.pointerType === 'touch') return
		const link = (event.target as Element).closest<HTMLAnchorElement>(
			'[role="option"]'
		)
		setHovered(link ? [...results.querySelectorAll('a')].indexOf(link) : -1)
	}

	results.addEventListener('pointerover', hoverResult)
	results.addEventListener('pointermove', hoverResult)
	results.addEventListener('pointerleave', () => setHovered(-1))
	results.addEventListener('mousedown', (event) => {
		if (
			event.button === 0 &&
			(event.target as Element).closest('[role="option"]')
		)
			event.preventDefault()
	})
	results.addEventListener('click', (event) => {
		if (
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return

		const option = (event.target as Element).closest('a[role="option"]')
		if (!option) return

		// close is queued: ask once search has handed focus back, so the panel takes it last
		if (option.id === 'docs-search-ask') {
			const query = input.value
			dialog.addEventListener(
				'close',
				() =>
					document.dispatchEvent(
						new CustomEvent('docs:ask', {
							detail: {
								query,
								opener: [
									...shell.querySelectorAll<HTMLElement>(
										'[data-docs-search]'
									)
								].find(
									(button) => button.getClientRects().length
								)
							}
						})
					),
				{ once: true }
			)
		}

		dialog.close()
	})

	dialog.addEventListener('close', () => {
		clearTransition()
		clearActive()
		syncExpanded()
	})

	dialog.addEventListener('keydown', (event) => {
		if (
			document.activeElement !== input ||
			event.defaultPrevented ||
			event.isComposing ||
			composing ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey
		)
			return

		const links = [...results.querySelectorAll<HTMLAnchorElement>('a')]
		if (!links.length) return

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault()
			clearMoves()
			hovered = -1
			active =
				active < 0
					? event.key === 'ArrowDown'
						? 0
						: links.length - 1
					: (active +
							(event.key === 'ArrowDown' ? 1 : -1) +
							links.length) %
						links.length
			for (const [index, link] of links.entries()) {
				link.setAttribute('aria-selected', String(index === active))
				link.removeAttribute('data-hovered')
			}

			input.setAttribute('aria-activedescendant', links[active].id)
			placeMarker(true)
			links[active].scrollIntoView({ block: 'nearest' })
		} else if (event.key === 'Enter') {
			event.preventDefault()
			// Enter alone still opens the top result, asking takes a deliberate pick
			const top = links[0].id === 'docs-search-ask' && links.length > 1
			links[active < 0 ? Number(top) : active].click()
		}
	})

	return preload
}
