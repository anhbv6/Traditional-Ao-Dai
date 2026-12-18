import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quoteBigsize, validateMeasurements, type SizeChartColumnData } from '../src/sizing.ts'

const columns: SizeChartColumnData[] = [
  { key: 'bust', validMin: 60, validMax: 150, bigsizeFrom: 100 },
  { key: 'waist', validMin: 40, validMax: 130, bigsizeFrom: 90 },
]
const chart = { columns, surchargeType: 'PERCENTAGE' as const, surchargeValue: 10, extraFabric: 0.5 }

test('bigsize charge is applied once per garment when several measurements exceed thresholds', () => {
  assert.deepEqual(quoteBigsize(chart, { bust: 101, waist: 91 }, 2_000_000), { keys: ['bust', 'waist'], surcharge: 200_000, extraFabric: 0.5 })
  assert.deepEqual(quoteBigsize(chart, { bust: 100, waist: 90 }, 2_000_000), { keys: [], surcharge: 0, extraFabric: 0 })
  assert.equal(quoteBigsize({ ...chart, surchargeType: 'FIXED_AMOUNT', surchargeValue: 150_000 }, { bust: 101 }, 2_000_000).surcharge, 150_000)
})

test('measurement validation rejects values outside the configured chart', () => {
  assert.deepEqual(validateMeasurements(chart, { bust: 151 }), [{ key: 'bust', reason: 'ABOVE_MAX', limit: 150 }])
})
