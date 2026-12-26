import type { FrameConfig, FrameStyleId } from './frames'
import { SURFACES, type SurfaceId } from './layout'
import { polar } from './museum'
import type { ContentI18n } from '../i18n/core'

export interface ArtworkConfig {
  id: string
  title: string
  tradition: string
  artisan?: string
  artisanId?: string
  region?: string
  material?: string
  technique?: string
  year?: string
  description?: string
  context?: string
  image: string
  highRes?: string
  deepZoom?: string
  hero?: boolean
  placement: {
    surface: SurfaceId
    at: number
    centerHeight?: number
  }
  maxWidth: number
  maxHeight: number
  physicalWidth?: number
  frame?: FrameConfig | FrameStyleId
  spotlight?: { enabled?: boolean; intensity?: number; spread?: number }
  exhibitId?: string
  label?: boolean
  placeholder?: boolean
  metadata?: Record<string, string>
  alt?: string
  i18n?: ContentI18n<'title' | 'tradition' | 'artisan' | 'region' | 'material' | 'technique' | 'description' | 'context' | 'alt'>
}

export const TRADITIONS = {
  a: {
    name: 'Bankura terracotta',
    region: 'Bankura, West Bengal',
    i18n: { hi: { tradition: 'बाँकुड़ा टेराकोटा', region: 'बाँकुड़ा, पश्चिम बंगाल' }, bn: { tradition: 'বাঁকুড়ার টেরাকোটা', region: 'বাঁকুড়া, পশ্চিমবঙ্গ' } },
  },
  b: {
    name: 'Molela votive plaques',
    region: 'Molela, Rajasthan',
    i18n: { hi: { tradition: 'मोलेला की मन्नत पट्टिकाएँ', region: 'मोलेला, राजस्थान' }, bn: { tradition: 'মোলেলার মানতের ফলক', region: 'মোলেলা, রাজস্থান' } },
  },
  c: {
    name: 'Longpi black pottery',
    region: 'Longpi, Manipur',
    i18n: { hi: { tradition: 'लोंगपी के काले मृद्भांड', region: 'लोंगपी, मणिपुर' }, bn: { tradition: 'লংপির কালো মৃৎপাত্র', region: 'লংপি, মণিপুর' } },
  },
} as const

export type TraditionKey = keyof typeof TRADITIONS

export const TRADITION = 'Clay'

export function atAngle(surface: SurfaceId, aDeg: number): number {
  const s = SURFACES[surface]
  const [px, pz] = polar(1, aDeg)
  const denom = px * s.normal[0] + pz * s.normal[1]
  const t = Math.abs(denom) > 1e-6 ? s.face / denom : 0
  const at = (t * px - s.a[0]) * s.dir[0] + (t * pz - s.a[1]) * s.dir[1]
  return Math.min(s.range[1], Math.max(s.range[0], at))
}

export const midAt = (surface: SurfaceId) => (SURFACES[surface].range[0] + SURFACES[surface].range[1]) / 2

export const STUDY_NOTE: Record<TraditionKey, { en: string; hi: string; bn: string }> = {
  a: {
    en: 'A study made for this exhibition, in the manner of Bankura terracotta.',
    hi: 'इस प्रदर्शनी के लिए बनाया गया एक अध्ययन, बाँकुड़ा टेराकोटा की शैली में।',
    bn: 'এই প্রদর্শনীর জন্য তৈরি একটি চর্চা, বাঁকুড়ার টেরাকোটার ধরনে।',
  },
  b: {
    en: 'A study made for this exhibition, in the manner of the votive plaques of Molela.',
    hi: 'इस प्रदर्शनी के लिए बनाया गया एक अध्ययन, मोलेला की मन्नत पट्टिकाओं की शैली में।',
    bn: 'এই প্রদর্শনীর জন্য তৈরি একটি চর্চা, মোলেলার মানতের ফলকের ধরনে।',
  },
  c: {
    en: 'A study made for this exhibition, in the manner of Longpi black pottery.',
    hi: 'इस प्रदर्शनी के लिए बनाया गया एक अध्ययन, लोंगपी के काले मृद्भांडों की शैली में।',
    bn: 'এই প্রদর্শনীর জন্য তৈরি একটি চর্চা, লংপির কালো মৃৎপাত্রের ধরনে।',
  },
}

const DARK: FrameConfig = { style: 'dark-wood', matColor: '#e4dccf' }

const LONGPI_KETTLE: ArtworkConfig = {
  id: 'clay-c-01',
  title: 'Longpi Kettle',
  tradition: TRADITIONS.c.name,
  region: TRADITIONS.c.region,
  material: 'Serpentine rock and clay; cane',
  technique: 'Shaped by hand without a wheel, open-fired, polished with leaves',
  image: '/artworks/clay-c-01-longpi-kettle.jpg',
  placement: { surface: 'c-south-2', at: midAt('c-south-2'), centerHeight: 1.75 },
  hero: true,
  maxWidth: 1.7,
  maxHeight: 2.1,
  frame: DARK,
  placeholder: false,
  description:
    'A kettle of Longpi pottery, the black ware of Longpi village in Ukhrul, Manipur, made by Tangkhul Naga potters. Ground black serpentine rock and weathered clay are worked into a stiff paste and shaped by hand, without a wheel; the pieces are fired in an open fire and rubbed with leaves while still hot, which gives them their dark sheen. The handle is wrapped cane.',
  alt: 'A black clay kettle with a round lid and a cane-wrapped handle, photographed on a polished wooden table.',
  metadata: {
    Photograph: 'Atcelsius, via Wikimedia Commons',
    'Image licence': 'CC BY-SA 4.0 (cropped from the original)',
    Record: 'https://commons.wikimedia.org/wiki/File:Longpi_pottery_9.jpg',
  },
  i18n: {
    hi: {
      title: 'लोंगपी की केतली',
      ...TRADITIONS.c.i18n.hi,
      material: 'सर्पेन्टाइन चट्टान और मिट्टी; बेंत',
      technique: 'बिना चाक के हाथ से गढ़ी, खुली आग में पकी, पत्तियों से चमकाई',
      description:
        'लोंगपी के मृद्भांडों की एक केतली: मणिपुर के उखरुल ज़िले के लोंगपी गाँव के काले बर्तन, जिन्हें तांगखुल नागा कुम्हार बनाते हैं। पिसी हुई काली सर्पेन्टाइन चट्टान और भुरभुरी मिट्टी को गूँधकर गाढ़ा लेप बनाया जाता है और बिना चाक के, हाथ से आकार दिया जाता है; बर्तन खुली आग में पकाए जाते हैं और गरम रहते ही पत्तियों से रगड़े जाते हैं, जिससे उनमें गहरी चमक आती है। हत्था बेंत से लिपटा है।',
      alt: 'गोल ढक्कन और बेंत से लिपटे हत्थे वाली काली मिट्टी की केतली, चमकदार लकड़ी की मेज़ पर।',
    },
    bn: {
      title: 'লংপির কেটলি',
      ...TRADITIONS.c.i18n.bn,
      material: 'সার্পেন্টাইন পাথর ও মাটি; বেত',
      technique: 'চাক ছাড়া হাতে গড়া, খোলা আগুনে পোড়া, পাতা দিয়ে ঘষে চকচকে',
      description:
        'লংপি মৃৎপাত্রের একটি কেটলি: মণিপুরের উখরুল জেলার লংপি গ্রামের কালো পাত্র, যা গড়েন তাংখুল নাগা কুমোরেরা। গুঁড়ো কালো সার্পেন্টাইন পাথর আর ঝুরো মাটি মেখে ঘন মণ্ড তৈরি হয়, চাক ছাড়াই হাতে গড়া হয়; পাত্রগুলি খোলা আগুনে পোড়ানো হয় আর গরম থাকতেই পাতা দিয়ে ঘষা হয়, তাতেই আসে গাঢ় চকচকে ভাব। হাতলটি বেত জড়ানো।',
      alt: 'গোল ঢাকনা আর বেত জড়ানো হাতলওয়ালা কালো মাটির কেটলি, চকচকে কাঠের টেবিলের ওপর।',
    },
  },
}

export const ARTWORKS: ArtworkConfig[] = [

  LONGPI_KETTLE,
]

export function getArtwork(id: string) {
  return ARTWORKS.find((a) => a.id === id)
}
