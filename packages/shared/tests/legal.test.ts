import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeLegacyLegalSections,
  parseLegalContent,
  serializeLegalSectionsToMarkdown,
} from '../src/legal.ts'

describe('legal content parser', () => {
  it('tách tiêu đề ##, đoạn văn và gạch đầu dòng thành mục có id duy nhất', () => {
    const md = [
      '## 1. Điều khoản chung',
      'Đoạn mở đầu thứ nhất.',
      '',
      'Đoạn thứ hai.',
      '',
      '- Gạch đầu dòng A',
      '- Gạch đầu dòng B',
      '',
      '## 2. Bảo mật thông tin',
      'Chi tiết bảo mật.',
    ].join('\n')

    const sections = parseLegalContent(md)
    assert.equal(sections.length, 2)
    assert.equal(sections[0].id, 'dieu-khoan-chung')
    assert.equal(sections[0].title, '1. Điều khoản chung')
    assert.deepEqual(sections[0].blocks, [
      { type: 'paragraph', text: 'Đoạn mở đầu thứ nhất.' },
      { type: 'paragraph', text: 'Đoạn thứ hai.' },
      { type: 'list', items: ['Gạch đầu dòng A', 'Gạch đầu dòng B'] },
    ])
    assert.equal(sections[1].id, 'bao-mat-thong-tin')
  })

  it('xử lý trùng tiêu đề bằng hậu tố tăng dần', () => {
    const sections = parseLegalContent('## Liên hệ\nA\n\n## Liên hệ\nB')
    assert.equal(sections[0].id, 'lien-he')
    assert.equal(sections[1].id, 'lien-he-2')
  })

  it('chuyển đổi qua lại giữa legacy JSON và markdown giữ nguyên cấu trúc', () => {
    const legacy = [
      { id: 'general', title: '1. Chung', paragraphs: ['Đoạn 1'], items: ['Mục 1', 'Mục 2'] },
    ]
    const normalized = normalizeLegacyLegalSections(legacy)
    assert.equal(normalized[0].id, 'general')
    assert.equal(normalized[0].blocks.length, 2)

    const markdown = serializeLegalSectionsToMarkdown(legacy)
    const reparsed = parseLegalContent(markdown)
    assert.equal(reparsed.length, 1)
    assert.deepEqual(reparsed[0].blocks, normalized[0].blocks)
  })
})
