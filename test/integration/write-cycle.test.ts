import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { WrikeClient } from '../../src/client.js';
import { Cache } from '../../src/cache.js';
import type {
  WrikeFolder,
  WrikeTask,
  WrikeComment,
} from '../../src/types.js';

// Skip if no token or if WRIKE_TEST_WRITE is not explicitly set.
// This is an extra safety gate — you must opt in to write tests.
const TOKEN = process.env.WRIKE_TOKEN;
const HOST = process.env.WRIKE_HOST ?? 'www.wrike.com';
const WRITE_ENABLED = process.env.WRIKE_TEST_WRITE === '1';
const describeIf = TOKEN && WRITE_ENABLED ? describe : describe.skip;

describeIf('Integration: write cycle (real Wrike API)', () => {
  let client: WrikeClient;
  let cache: Cache;
  let rootFolderId: string;
  let testFolderId: string;
  let testTaskId: string;
  let testCommentId: string;

  beforeAll(async () => {
    client = new WrikeClient({ token: TOKEN!, host: HOST });
    cache = new Cache(client);

    // Get root folder ID for creating our test folder
    const accounts = await client.get<{ rootFolderId: string }>('/account');
    rootFolderId = accounts[0].rootFolderId;
  });

  afterAll(async () => {
    // Cleanup: delete the test folder (and everything inside it)
    if (testFolderId) {
      try {
        await client.del(`/folders/${testFolderId}`);
      } catch (err) {
        console.error(`Cleanup failed for folder ${testFolderId}:`, err);
      }
    }
  });

  it('creates a test folder', async () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const folders = await client.post<WrikeFolder>(
      `/folders/${rootFolderId}/folders`,
      { title: `__claw-wrike-test-${timestamp}` },
    );

    expect(folders).toHaveLength(1);
    expect(folders[0].title).toContain('__claw-wrike-test-');
    testFolderId = folders[0].id;
  });

  it('creates a task in the test folder', async () => {
    const tasks = await client.post<WrikeTask>(
      `/folders/${testFolderId}/tasks`,
      {
        title: 'Integration test task',
        description: 'Created by claw-wrike integration tests',
        importance: 'Normal',
      },
    );

    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('Integration test task');
    expect(tasks[0]).toHaveProperty('id');
    expect(tasks[0]).toHaveProperty('permalink');
    testTaskId = tasks[0].id;
  });

  it('reads the created task back', async () => {
    const tasks = await client.get<WrikeTask>(`/tasks/${testTaskId}`);

    expect(tasks).toHaveLength(1);
    expect(tasks[0].id).toBe(testTaskId);
    expect(tasks[0].title).toBe('Integration test task');
  });

  it('updates the task title and importance', async () => {
    const tasks = await client.put<WrikeTask>(`/tasks/${testTaskId}`, {
      title: 'Updated integration test task',
      importance: 'High',
    });

    expect(tasks).toHaveLength(1);
    expect(tasks[0].title).toBe('Updated integration test task');
    expect(tasks[0].importance).toBe('High');
  });

  it('adds a comment to the task', async () => {
    const comments = await client.post<WrikeComment>(
      `/tasks/${testTaskId}/comments`,
      { text: 'Test comment from integration suite' },
    );

    expect(comments).toHaveLength(1);
    expect(comments[0].text).toBe('Test comment from integration suite');
    testCommentId = comments[0].id;
  });

  it('reads comments on the task', async () => {
    const comments = await client.get<WrikeComment>(
      `/tasks/${testTaskId}/comments`,
    );

    expect(comments.length).toBeGreaterThan(0);
    const found = comments.find((c) => c.id === testCommentId);
    expect(found).toBeDefined();
  });

  it('updates the comment', async () => {
    const comments = await client.put<WrikeComment>(
      `/comments/${testCommentId}`,
      { text: 'Updated test comment' },
    );

    expect(comments).toHaveLength(1);
    expect(comments[0].text).toBe('Updated test comment');
  });

  it('deletes the comment', async () => {
    await client.del(`/comments/${testCommentId}`);

    // Verify it's gone
    const comments = await client.get<WrikeComment>(
      `/tasks/${testTaskId}/comments`,
    );
    const found = comments.find((c) => c.id === testCommentId);
    expect(found).toBeUndefined();
  });

  it('deletes the task', async () => {
    // Wrike DELETE moves to recycle bin rather than hard-deleting.
    // We just verify the API call succeeds without error.
    await client.del(`/tasks/${testTaskId}`);
  });

  // The test folder itself is cleaned up in afterAll
});
