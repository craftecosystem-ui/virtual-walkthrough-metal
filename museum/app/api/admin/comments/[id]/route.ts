import { adminPatchComment, adminDeleteComment } from '@/server/handlers/comments'

export const runtime = 'nodejs'

export const PATCH = adminPatchComment
export const DELETE = adminDeleteComment
