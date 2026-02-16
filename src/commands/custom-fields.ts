import type { WrikeClient } from '../client.js';
import type { WrikeCustomField } from '../types.js';

export async function customFieldList(
  client: WrikeClient,
): Promise<WrikeCustomField[]> {
  return client.get<WrikeCustomField>('/customfields');
}
