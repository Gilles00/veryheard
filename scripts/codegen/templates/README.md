# @veryheard/api-client

**Generated. Do not edit.** Every file in this package is written by `pnpm codegen` from the HTTP contract
(`docs/contracts/http/openapi.yaml`, bundled to `build/openapi.json`) and the templates in `scripts/codegen/`.
`pnpm codegen` also compiles `src/` to `dist/` (JavaScript and declarations), which is what the apps import. To change
the client, change the contract or the templates and run `pnpm codegen` (D-115).

```ts
import { createApiClient, getHealth } from '@veryheard/api-client';

const client = createApiClient({ baseUrl: 'https://api.veryheard.com' });
const { data, error } = await getHealth({ client });
```

The package reads no environment: each app passes its own base URL (and, later, the caller's access token).
