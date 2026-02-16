import type { WrikeClient } from '../client.js';
import type { WrikeSpace } from '../types.js';

export async function spaceList(client: WrikeClient): Promise<WrikeSpace[]> {
  return client.get<WrikeSpace>('/spaces');
}

export async function spaceGet(
  client: WrikeClient,
  id: string,
): Promise<WrikeSpace> {
  const spaces = await client.get<WrikeSpace>(`/spaces/${id}`);
  if (spaces.length === 0) throw new Error(`Space not found: ${id}`);
  return spaces[0];
}
