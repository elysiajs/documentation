import { expect, test } from 'bun:test';
import { draftKey, exampleFiles, loadDraft, saveDraft } from './example-draft';

test('each copy of an example remembers its code and request until individually reset', () => {
	const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
	const values = new Map<string, string>();
	Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => values.set(key, value),
		removeItem: (key: string) => values.delete(key)
	} });
	try {
		const input = { method: 'POST', path: '/hi', body: 'hello', headers: [['X-Test', 'yes']], cookie: [['name', 'Alice']] };
		const key = draftKey('/route/', 'original', 0);
		const second = draftKey('/route', 'original', 1);
		const files = {
			fs: { 'index.ts': 'edited', 'routes/user.ts': 'nested' },
			folders: ['routes', 'routes/empty'],
			tabs: { active: 1, files: ['index.ts', 'routes/user.ts'] }
		};
		expect(saveDraft(key, { files, input })).toBe(true);
		expect(loadDraft(draftKey('/route.html', 'original', 0))).toEqual({ files, input });
		expect(loadDraft(draftKey('/other', 'original', 0))).toBeUndefined();
		expect(loadDraft(draftKey('/route', 'changed', 0))).toBeUndefined();
		expect(loadDraft(second)).toBeUndefined();

		// Switching examples replaces the request, while the code belongs to the whole block.
		const preset = { ...input, body: '{"id":1}', cookie: [] };
		const other = { ...preset, body: '{"id":"oops"}' };
		expect(loadDraft(key, preset)).toEqual({ files, input: preset });
		saveDraft(key, { files, input }, preset);
		expect(loadDraft(key, { ...preset })).toEqual({ files, input });
		expect(loadDraft(key, other)).toEqual({ files, input: other });
		expect(loadDraft(key, { ...preset, cookie: [['session', 'demo']] })?.input.cookie).toEqual([['session', 'demo']]);
		values.set(second, JSON.stringify({ code: '', input }));
		expect(saveDraft(key, undefined)).toBe(true);
		expect(values.has(key)).toBe(false);
		expect(loadDraft(second)).toEqual({ files: exampleFiles(''), input });

		for (const active of [-1, 0]) {
			const closed = { ...files, tabs: { files: [], active } };
			saveDraft(key, { files: closed, input });
			expect(loadDraft(key)?.files).toEqual(closed);
		}
		for (const tabs of [{ active: 0, files: ['missing.ts'] }, { active: 2, files: ['index.ts'] }, null]) {
			values.set(key, JSON.stringify({ files: { ...files, folders: ['empty', '../bad'], tabs }, input }));
			expect(loadDraft(key)?.files).toEqual({
				fs: files.fs, folders: ['empty', 'routes'], tabs: { active: 0, files: ['index.ts'] }
			});
		}
		for (const fs of [{ 'a.ts': '' }, { 'index.ts': '', 'bad.ts': 42 }, null]) {
			values.set(key, JSON.stringify({ files: { ...files, fs }, input }));
			expect(loadDraft(key)).toBeUndefined();
		}
		for (const patch of [{ method: 'INVALID' }, { headers: [['name']] }, { cookie: [['name', 2]] }]) {
			values.set(key, JSON.stringify({ code: '', input: { ...input, ...patch } }));
			expect(loadDraft(key)).toBeUndefined();
		}
		values.set(key, '{');
		expect(loadDraft(key)).toBeUndefined();
		Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
		expect(loadDraft(key)).toBeUndefined();
		expect(saveDraft(key, { files, input })).toBe(false);
		expect(saveDraft(key, undefined)).toBe(false);
	} finally {
		if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
		else Reflect.deleteProperty(globalThis, 'localStorage');
	}
});
