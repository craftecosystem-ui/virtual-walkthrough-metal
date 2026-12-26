import list from './rests.json'

/** Works that lie on a support of their own: `/pieces/<id>.rest.glb`, in the measures of the work's own file. */
export const RESTS: ReadonlySet<string> = new Set(list as string[])
