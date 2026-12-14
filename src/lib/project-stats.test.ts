import { afterAll, beforeEach, expect, spyOn, test } from 'bun:test'

const request = spyOn(globalThis, 'fetch')
const now = spyOn(Date, 'now')
const warning = spyOn(console, 'warn')
const hour = 60 * 60 * 1000
const fiveMinutes = 5 * 60 * 1000
let moduleId = 0

async function freshLoader(): Promise<typeof import('./project-stats')> {
	return import(`./project-stats.ts?test=${moduleId++}`)
}

beforeEach(() => {
	request.mockReset()
	request.mockRejectedValue(new Error('Unexpected request'))
	now.mockReturnValue(0)
	warning.mockReset()
	warning.mockImplementation(() => {})
})

afterAll(() => {
	request.mockRestore()
	now.mockRestore()
	warning.mockRestore()
})

test('concurrent renders share both requests for an hour after they complete', async () => {
	const { getProjectStats } = await freshLoader()
	request.mockResolvedValueOnce(Response.json({ stargazers_count: 10 }))
	request.mockResolvedValueOnce(Response.json({ downloads: 20 }))

	const renders = Promise.all([getProjectStats(), getProjectStats()])
	expect(request.mock.calls.map(([url]) => url)).toEqual([
		'https://api.github.com/repos/elysiajs/elysia',
		'https://api.npmjs.org/downloads/point/last-month/elysia'
	])
	now.mockReturnValue(1000)
	const first = { stars: 10, downloads: 20 }
	expect(await renders).toEqual([first, first])

	now.mockReturnValue(hour + 999)
	expect(await getProjectStats()).toEqual(first)
	expect(request).toHaveBeenCalledTimes(2)

	now.mockReturnValue(hour + 1000)
	request.mockResolvedValueOnce(Response.json({ stargazers_count: 11 }))
	request.mockResolvedValueOnce(Response.json({ downloads: 21 }))
	expect(await getProjectStats()).toEqual({ stars: 11, downloads: 21 })
	expect(warning).not.toHaveBeenCalled()
})

test('a first failure hides only that count and retries it after five minutes', async () => {
	const { getProjectStats } = await freshLoader()
	request.mockResolvedValueOnce(new Response(null, { status: 503 }))
	request.mockResolvedValueOnce(Response.json({ downloads: 42 }))
	const partial = { stars: undefined, downloads: 42 }
	expect(await getProjectStats()).toEqual(partial)

	now.mockReturnValue(fiveMinutes - 1)
	expect(await getProjectStats()).toEqual(partial)
	expect(request).toHaveBeenCalledTimes(2)

	now.mockReturnValue(fiveMinutes)
	request.mockResolvedValueOnce(Response.json({ stargazers_count: 8 }))
	expect(await getProjectStats()).toEqual({ stars: 8, downloads: 42 })
	expect(request).toHaveBeenCalledTimes(3)
	expect(warning).toHaveBeenCalledTimes(1)
})

test('a failed refresh preserves valid counts, including zero, until retry', async () => {
	const { getProjectStats } = await freshLoader()
	request.mockResolvedValueOnce(Response.json({ stargazers_count: 5 }))
	request.mockResolvedValueOnce(Response.json({ downloads: 0 }))
	const first = { stars: 5, downloads: 0 }
	expect(await getProjectStats()).toEqual(first)

	now.mockReturnValue(hour)
	request.mockRejectedValueOnce(new Error('Timeout'))
	request.mockResolvedValueOnce(Response.json({ downloads: -1 }))
	expect(await getProjectStats()).toEqual(first)
	now.mockReturnValue(hour + fiveMinutes - 1)
	expect(await getProjectStats()).toEqual(first)
	expect(request).toHaveBeenCalledTimes(4)
	expect(warning).toHaveBeenCalledTimes(2)

	now.mockReturnValue(hour + fiveMinutes)
	request.mockResolvedValueOnce(Response.json({ stargazers_count: 6 }))
	request.mockResolvedValueOnce(Response.json({ downloads: 1 }))
	expect(await getProjectStats()).toEqual({ stars: 6, downloads: 1 })
})
