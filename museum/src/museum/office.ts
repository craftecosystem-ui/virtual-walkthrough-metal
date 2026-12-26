/** Where Sutradhar, the museums' common office, is on this site; null when the site was built without it (next.config.ts). Offered to staff only. */
export const OFFICE = process.env.NEXT_PUBLIC_SUTRADHAR_HERE === '1' ? '/sutradhar' : null
