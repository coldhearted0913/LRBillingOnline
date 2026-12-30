import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { prisma } from '@/lib/prisma';
import { getAllLRs } from '@/lib/database';
import { requireSessionCompany } from '@/lib/auth-company';
import { DEFAULT_PROFIT_RATES, normalizeProfitRates } from '@/lib/types/profitRates';
import { buildVehicleTracking, PaymentEntryType, VehiclePaymentEntryDTO } from '@/lib/utils/vehicleTracking';
import { MONTHS } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { ctx, error } = await requireSessionCompany();
    if (error) return error;
    if (ctx.companyId !== 'chintamani') {
      return NextResponse.json(
        { success: false, error: 'Vehicle tracking is only enabled for Chintamani Transport' },
        { status: 403 }
      );
    }

    const sp = request.nextUrl.searchParams;
    const monthParam = sp.get('month');
    const yearParam = sp.get('year');
    const carryForward = sp.get('carryForward') === 'true';

    const month = monthParam && monthParam !== 'all' ? parseInt(monthParam, 10) : null;
    const year = yearParam && yearParam !== 'all' ? parseInt(yearParam, 10) : null;

    const [lrs, rawEntries, registeredVehicles, rateRow] = await Promise.all([
      getAllLRs(ctx.companyId),
      prisma.vehiclePaymentEntry.findMany({
        where: { companyId: ctx.companyId },
        orderBy: [{ entryDate: 'desc' }],
      }),
      prisma.vehicle.findMany({
        where: { companyId: ctx.companyId },
        select: { vehicleNumber: true, vehicleType: true },
      }),
      prisma.profitRateConfig.findUnique({ where: { id: ctx.companyId } }),
    ]);

    let rates = DEFAULT_PROFIT_RATES;
    if (rateRow) {
      try {
        rates = normalizeProfitRates(JSON.parse(rateRow.ratesJson));
      } catch {
        rates = DEFAULT_PROFIT_RATES;
      }
    }

    const entries: VehiclePaymentEntryDTO[] = rawEntries.map((e) => ({
      id: e.id,
      vehicleNumber: e.vehicleNumber,
      vehicleType: e.vehicleType,
      driverName: e.driverName,
      entryDate: e.entryDate,
      entryType: e.entryType as PaymentEntryType,
      amount: e.amount,
      litres: e.litres,
      ratePerLitre: e.ratePerLitre,
      pumpName: e.pumpName,
      paymentMode: e.paymentMode,
      lrNo: e.lrNo,
      notes: e.notes,
      createdBy: e.createdBy,
    }));

    const data = buildVehicleTracking({
      lrs,
      entries,
      registeredVehicles,
      rates,
      month: month && Number.isFinite(month) ? month : null,
      year: year && Number.isFinite(year) ? year : null,
      carryForward,
    });

    const periodLabel = `${month ? MONTHS[month - 1] : 'All Months'}_${year || 'All Years'}`;
    const workbook = new ExcelJS.Workbook();
    const headerArgb = ctx.company.invoiceHeaderArgb;

    // Sheet 1: Vehicle Summary
    const summarySheet = workbook.addWorksheet('Vehicle Summary');
    summarySheet.columns = [
      { header: 'Vehicle No', key: 'vehicleNumber', width: 18 },
      { header: 'Type', key: 'vehicleType', width: 12 },
      { header: 'Driver(s)', key: 'drivers', width: 22 },
      { header: 'Trips', key: 'tripsCount', width: 8 },
      { header: 'Opening Bal (₹)', key: 'openingBalance', width: 16 },
      { header: 'Trip Payable (₹)', key: 'driverPayable', width: 16 },
      { header: 'Money Given (₹)', key: 'moneyGiven', width: 16 },
      { header: 'LR Advance (₹)', key: 'lrAdvance', width: 15 },
      { header: 'Extra Advance (₹)', key: 'extraAdvance', width: 16 },
      { header: 'Total Advance (₹)', key: 'totalAdvance', width: 16 },
      { header: 'LR Diesel (₹)', key: 'lrDiesel', width: 14 },
      { header: 'Extra Diesel (₹)', key: 'extraDiesel', width: 15 },
      { header: 'Total Diesel (₹)', key: 'totalDiesel', width: 15 },
      { header: 'Cash Returned (₹)', key: 'cashReturned', width: 16 },
      { header: 'Total Given (₹)', key: 'totalGiven', width: 16 },
      { header: 'Pending (₹)', key: 'pendingBalance', width: 16 },
      { header: 'Status', key: 'status', width: 22 },
    ];
    summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    summarySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerArgb } };

    for (const v of data.vehicles) {
      summarySheet.addRow({
        vehicleNumber: v.vehicleNumber,
        vehicleType: v.vehicleType,
        drivers: v.drivers.join(', ') || '-',
        tripsCount: v.tripsCount,
        openingBalance: v.openingBalance,
        driverPayable: v.driverPayable,
        moneyGiven: v.moneyGiven,
        lrAdvance: v.lrAdvance,
        extraAdvance: v.extraAdvance,
        totalAdvance: v.totalAdvance,
        lrDiesel: v.lrDiesel,
        extraDiesel: v.extraDiesel,
        totalDiesel: v.totalDiesel,
        cashReturned: v.cashReturned,
        totalGiven: v.totalGiven,
        pendingBalance: v.pendingBalance,
        status:
          v.pendingBalance > 0
            ? 'Payable to Driver'
            : v.pendingBalance < 0
            ? 'Pending with Driver'
            : 'Settled',
      });
    }

    const totalRow = summarySheet.addRow({
      vehicleNumber: 'TOTAL',
      vehicleType: '',
      drivers: '',
      tripsCount: data.totals.tripsCount,
      openingBalance: data.totals.openingBalance,
      driverPayable: data.totals.driverPayable,
      moneyGiven: data.totals.moneyGiven,
      lrAdvance: data.totals.lrAdvance,
      extraAdvance: data.totals.extraAdvance,
      totalAdvance: data.totals.totalAdvance,
      lrDiesel: data.totals.lrDiesel,
      extraDiesel: data.totals.extraDiesel,
      totalDiesel: data.totals.totalDiesel,
      cashReturned: data.totals.cashReturned,
      totalGiven: data.totals.totalGiven,
      pendingBalance: data.totals.pendingBalance,
      status: '',
    });
    totalRow.font = { bold: true };
    totalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };

    // Sheet 2: LR Trips (with Advance & Diesel)
    const lrSheet = workbook.addWorksheet('LR Trips');
    lrSheet.columns = [
      { header: 'Vehicle No', key: 'vehicleNumber', width: 18 },
      { header: 'LR No', key: 'lrNo', width: 20 },
      { header: 'LR Date', key: 'lrDate', width: 14 },
      { header: 'Driver', key: 'driverName', width: 20 },
      { header: 'Route', key: 'route', width: 24 },
      { header: 'Type', key: 'vehicleType', width: 12 },
      { header: 'Trip Pay (₹)', key: 'tripPay', width: 14 },
      { header: 'Advance (₹)', key: 'advance', width: 14 },
      { header: 'Diesel (₹)', key: 'diesel', width: 14 },
      { header: 'Status', key: 'status', width: 16 },
    ];
    lrSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    lrSheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerArgb } };
    for (const v of data.vehicles) {
      for (const t of v.trips) {
        lrSheet.addRow({
          vehicleNumber: t.vehicleNumber,
          lrNo: t.lrNo,
          lrDate: t.lrDate,
          driverName: t.driverName,
          route: `${t.from} -> ${t.to}`,
          vehicleType: t.vehicleType,
          tripPay: t.tripPay,
          advance: t.advance,
          diesel: t.diesel,
          status: t.status,
        });
      }
    }

    // Sheet 3: Manual Ledger Entries
    const entrySheet = workbook.addWorksheet('Ledger Entries');
    entrySheet.columns = [
      { header: 'Date', key: 'entryDate', width: 14 },
      { header: 'Vehicle No', key: 'vehicleNumber', width: 18 },
      { header: 'Driver', key: 'driverName', width: 18 },
      { header: 'Type', key: 'entryType', width: 16 },
      { header: 'Amount (₹)', key: 'amount', width: 14 },
      { header: 'Mode', key: 'paymentMode', width: 12 },
      { header: 'Litres', key: 'litres', width: 10 },
      { header: 'Rate/L', key: 'ratePerLitre', width: 10 },
      { header: 'Pump', key: 'pumpName', width: 22 },
      { header: 'Notes', key: 'notes', width: 28 },
    ];
    entrySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    entrySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerArgb } };
    for (const v of data.vehicles) {
      for (const e of v.entries) {
        entrySheet.addRow({
          entryDate: e.entryDate,
          vehicleNumber: e.vehicleNumber,
          driverName: e.driverName || '',
          entryType: e.entryType,
          amount: e.amount,
          paymentMode: e.paymentMode || '',
          litres: e.litres ?? '',
          ratePerLitre: e.ratePerLitre ?? '',
          pumpName: e.pumpName || '',
          notes: e.notes || '',
        });
      }
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `${ctx.company.shortName}_Vehicle_Tracking_${periodLabel}.xlsx`.replace(/\s+/g, '_');

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('[GET /api/vehicle-tracking/export] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to export vehicle tracking Excel' },
      { status: 500 }
    );
  }
}
