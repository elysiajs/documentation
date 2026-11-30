---
title: Static Plugin - ElysiaJS
head:
    - - meta
      - property: 'og:title'
        content: Static Plugin - ElysiaJS

    - - meta
      - name: 'description'
        content: Plugin for Elysia that adds support for serving static files/folders for Elysia Server. Start by installing the plugin with "bun add @elysia/static".

    - - meta
      - name: 'og:description'
        content: Plugin for Elysia that adds support for serving static files/folders for Elysia Server. Start by installing the plugin with "bun add @elysia/static".
---

# Static Plugin
This plugin can serve static files/folders for Elysia Server

Install with:
```bash
bun add @elysia/static
```

Then use it:
```typescript
import { Elysia } from 'elysia'
import { staticPlugin } from '@elysia/static'

new Elysia()
    .use(staticPlugin())
    .listen(3000)
```

By default, the static plugin default folder is `public`, and registered with `/public` prefix.

Suppose your project structure is:
```
| - src
  | - index.ts
| - public
  | - takodachi.png
  | - nested
    | - takodachi.png
```

The available path will become:
- /public/takodachi.png
- /public/nested/takodachi.png

## Config
Below is a config which is accepted by the plugin

### assets
@default `"public"`

Path to the folder to expose as static

### prefix
@default `"/public"`

Path prefix to register public files

### ignorePatterns
@default `['.DS_Store', '.git', '.env']`

List of files to ignore from serving as static files

### staticLimit
@default `1024`

By default, the static plugin will register paths to the Router with a static name, if the limits are exceeded, paths will be lazily added to the Router to reduce memory usage.
Tradeoff memory with performance.

### alwaysStatic
@default `true` if `NODE_ENV` is `production`, otherwise `false`

If set to true, static files path will be registered to Router as static routes up to `staticLimit`. Files past the limit are served by a wildcard route instead.

### headers
@default `{}`

Set response headers of files

### indexHTML
@default `true`

If set to true, a request for a directory will be served the `index.html` file inside that directory, for example `/public/docs` serves `public/docs/index.html`.

## Pattern
Below you can find the common patterns to use the plugin.

- [Single File](#single-file)

## Single file
Suppose you want to return just a single file, you can use `file` instead of using the static plugin
```typescript
import { Elysia, file } from 'elysia'

new Elysia()
    .get('/file', file('public/takodachi.png'))
```
