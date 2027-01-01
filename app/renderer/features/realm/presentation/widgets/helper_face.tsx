import type { ChatHelper } from '../../../../../shared/chat'
import { HelperBot } from '../../../guild/presentation/widgets/helper_bot'
import { BrewExplorer } from '../../../notes/presentation/widgets/brew_explorer'
import { faceOf, teapotOf } from '../../domain/helper_state'
import type { HelperMood } from '../../domain/helper_state'

// Any of the eight as they are drawn elsewhere: BrewQuest is the explorer from
// Notes, the others are the tea-ware from the Guild Hall.
export const HelperFace = ({ id, mood, size }: { id: ChatHelper; mood: HelperMood; size: number }) => (id === 'brewquest' ? <BrewExplorer size={size} mood={teapotOf[mood]} /> : <HelperBot id={id} mood={faceOf[mood]} size={size} />)
