import type { WrikeClient } from '../client.js';
import type { WrikeAccount } from '../types.js';

export async function accountInfo(client: WrikeClient): Promise<WrikeAccount> {
  const accounts = await client.get<WrikeAccount>('/account');
  return accounts[0];
}
