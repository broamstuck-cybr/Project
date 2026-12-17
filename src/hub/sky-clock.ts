// A 24-hour art clock, not local geolocation. The 18:30 twilight look is the
// calibration point for the existing static lightmaps and two-camera gallery.
const radians = Math.PI / 12
const smooth = (value: number, low: number, high: number) => {
  const x = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return x * x * (3 - 2 * x)
}
const sunset = Math.cos(6.5 * radians)
const gold = Math.cos(4.5 * radians)
export function skyClock(hour: number) {
  const phase = (hour - 12) * radians
  const elevation = Math.cos(phase)
  const east = Math.sin(phase) / Math.sin(6.5 * radians)
  const daylight = smooth(elevation, sunset, gold)
  const night = smooth(-elevation, -sunset, 0.92)
  const midday = smooth(elevation, gold, 1)
  const dawn = Math.max(0, -east) * (1 - night) * (1 - midday)
  const altitude = Math.max(0, elevation - sunset)
  // The negative sun continues below the horizon. A cool opposing moon
  // takes over only after blue hour and shares the same shadow budget.
  return {
    daylight, night, midday, dawn,
    sunX: 0.76 * east,
    // A single direction drives the disk, key, water highlights and shadow camera.
    sunY: .343 + .29 * (elevation - sunset) + .51 * midday,
    moonX: -0.91 * east,
    moonY: .18 - .58 * elevation,
    keyX: 43 * east * (1 - 1.89 * night),
    keyY: 25 + 26 * altitude + 15 * night,
    skyPower: 0.96 + 0.4 * daylight + 0.1 * midday - 0.33 * night,
    keyPower: 1.62 + 1.32 * daylight + 0.45 * midday - 0.7 * night,
    environment: 0.29 + 0.13 * daylight + 0.05 * midday - 0.09 * night,
  }
}

// Period starts in hours, extracted from p_gametimetable. Boundaries are
// integrable across midnight. Blend across 90 minutes around each boundary.
export const periodStarts = [6, 10, 17, 19] as const
export function lightPeriods(hour: number) {
  const h = ((hour % 24) + 24) % 24
  const [rise, noon, dusk, dark] = periodStarts.map(boundary =>
    smooth(h, boundary - .75, boundary + .75)) as [number, number, number, number]
  return { sunrise: rise - noon, day: noon - dusk, sunset: dusk - dark, night: 1 - rise + dark }
}
