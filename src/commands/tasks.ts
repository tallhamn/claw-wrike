import type { WrikeClient } from '../client.js';
import type { Cache } from '../cache.js';
import type { WrikeTask, EnrichedTask } from '../types.js';

const LIST_FIELDS = [
  'responsibleIds',
  'parentIds',
  'customFields',
];


async function enrichTask(
  task: WrikeTask,
  cache: Cache,
): Promise<EnrichedTask> {
  const enriched: EnrichedTask = { ...task };

  if (task.responsibleIds?.length) {
    enriched.assigneeNames = await Promise.all(
      task.responsibleIds.map((id) => cache.resolveContactName(id)),
    );
  }

  if (task.customStatusId) {
    enriched.customStatusName = await cache.resolveCustomStatusName(
      task.customStatusId,
    );
  }

  if (task.customFields?.length) {
    enriched.customFieldsResolved = await Promise.all(
      task.customFields.map(async (cf) => ({
        id: cf.id,
        name: await cache.resolveCustomFieldName(cf.id),
        value: cf.value,
      })),
    );
  }

  return enriched;
}

export async function taskList(
  client: WrikeClient,
  cache: Cache,
  opts: {
    folderId?: string;
    spaceId?: string;
    status?: string;
    assignee?: string;
    importance?: string;
    limit?: number;
  },
): Promise<EnrichedTask[]> {
  let path: string;
  if (opts.folderId) {
    path = `/folders/${opts.folderId}/tasks`;
  } else if (opts.spaceId) {
    path = `/spaces/${opts.spaceId}/tasks`;
  } else {
    path = '/tasks';
  }

  const params: Record<string, string | string[] | number | boolean | undefined> = {
    fields: LIST_FIELDS,
    pageSize: opts.limit ?? 100,
  };

  if (opts.status) params.status = opts.status;
  if (opts.importance) params.importance = opts.importance;

  if (opts.assignee) {
    const contactId = await cache.resolveContactId(opts.assignee);
    if (!contactId) throw new Error(`Contact not found: ${opts.assignee}`);
    params.responsibles = [contactId];
  }

  const tasks = await client.get<WrikeTask>(path, params);
  return Promise.all(tasks.map((t) => enrichTask(t, cache)));
}

export async function taskGet(
  client: WrikeClient,
  cache: Cache,
  id: string,
): Promise<EnrichedTask> {
  // GET /tasks/{id} returns all optional fields by default — no fields param needed
  const tasks = await client.get<WrikeTask>(`/tasks/${id}`);
  if (tasks.length === 0) throw new Error(`Task not found: ${id}`);
  return enrichTask(tasks[0], cache);
}

export async function taskCreate(
  client: WrikeClient,
  cache: Cache,
  opts: {
    folderId: string;
    title: string;
    description?: string;
    assignee?: string;
    status?: string;
    importance?: string;
    due?: string;
    start?: string;
    dryRun?: boolean;
  },
): Promise<EnrichedTask> {
  const body: Record<string, unknown> = {
    title: opts.title,
  };

  if (opts.description) body.description = opts.description;
  if (opts.importance) body.importance = opts.importance;
  if (opts.status) body.customStatus = opts.status;

  if (opts.assignee) {
    const contactId = await cache.resolveContactId(opts.assignee);
    if (!contactId) throw new Error(`Contact not found: ${opts.assignee}`);
    body.responsibles = [contactId];
  }

  if (opts.due || opts.start) {
    const dates: Record<string, string> = {};
    if (opts.due) dates.due = opts.due;
    if (opts.start) dates.start = opts.start;
    dates.type = opts.start ? 'Planned' : 'Milestone';
    body.dates = dates;
  }

  const tasks = await client.post<WrikeTask>(
    `/folders/${opts.folderId}/tasks`,
    body,
    { dryRun: opts.dryRun },
  );
  if (opts.dryRun) return tasks[0] as unknown as EnrichedTask;
  return enrichTask(tasks[0], cache);
}

export async function taskUpdate(
  client: WrikeClient,
  cache: Cache,
  id: string,
  opts: {
    title?: string;
    description?: string;
    addAssignee?: string;
    removeAssignee?: string;
    status?: string;
    importance?: string;
    due?: string;
    start?: string;
    dryRun?: boolean;
  },
): Promise<EnrichedTask> {
  const body: Record<string, unknown> = {};

  if (opts.title) body.title = opts.title;
  if (opts.description) body.description = opts.description;
  if (opts.importance) body.importance = opts.importance;
  if (opts.status) body.customStatus = opts.status;

  if (opts.addAssignee) {
    const contactId = await cache.resolveContactId(opts.addAssignee);
    if (!contactId) throw new Error(`Contact not found: ${opts.addAssignee}`);
    body.addResponsibles = [contactId];
  }

  if (opts.removeAssignee) {
    const contactId = await cache.resolveContactId(opts.removeAssignee);
    if (!contactId)
      throw new Error(`Contact not found: ${opts.removeAssignee}`);
    body.removeResponsibles = [contactId];
  }

  if (opts.due || opts.start) {
    const dates: Record<string, string> = {};
    if (opts.due) dates.due = opts.due;
    if (opts.start) dates.start = opts.start;
    body.dates = dates;
  }

  const tasks = await client.put<WrikeTask>(`/tasks/${id}`, body, {
    dryRun: opts.dryRun,
  });
  if (opts.dryRun) return tasks[0] as unknown as EnrichedTask;
  return enrichTask(tasks[0], cache);
}

export async function taskDelete(
  client: WrikeClient,
  id: string,
  opts?: { dryRun?: boolean },
): Promise<WrikeTask> {
  const tasks = await client.del<WrikeTask>(`/tasks/${id}`, {
    dryRun: opts?.dryRun,
  });
  return tasks[0];
}

export async function taskByPermalink(
  client: WrikeClient,
  cache: Cache,
  permalink: string,
): Promise<EnrichedTask> {
  const tasks = await client.get<WrikeTask>('/tasks', {
    permalink,
    fields: LIST_FIELDS,
  });
  if (tasks.length === 0)
    throw new Error(`No task found for permalink: ${permalink}`);
  return enrichTask(tasks[0], cache);
}
