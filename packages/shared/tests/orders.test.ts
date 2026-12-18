import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tailoringTransitionError } from '../src/orders.ts'

test('tailoring cannot start without confirmation and deposit', () => {
  assert.equal(tailoringTransitionError('PENDING', 100, 100, 'WAITING_FABRIC', 'FABRIC_CUTTING'), 'TAILORING_ORDER_UNCONFIRMED')
  assert.equal(tailoringTransitionError('CONFIRMED', 99, 100, 'WAITING_FABRIC', 'FABRIC_CUTTING'), 'ORDER_PREPAYMENT_REQUIRED')
  assert.equal(tailoringTransitionError('CONFIRMED', 100, 100, 'WAITING_FABRIC', 'FABRIC_CUTTING'), null)
})

test('tailoring advances one stage and requires a note to return one stage', () => {
  assert.equal(tailoringTransitionError('IN_PRODUCTION', 100, 100, 'FABRIC_CUTTING', 'COMPLETED'), 'ORDER_STATUS_TRANSITION_INVALID')
  assert.equal(tailoringTransitionError('IN_PRODUCTION', 100, 100, 'SEWING', 'EMBROIDERY_BEADING'), null)
  assert.equal(tailoringTransitionError('IN_PRODUCTION', 100, 100, 'SEWING', 'FABRIC_CUTTING'), 'ORDER_STATUS_TRANSITION_INVALID')
  assert.equal(tailoringTransitionError('IN_PRODUCTION', 100, 100, 'SEWING', 'FABRIC_CUTTING', 'Rework'), null)
})

test('closed orders can only stop outstanding work after cancellation', () => {
  assert.equal(tailoringTransitionError('CANCELLED', 0, 100, 'SEWING', 'WAITING_FABRIC'), null)
  assert.equal(tailoringTransitionError('CANCELLED', 0, 100, 'SEWING', 'COMPLETED'), 'TAILORING_ORDER_CANCELLED')
  assert.equal(tailoringTransitionError('READY_TO_SHIP', 100, 100, 'COMPLETED', 'FITTING_IRONING', 'Rework'), 'TAILORING_ORDER_SHIPPED')
})
