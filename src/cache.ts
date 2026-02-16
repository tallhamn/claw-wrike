import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { getCacheDir } from './config.js';
import type { WrikeClient } from './client.js';
import type {
  WrikeContact,
  WrikeWorkflow,
  WrikeCustomField,
  WrikeSpace,
} from './types.js';

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface CacheEntry<T> {
  fetchedAt: number;
  data: T[];
}

function readCacheFile<T>(filename: string): T[] | null {
  const filePath = join(getCacheDir(), filename);
  if (!existsSync(filePath)) return null;
  try {
    const entry: CacheEntry<T> = JSON.parse(readFileSync(filePath, 'utf-8'));
    if (Date.now() - entry.fetchedAt > CACHE_TTL_MS) return null;
    return entry.data;
  } catch {
    return null;
  }
}

function writeCacheFile<T>(filename: string, data: T[]): void {
  const dir = getCacheDir();
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  const entry: CacheEntry<T> = { fetchedAt: Date.now(), data };
  writeFileSync(join(dir, filename), JSON.stringify(entry) + '\n', 'utf-8');
}

export class Cache {
  constructor(private client: WrikeClient) {}

  async getContacts(): Promise<WrikeContact[]> {
    const cached = readCacheFile<WrikeContact>('contacts.json');
    if (cached) return cached;
    const data = await this.client.get<WrikeContact>('/contacts');
    writeCacheFile('contacts.json', data);
    return data;
  }

  async getWorkflows(): Promise<WrikeWorkflow[]> {
    const cached = readCacheFile<WrikeWorkflow>('workflows.json');
    if (cached) return cached;
    const data = await this.fetchAllWorkflows();
    writeCacheFile('workflows.json', data);
    return data;
  }

  // Wrike has account-level AND space-level workflows.
  // /workflows returns only account-level ones.
  // Space workflows (with their own custom statuses) must be fetched per-space.
  private async fetchAllWorkflows(): Promise<WrikeWorkflow[]> {
    const [accountWorkflows, spaces] = await Promise.all([
      this.client.get<WrikeWorkflow>('/workflows'),
      this.client.get<WrikeSpace>('/spaces'),
    ]);

    const spaceWorkflowArrays = await Promise.all(
      spaces.map((s) =>
        this.client.get<WrikeWorkflow>(`/spaces/${s.id}/workflows`),
      ),
    );

    // Merge and deduplicate by ID
    const seen = new Set<string>();
    const all: WrikeWorkflow[] = [];
    for (const wf of [...accountWorkflows, ...spaceWorkflowArrays.flat()]) {
      if (!seen.has(wf.id)) {
        seen.add(wf.id);
        all.push(wf);
      }
    }
    return all;
  }

  async getCustomFields(): Promise<WrikeCustomField[]> {
    const cached = readCacheFile<WrikeCustomField>('customfields.json');
    if (cached) return cached;
    const data = await this.client.get<WrikeCustomField>('/customfields');
    writeCacheFile('customfields.json', data);
    return data;
  }

  async resolveContactName(id: string): Promise<string> {
    const contacts = await this.getContacts();
    const contact = contacts.find((c) => c.id === id);
    if (!contact) return id;
    return `${contact.firstName} ${contact.lastName}`.trim() || id;
  }

  async resolveContactId(query: string): Promise<string | null> {
    const contacts = await this.getContacts();
    const lower = query.toLowerCase();

    // Exact ID match first
    const byId = contacts.find((c) => c.id === query);
    if (byId) return byId.id;

    // Then name/email match
    const match = contacts.find((c) => {
      const fullName = `${c.firstName} ${c.lastName}`.toLowerCase();
      return (
        fullName.includes(lower) ||
        c.primaryEmail?.toLowerCase() === lower ||
        c.firstName.toLowerCase() === lower ||
        c.lastName.toLowerCase() === lower
      );
    });
    return match?.id ?? null;
  }

  async resolveCustomStatusName(id: string): Promise<string> {
    const workflows = await this.getWorkflows();
    for (const wf of workflows) {
      const status = wf.customStatuses.find((s) => s.id === id);
      if (status) return status.name;
    }
    return id;
  }

  async resolveCustomFieldName(id: string): Promise<string> {
    const fields = await this.getCustomFields();
    const field = fields.find((f) => f.id === id);
    return field?.title ?? id;
  }

  async resolveCustomFieldId(name: string): Promise<string | null> {
    const fields = await this.getCustomFields();
    const lower = name.toLowerCase();
    const match = fields.find((f) => f.title.toLowerCase() === lower);
    return match?.id ?? null;
  }

  async refresh(): Promise<void> {
    const [contacts, workflows, customFields] = await Promise.all([
      this.client.get<WrikeContact>('/contacts'),
      this.fetchAllWorkflows(),
      this.client.get<WrikeCustomField>('/customfields'),
    ]);
    writeCacheFile('contacts.json', contacts);
    writeCacheFile('workflows.json', workflows);
    writeCacheFile('customfields.json', customFields);
  }
}
