import type { ComponentChildren } from 'preact'
import { render } from 'preact'
import { useLayoutEffect, useState } from 'preact/hooks'

// Draws its children on the app's root instead of where it stands. A frosted
// panel's blur holds anything fixed inside it, so a sheet opened from a panel
// lives here to cover the whole window. Plain Preact: preact/compat would
// change how every focus and blur event is heard across the app.
export const Portal = ({ children }: { children: ComponentChildren }) => {
  const [host] = useState(() => document.createElement('div'))
  useLayoutEffect(() => {
    ;(document.querySelector('.rm') ?? document.body).appendChild(host)

    return () => {
      render(null, host)
      host.remove()
    }
  }, [host])
  useLayoutEffect(() => {
    render(<>{children}</>, host)
  })

  return null
}
