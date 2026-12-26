import 'server-only'
import { createRemoteJWKSet, errors as joseErrors, jwtVerify, type JWTPayload } from 'jose'
import { audit } from '../audit'
import {
  createUser,
  endSession,
  findUserByEmail,
  getUserRow,
  hashPassword,
  isEmail,
  recordSignIn,
  startSession,
  verifyPassword,
  type UserRow,
} from '../auth'
import { config } from '../config'
import type { Db } from '../db'
import { route } from '../http'
import { createRateLimiter, fail, isRecord } from '../util'

const loginLimit = createRateLimiter(10, 60_000)
const registerLimit = createRateLimiter(10, 10 * 60_000)
const googleLimit = createRateLimiter(20, 60_000)

export const register = route(async (c) => {
  if (!registerLimit(c.ip)) return fail(429, 'Too many registrations, try again later')
  const b = await c.json()
  if (!isRecord(b)) return fail(400, 'Body must be an object')
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : ''
  const password = typeof b.password === 'string' ? b.password : ''
  const displayName = typeof b.displayName === 'string' ? b.displayName.trim() : ''
  if (!isEmail(email)) return fail(400, 'A valid email is required')
  if (password.length < 8 || password.length > 200) return fail(400, 'Password must be at least 8 characters')
  if (!displayName || displayName.length > 60) return fail(400, 'Display name is required (max 60 characters)')
  if (await findUserByEmail(c.db, email)) await hashPassword(password)
  else {
    try {
      await createUser(c.db, email, password, displayName)
    } catch (err) {
      if (!(await findUserByEmail(c.db, email))) throw err
    }
  }
  return { ok: true }
})

export const login = route(async (c) => {
  if (!loginLimit(c.ip)) return fail(429, 'Too many login attempts, try again in a minute')
  const b = await c.json()
  if (!isRecord(b) || typeof b.email !== 'string' || typeof b.password !== 'string') return fail(400, 'Body must be { email, password }')
  const found = await findUserByEmail(c.db, b.email)
  const valid = await verifyPassword(b.password, found?.passwordHash ?? '')
  if (!found || !valid) return fail(401, 'Invalid email or password')
  await startSession(c.db, c.headers, found.id)
  return recordSignIn(c.db, found.id)
})

export const logout = route(async (c) => {
  await endSession(c.db, c.req, c.headers)
  return { ok: true }
})

export const me = route(async (c) => c.requireUser())

export const session = route(async (c) => ({ user: await c.user() }))

export const providers = route(async () => ({ google: config.googleClientId || null }))

const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com']
const g = globalThis as { __museumGoogleJwks?: ReturnType<typeof createRemoteJWKSet> }
const googleKeys = () => (g.__museumGoogleJwks ??= createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs')))

interface GoogleClaims extends JWTPayload {
  email?: string
  email_verified?: boolean | string
  name?: string
  given_name?: string
}

async function verifyGoogleIdToken(credential: string): Promise<GoogleClaims> {
  try {
    const { payload } = await jwtVerify<GoogleClaims>(credential, googleKeys(), {
      issuer: GOOGLE_ISSUERS,
      audience: config.googleClientId,
      algorithms: ['RS256'],
      clockTolerance: 60,
      requiredClaims: ['sub', 'exp', 'iat'],
    })
    return payload
  } catch (err) {
    if (err instanceof joseErrors.JWTExpired) return fail(401, 'Google sign-in expired, please try again')
    if (err instanceof joseErrors.JOSEError) return fail(401, 'Google sign-in didn’t work. Please try again.')
    throw err
  }
}

export interface GoogleIdentity {
  sub: string
  email: string
  name: string
}

export async function googleAccount(db: Db, { sub, email, name }: GoogleIdentity): Promise<UserRow | undefined> {
  const user = await db.one<UserRow>('SELECT * FROM users WHERE google_sub = $1', [sub])
  if (user?.email === email) {
    if (Number(user.email_verified) !== 1) await db.run('UPDATE users SET email_verified = 1 WHERE id = $1', [user.id])
    return user
  }
  const byEmail = await db.one<UserRow>('SELECT * FROM users WHERE email = $1', [email])
  if (user && !byEmail) {
    await db.run("UPDATE users SET email = $1, email_verified = 1, manual_role = NULL, role = 'visitor' WHERE id = $2", [email, user.id])
    if (user.manual_role && user.manual_role !== 'visitor') {
      await audit(db, null, {
        action: 'users.role',
        targetKind: 'user',
        targetId: user.id,
        summary: `${user.email} is now ${email} at Google: the ${user.manual_role} role given to the old address has ended`,
        detail: { email, role: 'visitor', before: user.manual_role },
        shared: true,
      })
    }
    return user
  }
  if (byEmail?.google_sub) return fail(409, 'This email is linked to a different Google account')
  if (byEmail) {
    await db.tx(async (q) => {
      if (user) await q.run("UPDATE users SET google_sub = NULL, email_verified = 0, role = 'visitor' WHERE id = $1", [user.id])
      if (Number(byEmail.email_verified) !== 1) {
        await q.run("UPDATE users SET password_hash = '' WHERE id = $1", [byEmail.id])
        await q.run('DELETE FROM sessions WHERE user_id = $1', [byEmail.id])
      }
      const linked = await q.run('UPDATE users SET google_sub = $1, email_verified = 1 WHERE id = $2 AND google_sub IS NULL', [sub, byEmail.id])
      if (!linked) fail(409, 'This email is linked to a different Google account')
    })
    return byEmail
  }
  try {
    return await getUserRow(db, (await createUser(db, email, null, (name.trim() || email.slice(0, email.indexOf('@'))).slice(0, 60), { emailVerified: true, googleSub: sub })).id)
  } catch {
    return db.one<UserRow>('SELECT * FROM users WHERE google_sub = $1', [sub])
  }
}

export const google = route(async (c) => {
  if (!config.googleClientId) return fail(503, 'Google sign-in isn’t available here. Use your email and password instead.')
  if (!googleLimit(c.ip)) return fail(429, 'Too many sign-in attempts, try again in a minute')
  const b = await c.json({ maxBytes: 16 * 1024 })
  if (!isRecord(b) || typeof b.credential !== 'string' || !b.credential || b.credential.length > 8192) {
    return fail(400, 'Body must be { credential: <Google ID token> }')
  }
  const claims = await verifyGoogleIdToken(b.credential)
  const sub = String(claims.sub)
  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : ''
  if (!email || !isEmail(email)) return fail(400, 'Your Google account has no usable email address')
  if (claims.email_verified !== true && claims.email_verified !== 'true') return fail(403, 'Your Google email address is not verified')

  const user = await googleAccount(c.db, { sub, email, name: typeof claims.name === 'string' ? claims.name : '' })
  if (!user) return fail(500, 'Could not create the account, please try again')
  await startSession(c.db, c.headers, user.id)
  return recordSignIn(c.db, user.id)
})
