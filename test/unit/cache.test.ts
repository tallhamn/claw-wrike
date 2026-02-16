import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WrikeClient } from '../../src/client.js';
import { Cache } from '../../src/cache.js';
import { mockFetch } from '../mock-fetch.js';
import {
  CONTACTS,
  SPACES,
  WORKFLOWS,
  CUSTOM_FIELDS,
  wrikeResponse,
} from '../fixtures.js';

const TEST_CONFIG = { token: 'test-token', host: 'www.wrike.com' };

// Override cache dir to a temp location so tests don't touch ~/.claw-wrike
vi.mock('../../src/config.js', () => ({
  getCacheDir: () => '/tmp/claw-wrike-test-cache-' + process.pid,
}));

describe('Cache', () => {
  let client: WrikeClient;

  beforeEach(() => {
    mockFetch([
      {
        method: 'GET',
        pathPattern: '/api/v4/contacts',
        response: wrikeResponse('contacts', CONTACTS),
      },
      {
        method: 'GET',
        pathPattern: /\/api\/v4\/(spaces\/[^/]+\/)?workflows/,
        response: wrikeResponse('workflows', WORKFLOWS),
      },
      {
        method: 'GET',
        pathPattern: /\/api\/v4\/spaces(\?|$)/,
        response: wrikeResponse('spaces', SPACES),
      },
      {
        method: 'GET',
        pathPattern: '/api/v4/customfields',
        response: wrikeResponse('customfields', CUSTOM_FIELDS),
      },
    ]);
    client = new WrikeClient(TEST_CONFIG);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // Clean up temp cache files
    try {
      const { rmSync } = require('node:fs');
      rmSync('/tmp/claw-wrike-test-cache-' + process.pid, {
        recursive: true,
        force: true,
      });
    } catch {}
  });

  describe('resolveContactName', () => {
    it('resolves a known contact ID to full name', async () => {
      const cache = new Cache(client);
      const name = await cache.resolveContactName('KUABMHYA');
      expect(name).toBe('Jane Doe');
    });

    it('returns the ID unchanged for unknown contacts', async () => {
      const cache = new Cache(client);
      const name = await cache.resolveContactName('UNKNOWN');
      expect(name).toBe('UNKNOWN');
    });
  });

  describe('resolveContactId', () => {
    it('resolves by first name', async () => {
      const cache = new Cache(client);
      const id = await cache.resolveContactId('Jane');
      expect(id).toBe('KUABMHYA');
    });

    it('resolves by full name (case-insensitive)', async () => {
      const cache = new Cache(client);
      const id = await cache.resolveContactId('bob smith');
      expect(id).toBe('KUABMHYB');
    });

    it('resolves by email', async () => {
      const cache = new Cache(client);
      const id = await cache.resolveContactId('jane@example.com');
      expect(id).toBe('KUABMHYA');
    });

    it('resolves by exact ID', async () => {
      const cache = new Cache(client);
      const id = await cache.resolveContactId('KUABMHYB');
      expect(id).toBe('KUABMHYB');
    });

    it('returns null for no match', async () => {
      const cache = new Cache(client);
      const id = await cache.resolveContactId('nonexistent');
      expect(id).toBeNull();
    });
  });

  describe('resolveCustomStatusName', () => {
    it('resolves a custom status ID to name', async () => {
      const cache = new Cache(client);
      const name = await cache.resolveCustomStatusName('IEABMHYJMAACTIVE');
      expect(name).toBe('In Progress');
    });

    it('returns the ID for unknown statuses', async () => {
      const cache = new Cache(client);
      const name = await cache.resolveCustomStatusName('UNKNOWN');
      expect(name).toBe('UNKNOWN');
    });
  });

  describe('resolveCustomFieldName', () => {
    it('resolves a custom field ID to title', async () => {
      const cache = new Cache(client);
      const name = await cache.resolveCustomFieldName('IEABMHYCF1');
      expect(name).toBe('Priority Label');
    });
  });

  describe('resolveCustomFieldId', () => {
    it('resolves a field name to ID (case-insensitive)', async () => {
      const cache = new Cache(client);
      const id = await cache.resolveCustomFieldId('story points');
      expect(id).toBe('IEABMHYCF2');
    });

    it('returns null for no match', async () => {
      const cache = new Cache(client);
      const id = await cache.resolveCustomFieldId('nonexistent');
      expect(id).toBeNull();
    });
  });
});
