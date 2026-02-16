import { describe, it, expect, beforeAll } from 'vitest';
import { WrikeClient } from '../../src/client.js';
import { Cache } from '../../src/cache.js';
import type {
  WrikeAccount,
  WrikeSpace,
  WrikeFolder,
  WrikeTask,
  WrikeContact,
  WrikeWorkflow,
  WrikeCustomField,
} from '../../src/types.js';

// Skip entire suite if no token is configured
const TOKEN = process.env.WRIKE_TOKEN;
const HOST = process.env.WRIKE_HOST ?? 'www.wrike.com';
const describeIf = TOKEN ? describe : describe.skip;

describeIf('Integration: read-only endpoints (real Wrike API)', () => {
  let client: WrikeClient;
  let cache: Cache;

  beforeAll(() => {
    client = new WrikeClient({ token: TOKEN!, host: HOST });
    cache = new Cache(client);
  });

  it('GET /account returns valid account data', async () => {
    const accounts = await client.get<WrikeAccount>('/account');

    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toHaveProperty('id');
    expect(accounts[0]).toHaveProperty('name');
    expect(accounts[0]).toHaveProperty('rootFolderId');
    expect(accounts[0]).toHaveProperty('recycleBinId');
  });

  it('GET /spaces returns at least one space', async () => {
    const spaces = await client.get<WrikeSpace>('/spaces');

    expect(spaces.length).toBeGreaterThan(0);
    expect(spaces[0]).toHaveProperty('id');
    expect(spaces[0]).toHaveProperty('title');
    expect(spaces[0]).toHaveProperty('accessType');
  });

  it('GET /contacts returns contacts', async () => {
    const contacts = await client.get<WrikeContact>('/contacts');

    expect(contacts.length).toBeGreaterThan(0);
    expect(contacts[0]).toHaveProperty('id');
    expect(contacts[0]).toHaveProperty('firstName');

    // At least one contact should be "me"
    const me = contacts.find((c) => c.me === true);
    expect(me).toBeDefined();
  });

  it('GET /workflows returns workflows with custom statuses', async () => {
    const workflows = await client.get<WrikeWorkflow>('/workflows');

    expect(workflows.length).toBeGreaterThan(0);
    expect(workflows[0]).toHaveProperty('id');
    expect(workflows[0]).toHaveProperty('name');
    expect(workflows[0]).toHaveProperty('customStatuses');
    expect(workflows[0].customStatuses.length).toBeGreaterThan(0);
  });

  it('GET /customfields returns custom field definitions', async () => {
    const fields = await client.get<WrikeCustomField>('/customfields');

    // Might be empty if account has no custom fields, that's OK
    expect(Array.isArray(fields)).toBe(true);
    if (fields.length > 0) {
      expect(fields[0]).toHaveProperty('id');
      expect(fields[0]).toHaveProperty('title');
      expect(fields[0]).toHaveProperty('type');
    }
  });

  it('GET /folders returns folder tree', async () => {
    const folders = await client.get<WrikeFolder>('/folders');

    expect(folders.length).toBeGreaterThan(0);
    expect(folders[0]).toHaveProperty('id');
    expect(folders[0]).toHaveProperty('title');
  });

  it('GET /tasks with limit returns tasks', async () => {
    const tasks = await client.get<WrikeTask>('/tasks', {
      pageSize: 5,
      fields: ['responsibleIds', 'customFields'],
    });

    // Might be empty for a fresh account
    expect(Array.isArray(tasks)).toBe(true);
    if (tasks.length > 0) {
      expect(tasks[0]).toHaveProperty('id');
      expect(tasks[0]).toHaveProperty('title');
      expect(tasks[0]).toHaveProperty('status');
      expect(tasks[0]).toHaveProperty('permalink');
    }
  });

  it('cache resolves "me" contact name', async () => {
    const contacts = await cache.getContacts();
    const me = contacts.find((c) => c.me === true);
    expect(me).toBeDefined();

    const name = await cache.resolveContactName(me!.id);
    expect(name).not.toBe(me!.id); // Should resolve to an actual name
    expect(name.length).toBeGreaterThan(0);
  });

  it('cache resolves custom status names from workflows', async () => {
    const workflows = await cache.getWorkflows();
    if (workflows.length > 0 && workflows[0].customStatuses.length > 0) {
      const statusId = workflows[0].customStatuses[0].id;
      const name = await cache.resolveCustomStatusName(statusId);
      expect(name).not.toBe(statusId);
    }
  });
});
