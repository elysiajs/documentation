export const techEmpowerSource = 'https://www.techempower.com/benchmarks/#section=data-r23&test=json'
export const inHouseSource = 'https://github.com/SaltyAom/bun-http-benchmark/tree/f9bde1cd34720a8ad382689e7740d21d4d9abc26#results'

export const techEmpowerRound23 = [
	{ label: 'Axum', detail: 'Rust', value: 2_709_794 },
	{ label: 'Elysia', detail: 'Bun', value: 1_837_294 },
	{ label: 'Echo', detail: 'Go', value: 855_437 },
	{ label: 'Fastify', detail: 'Node.js', value: 844_960 },
	{ label: 'Hono', detail: 'Node.js', value: 740_451 },
	{ label: 'Koa', detail: 'Node.js', value: 572_932 },
	{ label: 'Fiber', detail: 'Go', value: 542_699 },
	{ label: 'Rocket', detail: 'Rust', value: 540_665 },
	{ label: 'Gin', detail: 'Go', value: 498_192 },
	{ label: 'FastAPI', detail: 'Python', value: 354_899 },
	{ label: 'Spring', detail: 'Java', value: 328_412 },
	{ label: 'Express', detail: 'Node.js', value: 224_163 },
	{ label: 'Rails', detail: 'Ruby', value: 203_337 },
	{ label: 'NestJS', detail: 'Node.js', value: 192_830 },
	{ label: 'Django', detail: 'Python', value: 167_280 },
	{ label: 'Laravel', detail: 'PHP', value: 26_901 }
]

export const ownThroughput = [
	{ label: 'Bun', detail: 'Bun', value: 80_026.277 },
	{ label: 'Elysia', detail: 'Bun', value: 78_681.93 },
	{ label: 'Elysia AOT', detail: 'Bun', value: 78_469.659 },
	{ label: 'Bun (Web Standard)', detail: 'Bun', value: 70_250.713 },
	{ label: 'h3', detail: 'Bun', value: 69_843.206 },
	{ label: 'Hono', detail: 'Bun', value: 68_973.018 },
	{ label: 'Effect', detail: 'Bun', value: 52_855.218 },
	{ label: 'Fastify', detail: 'Bun', value: 41_735.706 },
	{ label: 'ultimate-express', detail: 'Node.js', value: 40_531.745 },
	{ label: 'HyperExpress', detail: 'Node.js', value: 39_009.825 },
	{ label: 'Express', detail: 'Bun', value: 26_636.177 },
	{ label: 'hapi', detail: 'Node.js', value: 19_815.344 },
	{ label: 'Koa', detail: 'Node.js', value: 15_527.959 },
	{ label: 'AdonisJS', detail: 'Node.js', value: 14_048.232 },
	{ label: 'NestJS', detail: 'Node.js', value: 12_873.09 },
	{ label: 'Oak', detail: 'Deno', value: 9_613.059 },
	{ label: 'Acorn', detail: 'Deno', value: 7_237.057 }
]

export const ownMemory = [
	{ label: 'Elysia', detail: 'Bun', value: 40.1 },
	{ label: 'h3', detail: 'Bun', value: 49.7 },
	{ label: 'Hono', detail: 'Bun', value: 50.7 },
	{ label: 'Effect', detail: 'Bun', value: 58.7 },
	{ label: 'Express', detail: 'Bun', value: 151.1 },
	{ label: 'Fastify', detail: 'Bun', value: 172.5 },
	{ label: 'Elysia', detail: 'Node', value: 183.5 },
	{ label: 'Fastify', detail: 'Node', value: 187.3 },
	{ label: 'Hono', detail: 'Node', value: 188.6 },
	{ label: 'h3', detail: 'Node', value: 190.2 },
	{ label: 'Koa', detail: 'Node', value: 198.3 },
	{ label: 'Effect', detail: 'Node', value: 201.6 },
	{ label: 'Express', detail: 'Node', value: 213.9 },
	{ label: 'Adonis', detail: 'Node', value: 214.9 },
	{ label: 'Nest', detail: 'Node', value: 218.4 }
]

export const runtimeBenchmarks = [
	{ label: 'Bun.serve', runtime: 'Bun', users: 84_000, requests: 21_469 },
	{ label: 'Elysia', runtime: 'Bun', users: 76_000, requests: 19_502 },
	{ label: 'H3', runtime: 'Bun', users: 68_000, requests: 17_353 },
	{ label: 'Hono', runtime: 'Bun', users: 68_000, requests: 17_273 },
	{ label: 'Fastify', runtime: 'Bun', users: 67_000, requests: 17_164 },
	{ label: 'Express', runtime: 'Bun', users: 62_000, requests: 15_993 },
	{ label: 'uWebSockets.js', runtime: 'Node', users: 52_000, requests: 13_660 },
	{ label: 'Hono', runtime: 'Deno', users: 48_000, requests: 12_230 },
	{ label: 'Fastify', runtime: 'Node', users: 46_000, requests: 12_181 },
	{ label: 'ultimate-express', runtime: 'Node', users: 46_000, requests: 12_080 },
	{ label: 'Deno.serve', runtime: 'Deno', users: 44_000, requests: 11_150 },
	{ label: 'node:http', runtime: 'Node', users: 42_000, requests: 11_099 },
	{ label: 'Express', runtime: 'Node', users: 40_000, requests: 10_530 },
	{ label: 'H3', runtime: 'Node', users: 40_000, requests: 10_587 },
	{ label: 'Elysia', runtime: 'Node', users: 40_000, requests: 10_520 },
	{ label: 'Oak', runtime: 'Deno', users: 40_000, requests: 10_116 },
	{ label: 'Hono', runtime: 'Node', users: 39_000, requests: 10_298 },
	{ label: 'Koa', runtime: 'Node', users: 39_000, requests: 10_282 },
	{ label: 'NestJS + Fastify', runtime: 'Node', users: 38_000, requests: 10_030 },
	{ label: 'NestJS + Express', runtime: 'Node', users: 34_000, requests: 8_955 },
	{ label: 'Fastify (npm compat)', runtime: 'Deno', users: 32_000, requests: 8_219 },
	{ label: 'Express (npm compat)', runtime: 'Deno', users: 24_000, requests: 6_288 }
] as const

export const throughput = [
	{ label: 'Elysia', detail: 'Bun 2.0.0-exp.60', value: 210_411, highlight: true },
	{ label: 'Hono', detail: 'Bun 4.12.28', value: 168_275 },
	{ label: 'Fastify', detail: 'Node 5.10.0', value: 101_360 },
	{ label: 'Elysia', detail: 'Node 2.0.0-exp.60', value: 93_845, highlight: true },
	{ label: 'Hono', detail: 'Node 4.12.28', value: 86_129 },
	{ label: 'Effect HTTP', detail: 'Bun 4.0.0-beta.102', value: 88_936 },
	{ label: 'Effect HTTP', detail: 'Node 4.0.0-beta.102', value: 59_958 },
	{ label: 'Koa', detail: 'Node 3.2.1', value: 43_294 },
	{ label: 'Express', detail: 'Node 5.2.1', value: 42_974 },
	{ label: 'Adonis', detail: 'Node 5.8.0', value: 36_557 },
	{ label: 'Nest', detail: 'Node 10.2.8', value: 31_675 }
]

export const startupAt25Routes = [
	{ label: 'Hono', value: 21 },
	{ label: 'Elysia', value: 24 },
	{ label: 'Elysia + TypeBox', value: 28, highlight: true },
	{ label: 'Hono + Zod', value: 33 },
	{ label: 'Elysia + Zod', value: 38 },
	{ label: 'Express', value: 61 },
	{ label: 'Express + Zod', value: 72 },
	{ label: 'Fastify', value: 90 },
	{ label: 'Fastify + Zod', value: 93 }
]

export const bundleFrameworks = [
	{ label: 'Hono', detail: '4.12.28', value: 21 },
	{ label: 'h3', detail: '2.0.1-rc.26', value: 103 },
	{ label: 'Elysia AOT', detail: '2.0.0-rc.9', value: 94, highlight: true },
	{ label: 'Elysia', detail: '2.0.0-rc.9', value: 155, highlight: true },
	{ label: 'Effect HTTP Node', detail: '4.0.0-beta.102', value: 357 },
	{ label: 'Express', detail: '5.2.1', value: 603 },
	{ label: 'Koa', detail: '3.2.1', value: 554 },
	{ label: 'Fastify', detail: '5.10.0', value: 729 },
	{ label: 'Adonis', detail: '5.8.0', value: 1200, display: '1.2 MB' },
	{ label: 'Nest', detail: '10.2.8', value: 1300, display: '1.3 MB' }
]

export const memoryBeforeAfterLoadtest = [
	{ label: 'Elysia', detail: 'Bun', value: 42.2, secondaryValue: 53.5 },
	{ label: 'h3', detail: 'Bun', value: 38.6, secondaryValue: 55.0 },
	{ label: 'Hono', detail: 'Bun', value: 38.6, secondaryValue: 55.0 },
	{ label: 'Effect', detail: 'Bun', value: 52.9, secondaryValue: 81.4 },
	{ label: 'Elysia', detail: 'Node', value: 109.4, secondaryValue: 178.1 },
	{ label: 'Express', detail: 'Bun', value: 69.0, secondaryValue: 183.9 },
	{ label: 'Effect', detail: 'Node', value: 109.9, secondaryValue: 190.5 },
	{ label: 'h3', detail: 'Node', value: 101.5, secondaryValue: 202.7 },
	{ label: 'Adonis', detail: 'Node', value: 122.6, secondaryValue: 216.8 },
	{ label: 'Koa', detail: 'Node', value: 111.6, secondaryValue: 217.4 },
	{ label: 'Nest', detail: 'Node', value: 135.4, secondaryValue: 221.7 },
	{ label: 'Hono', detail: 'Node', value: 114.5, secondaryValue: 226.0 },
	{ label: 'Fastify', detail: 'Node', value: 110.6, secondaryValue: 226.5 },
	{ label: 'Express', detail: 'Node', value: 104.3, secondaryValue: 238.4 }
]
