// What a helper's state looks like: its face, its hands and which of its moves
// it makes. The states are the app's own; the drawing adds none.

export const BOT_STATES = ['idle', 'working', 'done', 'failed', 'stopped', 'asking'] as const
export type BotState = (typeof BOT_STATES)[number]

export const stateOf = (mood: string): BotState => BOT_STATES.find(state => state === mood) ?? 'idle'

export type Eyes = 'open' | 'happy' | 'closed'
export type Mouth = 'smile' | 'open' | 'small' | 'flat' | 'wobble' | 'smirk' | 'cat'
export type Brows = 'focus' | 'worry' | 'one'
export type Mark = 'sparkle' | 'sweat' | 'question' | 'zzz'
export type Look = readonly [across: number, down: number]

export type Face = {
  eyes: Eyes
  // How wide and how tall open eyes are, beside the resting ones.
  size?: Look
  mouth: Mouth
  brows?: Brows
  cheeks: number
  // Degrees the face leans, towards the side it looks.
  tilt?: number
  // Where the eyes are, whatever the pointer does.
  look?: Look
  mark?: Mark
}

export const FACES = {
  smile: { eyes: 'open', mouth: 'smile', cheeks: 0.75 },
  happy: { eyes: 'open', mouth: 'open', cheeks: 0.9 },
  joy: { eyes: 'happy', mouth: 'open', cheeks: 1 },
  cat: { eyes: 'open', mouth: 'cat', cheeks: 0.8 },
  skeptic: { eyes: 'open', mouth: 'smirk', brows: 'one', cheeks: 0.6 },
  focused: { eyes: 'open', size: [1, 0.78], mouth: 'flat', brows: 'focus', cheeks: 0.5, look: [-0.5, 0.6] },
  proud: { eyes: 'happy', mouth: 'smile', cheeks: 1, mark: 'sparkle' },
  worried: { eyes: 'open', mouth: 'wobble', brows: 'worry', cheeks: 0.5, mark: 'sweat' },
  resting: { eyes: 'closed', mouth: 'flat', cheeks: 0.4 },
  asleep: { eyes: 'closed', mouth: 'small', cheeks: 0.7, mark: 'zzz' },
  curious: { eyes: 'open', size: [1.12, 1.12], mouth: 'small', brows: 'one', cheeks: 0.7, tilt: 7, mark: 'question' },
} as const satisfies Record<string, Face>
export type FaceName = keyof typeof FACES

export const faceOf = (name: FaceName): Face => FACES[name]

// Where a hand goes: out and down from its shoulder, or one of these.
export type Spot = readonly [out: number, down: number]
export type Reach = Spot | 'rest' | 'low' | 'chin' | 'work'

type Pose = {
  // null: the helper's own resting face.
  face: FaceName | null
  // The left hand holds the tool; the right one is free, or holds a second.
  hands: readonly [Reach, Reach]
  isSitting?: boolean
  // Breathing, leaning and blinking: off, it stands like a statue but its eyes still follow.
  isLively: boolean
  once?: 'hop' | 'shake'
  isTilting?: boolean
}

export const POSES: Readonly<Record<BotState, Pose>> = {
  idle: { face: null, hands: ['rest', 'rest'], isLively: true },
  working: { face: 'focused', hands: ['work', 'work'], isLively: true },
  done: { face: 'proud', hands: [[20, -24], [3, 17]], isLively: true, once: 'hop' },
  failed: { face: 'worried', hands: ['rest', 'chin'], isLively: false, once: 'shake' },
  stopped: { face: 'resting', hands: ['low', [3, 25]], isSitting: true, isLively: false },
  asking: { face: 'curious', hands: ['rest', [20, -30]], isLively: true, isTilting: true },
}

// Napping is idle, sitting down.
export const NAP: Pick<Pose, 'face' | 'hands'> & { face: FaceName } = { face: 'asleep', hands: ['low', [3, 25]] }
