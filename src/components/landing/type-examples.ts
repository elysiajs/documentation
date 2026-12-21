const client = `import { treaty } from '@elysia/eden'
import type { App } from './server'

const api = treaty<App>('localhost:3000')`

export const examples = [
	{
		value: 'eden',
		label: 'Eden Treaty',
		description:
			'Infer type on client from your server like tRPC. Eden Treaty enforce your request/response to match the server type, so you can catch errors at compile time instead of runtime.',
		panes: [
			{
				file: 'server.ts',
				code: `import { Elysia, t } from 'elysia'

const app = new Elysia()
    .post(
        '/books',
        {
            body: t.Object({ title: t.String() })
        },
        ({ body: { title } }) => ({ id: 1, title })
    )
    .listen(3000)

export type App = typeof app`
			},
			{
				file: 'client.ts',
				code: `${client}

const { data, error } = await api.books.post({
    title: 'Alice in Wonderland'
})

if (error) throw error

console.log(data)`,
				target: 'data',
				type: '{ id: number; title: string }'
			}
		]
	},
	{
		value: 'macro',
		label: 'Macros',
		description:
			'Compress your logic into custom primitive and reuse it across routes. Apply your fully type-safe logic in a single line without repeating the same code.',
		panes: [
			{
				file: 'macro.ts',
				code: `import { Elysia } from 'elysia'

export const user = new Elysia({ name: 'auth' })
    .macro({
        auth: {
            derive: async ({ cookie: { token } }) => ({
                user: await getSession(token.value)
            })
        })
    })`
			},
			{
				file: 'server.ts',
				code: `import { Elysia } from 'elysia'
import { user } from './macro'

new Elysia()
    .use(user)
    .get(
        '/user',
        {
            auth: true
        },
        ({ user: { name } }) => name
    )`,
				target: 'name',
				type: 'string'
			}
		]
	},
	{
		value: 'errors',
		label: 'Typed Response',
		description:
			'Return HTTP status and Elysia will infer each response type automatically. Check the status on client, and TypeScript knows exactly what the response type is, so you can handle it accordingly.',
		panes: [
			{
				file: 'server.ts',
				code: `import { Elysia } from 'elysia'

const app = new Elysia()
    .get('/books/:id', ({ params: { id }, status }) => {
        const book = findBook(id)

        if (!book)
            return status(404, { id, detail: 'Not found' })

        return book
    })
    .listen(3000)

export type App = typeof app`
			},
			{
				file: 'client.ts',
				code: `${client}

const { error } = await api.books({ id: 3 }).get()

if (error?.status === 404) {
    const { detail } = error.value

    console.log(detail)
}`,
				target: 'detail',
				type: '"Not found"'
			}
		]
	},
	{
		value: 'on-error',
		label: 'Typed Error',
		description:
			'Even custom error can be typed even from one not related to Elysia. Eden Treaty will infer the error type so you never miss a specific edge case.',
		panes: [
			{
				file: 'server.ts',
				code: `import { Elysia, problem } from 'elysia'

class BookNotFound extends Error {}

const app = new Elysia()
    .onError(BookNotFound, ({ error }) => problem(404, {
        type: 'BOOK_NOT_FOUND'
    }))
    .get('/books/:id', ({ params: { id } }) =>
        findBook(id) ?? new BookNotFound()
    )
    .listen(3000)

export type App = typeof app`
			},
			{
				file: 'client.ts',
				code: `${client}

const { error } = await api.books({ id: 3 }).get()

if (error?.status === 404) {
    const { type } = error.value

    console.log(type)
}`,
				target: 'type',
				type: "'BOOK_NOT_FOUND'"
			}
		]
	},
	{
		value: 'openapi',
		label: 'OpenAPI fromTypes',
		description:
			'Unique feature of Elysia. OpenAPI is automatically typed from TypeScript type. This means you will get full always-in-sync API specification without ever having to write it manually again.',
		panes: [
			{
				file: 'src/index.ts',
				code: `import { Elysia } from 'elysia'
import { openapi, fromTypes } from '@elysia/openapi'

const books = [
    { id: 1, title: 'Alice in Wonderland' },
    { id: 2, title: "Frieren: Beyond Journey's End" }
]

export const app = new Elysia()
    .use(openapi({ references: fromTypes() }))
    .get('/books', () => books)
    .listen(3000)`,
				target: 'books',
				type: '{ id: number; title: string }[]'
			},
			{
				file: 'openapi.json',
				code: `{
  "openapi": "3.1.2",
  "info": {
    "title": "Elysia Documentation",
    "description": "Development documentation",
    "version": "0.0.0"
  },
  "paths": {
    "/books": {
      "get": {
        "responses": {
          "200": {
            "description": "Response for status 200",
            "content": {
              "application/json": {
                "schema": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "required": ["id", "title"],
                    "properties": {
                      "id": { "type": "number" },
                      "title": { "type": "string" }
                    }
                  }
                }
              }
            }
          }
        },
        "operationId": "getBooks"
      }
    }
  },
  "components": { "schemas": {} }
}`
			}
		]
	},
	{
		value: 'test',
		label: 'Typed Test',
		description:
			'Test your routes with treaty(app) without starting a server. TypeScript checks that the missing password causes a type error, and Bun verifies that the route returns 422.',
		panes: [
			{
				file: 'index.ts',
				code: `import { Elysia, t } from 'elysia'

export const app = new Elysia()
    .put(
        '/user',
        {
            body: t.Object({
                username: t.String(),
                password: t.String()
            })
        },
        ({ body }) => body.username
    )`
			},
			{
				file: 'index.test.ts',
				code: `import { expect, test } from 'bun:test'
import { treaty } from '@elysia/eden'
import { app } from './index'

const api = treaty(app)

test('rejects a missing password', async () => {
    const input = { username: 'mika' }

    const { status } = await api.user.put(
        // @ts-expect-error password is required
        input
    )

    expect(status).toBe(422)
})`,
				target: 'input',
				diagnostic:
					"Expected type error: Property 'password' is missing."
			}
		]
	}
] as const
