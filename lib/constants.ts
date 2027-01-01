export const LR_PREFIX = 'MT/25-26/';

export const MANGESH_EWAY_BILL = '27AUBPJ7471R1ZW';
export const MANGESH_PAN = 'AUBPJ7471R';

// Revenue: What we get paid
export const VEHICLE_AMOUNTS = {
  'PICKUP': 5500,
  'TRUCK': 12484,
  'TRUCK(12MT)': 17209,
  'TOROUS': 26933,
} as const;

// Expenses: What we pay to drivers (Regular)
export const DRIVER_PAYMENTS = {
  'PICKUP': 5000,
  'TRUCK': 9900,
  'TRUCK(12MT)': 0,
  'TOROUS': 18000,
} as const;

// Expenses: What we pay to drivers (Rework)
export const REWORK_DRIVER_PAYMENTS = {
  'PICKUP': 4400,
  'TRUCK': 8800,
  'TRUCK(12MT)': 0,
  'TOROUS': 14500,
} as const;

// Rework revenue is 80% of regular
export const REWORK_REVENUE_MULTIPLIER = 0.8;

export const ADDITIONAL_BILL_AMOUNTS = {
  'PICKUP': 1200,
  'TRUCK': 1800,
  'TRUCK(12MT)': 1800,
  'TOROUS': 2400,
} as const;

export const CONSIGNOR_LOCATIONS = [
  'KFIL SHIVSHAHI, HOTGI ROAD, SOLAPUR',
  'LDK, CHINCHOLI MIDC, SOLAPUR',
  'KOEL, 5 STAR MIDC, KAGAL, KOLHAPUR',
  'KASTURI FOUNDRY, 5 STAR MIDC, KAGAL, KOLHAPUR',
  'VP INDUSTRIES, 5 STAR MIDC, KAGAL, KOLHAPUR',
  'MAHALAXMI INDUSTRIES, KAGAL MIDC, KOLHAPUR',
  'KFIL SCM GODOWN, KAGAL MIDC, KOLHAPUR',
  'SHRIRAM FOUNDRY, KOLHAPUR',
  'SUPREME ENGINEERING, KOLHAPUR',
];

export const CONSIGNEE_LOCATIONS = [
  'KFIL SHIVSHAHI, HOTGI ROAD, SOLAPUR',
  'LDK, CHINCHOLI MIDC, SOLAPUR',
  'KOEL, 5 STAR MIDC, KAGAL, KOLHAPUR',
  'KASTURI FOUNDRY, 5 STAR MIDC, KAGAL, KOLHAPUR',
  'VP INDUSTRIES, 5 STAR MIDC, KAGAL, KOLHAPUR',
  'MAHALAXMI INDUSTRIES, KAGAL MIDC, KOLHAPUR',
  'KFIL SCM GODOWN, KAGAL MIDC, KOLHAPUR',
  'SHRIRAM FOUNDRY, KOLHAPUR',
  'SUPREME ENGINEERING, KOLHAPUR',
];

export const FROM_LOCATIONS = [
  'Solapur',
  'Kolhapur',
];

export const TO_LOCATIONS = [
  'SOLAPUR',
  'KOLHAPUR',
  'PUNE',
  'NASHIK',
];

// Additional Bill specific dropdowns
export const ADDITIONAL_BILL_FROM_LOCATIONS = [
  'KFIL',
  'KOEL',
];

export const ADDITIONAL_BILL_TO_LOCATIONS = [
  'KASTURI',
  'VP',
  'KOEL',
  'SUPREME ENGINEERING',
  'SHRIRAM FOUNDRY',
  'KFIL',
];

export const LR_STATUS_OPTIONS = [
  'LR Done',
  'LR Collected',
  'Bill Done',
  'Bill Submitted',
  'Cancelled',
];

export const STATUS_COLORS = {
  'LR Done': { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-300' },
  'LR Collected': { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-300' },
  'Bill Done': { bg: 'bg-purple-100', text: 'text-purple-800', border: 'border-purple-300' },
  'Bill Submitted': { bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-300' },
  'Cancelled': { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-300' },
} as const;

export const FORM_FIELDS = [
  'FROM',
  'TO',
  'LR Date',
  'Vehicle Type',
  'Vehicle Number',
  'LR No',
  'Koel Gate Entry No',
  'Koel Gate Entry Date',
  'Weightslip No',
  'Loaded Weight',
  'Empty Weight',
  'Total No of Invoices',
  'Invoice No',
  'GRR No',
  'GRR Date',
  'Description of Goods',
  'Quantity',
];

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
