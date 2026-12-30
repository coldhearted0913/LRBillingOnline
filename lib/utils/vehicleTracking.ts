import { LRData } from '@/lib/database';
import { computeLrFinancials } from '@/lib/utils/lrFinancials';
import { DEFAULT_PROFIT_RATES, ProfitRates } from '@/lib/types/profitRates';
import { MONTHS } from '@/lib/constants';

export type PaymentEntryType = 'MONEY_GIVEN' | 'ADVANCE' | 'DIESEL' | 'SETTLEMENT';

export interface VehiclePaymentEntryDTO {
  id: string;
  vehicleNumber: string;
  vehicleType?: string | null;
  driverName?: string | null;
  entryDate: string; // YYYY-MM-DD
  entryType: PaymentEntryType;
  amount: number;
  litres?: number | null;
  ratePerLitre?: number | null;
  pumpName?: string | null;
  paymentMode?: string | null;
  lrNo?: string | null;
  notes?: string | null;
  createdBy?: string | null;
}

export interface VehicleTripItem {
  lrNo: string;
  lrDate: string;
  vehicleNumber: string;
  vehicleType: string;
  driverName: string;
  driverNumber: string;
  from: string;
  to: string;
  status: string;
  tripPay: number;
  advance: number;
  diesel: number;
  isRework: boolean;
}

export interface VehicleMonthlySummary {
  vehicleNumber: string;
  vehicleType: string;
  drivers: string[];
  primaryDriver: string;
  tripsCount: number;
  openingBalance: number;
  driverPayable: number;
  moneyGiven: number;
  lrAdvance: number;
  extraAdvance: number;
  totalAdvance: number;
  lrDiesel: number;
  extraDiesel: number;
  totalDiesel: number;
  cashReturned: number;
  totalGiven: number;
  netGiven: number;
  pendingBalance: number; // > 0 = payable to driver, < 0 = pending with driver (extra taken), 0 = settled
  totalDieselLitres: number;
  trips: VehicleTripItem[];
  entries: VehiclePaymentEntryDTO[];
}

export interface MonthlyTrendPoint {
  month: string;
  monthIndex: number;
  moneyGiven: number;
  advance: number;
  diesel: number;
  driverPayable: number;
  pendingBalance: number;
}

export interface VehicleTrackingResult {
  vehicles: VehicleMonthlySummary[];
  totals: {
    vehicleCount: number;
    activeVehicleCount: number;
    tripsCount: number;
    openingBalance: number;
    driverPayable: number;
    moneyGiven: number;
    lrAdvance: number;
    extraAdvance: number;
    totalAdvance: number;
    lrDiesel: number;
    extraDiesel: number;
    totalDiesel: number;
    cashReturned: number;
    totalGiven: number;
    netGiven: number;
    pendingBalance: number;
    dueToDrivers: number;
    pendingWithDrivers: number;
    totalDieselLitres: number;
  };
  monthlyTrend: MonthlyTrendPoint[];
  availableYears: number[];
  knownVehicles: Array<{ vehicleNumber: string; vehicleType: string }>;
}

/**
 * Parses DD-MM-YYYY, DD/MM/YYYY, or YYYY-MM-DD into { year, month (1..12), day, sortKey }.
 */
export function parseFlexibleDate(input?: string | null): {
  year: number;
  month: number;
  day: number;
  ymKey: number;
  sortKey: string;
} | null {
  if (!input) return null;
  const s = String(input).trim().replace(/\//g, '-');
  let m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) {
    const day = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    return {
      year,
      month,
      day,
      ymKey: year * 100 + month,
      sortKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const day = parseInt(m[3], 10);
    return {
      year,
      month,
      day,
      ymKey: year * 100 + month,
      sortKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }
  return null;
}

export function normalizeVehicleKey(vehicleNumber?: string | null): string {
  const cleaned = (vehicleNumber || '').trim().toUpperCase();
  return cleaned || 'UNASSIGNED';
}

export function buildVehicleTracking(params: {
  lrs: LRData[];
  entries: VehiclePaymentEntryDTO[];
  registeredVehicles: Array<{ vehicleNumber: string; vehicleType: string }>;
  rates?: ProfitRates;
  month: number | null; // 1..12 or null for All Months
  year: number | null; // e.g. 2026 or null for All Years
  carryForward: boolean;
}): VehicleTrackingResult {
  const {
    lrs,
    entries,
    registeredVehicles,
    rates = DEFAULT_PROFIT_RATES,
    month,
    year,
    carryForward,
  } = params;

  const targetYm = year && month ? year * 100 + month : null;
  const yearSet = new Set<number>([new Date().getFullYear()]);

  const vehicleTypeMap = new Map<string, string>();
  const knownVehicleMap = new Map<string, { vehicleNumber: string; vehicleType: string }>();

  for (const rv of registeredVehicles) {
    const key = normalizeVehicleKey(rv.vehicleNumber);
    vehicleTypeMap.set(key, rv.vehicleType || 'TRUCK');
    knownVehicleMap.set(key, { vehicleNumber: key, vehicleType: rv.vehicleType || 'TRUCK' });
  }

  interface Bucket {
    vehicleNumber: string;
    vehicleType: string;
    driverSet: Set<string>;
    tripsCount: number;
    openingBalance: number;
    driverPayable: number;
    moneyGiven: number;
    lrAdvance: number;
    extraAdvance: number;
    lrDiesel: number;
    extraDiesel: number;
    cashReturned: number;
    totalDieselLitres: number;
    trips: VehicleTripItem[];
    entries: VehiclePaymentEntryDTO[];
  }

  const buckets = new Map<string, Bucket>();
  const ensureBucket = (vNo: string, vType?: string): Bucket => {
    const key = normalizeVehicleKey(vNo);
    let b = buckets.get(key);
    if (!b) {
      b = {
        vehicleNumber: key,
        vehicleType: vType || vehicleTypeMap.get(key) || 'UNKNOWN',
        driverSet: new Set<string>(),
        tripsCount: 0,
        openingBalance: 0,
        driverPayable: 0,
        moneyGiven: 0,
        lrAdvance: 0,
        extraAdvance: 0,
        lrDiesel: 0,
        extraDiesel: 0,
        cashReturned: 0,
        totalDieselLitres: 0,
        trips: [],
        entries: [],
      };
      buckets.set(key, b);
    } else if ((!b.vehicleType || b.vehicleType === 'UNKNOWN') && vType) {
      b.vehicleType = vType;
    }
    return b;
  };

  for (const rv of registeredVehicles) {
    ensureBucket(rv.vehicleNumber, rv.vehicleType);
  }

  const trendYear = year ?? new Date().getFullYear();
  const trend: MonthlyTrendPoint[] = MONTHS.map((label, idx) => ({
    month: label.slice(0, 3),
    monthIndex: idx + 1,
    moneyGiven: 0,
    advance: 0,
    diesel: 0,
    driverPayable: 0,
    pendingBalance: 0,
  }));

  const matchesPeriod = (parsed: ReturnType<typeof parseFlexibleDate>): 'match' | 'prior' | 'skip' => {
    if (!parsed) return 'skip';
    yearSet.add(parsed.year);

    if (year && month && targetYm !== null) {
      if (parsed.ymKey === targetYm) return 'match';
      if (carryForward && parsed.ymKey < targetYm) return 'prior';
      return 'skip';
    }
    if (year && !month) {
      return parsed.year === year ? 'match' : 'skip';
    }
    if (!year && month) {
      return parsed.month === month ? 'match' : 'skip';
    }
    return 'match';
  };

  // Process LRs
  for (const lr of lrs) {
    const lrNo = (lr['LR No'] || '').toString();
    // Skip synthetic bill rows and cancelled LRs to avoid double counting
    if (lrNo.startsWith('ADDITIONAL-') || lrNo.startsWith('REWORK-')) continue;
    if ((lr.status || '').toLowerCase() === 'cancelled') continue;

    const parsed = parseFlexibleDate(lr['LR Date']);
    if (parsed && parsed.year === trendYear) {
      const fin = computeLrFinancials(lr, rates);
      const t = trend[parsed.month - 1];
      if (t) {
        t.driverPayable += fin.driverPayment;
        t.advance += Number(lr['Advance'] || 0);
        t.diesel += Number(lr['Diesel'] || 0);
      }
    }

    const vKey = normalizeVehicleKey(lr['Vehicle Number']);
    if (vKey !== 'UNASSIGNED' && !knownVehicleMap.has(vKey)) {
      knownVehicleMap.set(vKey, { vehicleNumber: vKey, vehicleType: lr['Vehicle Type'] || 'TRUCK' });
    }

    const bucketPeriod = matchesPeriod(parsed);
    if (bucketPeriod === 'skip') continue;

    const fin = computeLrFinancials(lr, rates);
    const adv = Number(lr['Advance'] || 0);
    const dsl = Number(lr['Diesel'] || 0);
    const b = ensureBucket(vKey, lr['Vehicle Type']);

    if (bucketPeriod === 'prior') {
      b.openingBalance += fin.driverPayment - (adv + dsl);
    } else {
      b.tripsCount += 1;
      b.driverPayable += fin.driverPayment;
      b.lrAdvance += adv;
      b.lrDiesel += dsl;
      if (lr['Driver Name']?.trim()) {
        b.driverSet.add(lr['Driver Name'].trim());
      }
      b.trips.push({
        lrNo,
        lrDate: lr['LR Date'] || '',
        vehicleNumber: b.vehicleNumber,
        vehicleType: lr['Vehicle Type'] || b.vehicleType,
        driverName: lr['Driver Name'] || '',
        driverNumber: lr['Driver Number'] || '',
        from: lr['FROM'] || '',
        to: lr['TO'] || lr['Consignee'] || '',
        status: lr.status || 'LR Done',
        tripPay: fin.driverPayment,
        advance: adv,
        diesel: dsl,
        isRework: fin.isRework,
      });
    }
  }

  // Process Manual Ledger Entries
  for (const entry of entries) {
    const parsed = parseFlexibleDate(entry.entryDate);
    if (parsed && parsed.year === trendYear) {
      const t = trend[parsed.month - 1];
      if (t) {
        if (entry.entryType === 'MONEY_GIVEN') t.moneyGiven += entry.amount;
        if (entry.entryType === 'ADVANCE') t.advance += entry.amount;
        if (entry.entryType === 'DIESEL') t.diesel += entry.amount;
      }
    }

    const vKey = normalizeVehicleKey(entry.vehicleNumber);
    if (vKey !== 'UNASSIGNED' && !knownVehicleMap.has(vKey)) {
      knownVehicleMap.set(vKey, { vehicleNumber: vKey, vehicleType: entry.vehicleType || 'TRUCK' });
    }

    const bucketPeriod = matchesPeriod(parsed);
    if (bucketPeriod === 'skip') continue;

    const b = ensureBucket(vKey, entry.vehicleType || undefined);
    if (bucketPeriod === 'prior') {
      if (entry.entryType === 'SETTLEMENT') {
        b.openingBalance += entry.amount;
      } else {
        b.openingBalance -= entry.amount;
      }
    } else {
      if (entry.driverName?.trim()) {
        b.driverSet.add(entry.driverName.trim());
      }
      if (entry.entryType === 'MONEY_GIVEN') b.moneyGiven += entry.amount;
      else if (entry.entryType === 'ADVANCE') b.extraAdvance += entry.amount;
      else if (entry.entryType === 'DIESEL') {
        b.extraDiesel += entry.amount;
        if (entry.litres && Number.isFinite(entry.litres)) {
          b.totalDieselLitres += entry.litres;
        }
      } else if (entry.entryType === 'SETTLEMENT') {
        b.cashReturned += entry.amount;
      }
      b.entries.push(entry);
    }
  }

  // Finalize trend pendingBalance
  for (const t of trend) {
    t.pendingBalance = t.driverPayable - (t.moneyGiven + t.advance + t.diesel);
  }

  const vehicles: VehicleMonthlySummary[] = Array.from(buckets.values())
    .map((b) => {
      const totalAdvance = b.lrAdvance + b.extraAdvance;
      const totalDiesel = b.lrDiesel + b.extraDiesel;
      const totalGiven = b.moneyGiven + totalAdvance + totalDiesel;
      const netGiven = totalGiven - b.cashReturned;
      const pendingBalance = b.openingBalance + b.driverPayable - netGiven;
      const drivers = Array.from(b.driverSet);

      // Sort trips & entries newest first
      b.trips.sort((a, z) => {
        const da = parseFlexibleDate(a.lrDate)?.sortKey || '';
        const dz = parseFlexibleDate(z.lrDate)?.sortKey || '';
        return dz.localeCompare(da);
      });
      b.entries.sort((a, z) => (z.entryDate || '').localeCompare(a.entryDate || ''));

      return {
        vehicleNumber: b.vehicleNumber,
        vehicleType: b.vehicleType,
        drivers,
        primaryDriver: drivers[0] || '-',
        tripsCount: b.tripsCount,
        openingBalance: Math.round(b.openingBalance * 100) / 100,
        driverPayable: Math.round(b.driverPayable * 100) / 100,
        moneyGiven: Math.round(b.moneyGiven * 100) / 100,
        lrAdvance: Math.round(b.lrAdvance * 100) / 100,
        extraAdvance: Math.round(b.extraAdvance * 100) / 100,
        totalAdvance: Math.round(totalAdvance * 100) / 100,
        lrDiesel: Math.round(b.lrDiesel * 100) / 100,
        extraDiesel: Math.round(b.extraDiesel * 100) / 100,
        totalDiesel: Math.round(totalDiesel * 100) / 100,
        cashReturned: Math.round(b.cashReturned * 100) / 100,
        totalGiven: Math.round(totalGiven * 100) / 100,
        netGiven: Math.round(netGiven * 100) / 100,
        pendingBalance: Math.round(pendingBalance * 100) / 100,
        totalDieselLitres: Math.round(b.totalDieselLitres * 100) / 100,
        trips: b.trips,
        entries: b.entries,
      };
    })
    .sort((a, b) => {
      // Vehicles with activity first, then alphabetical
      const aActive = a.tripsCount > 0 || a.totalGiven > 0 || a.openingBalance !== 0 ? 1 : 0;
      const bActive = b.tripsCount > 0 || b.totalGiven > 0 || b.openingBalance !== 0 ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      return a.vehicleNumber.localeCompare(b.vehicleNumber);
    });

  const totals = vehicles.reduce(
    (acc, v) => {
      acc.vehicleCount += 1;
      if (v.tripsCount > 0 || v.totalGiven > 0) acc.activeVehicleCount += 1;
      acc.tripsCount += v.tripsCount;
      acc.openingBalance += v.openingBalance;
      acc.driverPayable += v.driverPayable;
      acc.moneyGiven += v.moneyGiven;
      acc.lrAdvance += v.lrAdvance;
      acc.extraAdvance += v.extraAdvance;
      acc.totalAdvance += v.totalAdvance;
      acc.lrDiesel += v.lrDiesel;
      acc.extraDiesel += v.extraDiesel;
      acc.totalDiesel += v.totalDiesel;
      acc.cashReturned += v.cashReturned;
      acc.totalGiven += v.totalGiven;
      acc.netGiven += v.netGiven;
      acc.pendingBalance += v.pendingBalance;
      if (v.pendingBalance > 0) acc.dueToDrivers += v.pendingBalance;
      if (v.pendingBalance < 0) acc.pendingWithDrivers += Math.abs(v.pendingBalance);
      acc.totalDieselLitres += v.totalDieselLitres;
      return acc;
    },
    {
      vehicleCount: 0,
      activeVehicleCount: 0,
      tripsCount: 0,
      openingBalance: 0,
      driverPayable: 0,
      moneyGiven: 0,
      lrAdvance: 0,
      extraAdvance: 0,
      totalAdvance: 0,
      lrDiesel: 0,
      extraDiesel: 0,
      totalDiesel: 0,
      cashReturned: 0,
      totalGiven: 0,
      netGiven: 0,
      pendingBalance: 0,
      dueToDrivers: 0,
      pendingWithDrivers: 0,
      totalDieselLitres: 0,
    }
  );

  return {
    vehicles,
    totals,
    monthlyTrend: trend,
    availableYears: Array.from(yearSet).sort((a, b) => b - a),
    knownVehicles: Array.from(knownVehicleMap.values()).sort((a, b) =>
      a.vehicleNumber.localeCompare(b.vehicleNumber)
    ),
  };
}
