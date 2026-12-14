const freshFor = 60 * 60 * 1000
const retryAfter = 5 * 60 * 1000

function cachedCount(url: string, key: string) {
	let count: number | undefined
	let refreshAt = 0
	let pending: Promise<number | undefined> | undefined

	async function refresh() {
		try {
			const response = await fetch(url, {
				signal: AbortSignal.timeout(4000)
			})
			if (!response.ok) throw new Error(`HTTP ${response.status}`)

			const data = (await response.json()) as Record<string, unknown>
			const value = data[key]
			if (
				typeof value !== 'number' ||
				!Number.isSafeInteger(value) ||
				value < 0
			)
				throw new Error(`Invalid ${key}`)

			count = value
			refreshAt = Date.now() + freshFor
		} catch (error) {
			refreshAt = Date.now() + retryAfter
			console.warn(`Could not load ${key}`, error)
		}
		return count
	}

	return () => {
		if (Date.now() < refreshAt) return count
		return (pending ??= refresh().finally(() => {
			pending = undefined
		}))
	}
}

const getStars = cachedCount(
	'https://api.github.com/repos/elysiajs/elysia',
	'stargazers_count'
)
const getDownloads = cachedCount(
	'https://api.npmjs.org/downloads/point/last-month/elysia',
	'downloads'
)

export async function getProjectStats() {
	const [stars, downloads] = await Promise.all([getStars(), getDownloads()])
	return { stars, downloads }
}
