import { afterAll, afterEach, beforeEach, expect, spyOn, test } from 'bun:test'

const token = 'test-token-never-log'
const originalToken = process.env.GITHUB_TOKEN
const request = spyOn(globalThis, 'fetch')
const warning = spyOn(console, 'warn')
let moduleId = 0

async function freshLoader(): Promise<typeof import('./sponsors')> {
	return import(`./sponsors.ts?test=${moduleId++}`)
}

beforeEach(() => {
	process.env.GITHUB_TOKEN = token
	request.mockReset()
	request.mockRejectedValue(new Error('Unexpected request'))
	warning.mockReset()
	warning.mockImplementation(() => {})
})

afterEach(() => {
	if (originalToken === undefined) delete process.env.GITHUB_TOKEN
	else process.env.GITHUB_TOKEN = originalToken
})

afterAll(() => {
	request.mockRestore()
	warning.mockRestore()
})

function sponsorship(
	login: string,
	monthlyPriceInDollars = 200,
	createdAt = '2026-01-01T00:00:00Z',
	isOneTime = false,
	name: string | null = login
) {
	return {
		privacyLevel: 'PUBLIC',
		sponsorEntity: {
			login,
			name,
			avatarUrl: `https://avatars.githubusercontent.com/${login}`
		},
		createdAt,
		tier: { isOneTime, monthlyPriceInDollars }
	}
}

function response(
	nodes: unknown[],
	hasNextPage = false,
	endCursor: string | null = null
) {
	const pageInfo = { hasNextPage, endCursor }
	return { data: { user: { sponsorshipsAsMaintainer: { nodes, pageInfo } } } }
}

test('the sidebar shows recurring sponsors from $200, highest tier then longest supporter first', async () => {
	request.mockResolvedValue(
		Response.json(
			response([
				sponsorship('newer', 200, '2026-02-01T00:00:00Z'),
				sponsorship('below', 199),
				sponsorship('l2D', 1000),
				sponsorship('one-time', 1000, undefined, true),
				null,
				{ sponsorEntity: null },
				{ ...sponsorship('no-tier'), tier: null },
				{ ...sponsorship('bad-date'), createdAt: 'invalid' },
				sponsorship('older', 200, '2025-01-01T00:00:00Z', false, null),
				sponsorship('highest', 500, undefined, false, 'Highest sponsor')
			])
		)
	)
	const { getSponsors } = await freshLoader()

	expect(await getSponsors()).toEqual([
		{
			login: 'highest',
			name: 'Highest sponsor',
			avatarUrl: 'https://avatars.githubusercontent.com/highest'
		},
		{
			login: 'older',
			name: 'older',
			avatarUrl: 'https://avatars.githubusercontent.com/older'
		},
		{
			login: 'newer',
			name: 'newer',
			avatarUrl: 'https://avatars.githubusercontent.com/newer'
		}
	])
	expect(warning).not.toHaveBeenCalled()
})

test('only public recurring sponsors appear once at the correct tier boundaries', async () => {
	request.mockResolvedValue(
		Response.json(
			response([
				sponsorship('gold', 200),
				sponsorship('below-gold', 199),
				sponsorship('silver', 75),
				sponsorship('below-silver', 74),
				sponsorship('above-nine', 9.01),
				sponsorship('nine', 9),
				sponsorship('small', 1),
				{ ...sponsorship('private', 500), privacyLevel: 'PRIVATE' },
				{ ...sponsorship('unspecified', 50), privacyLevel: undefined },
				{
					...sponsorship('private-small', 10),
					privacyLevel: 'PRIVATE'
				},
				sponsorship('l2D', 30),
				sponsorship('once', 99, undefined, true)
			])
		)
	)
	const { getSponsorGroups } = await freshLoader()
	const { gold, silver, individual, smol } = await getSponsorGroups()
	expect(gold.map((s) => s.login)).toEqual(['gold'])
	expect(silver.map((s) => s.login)).toEqual(['below-gold', 'silver'])
	expect(individual.map((s) => s.login)).toEqual([
		'below-silver',
		'above-nine'
	])
	expect(smol.map((s) => s.login)).toEqual(['nine', 'small'])
})

test('all page renders share one authenticated active sponsorship request', async () => {
	request.mockResolvedValue(Response.json(response([sponsorship('sponsor')])))
	const { getSponsors, getSponsorGroups } = await freshLoader()
	const results = await Promise.all([
		getSponsors(),
		getSponsors(),
		getSponsorGroups()
	])

	expect(results[0]).toEqual(results[1])
	expect(results[2].gold).toBe(results[0])
	expect(await getSponsors()).toEqual(results[0])
	expect(request).toHaveBeenCalledTimes(1)
	const [url, options] = request.mock.calls[0]!
	expect(url).toBe('https://api.github.com/graphql')
	expect(options?.method).toBe('POST')
	expect(options?.headers).toEqual({
		Authorization: `bearer ${token}`,
		'Content-Type': 'application/json'
	})
	expect(JSON.parse(String(options?.body))).toMatchObject({
		query: expect.stringContaining('user(login: "saltyaom")')
	})
	expect(options?.body).toContain('first: 100, activeOnly: true')
	expect(options?.body).toContain('privacyLevel')
	expect(options?.body).toContain('... on User')
	expect(options?.body).toContain('... on Organization')
	expect(options?.signal).toBeInstanceOf(AbortSignal)
})

test('tiers sort across pages fetched using the previous end cursor', async () => {
	request.mockResolvedValueOnce(
		Response.json(
			response(
				[sponsorship('first'), sponsorship('small', 75)],
				true,
				'next'
			)
		)
	)
	request.mockResolvedValueOnce(
		Response.json(
			response([sponsorship('top', 500), sponsorship('large', 100)])
		)
	)
	const { getSponsorGroups, getSponsors } = await freshLoader()
	const { gold, silver } = await getSponsorGroups()
	expect(gold.map((s) => s.login)).toEqual(['top', 'first'])
	expect(silver.map((s) => s.login)).toEqual(['large', 'small'])
	expect(await getSponsors()).toBe(gold)
	expect(request).toHaveBeenCalledTimes(2)
	const body = JSON.parse(String(request.mock.calls[1]![1]?.body))
	expect(body.query).toContain('after: $after')
	expect(body.query).toContain('pageInfo { hasNextPage endCursor }')
	expect(body.variables.after).toBe('next')
})

test('missing or repeated cursors and later failures discard every partial tier', async () => {
	for (const failure of [
		Response.json(response([], true, null)),
		Response.json(response([], true, 'next')),
		new Response(null, { status: 503 })
	]) {
		request.mockResolvedValueOnce(
			Response.json(
				response(
					[sponsorship('featured'), sponsorship('supporter', 5)],
					true,
					'next'
				)
			)
		)
		request.mockResolvedValueOnce(failure)
		const { getSponsorGroups, getSponsors } = await freshLoader()
		expect(await getSponsorGroups()).toEqual({
			gold: [],
			silver: [],
			individual: [],
			smol: []
		})
		expect(await getSponsors()).toEqual([])
	}
	expect(request).toHaveBeenCalledTimes(6)
	expect(warning).toHaveBeenCalledTimes(3)
})

test('a build without a token hides sponsors and warns once without sending a request', async () => {
	delete process.env.GITHUB_TOKEN
	const { getSponsors } = await freshLoader()

	expect(await Promise.all([getSponsors(), getSponsors()])).toEqual([[], []])
	expect(request).not.toHaveBeenCalled()
	expect(warning).toHaveBeenCalledTimes(1)
	expect(warning.mock.calls.flat().join(' ')).toContain(
		'GITHUB_TOKEN is not set'
	)
})

test('GitHub failures hide sponsors without exposing response or error details', async () => {
	for (const failedResponse of [
		new Response(token, { status: 401 }),
		Response.json({
			...response([sponsorship('partial')]),
			errors: [{ message: token }]
		}),
		Response.json({ data: null }),
		Response.json({ data: { user: { sponsorshipsAsMaintainer: {} } } }),
		new Response('not JSON')
	]) {
		request.mockResolvedValue(failedResponse)
		const { getSponsors } = await freshLoader()
		expect(await getSponsors()).toEqual([])
		expect(await getSponsors()).toEqual([])
	}
	request.mockRejectedValue(new Error(token))
	const { getSponsors } = await freshLoader()
	expect(await getSponsors()).toEqual([])
	expect(request).toHaveBeenCalledTimes(6)
	expect(warning).toHaveBeenCalledTimes(6)
	expect(warning.mock.calls.flat().join(' ')).not.toContain(token)
})
