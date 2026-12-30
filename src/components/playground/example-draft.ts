import { restoreFolders, type ExplorerState } from '../tutorial/file-operations';
import type { Input } from '../tutorial/result';

export type Draft = { files: ExplorerState; input: Input };

export function exampleFiles(code: string): ExplorerState {
	return { fs: { 'index.ts': code }, folders: [], tabs: { active: 0, files: ['index.ts'] } };
}

export function draftKey(pathname: string, source: string, occurrence: number) {
	const page = pathname.replace(/\/$/, '').replace(/\.html$/, '');
	return `elysia-playground:docs-draft:${page}:${occurrence}:${source}`;
}

function pairs(rows: unknown) {
	return Array.isArray(rows) && rows.every((row) =>
		Array.isArray(row) && row.length === 2 && row.every((cell) => typeof cell === 'string')
	);
}

export function loadDraft(key: string, preset?: Input): Draft | undefined {
	try {
		const raw = localStorage.getItem(key);
		if (!raw) return;
		const { code, files, input: saved, preset: previous } = JSON.parse(raw);
		const input = preset && JSON.stringify(previous) !== JSON.stringify(preset) ? preset : saved;
		if (typeof input?.path !== 'string' ||
			!['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'].includes(input.method) ||
			typeof input.body !== 'string' || !pairs(input.headers) || !pairs(input.cookie)) return;
		if (files === undefined && typeof code === 'string') return { files: exampleFiles(code), input };

		const { fs, folders, tabs } = files ?? {};
		if (!fs || !Object.hasOwn(fs, 'index.ts') ||
			!Object.values(fs).every((value) => typeof value === 'string')) return;
		const open = tabs?.files;
		const validTabs = Array.isArray(open) && new Set(open).size === open.length &&
			open.every((file) => typeof file === 'string' && Object.hasOwn(fs, file)) &&
			Number.isInteger(tabs.active) && (open.length
				? tabs.active >= 0 && tabs.active < open.length
				: tabs.active === -1 || tabs.active === 0);
		return {
			files: { fs, folders: restoreFolders(fs, folders), tabs: validTabs ? tabs : exampleFiles('').tabs },
			input
		};
	} catch {
		// Missing storage or invalid JSON leaves the original example intact.
	}
}

export function saveDraft(key: string, draft: Draft | undefined, preset?: Input): boolean {
	try {
		if (draft === undefined) localStorage.removeItem(key);
		else localStorage.setItem(key, JSON.stringify({ ...draft, preset }));
		return true;
	} catch {
		return false;
	}
}
