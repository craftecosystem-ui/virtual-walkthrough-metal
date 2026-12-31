/** Whether what a press does stands in a line below the name, and not beside it. */
export const below = (name: { offsetTop: number; offsetHeight: number }, act: { offsetTop: number }) => act.offsetTop >= name.offsetTop + name.offsetHeight
