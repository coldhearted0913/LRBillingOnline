import { prisma } from './prisma';
import { DEFAULT_COMPANY_ID } from './company';

export interface LRData {
  "FROM": string;
  "TO": string;
  "Consignor": string;
  "Consignee": string;
  "LR Date": string;
  "Vehicle Type": string;
  "Vehicle Number": string;
  "Driver Name": string;
  "Driver Number": string;
  "LR No": string;
  "Koel Gate Entry No": string;
  "Koel Gate Entry Date": string;
  "Weightslip No": string;
  "Loaded Weight": string;
  "Empty Weight": string;
  "Total No of Invoices": string;
  "Invoice No": string;
  "GRR No": string;
  "GRR Date": string;
  "Description of Goods": string;
  "Quantity": string;
  status?: string;
  remark?: string;
  "Advance"?: number;
  "Diesel"?: number;
  "MTN"?: boolean;
  created_at?: string;
  updated_at?: string;
  // Bill-specific fields
  "Bill Submission Date"?: string;
  "Bill Number"?: string;
  "Delivery Locations"?: string[];
  "Amount"?: number;
  attachments?: Array<{ url: string; name: string; type: string }>;
  // Payment fields
  "Payment Date"?: string;
}

const parseNonNegativeAmount = (value: unknown): number => {
  if (value === null || value === undefined || value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

// Convert LRData to Prisma format
const toPrismaFormat = (lrData: LRData, companyId: string = DEFAULT_COMPANY_ID) => {
  return {
    companyId,
    lrNo: lrData["LR No"],
    lrDate: lrData["LR Date"],
    vehicleType: lrData["Vehicle Type"],
    vehicleNumber: lrData["Vehicle Number"] || null,
    driverName: lrData["Driver Name"] || null,
    driverNumber: lrData["Driver Number"] || null,
    fromLocation: lrData["FROM"] || null,
    toLocation: lrData["TO"] || null,
    consignor: lrData["Consignor"] || null,
    consignee: lrData["Consignee"] || null,
    loadedWeight: lrData["Loaded Weight"] || null,
    emptyWeight: lrData["Empty Weight"] || null,
    descriptionOfGoods: lrData["Description of Goods"] || null,
    quantity: lrData["Quantity"] || null,
    koelGateEntryNo: lrData["Koel Gate Entry No"] || null,
    koelGateEntryDate: lrData["Koel Gate Entry Date"] || null,
    weightslipNo: lrData["Weightslip No"] || null,
    totalNoOfInvoices: lrData["Total No of Invoices"] || null,
    invoiceNo: lrData["Invoice No"] || null,
    grrNo: lrData["GRR No"] || null,
    grrDate: lrData["GRR Date"] || null,
    status: lrData["status"] || "LR Done",
    remark: lrData["remark"] || null,
    advance: parseNonNegativeAmount(lrData["Advance"] ?? (lrData as any).advance),
    diesel: parseNonNegativeAmount(lrData["Diesel"] ?? (lrData as any).diesel),
    isMtn: Boolean(lrData["MTN"] ?? (lrData as any).isMtn),
    // Bill-specific fields
    billSubmissionDate: lrData["Bill Submission Date"] || null,
    billNumber: lrData["Bill Number"] || null,
    deliveryLocations: lrData["Delivery Locations"] ? JSON.stringify(lrData["Delivery Locations"]) : null,
    amount: lrData["Amount"] || null,
    attachments: lrData.attachments ? JSON.stringify(lrData.attachments) : null,
  };
};

// Convert Prisma LR to LRData format
const fromPrismaFormat = (prismaLr: any): LRData => {
  return {
    "LR No": prismaLr.lrNo,
    "LR Date": prismaLr.lrDate,
    "Vehicle Type": prismaLr.vehicleType,
    "Vehicle Number": prismaLr.vehicleNumber || "",
    "Driver Name": prismaLr.driverName || "",
    "Driver Number": prismaLr.driverNumber || "",
    "FROM": prismaLr.fromLocation || "",
    "TO": prismaLr.toLocation || "",
    "Consignor": prismaLr.consignor || "",
    "Consignee": prismaLr.consignee || "",
    "Loaded Weight": prismaLr.loadedWeight || "",
    "Empty Weight": prismaLr.emptyWeight || "",
    "Description of Goods": prismaLr.descriptionOfGoods || "",
    "Quantity": prismaLr.quantity || "",
    "Koel Gate Entry No": prismaLr.koelGateEntryNo || "",
    "Koel Gate Entry Date": prismaLr.koelGateEntryDate || "",
    "Weightslip No": prismaLr.weightslipNo || "",
    "Total No of Invoices": prismaLr.totalNoOfInvoices || "",
    "Invoice No": prismaLr.invoiceNo || "",
    "GRR No": prismaLr.grrNo || "",
    "GRR Date": prismaLr.grrDate || "",
    "status": prismaLr.status || "LR Done",
    remark: prismaLr.remark || "",
    "Advance": typeof prismaLr.advance === 'number' ? prismaLr.advance : 0,
    "Diesel": typeof prismaLr.diesel === 'number' ? prismaLr.diesel : 0,
    "MTN": Boolean(prismaLr.isMtn),
    created_at: prismaLr.createdAt?.toISOString?.() || prismaLr.createdAt,
    updated_at: prismaLr.updatedAt?.toISOString?.() || prismaLr.updatedAt,
    "Payment Date": undefined,
    "Bill Submission Date": prismaLr.billSubmissionDate || "",
    "Bill Number": prismaLr.billNumber || "",
    "Delivery Locations": prismaLr.deliveryLocations ? JSON.parse(prismaLr.deliveryLocations) : [],
    "Amount": prismaLr.amount || 0,
    attachments: prismaLr.attachments ? JSON.parse(prismaLr.attachments) : [],
  };
};

// Get all LRs scoped to a company
export const getAllLRs = async (companyId: string = DEFAULT_COMPANY_ID): Promise<LRData[]> => {
  try {
    const lrs = await prisma.lR.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });
    return lrs.map(lr => fromPrismaFormat(lr));
  } catch (error) {
    console.warn('[getAllLRs] fallback query without attachments. Error:', (error as any)?.message);
    try {
      const lrs = await prisma.lR.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          companyId: true,
          lrNo: true,
          lrDate: true,
          vehicleType: true,
          vehicleNumber: true,
          driverName: true,
          driverNumber: true,
          fromLocation: true,
          toLocation: true,
          consignor: true,
          consignee: true,
          loadedWeight: true,
          emptyWeight: true,
          descriptionOfGoods: true,
          quantity: true,
          koelGateEntryNo: true,
          koelGateEntryDate: true,
          weightslipNo: true,
          totalNoOfInvoices: true,
          invoiceNo: true,
          grrNo: true,
          grrDate: true,
          status: true,
          remark: true,
          advance: true,
          diesel: true,
          isMtn: true,
          billSubmissionDate: true,
          billNumber: true,
          deliveryLocations: true,
          amount: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      return lrs.map(p => ({ ...fromPrismaFormat(p), attachments: [] }));
    } catch (e) {
      console.error('Error getting all LRs (fallback):', e);
      return [];
    }
  }
};

// Get LR by number within a company
export const getLRByNumber = async (lrNo: string, companyId: string = DEFAULT_COMPANY_ID): Promise<LRData | null> => {
  try {
    const lr = await prisma.lR.findUnique({
      where: {
        companyId_lrNo: { companyId, lrNo },
      },
    });
    return lr ? fromPrismaFormat(lr) : null;
  } catch (error) {
    console.error('Error getting LR:', error);
    return null;
  }
};

// Add new LR (or update if exists within company)
export const addLR = async (lrData: LRData, companyId: string = DEFAULT_COMPANY_ID): Promise<boolean> => {
  try {
    if (lrData['LR No']) {
      const existing = await prisma.lR.findUnique({
        where: {
          companyId_lrNo: { companyId, lrNo: lrData['LR No'] },
        },
      });

      if (existing && typeof existing.status === 'string' && existing.status.toLowerCase() === 'cancelled') {
        console.warn('Attempt to create or update LR with cancelled LR No:', lrData['LR No']);
        return false;
      }
    }

    const formatted = toPrismaFormat(lrData, companyId);
    await prisma.lR.upsert({
      where: {
        companyId_lrNo: { companyId, lrNo: lrData['LR No'] },
      },
      update: formatted,
      create: formatted,
    });
    console.log('LR saved successfully:', lrData['LR No'], 'company:', companyId);
    return true;
  } catch (error) {
    console.error('Error adding LR:', error);
    return false;
  }
};

// Update LR within a company
export const updateLR = async (
  lrNo: string,
  lrData: Partial<LRData>,
  companyId: string = DEFAULT_COMPANY_ID
): Promise<boolean> => {
  try {
    const updateData: any = {};

    if (lrData["LR No"] !== undefined) updateData.lrNo = lrData["LR No"];
    if (lrData["LR Date"] !== undefined) updateData.lrDate = lrData["LR Date"];
    if (lrData["Vehicle Type"] !== undefined) updateData.vehicleType = lrData["Vehicle Type"];
    if (lrData["Vehicle Number"] !== undefined) updateData.vehicleNumber = lrData["Vehicle Number"] || null;
    if (lrData["Driver Name"] !== undefined) updateData.driverName = lrData["Driver Name"] || null;
    if (lrData["Driver Number"] !== undefined) updateData.driverNumber = lrData["Driver Number"] || null;
    if (lrData["FROM"] !== undefined) updateData.fromLocation = lrData["FROM"] || null;
    if (lrData["TO"] !== undefined) updateData.toLocation = lrData["TO"] || null;
    if (lrData["Consignor"] !== undefined) updateData.consignor = lrData["Consignor"] || null;
    if (lrData["Consignee"] !== undefined) updateData.consignee = lrData["Consignee"] || null;
    if (lrData["Loaded Weight"] !== undefined) updateData.loadedWeight = lrData["Loaded Weight"] || null;
    if (lrData["Empty Weight"] !== undefined) updateData.emptyWeight = lrData["Empty Weight"] || null;
    if (lrData["Description of Goods"] !== undefined) updateData.descriptionOfGoods = lrData["Description of Goods"] || null;
    if (lrData["Quantity"] !== undefined) updateData.quantity = lrData["Quantity"] || null;
    if (lrData["Koel Gate Entry No"] !== undefined) updateData.koelGateEntryNo = lrData["Koel Gate Entry No"] || null;
    if (lrData["Koel Gate Entry Date"] !== undefined) updateData.koelGateEntryDate = lrData["Koel Gate Entry Date"] || null;
    if (lrData["Weightslip No"] !== undefined) updateData.weightslipNo = lrData["Weightslip No"] || null;
    if (lrData["Total No of Invoices"] !== undefined) updateData.totalNoOfInvoices = lrData["Total No of Invoices"] || null;
    if (lrData["Invoice No"] !== undefined) updateData.invoiceNo = lrData["Invoice No"] || null;
    if (lrData["GRR No"] !== undefined) updateData.grrNo = lrData["GRR No"] || null;
    if (lrData["GRR Date"] !== undefined) updateData.grrDate = lrData["GRR Date"] || null;
    if (lrData["status"] !== undefined) updateData.status = lrData["status"] || "LR Done";
    if (lrData["remark"] !== undefined) updateData.remark = lrData["remark"] || null;
    if (lrData["Advance"] !== undefined || (lrData as any).advance !== undefined) {
      updateData.advance = parseNonNegativeAmount(lrData["Advance"] ?? (lrData as any).advance);
    }
    if (lrData["Diesel"] !== undefined || (lrData as any).diesel !== undefined) {
      updateData.diesel = parseNonNegativeAmount(lrData["Diesel"] ?? (lrData as any).diesel);
    }
    if (lrData["MTN"] !== undefined || (lrData as any).isMtn !== undefined) {
      updateData.isMtn = Boolean(lrData["MTN"] ?? (lrData as any).isMtn);
    }
    if (lrData["Bill Submission Date"] !== undefined) updateData.billSubmissionDate = lrData["Bill Submission Date"] || null;
    if (lrData["Bill Number"] !== undefined) updateData.billNumber = lrData["Bill Number"] || null;
    if (lrData["Delivery Locations"] !== undefined) updateData.deliveryLocations = lrData["Delivery Locations"] ? JSON.stringify(lrData["Delivery Locations"]) : null;
    if (lrData["Amount"] !== undefined) updateData.amount = lrData["Amount"] || null;
    if (lrData.attachments !== undefined) updateData.attachments = lrData.attachments ? JSON.stringify(lrData.attachments) : null;

    await prisma.lR.update({
      where: {
        companyId_lrNo: { companyId, lrNo },
      },
      data: updateData,
    });
    console.log('LR updated successfully:', lrNo, 'company:', companyId);
    return true;
  } catch (error) {
    console.error('Error updating LR:', error);
    return false;
  }
};

// Delete LR (with archive backup) within a company
export const deleteLR = async (
  lrNo: string,
  deletedBy?: string,
  companyId: string = DEFAULT_COMPANY_ID
): Promise<boolean> => {
  try {
    const lr = await prisma.lR.findUnique({
      where: {
        companyId_lrNo: { companyId, lrNo },
      },
    });

    if (!lr) {
      console.error('LR not found:', lrNo, 'company:', companyId);
      return false;
    }

    await prisma.archiveLR.create({
      data: {
        companyId: lr.companyId,
        lrNo: lr.lrNo,
        lrDate: lr.lrDate,
        vehicleType: lr.vehicleType,
        vehicleNumber: lr.vehicleNumber,
        driverName: lr.driverName,
        driverNumber: lr.driverNumber,
        fromLocation: lr.fromLocation,
        toLocation: lr.toLocation,
        consignor: lr.consignor,
        consignee: lr.consignee,
        loadedWeight: lr.loadedWeight,
        emptyWeight: lr.emptyWeight,
        descriptionOfGoods: lr.descriptionOfGoods,
        quantity: lr.quantity,
        koelGateEntryNo: lr.koelGateEntryNo,
        koelGateEntryDate: lr.koelGateEntryDate,
        weightslipNo: lr.weightslipNo,
        totalNoOfInvoices: lr.totalNoOfInvoices,
        invoiceNo: lr.invoiceNo,
        grrNo: lr.grrNo,
        grrDate: lr.grrDate,
        status: lr.status,
        remark: lr.remark,
        advance: lr.advance ?? 0,
        diesel: lr.diesel ?? 0,
        isMtn: Boolean(lr.isMtn),
        billSubmissionDate: lr.billSubmissionDate,
        billNumber: lr.billNumber,
        deliveryLocations: lr.deliveryLocations,
        amount: lr.amount,
        originalCreatedAt: lr.createdAt,
        originalUpdatedAt: lr.updatedAt,
        deletedBy,
      },
    });

    await prisma.lR.delete({
      where: {
        companyId_lrNo: { companyId, lrNo },
      },
    });

    console.log('LR archived and deleted:', lrNo, 'company:', companyId);
    return true;
  } catch (error) {
    console.error('Error deleting LR:', error);
    return false;
  }
};

// Delete multiple LRs (with archive backup) within a company
export const deleteMultipleLRs = async (
  lrNumbers: string[],
  deletedBy?: string,
  companyId: string = DEFAULT_COMPANY_ID
): Promise<boolean> => {
  try {
    const lrsToDelete = await prisma.lR.findMany({
      where: {
        companyId,
        lrNo: {
          in: lrNumbers,
        },
      },
    });

    for (const lr of lrsToDelete) {
      await prisma.archiveLR.create({
        data: {
          companyId: lr.companyId,
          lrNo: lr.lrNo,
          lrDate: lr.lrDate,
          vehicleType: lr.vehicleType,
          vehicleNumber: lr.vehicleNumber,
          driverName: lr.driverName,
          driverNumber: lr.driverNumber,
          fromLocation: lr.fromLocation,
          toLocation: lr.toLocation,
          consignor: lr.consignor,
          consignee: lr.consignee,
          loadedWeight: lr.loadedWeight,
          emptyWeight: lr.emptyWeight,
          descriptionOfGoods: lr.descriptionOfGoods,
          quantity: lr.quantity,
          koelGateEntryNo: lr.koelGateEntryNo,
          koelGateEntryDate: lr.koelGateEntryDate,
          weightslipNo: lr.weightslipNo,
          totalNoOfInvoices: lr.totalNoOfInvoices,
          invoiceNo: lr.invoiceNo,
          grrNo: lr.grrNo,
          grrDate: lr.grrDate,
          status: lr.status,
          remark: lr.remark,
          advance: lr.advance ?? 0,
          diesel: lr.diesel ?? 0,
          isMtn: Boolean(lr.isMtn),
          billSubmissionDate: lr.billSubmissionDate,
          billNumber: lr.billNumber,
          deliveryLocations: lr.deliveryLocations,
          amount: lr.amount,
          originalCreatedAt: lr.createdAt,
          originalUpdatedAt: lr.updatedAt,
          deletedBy,
        },
      });
    }

    await prisma.lR.deleteMany({
      where: {
        companyId,
        lrNo: {
          in: lrNumbers,
        },
      },
    });

    console.log('LRs archived and deleted:', lrNumbers.length, 'company:', companyId);
    return true;
  } catch (error) {
    console.error('Error deleting multiple LRs:', error);
    return false;
  }
};

// Check if LR exists within a company
export const lrExists = async (lrNo: string, companyId: string = DEFAULT_COMPANY_ID): Promise<boolean> => {
  try {
    const count = await prisma.lR.count({
      where: { companyId, lrNo },
    });
    return count > 0;
  } catch (error) {
    console.error('Error checking LR existence:', error);
    return false;
  }
};

// Portable across PostgreSQL and SQLite: lr_date is stored as DD-MM-YYYY
export const getLRsByMonth = async (
  year: number,
  month: number,
  companyId: string = DEFAULT_COMPANY_ID
): Promise<LRData[]> => {
  try {
    const monthStr = month.toString().padStart(2, '0');
    const yearStr = year.toString();
    const suffix = `-${monthStr}-${yearStr}`;
    const lrs = await prisma.lR.findMany({
      where: {
        companyId,
        lrDate: { endsWith: suffix },
      },
      orderBy: { createdAt: 'desc' },
    });
    return lrs.map(fromPrismaFormat);
  } catch (error) {
    console.error('Error getting LRs by month:', error);
    return [];
  }
};

// Portable across PostgreSQL and SQLite
export const getUniqueMonths = async (
  companyId: string = DEFAULT_COMPANY_ID
): Promise<Array<{ year: number; month: number }>> => {
  try {
    const rows = await prisma.lR.findMany({
      where: { companyId },
      select: { lrDate: true },
    });
    const seen = new Set<string>();
    const results: Array<{ year: number; month: number }> = [];
    for (const r of rows) {
      if (!r.lrDate) continue;
      const parts = r.lrDate.split('-');
      if (parts.length !== 3) continue;
      const month = parseInt(parts[1], 10);
      const year = parseInt(parts[2], 10);
      if (!Number.isFinite(month) || !Number.isFinite(year)) continue;
      const key = `${year}-${month}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ year, month });
      }
    }
    return results.sort((a, b) => (b.year !== a.year ? b.year - a.year : b.month - a.month));
  } catch (error) {
    console.error('Error getting unique months:', error);
    return [];
  }
};

// Get all archived LRs for a company
export const getAllArchivedLRs = async (companyId: string = DEFAULT_COMPANY_ID) => {
  try {
    const archivedLRs = await prisma.archiveLR.findMany({
      where: { companyId },
      orderBy: { deletedAt: 'desc' },
    });
    return archivedLRs.map(archived => ({
      ...fromPrismaFormat(archived),
      archiveId: archived.id,
      deletedAt: archived.deletedAt?.toISOString(),
      deletedBy: archived.deletedBy,
    }));
  } catch (error) {
    console.error('Error getting archived LRs:', error);
    return [];
  }
};

// Get archived LR by LR number for a company
export const getArchivedLR = async (lrNo: string, companyId: string = DEFAULT_COMPANY_ID) => {
  try {
    const archivedLR = await prisma.archiveLR.findFirst({
      where: { companyId, lrNo },
      orderBy: { deletedAt: 'desc' },
    });
    return archivedLR ? fromPrismaFormat(archivedLR) : null;
  } catch (error) {
    console.error('Error getting archived LR:', error);
    return null;
  }
};

// Restore archived LR (move back to main table) within same company
export const restoreArchivedLR = async (archiveId: string, companyId: string = DEFAULT_COMPANY_ID) => {
  try {
    const archivedLR = await prisma.archiveLR.findFirst({
      where: { id: archiveId, companyId },
    });

    if (!archivedLR) {
      console.error('Archived LR not found:', archiveId);
      return false;
    }

    const existingLR = await prisma.lR.findUnique({
      where: {
        companyId_lrNo: { companyId, lrNo: archivedLR.lrNo },
      },
    });

    if (existingLR) {
      console.error('LR already exists:', archivedLR.lrNo);
      return false;
    }

    await prisma.lR.create({
      data: {
        companyId: archivedLR.companyId,
        lrNo: archivedLR.lrNo,
        lrDate: archivedLR.lrDate,
        vehicleType: archivedLR.vehicleType,
        vehicleNumber: archivedLR.vehicleNumber,
        driverName: archivedLR.driverName,
        driverNumber: archivedLR.driverNumber,
        fromLocation: archivedLR.fromLocation,
        toLocation: archivedLR.toLocation,
        consignor: archivedLR.consignor,
        consignee: archivedLR.consignee,
        loadedWeight: archivedLR.loadedWeight,
        emptyWeight: archivedLR.emptyWeight,
        descriptionOfGoods: archivedLR.descriptionOfGoods,
        quantity: archivedLR.quantity,
        koelGateEntryNo: archivedLR.koelGateEntryNo,
        koelGateEntryDate: archivedLR.koelGateEntryDate,
        weightslipNo: archivedLR.weightslipNo,
        totalNoOfInvoices: archivedLR.totalNoOfInvoices,
        invoiceNo: archivedLR.invoiceNo,
        grrNo: archivedLR.grrNo,
        grrDate: archivedLR.grrDate,
        status: archivedLR.status,
        remark: archivedLR.remark,
        advance: archivedLR.advance ?? 0,
        diesel: archivedLR.diesel ?? 0,
        isMtn: Boolean(archivedLR.isMtn),
        billSubmissionDate: archivedLR.billSubmissionDate,
        billNumber: archivedLR.billNumber,
        deliveryLocations: archivedLR.deliveryLocations,
        amount: archivedLR.amount,
        createdAt: archivedLR.originalCreatedAt,
        updatedAt: archivedLR.originalUpdatedAt,
      },
    });

    console.log('LR restored:', archivedLR.lrNo);
    return true;
  } catch (error) {
    console.error('Error restoring archived LR:', error);
    return false;
  }
};
