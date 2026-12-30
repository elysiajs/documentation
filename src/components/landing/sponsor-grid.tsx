import { MotionConfig } from 'motion/react'
import { useGridHighlight } from './use-grid-highlight'

interface Props {
	title: string
	columns: string
	shape: string
	members: { href: string; name: string; avatarUrl: string }[]
}

export default function SponsorGrid({ title, columns, shape, members }: Props) {
	const { linkProps, highlight } = useGridHighlight(`sponsors-${title}`)

	return (
		<MotionConfig reducedMotion="user">
			<ul role="list" className={`isolate m-0 grid list-none gap-px p-px ${columns}`}>
				{members.map(({ href, name, avatarUrl }, index) => (
					<li key={href} className="aspect-square min-w-0 outline outline-border-strong">
						<a
							href={href}
							title={name}
							target="_blank"
							rel="noopener noreferrer"
							{...linkProps(index)}
							className="focus-ring flex size-full items-center justify-center"
						>
							{highlight(index)}
							<img
								src={avatarUrl}
								alt={name}
								width="160"
								height="160"
								loading="lazy"
								className={`aspect-square h-auto w-[52%] object-contain ${shape}`}
							/>
						</a>
					</li>
				))}
			</ul>
		</MotionConfig>
	)
}
