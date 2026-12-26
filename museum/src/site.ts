export const SITE = {
  id: 'metal',
  defaultExhibitionId: 'metal-bell',
  defaultExhibitionTitle: 'The Great Bell',
  defaultExhibitionSubtitle: 'A museum of metal',
  liveRoom: 'metal-bell',
  metaPrefix: 'metal:',
  name: 'The Great Bell, a museum of metal',
  shortName: 'The Great Bell',
  description: 'Walk into a great bell that hangs above the clouds. Eight bells show how metal is worked, and works from museums in many countries show what it is for. In your browser, nothing to install.',
  fileStem: 'great-bell',
} as const

export type SiteId = 'hand-block' | 'clay' | 'stone' | 'metal'
