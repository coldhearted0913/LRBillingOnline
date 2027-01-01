import { describe, expect, it } from 'vitest';
import { computeProvisionCalculation, isLdkKoelPickup } from '@/lib/utils/provisionCalculator';
import { computeLrFinancials } from '@/lib/utils/lrFinancials';
import type { LRData } from '@/lib/database';

const baseLr = (overrides: Partial<LRData>): LRData =>
  ({
    'LR No': 'MT/25-26/1',
    'LR Date': '10-08-2026',
    'Vehicle Type': 'TRUCK',
    'Vehicle Number': 'MH12AB1234',
    'FROM': 'Solapur',
    'TO': 'KOLHAPUR',
    'Consignor': 'KFIL SHIVSHAHI, HOTGI ROAD, SOLAPUR',
    'Consignee': 'KFIL SCM Godown, Kagal MIDC, Kolhapur',
    status: 'LR Done',
    ...overrides,
  }) as LRData;

describe('provisionCalculator', () => {
  it('detects LDK → KOEL pickups', () => {
    expect(
      isLdkKoelPickup(
        baseLr({
          'Vehicle Type': 'PICKUP',
          Consignor: 'LDK, CHINCHOLI MIDC, SOLAPUR',
          Consignee: 'KOEL, 5 STAR MIDC, KAGAL, KOLHAPUR',
        })
      )
    ).toBe(true);
  });

  it('excludes LDK pickups by default and applies 80% rework rates', () => {
    const lrs = [
      baseLr({ 'LR No': '1', 'Vehicle Type': 'TRUCK' }),
      baseLr({ 'LR No': '2', 'Vehicle Type': 'TOROUS' }),
      baseLr({
        'LR No': '3',
        'Vehicle Type': 'TRUCK',
        FROM: 'Kolhapur',
        TO: 'SOLAPUR',
      }),
      baseLr({
        'LR No': '4',
        'Vehicle Type': 'PICKUP',
        Consignor: 'LDK, CHINCHOLI MIDC, SOLAPUR',
        Consignee: 'KOEL, 5 STAR MIDC, KAGAL, KOLHAPUR',
      }),
      baseLr({ 'LR No': '5', status: 'Cancelled' }),
    ];

    const result = computeProvisionCalculation(lrs, {
      month: 'August',
      year: '2026',
      includeLdkPickups: false,
    });

    expect(result.eligibleCount).toBe(3);
    expect(result.ldkPickupsExcluded).toBe(1);
    expect(result.cancelledExcluded).toBe(1);
    // 12484 + 26933 + round(12484*0.8=9987.2)=9987
    expect(result.totalAmount).toBe(12484 + 26933 + 9987);
  });

  it('includes LDK pickups when checkbox is on', () => {
    const lrs = [
      baseLr({
        'LR No': '4',
        'Vehicle Type': 'PICKUP',
        Consignor: 'LDK, CHINCHOLI MIDC, SOLAPUR',
        Consignee: 'KOEL, 5 STAR MIDC, KAGAL, KOLHAPUR',
      }),
    ];
    const result = computeProvisionCalculation(lrs, {
      month: 'August',
      year: '2026',
      includeLdkPickups: true,
    });
    expect(result.eligibleCount).toBe(1);
    expect(result.totalAmount).toBe(5500);
  });

  it('supports TRUCK(12MT) at 17209 regular and 80% rework', () => {
    const lrs = [
      baseLr({ 'LR No': '10', 'Vehicle Type': 'TRUCK(12MT)' }),
      baseLr({
        'LR No': '11',
        'Vehicle Type': 'TRUCK(12MT)',
        FROM: 'Kolhapur',
        TO: 'SOLAPUR',
      }),
    ];
    const result = computeProvisionCalculation(lrs, {
      month: 'August',
      year: '2026',
      includeLdkPickups: false,
    });
    expect(result.eligibleCount).toBe(2);
    // 17209 + round(17209 * 0.8 = 13767.2) = 13767
    expect(result.totalAmount).toBe(17209 + 13767);
  });

  it('excludes MTN LRs from provision (billed to KOEL) while pricing them at additional rate in financials', () => {
    const lrs = [
      baseLr({ 'LR No': '20', 'Vehicle Type': 'PICKUP', MTN: true, Consignor: 'LDK', Consignee: 'KOEL' }),
      baseLr({ 'LR No': '21', 'Vehicle Type': 'TRUCK', MTN: true, FROM: 'Kolhapur', TO: 'SOLAPUR' }),
      baseLr({ 'LR No': '22', 'Vehicle Type': 'TOROUS', MTN: true }),
      baseLr({ 'LR No': '23', 'Vehicle Type': 'TRUCK', MTN: false }),
    ];
    const result = computeProvisionCalculation(lrs, {
      month: 'August',
      year: '2026',
      includeLdkPickups: true,
    });
    expect(result.eligibleCount).toBe(1);
    expect(result.mtnExcluded).toBe(3);
    expect(result.ldkPickupsExcluded).toBe(0);
    expect(result.totalAmount).toBe(12484);

    expect(computeLrFinancials(lrs[0]).revenue).toBe(1200);
    const fin = computeLrFinancials(lrs[1]);
    expect(fin.revenue).toBe(1800);
    expect(fin.driverPayment).toBe(0);
    expect(fin.billType).toBe('additional');
    expect(fin.isMtn).toBe(true);
    expect(computeLrFinancials(lrs[2]).revenue).toBe(2400);
    expect(
      computeLrFinancials(baseLr({ 'LR No': '24', 'Vehicle Type': 'TRUCK(12MT)', MTN: true })).revenue
    ).toBe(1800);
  });
});
