import { prisma } from './prisma';

type SuggestionFieldType = 'FROM' | 'TO' | 'CONSIGNOR' | 'CONSIGNEE' | 'VEHICLE_TYPE';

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
}
