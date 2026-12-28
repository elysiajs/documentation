import { expect, test } from 'bun:test'
import { followScrollTarget } from './follow-request'

test('follow leaves visible stages alone and moves only enough to reveal an obscured edge', () => {
	expect(followScrollTarget(150, 220, 100, 700, 500, 2000)).toBeNull()
	expect(followScrollTarget(80, 180, 100, 700, 500, 2000)).toBe(480)
	expect(followScrollTarget(680, 750, 100, 700, 500, 2000)).toBe(550)
	expect(followScrollTarget(98, 180, 100, 700, 500, 2000)).toBeNull()
})

test('oversized stages align their start without producing unreachable track scroll targets', () => {
	expect(followScrollTarget(150, 900, 100, 700, 500, 2000)).toBe(550)
	expect(followScrollTarget(0, 50, 100, 700, 20, 2000)).toBe(0)
	expect(followScrollTarget(680, 750, 100, 700, 1980, 2000)).toBe(2000)
	expect(followScrollTarget(680, 750, 100, 700, 2000, 2000)).toBeNull()
})
