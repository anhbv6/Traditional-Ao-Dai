import assert from 'node:assert/strict'
import test from 'node:test'
import { parseArticleContent } from '../src/catalog.ts'

test('parses the same headings and quotes for CMS preview and storefront', () => {
  assert.deepEqual(parseArticleContent('Mở bài\r\n\r\n## Cách đo\r\n\r\nĐo ngang vai.\r\n\r\n> Đo khi đứng thẳng.'), [
    { type: 'paragraph', text: 'Mở bài' },
    { type: 'heading', text: 'Cách đo' },
    { type: 'paragraph', text: 'Đo ngang vai.' },
    { type: 'quote', text: 'Đo khi đứng thẳng.' },
  ])
})
