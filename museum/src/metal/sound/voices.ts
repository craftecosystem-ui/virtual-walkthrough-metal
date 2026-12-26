/** A device's voices say nothing of who speaks but by their names. These are the names the makers of phones and computers give theirs. */
import { setting } from '../sutradhar/lines'

const WOMEN = /female|woman|\b(aarohi|aditi|ananya|catherine|clara|dhwani|emma|fiona|heera|hazel|isha|jenny|joanna|kajal|kalpana|karen|lekha|libby|mansi|moira|natasha|neerja|pallavi|pavithra|priya|raveena|samantha|sapna|shruti|shreya|sobhana|sonia|susan|swara|tanishaa|tessa|vaani|veena|victoria|yashica|zira)\b/i
const MEN = /\b(male|man|aarav|alex|arjun|arthur|bashkar|daniel|david|fred|gagan|george|guy|hemant|james|madhur|manohar|mark|midhun|mohan|niranjan|oliver|prabhat|ravi|rishi|ryan|salman|thomas|valluvar)\b/i
/** The voice the curators ask for, among those of this language; null: none is asked for, or the device has none of that kind. */
export function voiceFor(lang: string, from?: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const want = setting('sound', 'voice', { lang }); if (want === 'any') return null
  const all = from ?? speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)), of = (v: SpeechSynthesisVoice) => (WOMEN.test(v.name) ? 'female' : MEN.test(v.name) ? 'male' : null)
  const mine = all.filter((v) => of(v) === want); return mine.find((v) => /[-_]in$/i.test(v.lang)) ?? mine[0] ?? null
}
