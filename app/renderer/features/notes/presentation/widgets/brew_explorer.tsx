import type { BrewMood } from '../../domain/notes_view'

// Eyes and mouth carry the expression even when animations are off.
const faces: Record<BrewMood, [string, string]> = {
  idle: ['M24 30v3 M36 30v3', 'M27 37q3 3 6 0'],
  hover: ['M24 28v3 M36 28v3', 'M25 34q5 9 10 0Z'],
  thinking: ['M26 28v3 M38 28v3', 'M28 37q4 1 6-2'],
  working: ['M21 30l6 2 M39 30l-6 2', 'M26 37h8'],
  success: ['M20 32q4-8 8 0 M32 32q4-8 8 0', 'M25 36q5 6 10 0'],
  confused: ['M24 28v5 M36 32v1', 'M25 38q2-4 5-1t5-1'],
  error: ['M21 28l6 3-6 3 M39 28l-6 3 6 3', 'M26 39q4-6 8 0'],
}

export const BrewExplorer = ({ mood = 'idle', size = 44 }: { mood?: BrewMood; size?: number }) => {
  const [eyes, mouth] = faces[mood]
  const small = size < 64
  const raised = mood === 'hover' || mood === 'success'

  return (
    <svg class="nt-explorer" width={size} height={size} viewBox="20 40 200 200" overflow="hidden" aria-hidden="true" data-mood={mood}
      fill="#faeedb" stroke={small ? '#a9794a' : '#cfaf82'} stroke-width={small ? 5 : 3} stroke-linejoin="round" stroke-linecap="round">
      {[-1, 1].map(side => (
        <g key={side} transform={`translate(${120 + side * 23} 226) scale(${side} 1)`}>
          <path d="M0-42V-20" stroke-width="11" />
          <path fill="#8f5a36" stroke="#8f5a36" d="M-9-22H7V-12C15-12 19-8 19-2H-9Z" />
          <path d="M-9-2H19" stroke="#392b29" stroke-width="5" />
          <rect fill="#de8546" stroke="none" x="-11" y="-25" width="20" height="7" rx="3" />
          {!small && <path d="M1-15l6 1M2-11l7 1" />}
        </g>
      ))}
      <g class="nt-explorer-pot">
        {!small && <path fill="none" stroke="#f6ddb9" stroke-width="5" d="M32 95q-9-8 0-16t0-15M44 87q-7-7 0-13" />}
        <path fill="none" stroke-width="17" d="M169 124C215 119 215 172 167 166" />
        <path fill="none" stroke="#faeedb" stroke-width="11" d="M169 124C215 119 215 172 167 166" />
        <path d="M72 162C52 158 50 142 45 126C43 118 36 116 30 113L42 104C54 108 58 116 62 124Q66 132 76 132Z" />
        <path fill="#8f5a36" d="M30 113Q33 106 42 104Q40 111 30 113Z" />
        <path d="M86 102C52 128 56 177 78 190Q120 201 162 190C184 177 188 128 154 102Z" />
        <path fill="#8f5a36" stroke="none" d="M142 104h8l22 66-10 5Z" />
        <g transform="rotate(-6 168 176)" stroke="#704121">
          <rect fill="#8f5a36" x="156" y="164" width="24" height="21" rx="5" />
          <path fill="#a96e45" d="M156 169Q156 164 161 164H175Q180 164 180 169V173Q168 180 156 173Z" />
          <circle fill="#f0c35a" stroke="none" cx="168" cy="176" r="3" />
        </g>
        <path fill="#8db08f" stroke="#598363" d="M145 90C150 76 160 68 171 66C171 79 163 90 149 96Z" />
        <ellipse cx="120" cy="102" rx="45" ry="9" />
        <path d="M88 100C90 80 104 73 120 73C136 73 150 80 152 100Q120 111 88 100Z" />
        <path fill="#de8546" stroke="none" d="M88 100Q89 94 90 90Q120 101 150 90Q152 96 152 100Q120 111 88 100Z" />
        <ellipse cx="120" cy="69" rx="8.5" ry="7.5" />
        {!small && <path d="M149 93Q157 80 167 70" stroke="#598363" />}
        <g transform={small ? 'translate(30 46) scale(3)' : 'translate(45 62) scale(2.5)'}>
          <g class="nt-explorer-face" fill="none" stroke="#2b1d18" stroke-width="2">
            {!small && <path stroke="#f6a09a" stroke-width="3" d="M20 35h2M38 35h2" />}
            <g class="nt-explorer-eyes"><path d={eyes} stroke-width="3.6" /></g>
            <path d={mouth} fill={mood === 'hover' ? '#2b1d18' : 'none'} />
          </g>
        </g>
      </g>
      <g transform={raised ? 'translate(116 182)' : 'translate(116 189)'}>
        <g class="nt-explorer-map">
          <path fill="#fff6e3" d="M-28-12Q-14-16 0-12T28-12V13Q14 9 0 13T-28 13Z" />
          <path d="M-18 6Q-11-6-3 2T11-2" fill="none" stroke="#de8546" stroke-dasharray="4 4" />
          <path d="M10-7l8 8m0-8-8 8" stroke="#c8443a" stroke-width="4" />
          <circle cx="-29" r="8" /><circle cx="29" r="8" />
        </g>
      </g>
      <g transform="translate(33 40) scale(2.8)" stroke="#392b29" stroke-width="2">
        <g class="nt-explorer-mark" fill="#ffce53">
          {mood === 'thinking' && [46, 52, 58].map(x => <circle key={x} cx={x} cy="8" r="2.2" />)}
          {mood === 'working' && <path d="M56 3l-7 10h5l-2 7 9-11h-6Z" />}
          {mood === 'success' && <path d="M54 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z M8 6l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" />}
          {mood === 'confused' && <path d="M50 8a5 5 0 1 1 7 5l-2 2m0 5v.1" fill="none" stroke-width="3.5" />}
          {mood === 'error' && <path d="M55 5v8m0 6v.1" stroke="#e74736" stroke-width="5" />}
        </g>
      </g>
    </svg>
  )
}
