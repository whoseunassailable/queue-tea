import type { HelperId } from '../../../../../../../types'
import { CAST } from '../../../domain/tea_ware/cast'
import { stillFrame } from '../../../domain/tea_ware/mover'
import { boxOf, TeaWare } from './drawing'
import { LOGO_SKY } from './paint'

// A helper's logo: the simplified drawing, at rest, in colours of its own.
// logo.spec.tsx saves it to .claude-plugin/helpers/, where the quest chips and
// the README load it as an image.
export const HelperLogo = ({ id }: { id: HelperId }) => {
  const frame = stillFrame(CAST[id], 'idle')

  return (
    <svg viewBox={boxOf(id, true)} width="180" height="180">
      <TeaWare id={id} frame={frame} face={frame.face} sky={LOGO_SKY} name={id} isSmall hasMark={false} />
    </svg>
  )
}
