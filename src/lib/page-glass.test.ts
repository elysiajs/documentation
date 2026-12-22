import { expect, test } from 'bun:test'

test('closing search keeps mobile navigation alive without sharing a capture across page swaps', async () => {
	const source = await Bun.file(new URL('./page-glass.ts', import.meta.url)).text()
	const script = source.replace(/^import .*$/gm, '').replaceAll('export function', 'function')
	const dataset = { theme: 'light' }
	const destroyed: object[] = []
	const { acquirePageGlass, releasePageGlass } = new Function(
		'document',
		'createGlassScene',
		new Bun.Transpiler({ loader: 'ts' }).transformSync(script) +
			'\nreturn { acquirePageGlass, releasePageGlass }'
	)(
		{ documentElement: { dataset } },
		({ root, appearance }: { root: object; appearance: string }) => ({
			root,
			appearance,
			configure(options: { appearance: string }) {
				this.appearance = options.appearance
			},
			destroy: () => destroyed.push(root)
		})
	)

	const page = {}
	const navigation = acquirePageGlass(page)
	dataset.theme = 'dark'
	const search = acquirePageGlass(page)
	expect(search).toBe(navigation)
	expect(search.appearance).toBe('dark')
	releasePageGlass(search)
	expect(destroyed).toHaveLength(0)

	const nextPage = {}
	const next = acquirePageGlass(nextPage)
	expect(next).not.toBe(navigation)
	releasePageGlass(navigation)
	expect(destroyed).toHaveLength(1)
	expect(destroyed[0]).toBe(page)
	releasePageGlass(next)
	expect(destroyed[1]).toBe(nextPage)
	expect(acquirePageGlass(page)).not.toBe(navigation)
})
