import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canUseMaterial, materialReadinessIssues, productMaterialIds } from '../src/materials.ts'

const draft = {
  composition: [], widthCm: null, metersPerTop: null, metersPerPants: null,
  nameEn: null, description: null, descriptionEn: null, closeupImages: [], careCodes: [], careNote: null, careNoteEn: null,
}

const ready = {
  ...draft,
  composition: [{ fiber: 'SILK', percent: 100 }],
  widthCm: 90,
  metersPerTop: 2.2,
}

test('draft, paused and discontinued materials cannot be used for new operations', () => {
  for (const status of ['DRAFT', 'PAUSED', 'DISCONTINUED'] as const) {
    assert.equal(canUseMaterial(status), false)
    assert.deepEqual(materialReadinessIssues(draft, status), [])
  }
  assert.equal(canUseMaterial('READY'), true)
  assert.equal(canUseMaterial('PUBLISHED'), true)
})

test('ready requires composition, width and at least one usable yield', () => {
  assert.deepEqual(materialReadinessIssues(draft, 'READY'), ['composition', 'width', 'yield'])
  assert.deepEqual(materialReadinessIssues(ready, 'READY'), [])
  assert.deepEqual(materialReadinessIssues({ ...ready, metersPerTop: null, metersPerPants: 1.6 }, 'READY'), [])
  assert.deepEqual(materialReadinessIssues({ ...ready, composition: [{ fiber: 'SILK', percent: 70 }, { fiber: 'SILK', percent: 30 }] }, 'READY'), ['composition'])
})

test('publication requires bilingual descriptions, image and care information', () => {
  assert.deepEqual(materialReadinessIssues(ready, 'PUBLISHED'), ['nameEn', 'description', 'descriptionEn', 'image', 'care'])
  const published = { ...ready, nameEn: 'Silk', description: 'Lụa mềm', descriptionEn: 'Soft silk', closeupImages: ['https://example.com/silk.jpg'], careCodes: ['HAND_WASH'] }
  assert.deepEqual(materialReadinessIssues(published, 'PUBLISHED'), [])
  assert.deepEqual(materialReadinessIssues({ ...published, careCodes: [], careNote: 'Giặt nhẹ', careNoteEn: 'Gentle wash' }, 'PUBLISHED'), [])
  assert.deepEqual(materialReadinessIssues({ ...published, closeupImages: [] }, 'PUBLISHED'), ['image'])
})

test('product material references include each distinct material in a set', () => {
  assert.deepEqual(productMaterialIds('primary', [{ materialId: 'secondary' }, { materialId: 'primary' }, null, {}]), ['primary', 'secondary'])
  assert.deepEqual(productMaterialIds(null, null), [])
})
