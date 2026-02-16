import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WrikeClient } from '../../src/client.js';
import { Cache } from '../../src/cache.js';
import { mockFetch } from '../mock-fetch.js';
import {
  TASKS,
  CONTACTS,
  SPACES,
  WORKFLOWS,
  CUSTOM_FIELDS,
  wrikeResponse,
} from '../fixtures.js';
import {
  taskList,
  taskGet,
  taskCreate,
  taskUpdate,
  taskByPermalink,
} from '../../src/commands/tasks.js';

const TEST_CONFIG = { token: 'test-token', host: 'www.wrike.com' };

vi.mock('../../src/config.js', () => ({
  getCacheDir: () => '/tmp/claw-wrike-test-cache-' + process.pid,
}));

describe('Task commands', () => {
  let client: WrikeClient;
  let cache: Cache;

  beforeEach(() => {
    mockFetch([
      {
        method: 'GET',
        pathPattern: /\/api\/v4\/tasks\?/,
        response: wrikeResponse('tasks', TASKS),
      },
      {
        method: 'GET',
        pathPattern: /\/api\/v4\/tasks\/IEABMHYT1/,
        response: wrikeResponse('tasks', [TASKS[0]]),
      },
      {
        method: 'GET',
        pathPattern: /\/api\/v4\/folders\/IEABMHYF2\/tasks/,
        response: wrikeResponse('tasks', TASKS),
      },
      {
        method: 'POST',
        pathPattern: '/api/v4/folders/IEABMHYF2/tasks',
        response: wrikeResponse('tasks', [TASKS[0]]),
      },
      {
        method: 'PUT',
        pathPattern: '/api/v4/tasks/IEABMHYT1',
        response: wrikeResponse('tasks', [TASKS[0]]),
      },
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
    cache = new Cache(client);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    try {
      const { rmSync } = require('node:fs');
      rmSync('/tmp/claw-wrike-test-cache-' + process.pid, {
        recursive: true,
        force: true,
      });
    } catch {}
  });

  describe('taskList', () => {
    it('returns enriched tasks with resolved names', async () => {
      const result = await taskList(client, cache, {});

      expect(result).toHaveLength(2);
      expect(result[0].title).toBe('Fix login bug');
      expect(result[0].assigneeNames).toEqual(['Jane Doe']);
      expect(result[0].customStatusName).toBe('In Progress');
    });

    it('filters by folder ID', async () => {
      const result = await taskList(client, cache, {
        folderId: 'IEABMHYF2',
      });

      expect(result).toHaveLength(2);
    });

    it('resolves assignee name to ID for filtering', async () => {
      const result = await taskList(client, cache, { assignee: 'Jane' });
      expect(result).toHaveLength(2);
    });

    it('throws if assignee name not found', async () => {
      await expect(
        taskList(client, cache, { assignee: 'nobody' }),
      ).rejects.toThrow('Contact not found: nobody');
    });
  });

  describe('taskGet', () => {
    it('returns a single enriched task', async () => {
      const result = await taskGet(client, cache, 'IEABMHYT1');

      expect(result.id).toBe('IEABMHYT1');
      expect(result.assigneeNames).toEqual(['Jane Doe']);
      expect(result.customStatusName).toBe('In Progress');
      expect(result.customFieldsResolved).toEqual([
        { id: 'IEABMHYCF1', name: 'Priority Label', value: 'P1' },
      ]);
    });
  });

  describe('taskCreate', () => {
    it('creates a task with resolved assignee', async () => {
      const result = await taskCreate(client, cache, {
        folderId: 'IEABMHYF2',
        title: 'New task',
        assignee: 'Jane',
      });

      expect(result.title).toBe('Fix login bug'); // mock returns fixture
    });

    it('dry run returns request details without HTTP call', async () => {
      const result = await taskCreate(client, cache, {
        folderId: 'IEABMHYF2',
        title: 'Dry run task',
        dryRun: true,
      });

      expect((result as any).dryRun).toBe(true);
      expect((result as any).method).toBe('POST');
    });
  });

  describe('taskUpdate', () => {
    it('updates a task', async () => {
      const result = await taskUpdate(client, cache, 'IEABMHYT1', {
        title: 'Updated title',
      });

      expect(result.id).toBe('IEABMHYT1');
    });

    it('dry run shows what would be sent', async () => {
      const result = await taskUpdate(client, cache, 'IEABMHYT1', {
        title: 'Preview',
        dryRun: true,
      });

      expect((result as any).dryRun).toBe(true);
    });
  });

  describe('taskByPermalink', () => {
    it('resolves a permalink to a task', async () => {
      const result = await taskByPermalink(
        client,
        cache,
        'https://www.wrike.com/open.htm?id=100001',
      );

      expect(result.id).toBe('IEABMHYT1');
    });
  });
});
