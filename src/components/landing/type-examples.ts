const client = `import { treaty } from '@elysia/eden'
import type { App } from './server'

const api = treaty<App>('localhost:3000')`

export const examples = [
	{
		value: 'eden',
		label: 'Eden Treaty',
		description:
			'Like tRPC, Eden Treaty infers client types from your server. It checks that requests and responses match the server’s types so you can catch errors at compile time.',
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
			'Wrap your logic in a custom macro and reuse it across routes. Apply it in a single line with full type safety.',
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
			'Return an HTTP status code and Elysia infers the corresponding response type. When you check the status on the client, TypeScript narrows the response type for you.',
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
			'Eden Treaty infers the types of custom errors, even those defined outside Elysia, so you can handle each edge case.',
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
			'Elysia automatically generates an OpenAPI specification from your TypeScript types. Your specification stays in sync with your code without manual updates.',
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
