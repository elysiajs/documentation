import { expect, test } from 'bun:test';
import { playableExample } from './playable-example';

const app = "import { Elysia, t } from 'elysia'\nnew Elysia()";

test('the initial request reaches the first route without changing the editor source', () => {
	const code = `${app}.group('/user', app => app.post('/sign-in', 'Sign in').get('/profile', 'Profile')).listen(3000)`;
	expect(playableExample(code)).toEqual({ code, method: 'POST', path: '/user/sign-in' });

	const dynamic = `${app.replace('()', "({ prefix: '/api' })")}.all("/user/:id?", 'Hi').listen(3000)`;
	expect(playableExample(dynamic)).toEqual({ code: dynamic, method: 'GET', path: '/api/user/1' });
});

test('skip uploads because the mock browser cannot send files', () => {
	for (const schema of ['t.File()', 't.Files()'])
		expect(playableExample(`${app}.post('/image', { body: ${schema} }, () => 'ok').listen(3000)`)).toBeNull();
});

test('skip incomplete, deliberately broken and server-only examples the tutorial worker cannot run', () => {
	const route = `${app}.get('/', 'Hello')`;
	const code = `${route}.listen(3000)`;
	for (const source of [
		route, `${app}.listen(3000)`, `${code} //! Type error`, `+ ${code}`,
		`import plugin from './plugin'\n${code}`, `${code}.use(import('./plugin'))`,
		code.replace("'Hello'", "Bun.file('hello.txt')"), code.replace("'Hello'", "file('hello.txt')")
	]) expect(playableExample(source)).toBeNull();
});
