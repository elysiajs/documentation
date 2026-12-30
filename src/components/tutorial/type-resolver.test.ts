import { expect, spyOn, test } from 'bun:test';
import { LocalStorageCache, UnpkgSourceResolver } from 'monaco-editor-auto-typings';
import { createTypeResolver } from './type-resolver';

// The main Monaco entry point requires a browser.
const { URI } = require('monaco-editor/base/common/uri');

test('bare Elysia plugins follow rc and resolve declarations at the exact returned version', async () => {
	const metadata = JSON.stringify({ version: '2.0.0-rc.7', types: './dist/index.d.mts' });
	const declaration = 'export declare function openapi(): void';
	const cache = spyOn(LocalStorageCache.prototype, 'getFile').mockResolvedValue(undefined);
	const store = spyOn(LocalStorageCache.prototype, 'storeFile').mockResolvedValue(undefined);
	const pkg = spyOn(UnpkgSourceResolver.prototype, 'resolvePackageJson').mockResolvedValue(metadata);
	const file = spyOn(UnpkgSourceResolver.prototype, 'resolveSourceFile').mockResolvedValue(declaration);
	try {
		const libs = new Map<string, string>();
		const resolve = createTypeResolver(URI, true, (source, path) => libs.set(path, source));
		await resolve("import { Elysia } from 'elysia'\nimport { t } from 'elysia/type'\nimport { Type } from 'typebox'\nimport { Value } from 'typebox/value'", '/index.ts');
		// Old cached declarations must never replace the editor's bundled versions.
		expect(cache).not.toHaveBeenCalled();
		expect(pkg).not.toHaveBeenCalled();
		await resolve("import { openapi } from '@elysia/openapi'", '/index.ts');
		expect(pkg).toHaveBeenCalledTimes(1);
		expect(pkg).toHaveBeenCalledWith('@elysia/openapi', 'rc', undefined);
		expect(file).toHaveBeenCalledWith('@elysia/openapi', '2.0.0-rc.7', 'dist/index.d.mts');
		expect(libs.get('file:///node_modules/@elysia/openapi/package.json')).toBe(metadata);
		expect(libs.get('file:///node_modules/@elysia/openapi/dist/index.d.mts')).toBe(declaration);
		await resolve("import { cors } from '@elysia/cors/subpath'", '/other.ts');
		expect(pkg).toHaveBeenCalledWith('@elysia/cors', 'rc', 'subpath');
		expect(cache).not.toHaveBeenCalledWith('@elysia/cors/subpath/package.json');
		expect(store).not.toHaveBeenCalledWith('@elysia/openapi/package.json', metadata);
		expect(store).toHaveBeenCalledWith('@elysia/openapi@2.0.0-rc.7/dist/index.d.mts', declaration);
		await resolve("import { cors } from '@elysia/cors@1.0.0'\nimport { nanoid } from 'nanoid'", '/pinned.ts');
		expect(pkg).toHaveBeenCalledWith('@elysia/cors@1.0.0', undefined, undefined);
		expect(pkg).toHaveBeenCalledWith('nanoid', undefined, undefined);
	} finally {
		cache.mockRestore();
		store.mockRestore();
		pkg.mockRestore();
		file.mockRestore();
	}
});
