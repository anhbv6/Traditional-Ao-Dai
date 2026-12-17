import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  computePolicyPrepayAmount,
  isDeliveryPausedOn,
  isShippingPartnerConfigured,
  isStoreDeliveryPaused,
  quoteDomesticShipping,
  quoteIntlShipping,
  resolvePaymentOptions,
  resolveShopDelivery,
  type SharedShippingPaymentPolicy,
} from '../src/shippingPayment.ts'

it('does not apply local delivery from a closed or relocated showroom', () => {
  const { shopDelivery } = createPolicy()
  const active = resolveShopDelivery(shopDelivery, [{ id: 'loc-sl', isActive: true, provinceCode: 'SL' }])
  assert.equal(active.enabled, true)
  assert.deepEqual(active.branches.map(({ locationId }) => locationId), ['loc-sl'])

  const closed = resolveShopDelivery(shopDelivery, [{ id: 'loc-sl', isActive: false, provinceCode: 'SL' }])
  assert.equal(closed.enabled, false)
  const relocated = resolveShopDelivery(shopDelivery, [{ id: 'loc-sl', isActive: true, provinceCode: 'HN' }])
  assert.equal(relocated.enabled, false)
})

it('applies a delivery pause at Vietnam midnight', () => {
  const pause = { from: '2027-02-01', to: '2027-02-03', message: '' }
  assert.equal(isStoreDeliveryPaused(pause, new Date('2027-01-31T16:59:59Z')), false)
  assert.equal(isStoreDeliveryPaused(pause, new Date('2027-01-31T17:00:00Z')), true)
  assert.equal(isStoreDeliveryPaused(pause, new Date('2027-02-03T17:00:00Z')), false)
})

function createPolicy(): SharedShippingPaymentPolicy {
  return {
    pickup: { enabled: true, locationIds: ['loc-sl'], note: '' },
    shopDelivery: {
      enabled: true,
      branches: [
        {
          locationId: 'loc-sl',
          enabled: true,
          provinceCode: 'SL',
          wardCodes: [101, 102],
          fee: 20_000,
          extraItemFee: 5_000,
          etaMinDays: 0,
          etaMaxDays: 1,
          freeShipEligible: true,
          note: '',
        },
        {
          locationId: 'loc-hcm',
          enabled: false,
          provinceCode: 'HCM',
          wardCodes: [],
          fee: 25_000,
          extraItemFee: 0,
          etaMinDays: 0,
          etaMaxDays: 1,
          freeShipEligible: true,
          note: '',
        },
      ],
      provinceCode: 'SL',
      wardCodes: [],
      fee: 20_000,
      extraItemFee: 0,
      etaMinDays: 0,
      etaMaxDays: 1,
      freeShipEligible: true,
      note: '',
    },
    partners: [
      { code: 'GHN', enabled: true, shopName: 'Thiên Canh', shopId: '192837', tokenMasked: '••••1234', hasToken: true, sandbox: false, note: '' },
      { code: 'GHTK', enabled: false, shopName: '', shopId: '', tokenMasked: '', hasToken: false, sandbox: false, note: '' },
      { code: 'VIETTEL_POST', enabled: false, shopName: '', shopId: '', tokenMasked: '', hasToken: false, sandbox: false, note: '' },
    ],
    fallbackShipping: {
      defaultWeightGrams: 500,
      baseFee: 35_000,
      extraItemFee: 5_000,
      etaMinDays: 2,
      etaMaxDays: 4,
      freeShipEligible: true,
    },
    internationalShippingEnabled: true,
    internationalZones: [
      {
        id: 'iz-sea',
        name: 'Đông Nam Á',
        countryCodes: ['SG', 'TH'],
        baseFee: 350_000,
        extraItemFee: 100_000,
        etaMinDays: 4,
        etaMaxDays: 7,
        carrierName: 'VNPost EMS',
        freeShipEligible: false,
      },
    ],
    domesticPaymentEnabled: true,
    internationalPaymentEnabled: false,
    freeShipping: { enabled: true, threshold: 2_000_000, tailoredAlwaysFree: true },
    deliveryPause: { from: '2026-01-25', to: '2026-02-05', message: 'Nghỉ Tết' },
    methods: [
      { method: 'BANK_TRANSFER', enabled: true, customerNote: '' },
      { method: 'DEPOSIT', enabled: true, customerNote: '' },
      { method: 'COD', enabled: true, customerNote: '' },
    ],
    cod: { maxOrderValue: 5_000_000, verifiedPhoneOnly: true },
    deposit: { percent: 30, requiredAbove: 4_000_000 },
    bank: {
      bankBin: '970407',
      bankName: 'Techcombank',
      accountNumber: '4512345666',
      accountName: 'THIEN CANH',
      branch: '',
      international: {
        swift: { enabled: false, swiftCode: '', note: '' },
        paypal: { enabled: false, account: '', note: '' },
        cardGateway: { enabled: false },
      },
    },
    deadline: { remindAfterHours: 12, autoCancelAfterHours: 48 },
  }
}

describe('quoteDomesticShipping', () => {
  it('miễn phí khi khách chọn nhận tại tiệm', () => {
    const quote = quoteDomesticShipping(createPolicy(), {
      provinceCode: 'HN',
      subtotal: 500_000,
      items: 1,
      hasTailored: false,
      pickup: true,
    })
    assert.equal(quote.mode, 'PICKUP')
    assert.equal(quote.fee, 0)
    assert.equal(quote.freeReason, 'PICKUP')
  })

  it('khớp cơ sở Tiệm tự giao khi đúng tỉnh và phường/xã', () => {
    const quote = quoteDomesticShipping(createPolicy(), {
      provinceCode: 'SL',
      wardCode: 101,
      subtotal: 1_200_000,
      items: 2,
      hasTailored: false,
      pickup: false,
    })
    assert.equal(quote.mode, 'SHOP_DELIVERY')
    assert.equal(quote.rawFee, 25_000)
    assert.equal(quote.fee, 25_000)
    assert.equal(quote.missingForFree, 800_000)
  })

  it('không áp Tiệm tự giao khi sai phường/xã, chuyển sang đối tác GHN và dùng livePartnerFee nếu có', () => {
    const quote = quoteDomesticShipping(createPolicy(), {
      provinceCode: 'SL',
      wardCode: 999,
      subtotal: 1_000_000,
      items: 2,
      hasTailored: false,
      pickup: false,
      livePartnerFee: 42_500,
      livePartnerEtaDays: { min: 2, max: 3 },
    })
    assert.equal(quote.mode, 'PARTNER')
    assert.equal(quote.partner?.code, 'GHN')
    assert.equal(quote.weightGrams, 1000)
    assert.equal(quote.fee, 42_500)
    assert.equal(quote.etaMaxDays, 3)
  })

  it('miễn phí giao khi đạt ngưỡng freeship hoặc đơn có áo may đo', () => {
    const byThreshold = quoteDomesticShipping(createPolicy(), {
      provinceCode: 'HN',
      subtotal: 2_000_000,
      items: 1,
      hasTailored: false,
      pickup: false,
    })
    assert.equal(byThreshold.fee, 0)
    assert.equal(byThreshold.freeReason, 'THRESHOLD')

    const byTailored = quoteDomesticShipping(createPolicy(), {
      provinceCode: 'HN',
      subtotal: 900_000,
      items: 1,
      hasTailored: true,
      pickup: false,
    })
    assert.equal(byTailored.fee, 0)
    assert.equal(byTailored.freeReason, 'TAILORED')
  })
})

describe('quoteIntlShipping', () => {
  it('tính phí đúng theo khu vực quốc tế và trả zone null với quốc gia ngoài danh sách', () => {
    const sg = quoteIntlShipping(createPolicy(), {
      countryCode: 'sg',
      subtotal: 3_000_000,
      items: 2,
      hasTailored: true,
    })
    assert.equal(sg.zone?.id, 'iz-sea')
    assert.equal(sg.fee, 450_000)
    assert.equal(sg.freeReason, null)

    const us = quoteIntlShipping(createPolicy(), {
      countryCode: 'US',
      subtotal: 3_000_000,
      items: 1,
      hasTailored: false,
    })
    assert.equal(us.zone, null)
  })
})

describe('resolvePaymentOptions & helpers', () => {
  it('chặn COD với đơn may đo, SĐT chưa xác minh, vượt ngưỡng đặt cọc và làm tròn cọc lên nghìn đồng', () => {
    const policy = createPolicy()
    const tailored = resolvePaymentOptions(policy, { total: 1_500_000, hasTailored: true, verifiedPhone: true })
    assert.equal(tailored.find((o) => o.method === 'COD')?.block, 'TAILORED_NO_COD')
    assert.equal(tailored.find((o) => o.method === 'DEPOSIT')?.prepay, 450_000)

    const unverified = resolvePaymentOptions(policy, { total: 1_000_000, hasTailored: false, verifiedPhone: false })
    assert.equal(unverified.find((o) => o.method === 'COD')?.block, 'PHONE_REQUIRED')

    const highValue = resolvePaymentOptions(policy, { total: 4_500_000, hasTailored: false, verifiedPhone: true })
    assert.equal(highValue.find((o) => o.method === 'COD')?.block, 'DEPOSIT_REQUIRED')

    assert.equal(computePolicyPrepayAmount(1_234_000, 'DEPOSIT', 30), 371_000)
  })

  it('kiểm tra đúng trạng thái kết nối đối tác và lịch tạm ngưng giao hàng', () => {
    assert.equal(isShippingPartnerConfigured({ code: 'GHN', hasToken: true, shopId: '' }), false)
    assert.equal(isShippingPartnerConfigured({ code: 'GHN', hasToken: true, shopId: '123' }), true)
    assert.equal(isShippingPartnerConfigured({ code: 'GHTK', hasToken: true, shopId: '' }), true)

    const pause = createPolicy().deliveryPause
    assert.equal(isDeliveryPausedOn(pause, '2026-01-28'), true)
    assert.equal(isDeliveryPausedOn(pause, '2026-02-10'), false)
  })
})
