import type { WrikeClient } from '../client.js';
import type { WrikeContact } from '../types.js';

export async function contactList(
  client: WrikeClient,
): Promise<WrikeContact[]> {
  return client.get<WrikeContact>('/contacts');
}

export async function contactGet(
  client: WrikeClient,
  id: string,
): Promise<WrikeContact> {
  const contacts = await client.get<WrikeContact>(`/contacts/${id}`);
  if (contacts.length === 0) throw new Error(`Contact not found: ${id}`);
  return contacts[0];
}
