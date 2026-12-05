// The app's one clock: 24-hour, two digits each, on this computer's time
// ("09:49"). Seconds only where moments a few seconds apart must read apart,
// such as a merge's log or a note's autosaved versions ("09:49:07").
// It imports nothing, so the localisation file can use it too.
const two = (n: number) => String(n).padStart(2, '0')

export const clockTime = (at: number | string, withSeconds = false): string => {
  const time = new Date(at)
  const clock = `${two(time.getHours())}:${two(time.getMinutes())}`

  return withSeconds ? `${clock}:${two(time.getSeconds())}` : clock
}
