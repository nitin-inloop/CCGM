# Sources we study

The research step of the `ccgu` skill reads this file. For every line the brief touches, it launches one `study` agent on Haiku, unless a fresh note already exists under `.ccgu/memory/`.

Edit this file once per repo. Keep it to what the team really uses.

## Backend SDKs

<!-- one per line: name · docs URL · what we use it for -->
- BackendFoundry · https://github.com/nitin-inloop/Backendfoundry · API security, caching, idempotency, webhooks, observability
- [SDK 2] · [docs URL] · [what we use it for]
- [SDK 3] · [docs URL] · [what we use it for]

## Frontend libraries

- MotionFoundry · https://github.com/nitin-inloop/Motionfoundry · animated React components
- Open Design · [URL] · components and layout
- getdesign.md · [URL] · design system files

## Reference sites

Studied for structure and patterns only. Nothing is copied from them.

- Cursor · https://cursor.com
- Linear · https://linear.app
- YC-style sites · [URLs of the ones you mean]

## Rules

- A note is fresh for 30 days, or until the SDK's major version changes. A fresh note is not studied again.
- Notes live in `.ccgu/memory/sdk/<name>.md` and `.ccgu/memory/sites/<name>.md`. Commit them: the next run and the next teammate start from them.
- One study agent per source. Ten sources is ten small agents, not one large one.
