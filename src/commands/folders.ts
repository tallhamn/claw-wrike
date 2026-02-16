import type { WrikeClient } from '../client.js';
import type { WrikeFolder } from '../types.js';

export async function folderList(
  client: WrikeClient,
  opts: { spaceId?: string; parentId?: string },
): Promise<WrikeFolder[]> {
  if (opts.spaceId) {
    return client.get<WrikeFolder>(`/spaces/${opts.spaceId}/folders`);
  }
  if (opts.parentId) {
    return client.get<WrikeFolder>(`/folders/${opts.parentId}/folders`);
  }
  return client.get<WrikeFolder>('/folders');
}

export async function folderGet(
  client: WrikeClient,
  id: string,
): Promise<WrikeFolder> {
  const folders = await client.get<WrikeFolder>(`/folders/${id}`);
  if (folders.length === 0) throw new Error(`Folder not found: ${id}`);
  return folders[0];
}
