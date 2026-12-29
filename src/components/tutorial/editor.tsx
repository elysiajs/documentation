import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import type { VirtualFS } from './testcases';
import type { createEditor } from './playground-monaco';

interface Props {
	ref?: Ref<EditorHandle>;
	fs: VirtualFS;
	activeFile: string;
	standalone?: boolean;
	preview?: NodeListOf<Element>;
	defer?: boolean;
	onReady?(editor: ReturnType<typeof createEditor>): void;
	onLoadError?(): void;
	onChange(value: string, file: string): void;
}

export type EditorHandle = { flush(): void };

export default function Editor(props: Props) {
	const element = useRef<HTMLDivElement>(null);
	const latest = useRef(props);
	latest.current = props;
	const controller = useRef<ReturnType<typeof createEditor> | null>(null);
	const [error, setError] = useState('');
	const [loading, setLoading] = useState(true);
	const showPreview = useCallback((pre: HTMLPreElement | null) => {
		if (!pre || !props.preview?.length) return;
		pre.replaceChildren(...Array.from(props.preview, (line) => line.cloneNode(true)));
	}, [props.preview]);
	useImperativeHandle(props.ref, () => ({ flush: () => controller.current?.flush() }), []);

	useEffect(() => {
		if (props.defer) return;
		let cancelled = false;
		void import('./playground-monaco').then(async (module) => {
			await module.prepare();
			if (cancelled || !element.current) return;
			controller.current = module.createEditor(element.current, latest.current.fs, latest.current.activeFile,
				(value, file) => latest.current.onChange(value, file), latest.current.standalone);
			setLoading(false);
		}).catch((cause: unknown) => {
			if (cancelled) return;
			latest.current.onLoadError?.();
			setError(cause instanceof Error ? cause.message : String(cause));
		});
		return () => {
			cancelled = true;
			controller.current?.dispose();
			controller.current = null;
		};
	}, [props.defer]);

	useEffect(() => {
		controller.current?.update(props.fs, props.activeFile);
	}, [props.fs, props.activeFile]);

	useLayoutEffect(() => {
		if (!loading && controller.current) latest.current.onReady?.(controller.current);
	}, [loading]);

	return (
		<div className={`spica-surface relative h-full min-h-0 w-full ${props.standalone ? '' : 'focus-ring focus-inset'}`}>
			<div ref={element} className="h-full w-full" style={props.standalone && loading ? { visibility: 'hidden' } : undefined} aria-label="Code editor" />
			{loading && !error && (props.standalone
				? <div className="absolute inset-0 overflow-hidden font-mono text-sm leading-normal text-ink min-[35.5rem]:text-[16px]">
					<span aria-hidden="true" className="pointer-events-none absolute left-0 top-0 w-[34px] select-none whitespace-pre text-right text-ink-muted first-line:text-ink-soft dark:text-[#A7AEDC] dark:first-line:text-[#EDEAFB] min-[35.5rem]:w-[38px]">
						{props.fs[props.activeFile].split(/\r\n?|\n/).map((_, i) => i + 1).join('\n')}
					</span>
					<pre ref={showPreview} aria-busy="true" className="m-0 pl-15 font-[inherit] [tab-size:4] min-[35.5rem]:pl-16 [&_span]:text-(color:--1) dark:[&_span]:text-(color:--0)">{props.preview?.length ? null : props.fs[props.activeFile]}</pre>
				</div>
				: <p role="status" className="pointer-events-none absolute inset-0 m-0 p-4 text-sm text-ink-soft">Loading editor…</p>)}
			{error && <p role="alert" className="absolute inset-0 m-0 bg-surface p-4 text-danger-deep">Unable to load editor: {error}</p>}
		</div>
	);
}
