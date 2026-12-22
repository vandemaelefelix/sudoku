import { ConditionalCheckFailedException, TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { GetCommand, PutCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import type { ScanRecord } from '@sudoku/scan-contract'
import type { SyncDeps } from '../deps'
import { AccountDeleted } from '../identity'
import { SCAN_RETENTION_DAYS, contribPk, identityKey, scanSk, ttlFrom, userPk } from '../tableDesign'

type StoreDeps = Pick<SyncDeps, 'db' | 'tableName' | 'now'>

export interface ScanOwner {
  userId: string
  sub: string
}

// One row per scan. The conditional put makes a repeat of the same scanId a no-op (ADR-030).
// Returns false when the row already existed. Throws AccountDeleted when a delete tombstoned the owner.
export async function putScan(deps: StoreDeps, record: ScanRecord, owner: ScanOwner | undefined): Promise<boolean> {
  const now = deps.now()
  // A scan first sent without a token (the token expired) already has a CONTRIB row. Reuse it, so one scanId never has two rows.
  if (owner && (await contribRowExists(deps, record))) owner = undefined
  const put = {
    TableName: deps.tableName,
    Item: {
      pk: owner ? userPk(owner.userId) : contribPk(record.contributorId),
      sk: scanSk(record.scanId),
      ...record,
      ...(owner ? { userId: owner.userId } : {}),
      gsiPending: 'PENDING',
      createdAt: now.toISOString(),
      expiresAt: ttlFrom(now, SCAN_RETENTION_DAYS),
    },
    ConditionExpression: 'attribute_not_exists(pk)',
  }
  try {
    if (!owner) await deps.db.send(new PutCommand(put))
    else {
      await deps.db.send(
        new TransactWriteCommand({
          TransactItems: [
            { Put: put },
            {
              // A delete that tombstones the identity after the read in handleScan must stop this write (ADR-027 decision 10).
              ConditionCheck: {
                TableName: deps.tableName,
                Key: identityKey(owner.sub),
                ConditionExpression: 'attribute_not_exists(deletedAt)',
              },
            },
          ],
        }),
      )
    }
    return true
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return false
    if (error instanceof TransactionCanceledException) {
      const [scan, identity] = error.CancellationReasons ?? []
      if (identity?.Code === 'ConditionalCheckFailed') throw new AccountDeleted()
      if (scan?.Code === 'ConditionalCheckFailed') return false
    }
    throw error
  }
}

async function contribRowExists(deps: StoreDeps, record: ScanRecord): Promise<boolean> {
  const { Item } = await deps.db.send(
    new GetCommand({
      TableName: deps.tableName,
      Key: { pk: contribPk(record.contributorId), sk: scanSk(record.scanId) },
      ConsistentRead: true,
    }),
  )
  return Item !== undefined
}
