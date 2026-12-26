import { create } from 'zustand'

export type Weather = 'clear' | 'monsoon'

export interface WeatherState {
  weather: Weather
  rain: number
  setWeather: (w: Weather) => void
}

export const useWeather = create<WeatherState>((set) => ({
  weather: 'clear',
  rain: 0,
  setWeather: (weather) => {
    set({ weather })
    weatherNow.since = 0
  },
}))

export const weatherNow = {
  rain: 0,
  wet: 0,
  overcast: 0,
  flash: 0,
  since: 0,
  nextFlash: 8,
  flashT: -1,
}

export const rainNow = () => weatherNow.rain

const RAIN_IN_PER_S = 1 / 6
const RAIN_OUT_PER_S = 1 / 8
const DRY_PER_S = 1 / 40
const FLASH_SEC = 1.5
const FLASH_GAP_SEC = 20

export function stepWeather(dt: number, monsoonSec: number, still: boolean): boolean {
  const st = useWeather.getState()
  const w = weatherNow
  w.since += dt
  if (st.weather === 'monsoon' && monsoonSec > 0 && w.since > monsoonSec) st.setWeather('clear')
  const target = useWeather.getState().weather === 'monsoon' ? 1 : 0
  const prev = w.rain
  w.overcast += Math.sign(target - w.overcast) * Math.min(Math.abs(target - w.overcast), dt / 4)
  const lead = target > 0 ? Math.max(0, w.overcast - 0.35) / 0.65 : target
  const k = target > w.rain ? RAIN_IN_PER_S : RAIN_OUT_PER_S
  w.rain += Math.sign(lead - w.rain) * Math.min(Math.abs(lead - w.rain), dt * k)
  w.wet = Math.max(w.rain, w.wet - dt * DRY_PER_S)
  if (w.flashT >= 0) {
    w.flashT += dt
    const t = w.flashT / FLASH_SEC
    w.flash = t >= 1 ? 0 : t < 0.15 ? t / 0.15 : Math.pow(1 - (t - 0.15) / 0.85, 2)
    if (t >= 1) w.flashT = -1
  } else {
    w.flash = 0
    w.nextFlash -= dt
    if (!still && w.rain > 0.85 && w.nextFlash <= 0) {
      w.flashT = 0
      w.nextFlash = FLASH_GAP_SEC + 10 * Math.random()
    }
  }
  const stored = useWeather.getState().rain
  if (w.rain !== stored && (Math.abs(w.rain - stored) >= 0.02 || w.rain === 0 || w.rain === 1)) useWeather.setState({ rain: w.rain })
  return w.rain !== prev
}
