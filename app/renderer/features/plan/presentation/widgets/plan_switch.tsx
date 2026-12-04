import { hrefOf, ROUTES } from '../../../../config/routing/routes'
import type { Route } from '../../../../config/routing/routes'
import { t } from '../../../../l10n/en'

const VIEWS = [
  { route: ROUTES.plan, label: t.plan.switch.backlog },
  { route: ROUTES.planBoard, label: t.plan.switch.board },
  { route: ROUTES.planCalendar, label: t.plan.switch.calendar },
] as const

// Plan's three views. It is always the header's last action, so it stays put
// as the actions before it come and go.
export const PlanSwitch = ({ route }: { route: Route }) => (
  <div class="seg" role="group" aria-label={t.plan.modes}>
    {VIEWS.map(view => (
      <button key={view.route} type="button" class={view.route === route ? 'on' : undefined} aria-pressed={view.route === route} onClick={() => (window.location.hash = hrefOf(view.route))}>
        {view.label}
      </button>
    ))}
  </div>
)
