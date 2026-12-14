import { z } from 'astro/zod'

const sponsorSchema = z
	.object({
		login: z.string().min(1),
		name: z.string().nullable(),
		avatarUrl: z.string().url()
	})
	.transform((sponsor) => ({
		...sponsor,
		name: sponsor.name ?? sponsor.login
	}))

const sponsorshipSchema = z.object({
	privacyLevel: z.literal('PUBLIC'),
	sponsorEntity: sponsorSchema,
	createdAt: z.string().datetime(),
	tier: z.object({
		isOneTime: z.boolean(),
		monthlyPriceInDollars: z.number().finite().nonnegative()
	})
})

const responseSchema = z.object({
	errors: z.array(z.unknown()).optional(),
	data: z.object({
		user: z.object({
			sponsorshipsAsMaintainer: z.object({
				nodes: z.array(z.unknown()),
				pageInfo: z.object({
					hasNextPage: z.boolean(),
					endCursor: z.string().nullable()
				})
			})
		})
	})
})

export type Sponsor = z.infer<typeof sponsorSchema>

type SponsorGroups = {
	gold: Sponsor[]
	silver: Sponsor[]
	individual: Sponsor[]
	smol: Sponsor[]
}

let groups: Promise<SponsorGroups> | undefined

export function getSponsorGroups(): Promise<SponsorGroups> {
	return (groups ??= loadSponsors())
}

export async function getSponsors(): Promise<Sponsor[]> {
	return (await getSponsorGroups()).gold
}

async function loadPage(token: string, after: string | null) {
	const response = await fetch('https://api.github.com/graphql', {
		method: 'POST',
		headers: {
			Authorization: `bearer ${token}`,
			'Content-Type': 'application/json'
		},
		signal: AbortSignal.timeout(10_000),
		body: JSON.stringify({
			variables: { after },
			query: `query($after: String) {
				user(login: "saltyaom") {
					sponsorshipsAsMaintainer(first: 100, activeOnly: true, after: $after) {
						pageInfo { hasNextPage endCursor }
						nodes {
							privacyLevel
							sponsorEntity {
								... on User { login name avatarUrl }
								... on Organization { login name avatarUrl }
							}
							createdAt
							tier { isOneTime monthlyPriceInDollars }
						}
					}
				}
			}`
		})
	})
	if (!response.ok) throw new Error('GitHub request failed')

	const body: unknown = await response.json()
	const result = responseSchema.safeParse(body)
	if (!result.success || result.data.errors?.length)
		throw new Error('Invalid GitHub response')

	return result.data.data.user.sponsorshipsAsMaintainer
}

async function loadSponsors(): Promise<SponsorGroups> {
	const token = import.meta.env?.GITHUB_TOKEN ?? process.env.GITHUB_TOKEN
	if (!token) {
		console.warn('Sponsors unavailable: GITHUB_TOKEN is not set')
		return { gold: [], silver: [], individual: [], smol: [] }
	}

	try {
		const sponsors: z.infer<typeof sponsorshipSchema>[] = []
		const seen = new Set<string>()
		let after: string | null = null
		while (true) {
			const { nodes, pageInfo } = await loadPage(token, after)
			for (const node of nodes) {
				const result = sponsorshipSchema.safeParse(node)
				if (!result.success) continue
				const { tier, sponsorEntity } = result.data
				if (!tier.isOneTime && sponsorEntity.login !== 'l2D')
					sponsors.push(result.data)
			}

			if (!pageInfo.hasNextPage) break
			after = pageInfo.endCursor
			if (!after || seen.has(after))
				throw new Error('Invalid GitHub cursor')
			seen.add(after)
		}

		sponsors.sort(
			(a, b) =>
				b.tier.monthlyPriceInDollars - a.tier.monthlyPriceInDollars ||
				Date.parse(a.createdAt) - Date.parse(b.createdAt)
		)
		const gold: Sponsor[] = []
		const silver: Sponsor[] = []
		const individual: Sponsor[] = []
		const smol: Sponsor[] = []
		for (const { tier, sponsorEntity } of sponsors) {
			const price = tier.monthlyPriceInDollars
			if (price >= 200) gold.push(sponsorEntity)
			else if (price >= 75) silver.push(sponsorEntity)
			else if (price > 9) individual.push(sponsorEntity)
			else smol.push(sponsorEntity)
		}
		return { gold, silver, individual, smol }
	} catch {
		console.warn('Sponsors unavailable: GitHub sponsor request failed')
		return { gold: [], silver: [], individual: [], smol: [] }
	}
}
