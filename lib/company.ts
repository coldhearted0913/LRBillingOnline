export type CompanyThemeKey = 'blue' | 'orange';

export interface CompanyConfig {
  id: string;
  code: 'MANGESH' | 'CHINTAMANI';
  name: string;
  shortName: string;
  tagline: string;
  lrPrefix: string;
  theme: CompanyThemeKey;
  accentHex: string;
  ewayBill: string;
  pan: string;
  invoiceHeaderArgb: string;
}

export const COMPANY_CONFIGS: Record<string, CompanyConfig> = {
  mangesh: {
    id: 'mangesh',
    code: 'MANGESH',
    name: 'Mangesh Transport',
    shortName: 'Mangesh',
    tagline: 'Mangesh Transport - Complete LR Management',
    lrPrefix: 'MT/25-26/',
    theme: 'blue',
    accentHex: '#2563eb',
    ewayBill: '27AUBPJ7471R1ZW',
    pan: 'AUBPJ7471R',
    invoiceHeaderArgb: 'FF2563EB',
  },
  chintamani: {
    id: 'chintamani',
    code: 'CHINTAMANI',
    name: 'Chintamani Transport',
    shortName: 'Chintamani',
    tagline: 'Chintamani Transport - Complete LR Management',
    lrPrefix: 'CT-',
    theme: 'orange',
    accentHex: '#ea580c',
    ewayBill: '27BEOPK5684M1ZL',
    pan: 'BEOPK5684M',
    invoiceHeaderArgb: 'FFEA580C',
  },
};

export const DEFAULT_COMPANY_ID = 'mangesh';

export function getCompanyConfig(companyIdOrCode?: string | null): CompanyConfig {
  if (!companyIdOrCode) return COMPANY_CONFIGS.mangesh;
  const key = companyIdOrCode.toString().trim().toLowerCase();
  return COMPANY_CONFIGS[key] || COMPANY_CONFIGS.mangesh;
}

export function isOrangeTheme(company?: { theme?: string; companyTheme?: string; companyCode?: string; companyId?: string } | null): boolean {
  if (!company) return false;
  return (
    company.theme === 'orange' ||
    company.companyTheme === 'orange' ||
    company.companyCode?.toUpperCase() === 'CHINTAMANI' ||
    company.companyId?.toLowerCase() === 'chintamani'
  );
}

/**
 * Static Tailwind class tokens so Tailwind never purges dynamic color names.
 */
export function getThemeClasses(isOrange: boolean) {
  if (isOrange) {
    return {
      pageBg: 'bg-gradient-to-br from-orange-50/80 via-amber-50/50 to-slate-50',
      headerGradient: 'bg-gradient-to-r from-orange-500 via-orange-600 to-amber-700',
      headerSubtext: 'text-orange-100',
      headerPrimaryBtn: 'bg-white text-orange-600 hover:bg-orange-50',
      headerSecondaryBtn: 'bg-white/15 text-white border border-white/30 hover:bg-white/25',
      periodBanner: 'bg-orange-50 border-orange-200 text-orange-900',
      periodText: 'text-orange-900',
      iconColor: 'text-orange-600',
      iconBg: 'bg-orange-600',
      cardHeaderTint: 'bg-gradient-to-r from-orange-50 to-transparent',
      primaryBtn: 'bg-orange-600 hover:bg-orange-700 text-white',
      primaryGradientBtn: 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white',
      badgeSoft: 'bg-orange-100 text-orange-800 border-orange-200',
      rowHover: 'hover:bg-orange-50/60',
      avatarGradient: 'bg-gradient-to-br from-orange-500 to-amber-600',
      dropdownHeader: 'bg-gradient-to-r from-orange-500 to-orange-700',
      dropdownSubtext: 'text-orange-100',
      dropdownRoleText: 'text-orange-200',
      dropdownHover: 'hover:bg-orange-50',
      focusRing: 'focus:ring-orange-500 focus:border-orange-500',
      accentBorder: 'border-orange-200',
      accentBorderTop: 'border-t-orange-500',
      accentHoverBorder: 'hover:border-orange-500 hover:text-orange-600',
      checkboxAccent: 'accent-orange-600',
      activeToggleBg: 'bg-orange-100 border-orange-300 text-orange-800',
      dropdownHeaderGradient: 'bg-gradient-to-r from-orange-50 to-amber-100 border-b border-orange-200',
      dropdownTitleText: 'text-orange-900',
      dropdownLinkText: 'text-orange-700 hover:text-orange-900',
      actionCardGradient: 'bg-gradient-to-r from-orange-50 to-amber-50',
      selectedBadge: 'bg-orange-600 text-white',
      infoBox: 'bg-orange-50 border-orange-200 text-orange-800',
    };
  }
  return {
    pageBg: 'bg-gradient-to-br from-slate-50 via-blue-50 to-slate-50',
    headerGradient: 'bg-gradient-to-r from-blue-600 to-blue-800',
    headerSubtext: 'text-blue-100',
    headerPrimaryBtn: 'bg-white text-blue-600 hover:bg-blue-50',
    headerSecondaryBtn: 'bg-white/15 text-white border border-white/30 hover:bg-white/25',
    periodBanner: 'bg-blue-50 border-blue-200 text-blue-900',
    periodText: 'text-blue-900',
    iconColor: 'text-blue-600',
    iconBg: 'bg-blue-600',
    cardHeaderTint: 'bg-gradient-to-r from-blue-50 to-transparent',
    primaryBtn: 'bg-blue-600 hover:bg-blue-700 text-white',
    primaryGradientBtn: 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white',
    badgeSoft: 'bg-blue-100 text-blue-800 border-blue-200',
    rowHover: 'hover:bg-blue-50/50',
    avatarGradient: 'bg-gradient-to-br from-blue-500 to-blue-600',
    dropdownHeader: 'bg-gradient-to-r from-blue-600 to-blue-800',
    dropdownSubtext: 'text-blue-100',
    dropdownRoleText: 'text-blue-200',
    dropdownHover: 'hover:bg-blue-50',
    focusRing: 'focus:ring-blue-500 focus:border-blue-500',
    accentBorder: 'border-blue-200',
    accentBorderTop: 'border-t-blue-500',
    accentHoverBorder: 'hover:border-blue-500 hover:text-blue-600',
    checkboxAccent: 'accent-blue-600',
    activeToggleBg: 'bg-blue-100 border-blue-300 text-blue-800',
    dropdownHeaderGradient: 'bg-gradient-to-r from-blue-50 to-blue-100 border-b border-blue-200',
    dropdownTitleText: 'text-blue-900',
    dropdownLinkText: 'text-blue-700 hover:text-blue-900',
    actionCardGradient: 'bg-gradient-to-r from-blue-50 to-purple-50',
    selectedBadge: 'bg-blue-600 text-white',
    infoBox: 'bg-blue-50 border-blue-200 text-blue-800',
  };
}
