/** Milliseconds a picture from which the museum no longer moves but steps. */
export const CRAWL = 45
/** As long as this costs no time a sharper picture is taken, though pictures are slow: so much slower, at most, than at the least sharpness. */
const SAME = 1.12
/** The least sharpness has to be slow in so many looks one after the other before a sharper one is tried. */
const SURE = 2
/** So many looks a sharpness stays that was found so, before it is asked again whether the points cost something. A look is 50 pictures. */
const STAYS = 60

/**
 * How sharp the picture is, by the time pictures take. Fewer points help where the points cost the time. Where the works, the rooms or the script do, they help nothing, and the picture stood at its least sharpness for no gain.
 * So once the least sharpness is reached and it is still slow, sharper ones are tried, one after the other, for as long as pictures do not take longer than at the least; the last one that costs nothing stays.
 */
export class Pace {
  scale = 1
  private most = 1
  private good = 0
  private slow = 0
  /** What a picture took at the least sharpness, while sharper ones are tried and after. */
  private base = 0
  private trying = false
  private before = 1
  private stays = 0
  /** Everything from the start: another place, a work seen from close by. */
  whole() { this.scale = 1; this.forget() }
  /** Whether the least sharpness has been slow already, so that fewer points are no help. */
  get tried() { return this.base > 0 }
  private forget() { this.slow = this.base = this.stays = 0; this.trying = false }
  /** `s`: the time of a picture, the middle one of many, ms. Gives the sharpness from now on. */
  look(s: number, least: number): number {
    if (least >= 1) return (this.scale = 1)
    if (this.trying) {
      if (s > this.base * SAME) { this.scale = this.before; this.trying = false; this.stays = STAYS }
      else if (this.scale >= 1) { this.trying = false; this.stays = STAYS }
      else { this.before = this.scale; this.scale = Math.min(1, this.scale * 1.2) }
      return this.scale
    }
    if (this.stays) {
      if (s > 21 && s <= this.base * 1.25 && --this.stays) return this.scale
      /* faster: the usual rule goes on from here. Slower, or long ago: from the least again */ this.forget()
    }
    if (s > 21) {
      if (this.scale <= least + 0.02 && ++this.slow >= SURE) { this.base = s; this.trying = true; this.before = this.scale; this.scale = Math.min(1, this.scale * 1.2); return this.scale }
      if (this.good < 0) this.most = Math.max(least, this.scale * 0.95)
      this.good = 0; this.scale = Math.max(least, this.scale * (s > CRAWL ? 0.75 : 0.88))
    } else {
      this.slow = 0
      if (s < 17.8) { this.good = Math.abs(this.good) + 1; if (this.good % 60 === 0) this.most = 1; if (this.good % 3 === 0 && this.scale < this.most) { this.scale = Math.min(this.most, this.scale * 1.08); this.good = -this.good } }
    }
    return this.scale
  }
}
