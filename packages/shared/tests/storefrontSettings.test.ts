import assert from 'node:assert/strict'
import test from 'node:test'
import {
  defaultSiteSettings,
  normalizeStorefrontSettings,
  resolveStorefrontSeason,
  toPublicStorefrontSettings,
} from '../src/storefrontSettings.ts'

test('normalizes legacy settings and strips unknown fields', () => {
  const settings = normalizeStorefrontSettings({
    privateData: 'internal',
    brand: { nameVi: 'Thiên Canh', addressVi: 'Hà Nội', privateNote: 'internal' },
    theme: { seasonTheme: 'SPRING_TET', seasonalEffectEnabled: true },
  })

  assert.equal(settings.brand.nameVi, 'Thiên Canh')
  assert.equal(settings.brand.locations[0]?.streetVi, 'Hà Nội')
  assert.equal(settings.theme.seasonTheme, 'SPRING')
  assert.equal(settings.theme.tetEvent.enabled, false)
  assert.equal('privateData' in settings, false)
  assert.equal('privateNote' in settings.brand, false)
})

test('rejects ambiguous local links without losing other settings sections', () => {
  const settings = normalizeStorefrontSettings({
    theme: { announcementLink: '/\\example.com' },
    seo: { maintenanceMode: true },
  })
  assert.equal(settings.theme.announcementLink, '')
  assert.equal(settings.seo.maintenanceMode, true)
})

test('publishes stable defaults and omits inactive showrooms', () => {
  const defaults = defaultSiteSettings()
  assert.deepEqual(toPublicStorefrontSettings(null, 0), {
    site: { ...defaults, theme: { ...defaults.theme, activeSeason: 'DEFAULT', seasonEvent: null } },
    siteVersion: 0,
  })

  const payload = toPublicStorefrontSettings(
    {
      brand: {
        locations: [
          { id: 'open', isPrimary: true },
          { id: 'closed', isActive: false },
        ],
      },
    },
    4
  )
  assert.equal(payload.siteVersion, 4)
  assert.deepEqual(
    payload.site.brand.locations.map((location) => location.id),
    ['open']
  )
})

test('publishes the matching event before its start and activates it on schedule', () => {
  const raw = {
    theme: {
      seasonTheme: 'SPRING',
      tetEvent: { enabled: true, startDate: '2027-02-01', endDate: '2027-02-15', bannerVi: 'Trao lộc đầu xuân' },
      christmasEvent: { enabled: true },
    },
  }

  const upcoming = toPublicStorefrontSettings(raw, 26, new Date('2027-01-31T16:59:59Z')).site.theme
  assert.equal(upcoming.activeSeason, 'SPRING')
  assert.equal(upcoming.seasonEvent?.kind, 'TET')
  assert.equal(upcoming.seasonEvent?.enabled, true)
  assert.equal(upcoming.seasonEvent?.active, false)
  assert.equal(upcoming.seasonEvent?.bannerVi, 'Trao lộc đầu xuân')

  const started = toPublicStorefrontSettings(raw, 26, new Date('2027-01-31T17:00:00Z')).site.theme
  assert.equal(started.activeSeason, 'TET')
  assert.equal(started.seasonEvent?.active, true)
})

test('resolves seasonal and event dates at midnight in Vietnam', () => {
  const { theme } = defaultSiteSettings()
  theme.seasonTheme = 'WINTER'
  theme.scheduleStart = '2026-12-20'
  theme.scheduleEnd = '2026-12-28'
  theme.christmasEvent = { ...theme.christmasEvent, enabled: true, startDate: '2026-12-24', endDate: '2026-12-25' }

  assert.equal(resolveStorefrontSeason(theme, new Date('2026-12-19T16:59:59Z')), 'DEFAULT')
  assert.equal(resolveStorefrontSeason(theme, new Date('2026-12-23T16:59:59Z')), 'WINTER')
  assert.equal(resolveStorefrontSeason(theme, new Date('2026-12-23T17:00:00Z')), 'CHRISTMAS')
  assert.equal(resolveStorefrontSeason(theme, new Date('2026-12-25T16:59:59Z')), 'CHRISTMAS')
  assert.equal(resolveStorefrontSeason(theme, new Date('2026-12-25T17:00:00Z')), 'WINTER')
  assert.equal(resolveStorefrontSeason(theme, new Date('2026-12-28T17:00:00Z')), 'DEFAULT')
})

test('normalizes about gallery items and drops invalid URLs without losing text', () => {
  const settings = normalizeStorefrontSettings({
    about: {
      titleVi: 'Vì sao có tên Thiên Canh',
      gallery: [
        { imageUrl: '/images/ex5.jpg', captionVi: 'Canh thớ lụa' },
        { imageUrl: 'javascript:alert(1)', captionVi: 'Không hợp lệ' },
        { imageUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg', captionVi: 'Khâu tay', captionEn: 'Hand stitch' },
      ],
    },
  })

  assert.equal(settings.about.titleVi, 'Vì sao có tên Thiên Canh')
  assert.equal(settings.about.gallery.length, 2)
  assert.equal(settings.about.gallery[0]?.imageUrl, '/images/ex5.jpg')
  assert.equal(settings.about.gallery[0]?.captionEn, '')
  assert.equal(settings.about.gallery[1]?.captionEn, 'Hand stitch')
})
