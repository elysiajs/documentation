import type * as React from 'react'
import { createElement, isValidElement, useLayoutEffect, useState } from 'react'
import type { Menu as BaseMenu } from '@base-ui/react/menu'
import { IconChevronDown } from '@tabler/icons-react'
import {
	GlassMenu,
	GlassMenuHeading,
	GlassMenuItem,
	GlassMenuPopup,
	GlassMenuSeparator,
	GlassMenuSubmenu,
	GlassMenuSubmenuPopup,
	GlassMenuSubmenuTrigger,
	GlassMenuTrigger
} from '@moerat/liquid-glass/react'
import { cn } from '../../lib/cn'
import {
	glassMenuPanel,
	glassMenuTint,
	MenuGlassScene,
	menuRippleRef,
	useMenuGlass
} from './menu-glass'
import { MenuIndicator } from './menu-indicator'

export function DropdownChevron() {
	return (
		<IconChevronDown
			size={16}
			stroke={1.5}
			aria-hidden
			className="transition-transform duration-150 group-aria-expanded:rotate-180 motion-reduce:transition-none"
		/>
	)
}

export interface DropdownItem {
	label?: React.ReactNode
	icon?: React.ReactNode
	shortcut?: string
	danger?: boolean
	disabled?: boolean
	header?: boolean
	divider?: boolean
	onSelect?: () => void
	href?: string
	target?: React.HTMLAttributeAnchorTarget
	current?: boolean
	items?: Array<DropdownItem | 'divider'>
}

export interface DropdownProps extends React.HTMLAttributes<HTMLDivElement> {
	trigger?: React.ReactNode
	items?: Array<DropdownItem | 'divider'>
	anchor?: React.RefObject<Element | null>
	/** @default 'start' */
	align?: 'start' | 'end'
	maxHeight?: number
	keepSceneMounted?: boolean
	finalFocus?: BaseMenu.Popup.Props['finalFocus']
	ref?: React.Ref<HTMLDivElement>
}

const panel = {
	className: cn(glassMenuPanel, 'w-max min-w-[max(12.5rem,var(--lg-anchor-width))]'),
	material: 'clear',
	tint: glassMenuTint,
	radius: 16
} as const

function containsCurrent(item: DropdownItem | 'divider'): boolean {
	return item !== 'divider' && !!(item.current || item.items?.some(containsCurrent))
}

function renderItems(
	items: Array<DropdownItem | 'divider'>,
	maxHeight: number,
	submenuRef: React.RefCallback<HTMLDivElement>
) {
	return items.map((item, index) => {
		if (item === 'divider' || item.divider)
			return <GlassMenuSeparator key={index} />
		if (item.header)
			return <GlassMenuHeading key={index}>{item.label}</GlassMenuHeading>
		if (item.items?.length)
			return (
				<GlassMenuSubmenu key={index} presentation="side">
					<GlassMenuSubmenuTrigger
						ref={menuRippleRef}
						data-current-group={containsCurrent(item) || undefined}
						disabled={item.disabled}
						icon={item.icon}
						onClick={(event) => {
							// A mouse click should keep a submenu opened by hover visible.
							if (event.currentTarget.ariaExpanded !== 'true') return
							const mouse = 'pointerType' in event.nativeEvent
								? event.nativeEvent.pointerType === 'mouse'
								: matchMedia('(hover: hover)').matches
							if (mouse) event.preventDefault()
						}}
					>
						{item.label}
					</GlassMenuSubmenuTrigger>
					<GlassMenuSubmenuPopup ref={submenuRef} {...panel} maxHeight={maxHeight}>
						{renderItems(item.items, maxHeight, submenuRef)}
						<MenuIndicator />
					</GlassMenuSubmenuPopup>
				</GlassMenuSubmenu>
			)
		return (
			<GlassMenuItem
				key={index}
				ref={menuRippleRef}
				disabled={item.disabled}
				current={item.current}
				className={item.current ? 'font-bold text-primary-deep' : undefined}
				icon={item.icon}
				destructive={item.danger}
				detail={item.shortcut}
				onSelect={item.onSelect}
				render={item.href ? (
					<a
						href={item.href}
						target={item.target}
						rel={item.target === '_blank' ? 'noopener noreferrer' : undefined}
					/>
				) : undefined}
			>
				{item.label}
			</GlassMenuItem>
		)
	})
}

export function Dropdown({
	trigger,
	items = [],
	anchor,
	align = 'start',
	maxHeight = 260,
	keepSceneMounted = false,
	finalFocus,
	className,
	ref,
	...rest
}: DropdownProps) {
	const { mounted, button, sceneMounted, sceneProps, popupRef, submenuRef, onOpenChange, triggerProps } = useMenuGlass()
	const [alignOffset, setAlignOffset] = useState(0)
	const [placement, setPlacement] = useState<{ side: 'top' | 'bottom'; offset: number }>()

	useLayoutEffect(() => {
		const trigger = button.current
		if (!mounted || !trigger) return
		const popup = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
		const content = popup?.querySelector<HTMLElement>('[data-lg-menu-content]')
		const row = content?.querySelector<HTMLElement>(
			`:scope > [data-lg-menu-current],
			:scope > [data-lg-menu-item]:has([aria-current="location"]),
			:scope > [data-lg-menu-submenu] > [data-current-group]`
		)
		if (!content || !row) return

		// Moerat has sized the panel. Use layout offsets unaffected by its opening transform.
		const height = content.clientHeight
		const center = row.offsetTop + row.offsetHeight / 2
		if (content.scrollHeight > height) content.scrollTop = center - height / 2
		const rowCenter = center - content.scrollTop
		const rect = trigger.getBoundingClientRect()
		const top = rect.top + rect.height / 2 > document.documentElement.clientHeight / 2
		setPlacement({
			side: top ? 'top' : 'bottom',
			offset: rect.height / 2 + (top ? rowCenter - height : -rowCenter)
		})
	}, [mounted])

	function changeOpen(open: boolean) {
		if (open && !mounted) setPlacement(undefined)
		if (open && anchor?.current && button.current) {
			const outer = anchor.current.getBoundingClientRect()
			const inner = button.current.getBoundingClientRect()
			setAlignOffset(align === 'start' ? outer.left - inner.left : inner.right - outer.right)
		}
		onOpenChange(open)
		if (!open && finalFocus !== undefined) {
			const focus = typeof finalFocus === 'function' ? finalFocus('') : finalFocus
			if (focus === false) button.current?.blur()
			else if (focus instanceof HTMLElement) focus.focus()
			else if (focus && typeof focus === 'object') focus.current?.focus()
		}
	}

	return (
		<div
			{...rest}
			ref={ref}
			className={cn('relative inline-block', className)}
		>
			<GlassMenu onOpenChange={changeOpen}>
				<GlassMenuTrigger
					{...triggerProps}
					ref={button}
					data-lg-button=""
					className="spica-menu-trigger"
					render={isValidElement(trigger) ? trigger : (
						<button type="button" className="relative [--ripple-color:var(--color-primary)] inline-flex cursor-pointer touch-manipulation border-0 bg-transparent p-0 [font:inherit] text-inherit focus-ring">
							{createElement(
								'spica-ripple',
								{ 'aria-hidden': 'true' },
								createElement('span')
							)}
							{trigger}
						</button>
					)}
				/>
				{(sceneMounted || keepSceneMounted) && (
					<MenuGlassScene {...sceneProps}>
						<GlassMenuPopup
							{...panel}
							{...placement}
							container={document.body}
							ref={popupRef}
							align={align}
							alignOffset={alignOffset}
							maxHeight={maxHeight}
						>
							{renderItems(items, maxHeight, submenuRef)}
							<MenuIndicator />
						</GlassMenuPopup>
					</MenuGlassScene>
				)}
			</GlassMenu>
		</div>
	)
}
