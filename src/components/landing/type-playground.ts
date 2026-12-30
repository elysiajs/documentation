import type { ExplorerState } from '../tutorial/file-operations'
import type { Input } from '../tutorial/result'
import { examples } from './type-examples'

export function typePlayground(value: string, paneFile?: string) {
	const example = examples.find((item) => item.value === value)
	if (!example) throw new Error(`Unknown type safety example: ${value}`)

	const [entry, other] = value === 'macro' ? [...example.panes].reverse() : example.panes
	let code: string = entry.code
	let file: string = other.file
	let source = other.code.replace("'./server'", "'./index'")
	const preset: Input = { method: 'GET', path: '/books/3', headers: [], body: '', cookie: [] }

	switch (example.value) {
		case 'eden':
			preset.method = 'POST'
			preset.path = '/books'
			preset.body = JSON.stringify({ title: 'Alice in Wonderland' }, null, 2)
			break
		case 'macro':
			preset.path = '/user'
			preset.cookie = [['token', 'demo']]
			code += '\n    .listen(3000)'
			source += `

function getSession(token: unknown) {
    return { name: token === 'demo' ? 'Elysia' : 'Guest' }
}`
			break
		case 'errors':
		case 'on-error':
			code += `

function findBook(id: string) {
    if (id === '1') return { id, title: 'Alice in Wonderland' }
}`
			break
		case 'openapi':
			preset.path = '/openapi/json'
			file = 'openapi.ts'
			source = `import type { ElysiaOpenAPIConfig } from '@elysia/openapi'

// fromTypes() runs at build time. Use its saved output in the browser.
export default ${source} satisfies ElysiaOpenAPIConfig['documentation']`
			code = code.replace(', fromTypes', '').replace('references: fromTypes()', 'documentation')
				.replace('const books', "import documentation from './openapi'\n\nconst books")
			break
		case 'test':
			preset.method = 'PUT'
			preset.path = '/user'
			preset.body = JSON.stringify({ username: 'mika' }, null, 2)
			code += '\n    .listen(3000)'
	}

	const files: ExplorerState = {
		fs: { 'index.ts': code, [file]: source },
		folders: [],
		tabs: { active: 0, files: ['index.ts', file] }
	}
	const editFile = paneFile === other.file ? file : 'index.ts'
	const displayed = editFile === file ? other.code : entry.code
	const runnable = files.fs[editFile]
	// Keep a caret at the snippet's end before any appended helpers or type annotations.
	const start = runnable.indexOf(displayed)
	const editSource = start < 0 ? displayed : runnable.slice(start)
	return { code, files, method: preset.method, path: preset.path, preset, editFile, editSource }
}
