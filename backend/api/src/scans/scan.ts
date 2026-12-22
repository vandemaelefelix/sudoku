import {
  APP_KEY_HEADER,
  JPEG_BYTES_HEADER,
  MAX_JPEG_BYTES,
  validateScanRecord,
  type ScanAnswer,
} from '@sudoku/scan-contract'
import type { APIGatewayProxyEventV2 } from 'aws-lambda'
import type { SyncDeps } from '../deps'
import { json, observe, parseJsonBody, refuse, unauthorized, type Response } from '../http'
import { findOrCreateUserId } from '../identity'
import type { LogFields, Logger } from '../log'
import { photoKey } from '../tableDesign'
import { hasAppKey } from './appKey'
import { putScan } from './store'
import { InvalidToken } from './token'

export interface ScanDeps extends Pick<SyncDeps, 'db' | 'tableName' | 'now' | 'newUserId'> {
  log: Logger
  appKey: string
  // Throws InvalidToken for an invalid or expired token. Any other error is transient (JWKS outage). Returns the sub.
  verifyToken: (token: string) => Promise<string>
  presignPut: (key: string, bytes: number) => Promise<string>
}

// POST /v1/scans (ADR-030). No JWT authorizer: the app key gates the call, and a token only adds the owner.
// A bad token answers 401, never a silent downgrade: the app retries once without the header.
export function handleScan(deps: ScanDeps, event: APIGatewayProxyEventV2): Promise<Response> {
  return observe(deps.log, event, (fields) => scan(deps, event, fields))
}

async function scan(deps: ScanDeps, event: APIGatewayProxyEventV2, fields: LogFields): Promise<Response> {
  if (!hasAppKey(event.headers[APP_KEY_HEADER], deps.appKey)) return unauthorized()

  const validated = validateScanRecord(parseJsonBody(event))
  if (!validated.ok) return refuse('invalid_request')
  const { record } = validated

  // S3 enforces the size: the signed Content-Length must match the PUT.
  const bytes = parseJpegBytes(event.headers[JPEG_BYTES_HEADER])
  if (bytes === undefined) return refuse('invalid_request')

  let owner: { userId: string; sub: string } | undefined
  const authorization = event.headers.authorization
  if (authorization !== undefined) {
    const token = /^Bearer (.+)$/i.exec(authorization)?.[1]
    if (!token) return unauthorized()
    let sub: string
    try {
      sub = await deps.verifyToken(token)
    } catch (error) {
      // A JWKS outage is not a bad token: 500 makes the app back off instead of retrying without the owner.
      if (error instanceof InvalidToken) return unauthorized()
      throw error
    }
    // A deleted account refuses with account_deleted: the app then sends the scan again without the token.
    const userId = await findOrCreateUserId(deps, sub)
    owner = { userId, sub }
    fields.userId = userId
  }

  if (await putScan(deps, record, owner)) fields.stored = 1
  else fields.noop = 1
  const answer: ScanAnswer = { uploadUrl: await deps.presignPut(photoKey(record.scanId), bytes) }
  return json(200, answer)
}

function parseJpegBytes(header: string | undefined): number | undefined {
  if (header === undefined || !/^\d+$/.test(header)) return undefined
  const bytes = Number(header)
  return bytes >= 1 && bytes <= MAX_JPEG_BYTES ? bytes : undefined
}
