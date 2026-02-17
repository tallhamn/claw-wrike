import type { WrikeClient } from '../client.js';
import type { Cache } from '../cache.js';
import type { WrikeComment, EnrichedComment } from '../types.js';

export async function commentList(
  client: WrikeClient,
  cache: Cache,
  taskId: string,
): Promise<EnrichedComment[]> {
  const comments = await client.get<WrikeComment>(
    `/tasks/${taskId}/comments`,
  );
  return Promise.all(
    comments.map(async (c) => ({
      ...c,
      authorName: await cache.resolveContactName(c.authorId),
    })),
  );
}

export async function commentAdd(
  client: WrikeClient,
  taskId: string,
  text: string,
  dryRun?: boolean,
): Promise<WrikeComment> {
  const comments = await client.post<WrikeComment>(
    `/tasks/${taskId}/comments`,
    { text },
    { dryRun },
  );
  return comments[0];
}

export async function commentUpdate(
  client: WrikeClient,
  id: string,
  text: string,
  dryRun?: boolean,
): Promise<WrikeComment> {
  const comments = await client.put<WrikeComment>(
    `/comments/${id}`,
    { text },
    { dryRun },
  );
  return comments[0];
}

export async function commentDelete(
  client: WrikeClient,
  id: string,
  dryRun?: boolean,
): Promise<WrikeComment> {
  const comments = await client.del<WrikeComment>(`/comments/${id}`, {
    dryRun,
  });
  return comments[0];
}
