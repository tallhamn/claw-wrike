import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { WrikeClient } from '../../src/client.js';
import { Cache } from '../../src/cache.js';
import type { WrikeFolder, WrikeContact, EnrichedTask } from '../../src/types.js';
import { taskCreate, taskGet, taskUpdate, taskList } from '../../src/commands/tasks.js';
import { commentAdd, commentList } from '../../src/commands/comments.js';

// Tests the CLI command functions (not raw client calls) against the real API.
// This exercises form-encoded body serialization for complex fields:
// dates, responsibles, addResponsibles, removeResponsibles, custom status.

const TOKEN = process.env.WRIKE_TOKEN;
const HOST = process.env.WRIKE_HOST ?? 'www.wrike.com';
const WRITE_ENABLED = process.env.WRIKE_TEST_WRITE === '1';
const describeIf = TOKEN && WRITE_ENABLED ? describe : describe.skip;

describeIf('Integration: CLI command functions (real Wrike API)', () => {
  let client: WrikeClient;
  let cache: Cache;
  let rootFolderId: string;
  let testFolderId: string;
  let myName: string;
  let taskId: string;

  beforeAll(async () => {
    client = new WrikeClient({ token: TOKEN!, host: HOST });
    cache = new Cache(client);

    const accounts = await client.get<{ rootFolderId: string }>('/account');
    rootFolderId = accounts[0].rootFolderId;

    // Find the current user's name for assignee tests
    const contacts = await cache.getContacts();
    const me = contacts.find((c) => c.me === true);
    myName = me ? `${me.firstName} ${me.lastName}`.trim() : '';

    // Create test folder
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const folders = await client.post<WrikeFolder>(
      `/folders/${rootFolderId}/folders`,
      { title: `__claw-wrike-cmd-test-${timestamp}` },
    );
    testFolderId = folders[0].id;
  });

  afterAll(async () => {
    if (testFolderId) {
      try {
        await client.del(`/folders/${testFolderId}`);
      } catch (err) {
        console.error(`Cleanup failed for folder ${testFolderId}:`, err);
      }
    }
  });

  it('taskCreate with assignee, dates, and importance', async () => {
    // Use weekday dates (Tue-Fri) to avoid Wrike shifting to next business day
    const result = await taskCreate(client, cache, {
      folderId: testFolderId,
      title: 'CLI command test task',
      description: 'Testing complex form-encoded fields',
      assignee: myName,
      due: '2026-03-13',
      start: '2026-03-10',
      importance: 'High',
    });

    // Set taskId first so subsequent tests don't cascade-fail
    taskId = result.id;

    expect(result.title).toBe('CLI command test task');
    expect(result.importance).toBe('High');
    expect(result.dates.type).toBe('Planned');
    expect(result.dates.start).toContain('2026-03-10');
    expect(result.dates.due).toContain('2026-03-13');
    expect(result.assigneeNames).toContain(myName);
    expect(result.responsibleIds?.length).toBeGreaterThan(0);
  });

  it('taskGet returns full enriched task', async () => {
    const result = await taskGet(client, cache, taskId);

    expect(result.id).toBe(taskId);
    expect(result.description).toBe('Testing complex form-encoded fields');
    expect(result.assigneeNames).toContain(myName);
    expect(result.customStatusName).toBeDefined();
    // customStatusName should be a resolved name, not a raw ID
    expect(result.customStatusName).not.toMatch(/^[A-Z0-9]{16}$/);
  });

  it('taskUpdate changes title, importance, and dates', async () => {
    const result = await taskUpdate(client, cache, taskId, {
      title: 'Updated CLI test task',
      importance: 'Low',
      due: '2026-04-01',
    });

    expect(result.title).toBe('Updated CLI test task');
    expect(result.importance).toBe('Low');
    expect(result.dates.due).toContain('2026-04-01');
  });

  it('taskUpdate adds and removes assignee', async () => {
    // Remove current assignee
    const afterRemove = await taskUpdate(client, cache, taskId, {
      removeAssignee: myName,
    });
    expect(afterRemove.responsibleIds ?? []).not.toContain(
      (await cache.resolveContactId(myName))!,
    );

    // Add them back
    const afterAdd = await taskUpdate(client, cache, taskId, {
      addAssignee: myName,
    });
    const myId = await cache.resolveContactId(myName);
    expect(afterAdd.responsibleIds).toContain(myId);
    expect(afterAdd.assigneeNames).toContain(myName);
  });

  it('taskList finds the task in the test folder', async () => {
    const results = await taskList(client, cache, {
      folderId: testFolderId,
    });

    const found = results.find((t) => t.id === taskId);
    expect(found).toBeDefined();
    expect(found!.title).toBe('Updated CLI test task');
    expect(found!.assigneeNames).toContain(myName);
  });

  it('taskList filters by assignee name', async () => {
    const results = await taskList(client, cache, {
      folderId: testFolderId,
      assignee: myName,
    });

    expect(results.length).toBeGreaterThan(0);
    expect(results.every((t) => t.assigneeNames?.includes(myName))).toBe(true);
  });

  it('commentAdd and commentList via command functions', async () => {
    const comment = await commentAdd(
      client,
      taskId,
      'CLI command integration test comment',
    );
    expect(comment.text).toBe('CLI command integration test comment');

    const comments = await commentList(client, cache, taskId);
    const found = comments.find((c) => c.id === comment.id);
    expect(found).toBeDefined();
    expect(found!.authorName).toBe(myName);
  });

  it('taskCreate dry-run does not create anything', async () => {
    const before = await taskList(client, cache, { folderId: testFolderId });

    const result = await taskCreate(client, cache, {
      folderId: testFolderId,
      title: 'This should not exist',
      dryRun: true,
    });

    expect((result as any).dryRun).toBe(true);
    expect((result as any).method).toBe('POST');

    const after = await taskList(client, cache, { folderId: testFolderId });
    expect(after.length).toBe(before.length);
  });
});
