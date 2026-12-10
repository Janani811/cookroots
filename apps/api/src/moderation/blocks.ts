import { and, eq, userBlocks, type Database } from '@repo/db';
import { sql, type SQL, type AnyColumn } from 'drizzle-orm';

/**
 * SQL condition: the author column is NOT someone the viewer has blocked.
 * Use in list queries (recipes, comments, tried posts) so blocked users'
 * content never reaches the viewer, without an extra round trip.
 */
export function notBlockedBy(viewerId: string, authorColumn: AnyColumn): SQL {
  return sql`not exists (select 1 from ${userBlocks} where ${userBlocks.blockerId} = ${viewerId} and ${userBlocks.blockedId} = ${authorColumn})`;
}

/** Whether `blockerId` has blocked `blockedId`. */
export async function hasBlocked(
  db: Database,
  blockerId: string,
  blockedId: string,
): Promise<boolean> {
  if (blockerId === blockedId) return false;
  const [row] = await db
    .select({ blockerId: userBlocks.blockerId })
    .from(userBlocks)
    .where(
      and(
        eq(userBlocks.blockerId, blockerId),
        eq(userBlocks.blockedId, blockedId),
      ),
    )
    .limit(1);
  return !!row;
}
