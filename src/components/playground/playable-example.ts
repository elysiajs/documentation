// shortcut: recognize the docs’ single-file examples, use explicit metadata for computed routes.
export function playableExample(code: string) {
	const elysia = /^\s*import\s+\{[^}\n]*\bElysia\b[^}\n]*\}\s+from\s+['"]elysia['"]/m;
	if (!elysia.test(code) || /\b(import|require|Bun|process)\b|\bfile\(|\.ws\(|\bt\.Files?\(/.test(code.replace(elysia, '')))
		return null;
	if (/\/\/!|@errors:|Expected type error|\[!code|^\s*[+-] /m.test(code)) return null;

	const source = code.replace(/^\s*\/\/.*$/gm, '');
	if (!source.includes('new Elysia(') || !source.includes('.listen(')) return null;

	const route = /\.(get|post|put|patch|delete|options|head|all)\(\s*['"](\/[^'"]*)['"]\s*,/.exec(source);
	if (!route) return null;
	const before = source.slice(0, route.index);
	const prefix = before.match(/\bprefix:\s*['"]([^'"]*)['"]/)?.[1] ?? '';
	const group = before.match(/\.group\(\s*['"]([^'"]*)['"]/)?.[1] ?? '';
	const path = (prefix + group + route[2]).replace(/:(\w+)\??|\*/g, (_, name) => name === 'name' ? 'Elysia' : '1');
	return { code, method: route[1] === 'all' ? 'GET' : route[1].toUpperCase(), path };
}
