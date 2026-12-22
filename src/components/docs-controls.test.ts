import { expect, test } from 'bun:test'
import { languageItems } from './docs-controls'

test('language changes use the latest page in the persisted sidebar and keep query and fragment', () => {
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'location')
	const url = new URL('https://example.org/ja/at-glance/?mode=code#example')
	Object.defineProperty(globalThis, 'location', { configurable: true, value: url })
	try {
		const items = languageItems('ja')
		expect(items.find((item) => item.current)?.label).toBe('日本語')

		url.pathname = '/ja/quick-start/'
		items.find((item) => item.label === 'Español')!.onSelect()
		expect(url.href).toBe('https://example.org/es/quick-start/?mode=code#example')

		languageItems('es').find((item) => item.label === 'English')!.onSelect()
		expect(url.href).toBe('https://example.org/quick-start/?mode=code#example')
	} finally {
		if (previous) Object.defineProperty(globalThis, 'location', previous)
		else Reflect.deleteProperty(globalThis, 'location')
	}
})
