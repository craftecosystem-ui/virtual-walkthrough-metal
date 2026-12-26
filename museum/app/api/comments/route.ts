import { listComments, postComment } from '@/server/handlers/comments'

export const runtime = 'nodejs'

export const GET = listComments
export const POST = postComment
