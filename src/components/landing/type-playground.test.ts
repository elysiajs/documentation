import { expect, test } from 'bun:test'
import { transform } from 'sucrase'
import { mapDraftEdit } from '../playground/map-draft-edit'
import { buildUserRequest } from '../tutorial/testcases'
import { examples } from './type-examples'
import { typePlayground } from './type-playground'

test('every type safety tab opens both panes and the browser runner can parse every file', () => {
	for (const { value } of examples) {
		const { code, files } = typePlayground(value)
		expect(files.tabs.files).toEqual(Object.keys(files.fs))
		expect(files.tabs.files).toHaveLength(2)
		expect(files.fs['index.ts']).toBe(code)
		expect(code).toContain('.listen(')
		for (const source of Object.values(files.fs)) {
			transform(source, { transforms: ['typescript'] })
			for (const [, local] of source.matchAll(/from '\.\/(.+?)'/g))
				expect(files.fs[`${local}.ts`]).toBeDefined()
		}
	}
})

test('the mock request matches the client example, including the intentionally missing password', () => {
	const request = (value: string) => buildUserRequest(typePlayground(value).preset)
	expect(request('eden').init).toMatchObject({ method: 'POST', body: JSON.stringify({ title: 'Alice in Wonderland' }, null, 2) })
	expect(request('macro').init.headers).toMatchObject({ 'x-browser-cookie': 'token=demo' })
	expect(request('test').init).toMatchObject({ method: 'PUT', body: JSON.stringify({ username: 'mika' }, null, 2) })
})

test('edits target the displayed pane and stay before generated suffixes in saved drafts', () => {
	for (const { value, panes } of examples) {
		for (const { file, code } of panes) {
			const { editFile, editSource, files } = typePlayground(value, file)
			const target = file === 'openapi.json' ? 'openapi.ts'
				: file === 'server.ts' || file === 'src/index.ts' ? 'index.ts' : file
			expect(editFile).toBe(target)
			const draft = '// saved edit\n' + files.fs[target]
			const lines = code.split('\n')
			const column = lines.at(-1)!.length + 1
			const mapped = mapDraftEdit(editSource, draft, {
				selection: {
					selectionStartLineNumber: lines.length, selectionStartColumn: column,
					positionLineNumber: lines.length, positionColumn: column
				},
				command: { id: 'type', text: 'x' }
			})
			const { positionLineNumber, positionColumn } = mapped.selection
			const prefix = draft.split('\n').slice(0, positionLineNumber)
			expect(prefix.at(-1)!.slice(0, positionColumn - 1)).toBe(lines.at(-1)!)
			expect(mapped.command?.text).toBe('x')
		}
	}
})
