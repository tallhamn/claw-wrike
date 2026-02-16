import type { WrikeClient } from '../client.js';
import type { WrikeWorkflow } from '../types.js';

export async function workflowList(
  client: WrikeClient,
): Promise<WrikeWorkflow[]> {
  return client.get<WrikeWorkflow>('/workflows');
}
