import { errors, jwtVerify, type JWTVerifyGetKey } from 'jose'

export class InvalidToken extends Error {
  override name = 'InvalidToken'
}

// A JWKS timeout, a bad JWKS answer or a network failure says nothing about the token, so the caller must not answer 401.
const TRANSIENT_CODES: ReadonlySet<string> = new Set([
  'ERR_JWKS_TIMEOUT',
  'ERR_JWKS_INVALID',
  'ERR_JOSE_GENERIC',
])

function isInvalidToken(error: unknown): boolean {
  return error instanceof errors.JOSEError && !TRANSIENT_CODES.has(error.code)
}

// Throws InvalidToken for a token that is not valid. Any other error is transient and propagates.
// Returns the sub claim (ADR-027 decision 1: issuer and audience are exact).
export function createTokenVerifier(options: {
  issuer: string
  audience: string
  keys: JWTVerifyGetKey
}): (token: string) => Promise<string> {
  return async (token) => {
    let sub: unknown
    try {
      const { payload } = await jwtVerify(token, options.keys, { issuer: options.issuer, audience: options.audience })
      sub = payload.sub
    } catch (error) {
      if (isInvalidToken(error)) throw new InvalidToken(error instanceof Error ? error.message : 'invalid token')
      throw error
    }
    if (typeof sub !== 'string' || sub === '') throw new InvalidToken('The token has no sub.')
    return sub
  }
}
