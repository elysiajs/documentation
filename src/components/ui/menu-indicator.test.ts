import { expect, test } from 'bun:test'
import { fromHtml } from 'hast-util-from-html'
import { select } from 'hast-util-select'
import { measureMenuIndicator } from './menu-indicator'

test('one menu marker follows enabled highlight before selection using unscaled scroll-content offsets', () => {
	let highlighted: HTMLElement | null = null
	let selected: HTMLElement | null = null
	const container = {
		scrollTop: 100,
		querySelector: (selector: string) => {
			expect(selector).toContain(':not([data-disabled])')
			return selector.includes('data-highlighted')
				? highlighted
				: selected
		}
	} as unknown as HTMLElement
	selected = {
		offsetTop: 6,
		offsetHeight: 36,
		offsetParent: container
	} as unknown as HTMLElement
	expect(measureMenuIndicator(container)).toEqual({ top: 12, height: 24 })
	const group = { offsetTop: 42, offsetParent: container } as unknown as HTMLElement
	highlighted = {
		offsetTop: 36,
		offsetHeight: 48,
		offsetParent: group
	} as unknown as HTMLElement
	expect(measureMenuIndicator(container)).toEqual({ top: 84, height: 36 })
	container.scrollTop = 200
	expect(measureMenuIndicator(container)).toEqual({ top: 84, height: 36 })
	highlighted = null
	expect(measureMenuIndicator(container)).toEqual({ top: 12, height: 24 })
	selected = null
	expect(measureMenuIndicator(container)).toBeNull()
})

test('a glass menu follows its active row or submenu trigger before its enabled selection or current page', () => {
	function measure(rows: string) {
		const menu = fromHtml(`<main>${rows}</main>`, { fragment: true }).children[0]
		const container = {
			querySelector(selector: string) {
				const row = select(selector, menu)
				return row && { offsetTop: Number(row.properties.dataTop), offsetHeight: 36 }
			}
		} as unknown as HTMLElement
		return measureMenuIndicator(container)?.top
	}

	const selected = '<div aria-selected="true" data-top="6"></div>'
	expect(measure(selected + '<div data-lg-menu-active data-top="42"></div>')).toBe(48)
	expect(measure(selected + `<div data-lg-menu-submenu>
		<div data-lg-menu-active data-top="78"></div>
	</div>`)).toBe(84)
	expect(measure(selected + `
		<div data-lg-menu-active aria-disabled="true"></div>
		<div data-lg-menu-submenu><div><div data-lg-menu-active></div></div></div>
	`)).toBe(12)
	expect(measure('<div aria-selected="true" aria-disabled="true"></div>')).toBeUndefined()

	const current = '<a data-lg-menu-current data-top="42"></a>'
	expect(measure(current)).toBe(48)
	expect(measure(current + '<a data-lg-menu-active data-top="6"></a>')).toBe(12)
	expect(measure('<a data-lg-menu-current aria-disabled="true"></a>')).toBeUndefined()
	expect(measure(`<div data-lg-menu-submenu>${current}</div>`)).toBeUndefined()
})
