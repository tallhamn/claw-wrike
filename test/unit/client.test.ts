import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WrikeClient } from '../../src/client.js';
import { mockFetch } from '../mock-fetch.js';
import { ACCOUNT, TASKS, wrikeResponse } from '../fixtures.js';

const TEST_CONFIG = { token: 'test-token-123', host: 'www.wrike.com' };

describe('WrikeClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('get', () => {
    it('sends GET with auth header and returns data array', async () => {
      const mock = mockFetch([
        {
          method: 'GET',
          pathPattern: '/api/v4/account',
          response: wrikeResponse('accounts', [ACCOUNT]),
        },
      ]);

      const client = new WrikeClient(TEST_CONFIG);
      const result = await client.get('/account');

      expect(result).toEqual([ACCOUNT]);
      expect(mock).toHaveBeenCalledOnce();

      const [url, opts] = mock.mock.calls[0];
      expect(url).toContain('https://www.wrike.com/api/v4/account');
      expect(opts.headers.Authorization).toBe('Bearer test-token-123');
    });

    it('serializes array params as JSON in query string', async () => {
      const mock = mockFetch([
        {
          method: 'GET',
          pathPattern: '/api/v4/tasks',
          response: wrikeResponse('tasks', TASKS),
        },
      ]);

      const client = new WrikeClient(TEST_CONFIG);
      await client.get('/tasks', {
        fields: ['responsibleIds', 'customFields'],
        status: 'Active',
      });

      const [url] = mock.mock.calls[0];
      expect(url).toContain('fields=%5B%22responsibleIds%22%2C%22customFields%22%5D');
      expect(url).toContain('status=Active');
    });
  });

  describe('post', () => {
    it('sends form-encoded body for POST', async () => {
      const mock = mockFetch([
        {
          method: 'POST',
          pathPattern: '/api/v4/folders/IEABMHYF2/tasks',
          response: wrikeResponse('tasks', [TASKS[0]]),
        },
      ]);

      const client = new WrikeClient(TEST_CONFIG);
      await client.post('/folders/IEABMHYF2/tasks', {
        title: 'New task',
        responsibles: ['KUABMHYA'],
      });

      const [, opts] = mock.mock.calls[0];
      expect(opts.headers['Content-Type']).toBe(
        'application/x-www-form-urlencoded',
      );
      const body = opts.body as string;
      expect(body).toContain('title=New+task');
      expect(body).toContain('responsibles=%5B%22KUABMHYA%22%5D');
    });
  });

  describe('put', () => {
    it('sends form-encoded body for PUT', async () => {
      const mock = mockFetch([
        {
          method: 'PUT',
          pathPattern: '/api/v4/tasks/IEABMHYT1',
          response: wrikeResponse('tasks', [TASKS[0]]),
        },
      ]);

      const client = new WrikeClient(TEST_CONFIG);
      await client.put('/tasks/IEABMHYT1', { title: 'Updated' });

      const [, opts] = mock.mock.calls[0];
      expect(opts.method).toBe('PUT');
      expect(opts.body).toContain('title=Updated');
    });
  });

  describe('error handling', () => {
    it('throws on non-2xx with Wrike error message', async () => {
      mockFetch([
        {
          method: 'GET',
          pathPattern: '/api/v4/tasks/BADID',
          status: 404,
          response: {
            error: 'not_found',
            errorDescription: 'Resource not found',
          },
        },
      ]);

      const client = new WrikeClient(TEST_CONFIG);
      await expect(client.get('/tasks/BADID')).rejects.toThrow(
        'Wrike API error (404): Resource not found',
      );
    });

    it('throws on 401 with auth error', async () => {
      mockFetch([
        {
          method: 'GET',
          pathPattern: '/api/v4/account',
          status: 401,
          response: {
            error: 'not_authorized',
            errorDescription: 'Invalid token',
          },
        },
      ]);

      const client = new WrikeClient(TEST_CONFIG);
      await expect(client.get('/account')).rejects.toThrow(
        'Wrike API error (401): Invalid token',
      );
    });
  });

  describe('dry run', () => {
    it('returns request details without making HTTP call', async () => {
      const mock = mockFetch([]);

      const client = new WrikeClient(TEST_CONFIG);
      const result = await client.post(
        '/folders/IEABMHYF2/tasks',
        { title: 'Test' },
        { dryRun: true },
      );

      expect(result[0]).toMatchObject({
        dryRun: true,
        method: 'POST',
        body: { title: 'Test' },
      });
      expect(mock).not.toHaveBeenCalled();
    });
  });

  describe('pagination', () => {
    it('follows nextPageToken across pages', async () => {
      const page1 = {
        kind: 'tasks',
        data: [TASKS[0]],
        nextPageToken: 'page2token',
      };
      const page2 = {
        kind: 'tasks',
        data: [TASKS[1]],
      };

      let callCount = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          callCount++;
          const body = callCount === 1 ? page1 : page2;
          return new Response(JSON.stringify(body), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }),
      );

      const client = new WrikeClient(TEST_CONFIG);
      const result = await client.getAll('/tasks');

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('IEABMHYT1');
      expect(result[1].id).toBe('IEABMHYT2');
    });

    it('stops at maxPages limit', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          return new Response(
            JSON.stringify({
              kind: 'tasks',
              data: [TASKS[0]],
              nextPageToken: 'always-more',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }),
      );

      const client = new WrikeClient(TEST_CONFIG);
      const result = await client.getAll('/tasks', undefined, 3);

      // 3 pages max => 3 items (1 per page)
      expect(result).toHaveLength(3);
    });
  });
});
