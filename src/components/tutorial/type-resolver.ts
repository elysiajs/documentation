import type * as monaco from 'monaco-editor';
import { LocalStorageCache, UnpkgSourceResolver, type Options } from 'monaco-editor-auto-typings';
import { ImportResolver } from 'monaco-editor-auto-typings/lib/ImportResolver';
import { RecursionDepth } from 'monaco-editor-auto-typings/lib/RecursionDepth';

// AutoTypings appends .d.ts to declarations it doesn't recognize.
function declarationPath(path: string) {
	return path.replace(/(\.d\.[mc]ts)\.d\.ts$/, '$1');
}

const bundledPackage = /^(?:elysia|typebox)(?:\/|$)/;
// The rc tag moves. Cache only declarations fetched at a resolved version.
const movingMetadata = /^@elysia\/[^/@]+(?:@rc)?\/(?:.*\/)?package\.json$/;
class DeclarationCache extends LocalStorageCache {
	override async getFile(uri: string) {
		if (bundledPackage.test(uri)) return;
		if (!movingMetadata.test(uri)) return super.getFile(declarationPath(uri));
	}
	override async storeFile(uri: string, content: string) {
		if (!movingMetadata.test(uri)) await super.storeFile(declarationPath(uri), content);
	}
}

class Resolver extends UnpkgSourceResolver {
	override async resolvePackageJson(packageName: string, version: string | undefined, subPath: string | undefined) {
		// The dependency parser mistakes dynamic import() and require() for package names.
		if (bundledPackage.test(packageName) || packageName === 'import' || packageName === 'require') return;
		if (!version && /^@elysia\/[^/@]+$/.test(packageName)) version = 'rc';
		return super.resolvePackageJson(packageName, version, subPath);
	}

	override async resolveSourceFile(packageName: string, version: string | undefined, path: string): Promise<string | undefined> {
		if (version) packageName = packageName.replace(/^(@elysia\/[^@]+)@.+$/, '$1');
		if (packageName === 'bun') return super.resolveSourceFile('@types/bun', version, 'index.d.ts');
		if (packageName === 'fs') return super.resolveSourceFile('@types/node', '24.5.2', 'files/fs.d.ts');
		if (packageName === 'zod' && ['..d.ts', 'dist.d.ts', 'index.d.cts.d.ts'].includes(path)) path = 'index.d.ts';
		return super.resolveSourceFile(packageName, version, declarationPath(path));
	}
}

export function createTypeResolver(Uri: typeof monaco.Uri, standalone: boolean, addLibrary: (source: string, path: string) => void) {
	// Use the resolver directly so initial and inactive files share the editor's debounced updates.
	const options: Options = {
		// Extra libs refresh diagnostics without creating package.json editors or clearing undo.
		monaco: {
			Uri,
			editor: {
				getModel: (_uri: monaco.Uri): monaco.editor.ITextModel | null => null,
				createModel(source: string, _language: string, uri: monaco.Uri) {
					addLibrary(source, declarationPath(uri.toString(true)));
				},
			},
		} as typeof monaco,
		sourceCache: new DeclarationCache(),
		sourceResolver: new Resolver(),
		fileRootPath: 'file:///',
		packageRecursionDepth: standalone ? 2 : 3,
		fileRecursionDepth: 10,
		preloadPackages: false,
		onlySpecifiedPackages: false,
		shareCache: false,
		dontAdaptEditorOptions: true,
		dontRefreshModelValueAfterResolvement: true,
		debounceDuration: 0,
		onError(error) {
			// Relative imports are handled by the project's own models.
			if (error !== 'Not implemented yet') console.warn(error);
		},
	};
	const resolver = new ImportResolver(options);
	return (source: string, path: string) =>
		resolver.resolveImportsInFile(source, path, new RecursionDepth(options));
}
