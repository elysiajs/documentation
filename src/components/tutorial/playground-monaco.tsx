import * as monaco from 'monaco-editor';
// Monaco 0.56 exports these paths to esm/vs/editor and esm/vs/language/typescript.
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import TypeScriptWorker from 'monaco-editor/language/typescript/ts.worker?worker';
import { createTypeResolver } from './type-resolver';
import { shikiToMonaco } from '@shikijs/monaco';
import { createHighlighter } from 'shiki';
import { spicaLight, spicaDark } from '../../spica/code-themes.mjs';
import type { VirtualFS } from './testcases';
import type { EditCommand, InitialEdit } from '../playground/initial-edit';

// Astro replaces the head on navigation, but Vite and Monaco reuse the original style nodes.
const editorStyles = new Set(document.head.querySelectorAll('style[data-vite-dev-id*="/monaco-editor/"]'));

self.MonacoEnvironment = {
	getWorker(_workerId, label) {
		return label === 'typescript' || label === 'javascript' ? new TypeScriptWorker() : new EditorWorker();
	},
};

let ready: Promise<void> | undefined;
export function prepare() {
	return ready ??= (async () => {
		const highlighter = await createHighlighter({
			langs: ['typescript', 'json'],
			themes: [spicaLight, spicaDark, { ...spicaDark, name: 'spica-playground-dark' }].map((theme) => {
				const dark = theme.type === 'dark';
				return { ...theme, colors: {
					...theme.colors,
					'editor.background': '#00000000',
					'editorGutter.background': '#00000000',
					'editor.lineHighlightBackground': dark ? '#141A3680' : '#F5F0F580',
					'editorLineNumber.foreground': dark ? '#A7AEDC' : '#9C96A6',
					'editorLineNumber.activeForeground': dark ? '#EDEAFB' : '#585563',
					'editor.selectionBackground': dark ? '#7E5BA866' : '#C9D2F280',
					'editor.inactiveSelectionBackground': dark ? '#7E5BA833' : '#C9D2F240',
					'scrollbarSlider.background': dark ? '#A7AEDC33' : '#9C96A633',
					'scrollbarSlider.hoverBackground': dark ? '#A7AEDC66' : '#9C96A666',
					'scrollbarSlider.activeBackground': dark ? '#A7AEDC99' : '#9C96A699',
					'scrollbar.shadow': '#00000000',
					'editorWidget.background': dark ? '#141A36' : '#FAF9FA',
					'editorWidget.border': dark ? '#585563' : '#E6DBE2',
					'editorSuggestWidget.background': dark ? '#141A36' : '#FAF9FA',
					'editorSuggestWidget.border': dark ? '#585563' : '#E6DBE2',
					'editorSuggestWidget.selectedBackground': dark ? '#7E5BA866' : '#E4E8FA',
					'editorSuggestWidget.selectedForeground': theme.colors['editor.foreground'],
					'editorSuggestWidget.selectedIconForeground': theme.colors['editor.foreground'],
					'editorSuggestWidget.focusHighlightForeground': dark ? '#A8CDF0' : '#365B86',
					...(theme.name === 'spica-playground-dark' && {
						'editorBracketHighlight.foreground1': '#CFB4E8',
						'editorBracketHighlight.foreground2': '#A8CDF0',
						'editorBracketHighlight.foreground3': '#F6BCD6',
						'editorOverviewRuler.border': '#00000000',
						'scrollbarSlider.background': '#A7AEDC1A',
						'scrollbarSlider.hoverBackground': '#A7AEDC40',
						'scrollbarSlider.activeBackground': '#A7AEDC66',
					}),
				} };
			}),
		});
		shikiToMonaco(highlighter, monaco);
		// Resolve the starter import before Monaco's first diagnostics run.
		const declarations = import.meta.glob<string>([
			'/node_modules/elysia/{package.json,dist/**/*.d.ts}',
			'/node_modules/typebox/{package.json,build/**/*.d.mts}',
		], {
			query: '?raw', import: 'default', eager: true,
		});
		monaco.typescript.typescriptDefaults.setExtraLibs(
			Object.entries(declarations).map(([path, content]) => ({ filePath: `file://${path}`, content }))
		);
		monaco.typescript.typescriptDefaults.setCompilerOptions({
			strict: true,
			target: monaco.typescript.ScriptTarget.ESNext,
			module: monaco.typescript.ModuleKind.ESNext,
			moduleResolution: monaco.typescript.ModuleResolutionKind.NodeJs,
			noEmit: true,
			allowSyntheticDefaultImports: true,
			rootDir: 'file:///',
		});
	})();
}

let playgroundId = 0;

export function createEditor(element: HTMLElement, initialFS: VirtualFS, initialFile: string, onChange: (value: string, file: string) => void, standalone = false) {
	for (const style of editorStyles) if (!style.isConnected) document.head.append(style);
	// Monaco caches diagnostics by URI and version, which restarts for each example.
	const root = standalone ? `/playground-${++playgroundId}/` : '';
	let fs = initialFS;
	let active = initialFile;
	let disposed = false;
	let syncing = false;
	let pending: { file: string; value: string } | undefined;
	let changeTimer: ReturnType<typeof setTimeout> | undefined;
	const libraries: monaco.IDisposable[] = [];
	const resolveTypes = createTypeResolver(monaco.Uri, standalone, (source, path) => {
		if (!disposed) libraries.push(monaco.typescript.typescriptDefaults.addExtraLib(source, path));
	});
	const loadTypes = (model: monaco.editor.ITextModel) => {
		if (model.getLanguageId() === 'typescript')
			void resolveTypes(model.getValue(), model.uri.path).catch(console.warn);
	};
	const models = new Map<string, monaco.editor.ITextModel>();
	const getModel = (file: string) => {
		let model = models.get(file);
		if (!model) {
			const uri = root ? monaco.Uri.file(root + file) : monaco.Uri.parse(`file:///${file}`);
			model = monaco.editor.createModel(fs[file] ?? '', file.endsWith('.json') ? 'json' : 'typescript', uri);
			models.set(file, model);
			loadTypes(model);
		}
		return model;
	};
	for (const file of Object.keys(fs)) getModel(file);
	const editor = monaco.editor.create(element, {
		model: getModel(active),
		fontSize: window.innerWidth < 568 ? 14 : 16,
		minimap: { enabled: false },
		wordWrap: 'off',
		renderWhitespace: 'none',
		renderLineHighlight: standalone ? 'none' : 'line',
		allowOverflow: !standalone,
		automaticLayout: true,
		fontFamily: 'var(--font-mono)',
		fontLigatures: true,
		lineNumbersMinChars: 4,
		stickyScroll: { enabled: false },
		cursorSmoothCaretAnimation: 'on',
		cursorBlinking: 'blink',
	});
	const flush = () => {
		clearTimeout(changeTimer);
		if (!pending) return;
		const change = pending;
		pending = undefined;
		onChange(change.value, change.file);
	};
	const contentListener = editor.onDidChangeModelContent(() => {
		if (syncing) return;
		pending = { file: active, value: editor.getValue() };
		clearTimeout(changeTimer);
		changeTimer = setTimeout(flush, 280);
	});
	const blurListener = editor.onDidBlurEditorWidget(flush);
	window.addEventListener('beforeunload', flush, true);
	const updateTheme = () => {
		const dark = document.documentElement.dataset.theme === 'dark';
		if (standalone) editor.updateOptions({ hideCursorInOverviewRuler: dark });
		monaco.editor.setTheme(dark ? (standalone ? 'spica-playground-dark' : 'spica-dark') : 'spica-light');
	};
	updateTheme();
	const themeStyle = document.head.querySelector('style.monaco-colors');
	if (themeStyle) editorStyles.add(themeStyle);
	if (standalone) {
		// Tokenize the visible lines before replacing the highlighted preview.
		monaco.editor.colorizeModelLine(getModel(active), editor.getVisibleRanges().at(-1)?.endLineNumber ?? 1);
		editor.render();
	}
	const observer = new MutationObserver(updateTheme);
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

	return {
		flush,
		applyEdit({ selection, command }: InitialEdit, buffered: EditCommand[], focus: boolean) {
			editor.setSelection(selection);
			if (focus) editor.focus();
			if (command) {
				editor.pushUndoStop();
				for (const { id, text } of [command, ...buffered]) {
					// Monaco cuts the entire line for an empty selection.
					if (id === 'cut' && editor.getSelection()!.isEmpty()) continue;
					editor.trigger('keyboard', id, { text });
				}
				editor.pushUndoStop();
			}
			editor.revealPositionInCenterIfOutsideViewport(editor.getPosition()!);
		},
		update(nextFS: VirtualFS, nextFile: string) {
			if (active !== nextFile) flush();
			const previousFS = fs;
			fs = nextFS;
			syncing = true;
			try {
				if (active !== nextFile) {
					active = nextFile;
					editor.setModel(getModel(active));
				}
				for (const [file, model] of models) {
					if (!(file in fs)) { model.dispose(); models.delete(file); }
					else if (fs[file] !== previousFS[file] && pending?.file !== file) {
						if (model.getValue() !== fs[file]) model.setValue(fs[file]);
						loadTypes(model);
					}
				}
				for (const file of Object.keys(fs)) if (!(file in previousFS)) getModel(file);
			} finally { syncing = false; }
		},
		dispose() {
			disposed = true;
			flush();
			window.removeEventListener('beforeunload', flush, true);
			contentListener.dispose();
			blurListener.dispose();
			observer.disconnect();
			for (const lib of libraries) lib.dispose();
			editor.dispose();
			for (const model of models.values()) model.dispose();
			models.clear();
		},
	};
}
