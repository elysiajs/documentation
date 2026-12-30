import { useId } from 'react'
import {
	IconPlayerPause,
	IconPlayerPlay,
	IconRotateClockwise
} from '@tabler/icons-react'
import { TextMorph } from 'torph/react'
import './playback-label.css'

export function PlaybackLabel({
	label,
	playing,
	replay,
	instant = false,
	size = 15
}: {
	label: string
	playing: boolean
	replay?: boolean
	instant?: boolean
	size?: number
}) {
	const filter = useId()
	return (
		<>
			<svg width="0" height="0" className="absolute" aria-hidden>
				<filter id={filter}>
					<feComponentTransfer>
						<feFuncA type="linear" slope="32" intercept="-12" />
					</feComponentTransfer>
				</filter>
			</svg>
			<span
				aria-hidden
				className="playback-icons grid"
				style={{ filter: `url(#${filter})` }}
				data-instant={instant || undefined}
			>
				<IconPlayerPlay size={size} data-visible={!playing && !replay} />
				<IconPlayerPause size={size} data-visible={playing} />
				{replay !== undefined && (
					<IconRotateClockwise size={size} data-visible={!playing && replay} />
				)}
			</span>
			<span className="playback-text">
				<TextMorph as="span" duration={220} scale={false} disabled={instant}>
					{label}
				</TextMorph>
			</span>
		</>
	)
}
