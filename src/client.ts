import type { Config } from './config.js';
import type { WrikeResponse } from './types.js';

export type ParamValue = string | string[] | number | boolean | undefined;

class RateLimiter {
  private tokens: number;
  private lastRefill: number;

  constructor(
    private maxTokens: number = 6,
    private refillRate: number = 6,
  ) {
    this.tokens = maxTokens;
    this.lastRefill = Date.now();
  }

  async acquire(): Promise<void> {
    this.refill();
    if (this.tokens < 1) {
      const waitMs = ((1 - this.tokens) / this.refillRate) * 1000;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      this.refill();
    }
    this.tokens -= 1;
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 1000;
    this.tokens = Math.min(
      this.maxTokens,
      this.tokens + elapsed * this.refillRate,
    );
    this.lastRefill = now;
  }
}

export interface RequestOptions {
  params?: Record<string, ParamValue>;
  body?: Record<string, unknown>;
  dryRun?: boolean;
}

export interface DryRunResult {
  dryRun: true;
  method: string;
  url: string;
  body?: Record<string, unknown>;
}

export class WrikeClient {
  private baseUrl: string;
  private rateLimiter = new RateLimiter();

  constructor(private config: Config) {
    this.baseUrl = `https://${config.host}/api/v4`;
  }

  async request<T>(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<WrikeResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);

    // Query params for GET
    if (method === 'GET' && options?.params) {
      for (const [key, value] of Object.entries(options.params)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          url.searchParams.set(key, JSON.stringify(value));
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.config.token}`,
    };

    const fetchOptions: RequestInit = { method, headers };

    // Form-encoded body for POST/PUT (Wrike requires this, not JSON)
    if ((method === 'POST' || method === 'PUT') && options?.body) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      const form = new URLSearchParams();
      for (const [key, value] of Object.entries(options.body)) {
        if (value === undefined || value === null) continue;
        if (typeof value === 'object') {
          form.set(key, JSON.stringify(value));
        } else {
          form.set(key, String(value));
        }
      }
      fetchOptions.body = form.toString();
    }

    // Dry-run: return what would be sent without sending it
    if (options?.dryRun) {
      return {
        kind: 'dryRun',
        data: [
          {
            dryRun: true,
            method,
            url: url.toString(),
            body: options.body,
          } as unknown as T,
        ],
      };
    }

    await this.rateLimiter.acquire();

    let response: Response;
    let retries = 0;
    const maxRetries = 3;

    while (true) {
      response = await fetch(url.toString(), fetchOptions);

      if (response.status === 429 && retries < maxRetries) {
        retries++;
        const backoff = Math.pow(2, retries) * 1000;
        await new Promise((resolve) => setTimeout(resolve, backoff));
        continue;
      }
      break;
    }

    if (!response.ok) {
      const errorBody = await response.text();
      let errorMessage: string;
      try {
        const parsed = JSON.parse(errorBody);
        errorMessage = parsed.errorDescription || parsed.error || errorBody;
      } catch {
        errorMessage = errorBody;
      }
      throw new Error(`Wrike API error (${response.status}): ${errorMessage}`);
    }

    return response.json() as Promise<WrikeResponse<T>>;
  }

  async get<T>(
    path: string,
    params?: Record<string, ParamValue>,
  ): Promise<T[]> {
    const response = await this.request<T>('GET', path, { params });
    return response.data;
  }

  async getAll<T>(
    path: string,
    params?: Record<string, ParamValue>,
    maxPages: number = 10,
  ): Promise<T[]> {
    const allData: T[] = [];
    let pageToken: string | undefined;
    let pages = 0;

    while (pages < maxPages) {
      const response = pageToken
        ? await this.request<T>('GET', path, {
            params: { nextPageToken: pageToken },
          })
        : await this.request<T>('GET', path, { params });

      allData.push(...response.data);

      if (!response.nextPageToken || response.data.length === 0) break;
      pageToken = response.nextPageToken;
      pages++;
    }

    return allData;
  }

  async post<T>(
    path: string,
    body?: Record<string, unknown>,
    options?: { dryRun?: boolean },
  ): Promise<T[]> {
    const response = await this.request<T>('POST', path, {
      body,
      dryRun: options?.dryRun,
    });
    return response.data;
  }

  async put<T>(
    path: string,
    body?: Record<string, unknown>,
    options?: { dryRun?: boolean },
  ): Promise<T[]> {
    const response = await this.request<T>('PUT', path, {
      body,
      dryRun: options?.dryRun,
    });
    return response.data;
  }

  async del<T>(
    path: string,
    options?: { dryRun?: boolean },
  ): Promise<T[]> {
    const response = await this.request<T>('DELETE', path, {
      dryRun: options?.dryRun,
    });
    return response.data;
  }
}
