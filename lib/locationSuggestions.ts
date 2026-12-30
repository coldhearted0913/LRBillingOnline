import { prisma } from './prisma';

type SuggestionFieldType =
  | 'FROM'
  | 'TO'
  | 'CONSIGNOR'
  | 'CONSIGNEE'
  | 'VEHICLE_TYPE'
  | 'VEHICLE_NUMBER';

export async function saveLocationSuggestionsFromLR(
  companyId: string,
  lrData: Record<string, any>
): Promise<void> {
  const entries: Array<{ fieldType: SuggestionFieldType; value: string }> = [];

  const pushValues = (
    fieldType: SuggestionFieldType,
    raw: unknown,
    splitSlash = false,
    uppercase = false
  ) => {
    if (typeof raw !== 'string') return;
    const parts = splitSlash ? raw.split('/') : [raw];
    for (const part of parts) {
      const value = uppercase ? part.trim().toUpperCase() : part.trim();
      if (value) entries.push({ fieldType, value });
    }
  };

  pushValues('FROM', lrData['FROM'], false);
  pushValues('TO', lrData['TO'], false);
  pushValues('CONSIGNOR', lrData['Consignor'], true);
  pushValues('CONSIGNEE', lrData['Consignee'], true);
  pushValues('VEHICLE_TYPE', lrData['Vehicle Type'], false, true);
  pushValues('VEHICLE_NUMBER', lrData['Vehicle Number'], false, true);

  for (const e of entries) {
    try {
      await prisma.locationSuggestion.upsert({
        where: {
          companyId_fieldType_value: {
            companyId,
            fieldType: e.fieldType,
            value: e.value,
          },
        },
        update: {},
        create: {
          companyId,
          fieldType: e.fieldType,
          value: e.value,
        },
      });
    } catch {
      // Non-fatal: never block LR save due to suggestion persistence
    }
  }

  // Also keep the company's vehicles table in sync when both fields are present
  const vehicleNumber =
    typeof lrData['Vehicle Number'] === 'string' ? lrData['Vehicle Number'].trim().toUpperCase() : '';
  const vehicleType =
    typeof lrData['Vehicle Type'] === 'string' ? lrData['Vehicle Type'].trim().toUpperCase() : '';
  if (vehicleNumber && vehicleType) {
    try {
      await prisma.vehicle.upsert({
        where: {
          companyId_vehicleNumber_vehicleType: {
            companyId,
            vehicleNumber,
            vehicleType,
          },
        },
        update: {},
        create: {
          companyId,
          vehicleNumber,
          vehicleType,
        },
      });
    } catch {
      // Non-fatal: never block LR save
    }
  }
}
