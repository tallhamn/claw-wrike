import { vi } from 'vitest';

interface MockRoute {
  method: string;
  pathPattern: RegExp | string;
  response: unknown;
  status?: number;
}

// Intercepts global fetch with canned responses keyed by method + path.
// Unmatched requests throw so tests fail fast if the CLI hits unexpected endpoints.
export function mockFetch(routes: MockRoute[]) {
  const mock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = init?.method ?? 'GET';

    for (const route of routes) {
      const pathMatch =
        typeof route.pathPattern === 'string'
          ? url.includes(route.pathPattern)
          : route.pathPattern.test(url);

      if (route.method === method && pathMatch) {
        const status = route.status ?? 200;
        return new Response(JSON.stringify(route.response), {
          status,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    throw new Error(`Unmocked fetch: ${method} ${url}`);
  });

  vi.stubGlobal('fetch', mock);
  return mock;
}
