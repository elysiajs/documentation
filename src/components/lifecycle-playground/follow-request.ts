export function followScrollTarget(
	left: number,
	right: number,
	viewportLeft: number,
	viewportRight: number,
	scrollLeft: number,
	maxScroll: number
) {
	const delta =
		left < viewportLeft || right - left > viewportRight - viewportLeft
			? left - viewportLeft
			: Math.max(0, right - viewportRight)
	const target = Math.max(0, Math.min(maxScroll, scrollLeft + delta))
	return Math.abs(target - scrollLeft) > 2 ? target : null
}
