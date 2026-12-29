/** Rooms whose light form has neither the stands of their works nor a floor. From the Lamp one looks up at the crown in that form, and its works hung in the sky. */
export const STANDLESS: ReadonlySet<string> = new Set(['crown'])
/** Whether the works of a room have their stands under them in what is drawn of it: `forms` are the places in the list that its cells show now, `asked` the one with the stands. */
export const stoodIn = (room: string, drawn: boolean, forms: readonly number[], asked: number) => !STANDLESS.has(room) || (drawn && forms.every((k) => k === asked))
