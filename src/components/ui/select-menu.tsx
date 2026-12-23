import {
	createElement,
	useId,
	useRef,
	useState,
	type ButtonHTMLAttributes,
	type CSSProperties,
	type ComponentPropsWithRef
} from 'react'
import {
	GlassMenuTrigger,
	GlassSelect,
	GlassSelectOption,
	GlassSelectPopup
} from '@moerat/liquid-glass/react'
import { IconChevronDown } from '@tabler/icons-react'
import { cn } from '../../lib/cn'
import { selectControl, selectGhost, type SelectOption } from './select'
import {
	glassMenuPanel,
	glassMenuTint,
	MenuGlassScene,
	menuRippleRef,
	useMenuGlass,
	useTouchMenuWarmup
} from './menu-glass'
import { MenuIndicator } from './menu-indicator'

export interface SelectMenuOption extends SelectOption {
	swatch?: string
	disabled?: boolean
}

export interface SelectMenuProps
	extends Omit<
		ButtonHTMLAttributes<HTMLButtonElement>,
		'onChange' | 'value' | 'defaultValue' | 'children'
	> {
	label?: string
	hint?: string
	options?: Array<string | SelectMenuOption>
	value?: string | null
	defaultValue?: string
	onChange?: (value: string | null) => void
	placeholder?: string
	variant?: 'default' | 'ghost'
	required?: boolean
	style?: CSSProperties
}

// Keep the caller's label target and combobox semantics on Moerat's custom trigger.
function SelectTrigger({
	triggerId,
	...props
}: ComponentPropsWithRef<'button'> & { triggerId: string }) {
	return (
		<button
			{...props}
			id={triggerId}
			type="button"
			role="combobox"
			aria-haspopup="listbox"
			data-lg-button=""
		/>
	)
}

export function SelectMenu({
	label,
	hint,
	options = [],
	value,
	defaultValue,
	onChange,
	placeholder = 'Select…',
	variant = 'default',
	disabled,
	name,
	required,
	form,
	id,
	style,
	className,
	...rest
}: SelectMenuProps) {
	const generatedId = useId()
	const container = useRef<HTMLDivElement>(null)
	const warmMenu = useTouchMenuWarmup(container, !disabled)
	const { keepSceneMounted, onPointerDownCapture } = warmMenu()
	const { mounted, sceneMounted, clip, onOpenChange, popupRef, rimId, triggerProps } = useMenuGlass()
	const [localValue, setLocalValue] = useState(defaultValue)
	const current = value === undefined ? localValue : value
	const triggerId = id ?? generatedId
	const items = options.map((option) =>
		typeof option === 'string' ? { value: option, label: option } : option
	)

	const selected = items.find((item) => item.value === current)
	const content = (option: SelectMenuOption) => (
		<>
			{option.swatch ? (
				<span
					aria-hidden
					className="size-3 shrink-0 rounded-full"
					style={{ background: option.swatch }}
				/>
			) : null}
			<span className="min-w-0 truncate">{option.label}</span>
		</>
	)

	return (
		<div
			ref={container}
			onPointerDownCapture={disabled ? undefined : onPointerDownCapture}
			className="spica-surface relative font-sans"
			style={style}
		>
			{label ? (
				<label
					htmlFor={triggerId}
					className="mb-1.5 block text-sm text-ink-soft"
				>
					{label}
				</label>
			) : null}
			{/* Moerat submits a hidden input, which browsers skip during validation. */}
			{required && !current && (
				<input
					className="sr-only"
					tabIndex={-1}
					aria-hidden
					form={form}
					disabled={disabled}
					required
					onInvalid={(event) => {
						event.preventDefault()
						document.getElementById(triggerId)?.focus()
					}}
				/>
			)}
			<GlassSelect
				value={current ?? null}
				onValueChange={(next) => {
					if (value === undefined) setLocalValue(next)
					onChange?.(next)
				}}
				onOpenChange={onOpenChange}
				disabled={disabled}
				name={name}
				required={required}
				form={form}
			>
				<GlassMenuTrigger
					{...triggerProps}
					render={
						<SelectTrigger
							{...rest}
							triggerId={triggerId}
							disabled={disabled}
							aria-required={required}
							aria-describedby={
								[rest['aria-describedby'], hint && `${triggerId}-hint`]
									.filter(Boolean)
									.join(' ') || undefined
							}
							className={cn(
								selectControl,
								'spica-menu-trigger relative [--ripple-color:var(--color-primary)] flex items-center gap-[9px] pr-3 text-left',
								variant === 'ghost' && selectGhost,
								className
							)}
						>
							{createElement(
								'spica-ripple',
								{ 'aria-hidden': 'true' },
								createElement('span')
							)}
							<span className={cn(
								'flex min-w-0 flex-1 items-center gap-[9px]',
								!selected && 'text-ink-muted'
							)}>
								{selected ? content(selected) : placeholder}
							</span>
							<IconChevronDown size={15} className="shrink-0 text-ink-muted" aria-hidden />
						</SelectTrigger>
					}
				/>
				{(sceneMounted || keepSceneMounted) && (
					<MenuGlassScene clip={clip} mounted={mounted} rimId={rimId}>
						<GlassSelectPopup
							ref={popupRef}
							container={document.body}
							alignItemWithTrigger
							aria-labelledby={triggerId}
							onFocus={(event) => {
								if (event.relatedTarget?.id === triggerId) {
									event.currentTarget
										.querySelector<HTMLElement>('[aria-selected=true]:not([aria-disabled=true])')
										?.focus({ preventScroll: true })
								}
							}}
							material="clear"
							tint={glassMenuTint}
							className={glassMenuPanel}
							maxHeight={262}
							radius={16}
						>
							{items.map((option) => (
								<GlassSelectOption
									key={option.value}
									ref={menuRippleRef}
									value={option.value}
									disabled={option.disabled}
									textValue={typeof option.label === 'string' ? option.label : undefined}
									className="aria-selected:font-bold aria-selected:text-primary-deep"
								>
									{content(option)}
								</GlassSelectOption>
							))}
							<MenuIndicator />
						</GlassSelectPopup>
					</MenuGlassScene>
				)}
			</GlassSelect>
			{hint ? (
				<span
					id={`${triggerId}-hint`}
					className="mt-1.5 block font-mono text-[11px] text-ink-muted"
				>
					{hint}
				</span>
			) : null}
		</div>
	)
}
