// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, expect, it, vi } from 'vitest'

import { t } from '../../l10n/en'
import { Dragon } from './art'

afterEach(cleanup)

it('draws an egg until it hatches, and a dragon from then on', () => {
  const onPet = vi.fn()
  const { container, rerender } = render(<Dragon stage="egg" onPet={onPet} />)
  expect(container.querySelector('.lair-egg')).not.toBeNull()
  expect(container.querySelector('.dragon-size')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: t.dragon.pet(t.stage.egg) }))
  expect(onPet).toHaveBeenCalledOnce()
  rerender(<Dragon stage="hatchling" onPet={onPet} />)
  expect(container.querySelector('.lair-egg')).toBeNull()
  expect(container.querySelector('.dragon-size')).not.toBeNull()
})
