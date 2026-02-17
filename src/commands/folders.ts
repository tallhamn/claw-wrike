import type { WrikeClient } from '../client.js';
import type { WrikeFolder, WrikeProject } from '../types.js';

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

export async function folderCreate(
  client: WrikeClient,
  opts: {
    parentId: string;
    title: string;
    description?: string;
    project?: boolean;
    ownerIds?: string[];
    customStatusId?: string;
    startDate?: string;
    endDate?: string;
    dryRun?: boolean;
  },
): Promise<WrikeFolder> {
  const body: Record<string, unknown> = {
    title: opts.title,
  };

  if (opts.description) body.description = opts.description;

  if (opts.project) {
    const project: Record<string, unknown> = {};
    if (opts.ownerIds?.length) project.ownerIds = opts.ownerIds;
    if (opts.customStatusId) project.customStatusId = opts.customStatusId;
    if (opts.startDate) project.startDate = opts.startDate;
    if (opts.endDate) project.endDate = opts.endDate;
    body.project = project;
  }

  const folders = await client.post<WrikeFolder>(
    `/folders/${opts.parentId}/folders`,
    body,
    { dryRun: opts.dryRun },
  );
  return folders[0];
}

export async function folderUpdate(
  client: WrikeClient,
  id: string,
  opts: {
    title?: string;
    description?: string;
    addParents?: string[];
    removeParents?: string[];
    project?: Partial<WrikeProject>;
    dryRun?: boolean;
  },
): Promise<WrikeFolder> {
  const body: Record<string, unknown> = {};

  if (opts.title) body.title = opts.title;
  if (opts.description !== undefined) body.description = opts.description;
  if (opts.addParents?.length) body.addParents = opts.addParents;
  if (opts.removeParents?.length) body.removeParents = opts.removeParents;
  if (opts.project) body.project = opts.project;

  const folders = await client.put<WrikeFolder>(`/folders/${id}`, body, {
    dryRun: opts.dryRun,
  });
  return folders[0];
}

export async function folderDelete(
  client: WrikeClient,
  id: string,
  opts?: { dryRun?: boolean },
): Promise<WrikeFolder> {
  const folders = await client.del<WrikeFolder>(`/folders/${id}`, {
    dryRun: opts?.dryRun,
  });
  return folders[0];
}
