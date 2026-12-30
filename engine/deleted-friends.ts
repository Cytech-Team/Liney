/**
 * LINE keeps returning friends the user removed; only the contact status says so.
 * A MID whose status cannot be read is left out of both sets.
 */
export async function contactsByDeletion(
  mids: string[],
  fetchContacts: (batch: string[]) => Promise<any>,
): Promise<{ deleted: string[]; active: string[] }> {
  const deleted: string[] = [];
  const active: string[] = [];
  for (let start = 0; start < mids.length; start += 50) {
    const batch = mids.slice(start, start + 50);
    let response: any;
    try { response = await fetchContacts(batch); } catch { continue; }
    for (const mid of batch) {
      const status = response?.contacts?.[mid]?.contact?.status;
      if (status === undefined || status === null) continue;
      // ContactStatus: DELETED = 5, DELETED_BLOCKED = 6.
      const gone = status === 5 || status === 6 || String(status).startsWith("DELETED");
      (gone ? deleted : active).push(mid);
    }
  }
  return { deleted, active };
}

/**
 * Whether a chat peer can be offered as a new friend. Friends and blocked contacts cannot.
 * LINE lists no contact for some strangers, so a missing status counts as not a friend.
 */
export function canAddContact(status: unknown): boolean {
  // ContactStatus: UNSPECIFIED = 0, RECOMMEND = 3, DELETED = 5.
  return [undefined, null, 0, 3, 5, "UNSPECIFIED", "RECOMMEND", "DELETED"].includes(status as any);
}
