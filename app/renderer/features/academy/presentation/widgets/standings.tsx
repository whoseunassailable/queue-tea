import type { AcademyStanding } from '../../../../../shared/academy'
import { t } from '../../../../l10n/en'
import { dayOf, shortHash } from '../../domain/academy_text'

// What each helper is qualified for. It has no buttons: it says what was shown, and gives out no work.
export const Standings = ({ standings }: { standings: readonly AcademyStanding[] | { failed: string } | null }) => {
  const words = t.academy.standings
  if (standings === null) return null
  if ('failed' in standings) return <p class="note panel">{words.failed}</p>

  return (
    <details class="panel ac-fold ac-standings">
      <summary>{words.summary(standings.filter(s => s.isQualified).length)}</summary>
      <p class="card-note">{words.line}</p>
      <table class="ac-families">
        <thead>
          <tr>
            <th scope="col">{words.helper}</th>
            <th scope="col">{words.family}</th>
            <th scope="col">{words.standing}</th>
          </tr>
        </thead>
        <tbody>
          {standings.map(s => (
            <tr key={`${s.role} ${s.family}`}>
              <th scope="row">{s.role}</th>
              <td>{s.family ?? words.any}</td>
              <td>
                <span aria-hidden="true">{s.isQualified ? '●' : '○'} </span>
                {s.says}
                {s.isQualified && s.until !== null && ` ${words.proof(shortHash(s.receipt), dayOf(s.until))}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
