import { useLayoutEffect, useRef, useState } from 'react';
import { Tabs, type TabsProps } from '../ui/tabs';

interface Props {
	label: string;
	tabs: { value: string; label: string; id: string; 'aria-controls': string }[];
	defaultValue: string;
	kind: 'page' | 'code';
}

export default function DocumentTabs({ label, tabs, defaultValue, kind }: Props) {
	const root = useRef<HTMLDivElement>(null);
	const [value, setValue] = useState(defaultValue);
	const panels = () => root.current?.closest('[data-document-tabs]')
		?.querySelectorAll<HTMLElement>(':scope > [role="tabpanel"]');

	useLayoutEffect(() => {
		const children = panels();
		if (!children) return;
		const sync = () => {
			const visible = Array.from(children).find((panel) => !panel.hidden);
			if (visible) setValue(visible.id);
		};
		const observer = new MutationObserver(sync);
		for (const panel of children)
			observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
		sync();

		const track = root.current;
		const list = track?.querySelector<HTMLElement>('[role="tablist"]');
		const scroller = track?.closest<HTMLElement>('[data-document-tabs-controls]');
		if (!track || !list || !scroller) return () => observer.disconnect();

		// Measure the track itself so the lifted lens never creates its own scrollbar.
		let available = 0;
		const resize = new ResizeObserver((entries) => {
			for (const entry of entries)
				if (entry.target === scroller) available = entry.contentRect.width;
			const fits = track.offsetWidth <= available;
			scroller.style.overflow = fits ? 'visible' : '';
			list.style.touchAction = fits ? '' : 'manipulation';
		});
		resize.observe(scroller);
		resize.observe(track);
		return () => {
			observer.disconnect();
			resize.disconnect();
			scroller.style.overflow = '';
			list.style.touchAction = '';
		};
	}, []);

	const appearance: Pick<TabsProps, 'size' | 'variant' | 'tone'> = kind === 'code'
		? { size: 'sm', variant: 'ghost', tone: 'white' }
		: { size: 'md' };

	return <Tabs {...appearance} ref={root} tabs={tabs} value={value} aria-label={label}
		onChange={(next) => {
			for (const panel of panels() ?? []) panel.hidden = panel.id !== next;
			setValue(next);
		}} />;
}
