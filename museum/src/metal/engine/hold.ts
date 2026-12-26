const ROOM = 0.95

/** Whether a room may be fetched. `freed`: the bytes it gave back when it was cleared for want of memory, 0 if it never was. Fetched only ahead of the visitor, it waits until it fits again with a margin; as soon as it is seen or entered it comes at once. */
export const mayFetch = (freed: number, ahead: boolean, held: number, most: number) => !freed || !ahead || held + freed < most * ROOM
