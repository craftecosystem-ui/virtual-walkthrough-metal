import type { ReactNode } from 'react'
const Line = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
export const IconPanel = () => <Line><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M14 5v14M16.7 9h1.3M16.7 12h1.3M16.7 15h1.3" /></Line>
export const IconWorks = () => <Line><path d="M8 20h8M9.5 20v-3h5v3M12 17c-3.4 0-5-2.6-5-5.4C7 8.4 9 6.5 9.6 4h4.8c.6 2.5 2.6 4.4 2.6 7.6 0 2.8-1.6 5.4-5 5.4z" /></Line>
export const IconTodo = () => <Line><path d="M14.5 4.5l5 5M12 7l5 5M13.2 8.2L4.5 17l2.5 2.5 8.8-8.7M4 21h7" /></Line>
export const IconEye = () => <Line><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></Line>
export const IconPassport = () => <Line><rect x="4.5" y="3.5" width="15" height="17" rx="2.5" /><circle cx="12" cy="11" r="3.6" /><path d="M12 9.2v3.6M10.2 11h3.6M8.5 17h7" /></Line>
export const IconPeople = () => <Line><circle cx="9" cy="8.5" r="3" /><path d="M3.5 19c0-3.3 2.4-5.5 5.5-5.5s5.5 2.2 5.5 5.5M15.5 6a3 3 0 0 1 0 5M17 13.8c2.1.7 3.5 2.6 3.5 5.2" /></Line>
export const IconFilm = () => <Line><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M7.5 5v14M16.5 5v14M3.5 9.7h4M3.5 14.3h4M16.5 9.7h4M16.5 14.3h4" /></Line>
export const IconPlus = () => <Line><path d="M5 12h14M12 5v14" /></Line>
export const IconLens = () => <Line><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5M8 10.5h5M10.5 8v5" /></Line>
export const IconTurn = ({ left }: { left?: boolean }) => <Line><g transform={left ? undefined : 'matrix(-1 0 0 1 24 0)'}><path d="M4.5 11c0-2.5 3.4-4.5 7.5-4.5s7.5 2 7.5 4.5-3.4 4.5-7.5 4.5c-1 0-2-.1-2.9-.3" /><path d="M11.6 12.5l-3 2.7 3 2.7" /></g></Line>
export const IconMouse = () => <Line><rect x="7" y="3.5" width="10" height="17" rx="5" /><path d="M12 3.5v5" /></Line>
export const IconVR = () => <Line><path d="M3.5 8.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-3.2l-1.9-2.4a1.8 1.8 0 0 0-2.8 0l-1.9 2.4H5.5a2 2 0 0 1-2-2z" /><circle cx="8.3" cy="11.3" r="1.6" /><circle cx="15.7" cy="11.3" r="1.6" /></Line>
export const IconPicture = () => <Line><rect x="3.5" y="5" width="17" height="14" rx="1.5" /><path d="M4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 17" /><circle cx="15.5" cy="9" r="1.2" /></Line>
export const IconLink = () => <Line><path d="M10 14a3.5 3.5 0 0 0 5 0l3.5-3.5a3.5 3.5 0 0 0-5-5L12 7M14 10a3.5 3.5 0 0 0-5 0l-3.5 3.5a3.5 3.5 0 0 0 5 5L12 17" /></Line>
export const IconStairs = ({ down }: { down: boolean }) => <Line><path d="M5 20h4v-4h4v-4h4V8h3" /><path d={down ? 'M8 4v6M5.5 7.5L8 10l2.5-2.5' : 'M8 10V4M5.5 6.5L8 4l2.5 2.5'} /></Line>
export const IconPin = () => <Line><path d="M12 21c4.2-4.6 6.3-8.1 6.3-11a6.3 6.3 0 0 0-12.6 0c0 2.9 2.1 6.4 6.3 11z" /><circle cx="12" cy="10" r="2.3" /></Line>
export const IconUp = () => <Line><path d="M12 14V4M8 8l4-4 4 4M4 17l8 3.5L20 17M4 17l4-1.7M20 17l-4-1.7" /></Line>
export const IconPaw = () => <Line><path d="M12 12.5c-2.6 0-4.8 2.3-4.8 4.5 0 1.5 1.1 2.3 2.4 2.3 1 0 1.5-.5 2.4-.5s1.4.5 2.4.5c1.3 0 2.4-.8 2.4-2.3 0-2.2-2.2-4.5-4.8-4.5z" /><ellipse cx="5.7" cy="11.5" rx="1.5" ry="2" /><ellipse cx="18.3" cy="11.5" rx="1.5" ry="2" /><ellipse cx="9.3" cy="7" rx="1.5" ry="2.1" /><ellipse cx="14.7" cy="7" rx="1.5" ry="2.1" /></Line>
