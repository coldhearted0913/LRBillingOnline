import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';
import type { LRData } from './database';

const escapeHtml = (input: unknown): string => {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const parseGoodsRows = (descRaw?: string, qtyRaw?: string): Array<{ qty: string; desc: string }> => {
  const desc = (descRaw || '').trim();
  const qty = (qtyRaw || '').trim();
  if (!desc && !qty) return [];

  const descParts = desc ? desc.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const qtyParts = qty ? qty.split(',').map((s) => s.trim()) : [];

  if (descParts.length === 0) {
    return [{ qty, desc: '' }];
  }

  return descParts.map((part, idx) => {
    const colonIdx = part.indexOf(':');
    if (colonIdx !== -1) {
      return {
        desc: part.slice(0, colonIdx).trim(),
        qty: part.slice(colonIdx + 1).trim(),
      };
    }
    return {
      desc: part,
      qty: qtyParts[idx] || '',
    };
  });
};

const formatDisplayDate = (raw?: string): string => {
  if (!raw) return '';
  const s = raw.trim().replace(/\//g, '-');
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  return s;
};

const formatLrNo = (raw?: string): string => {
  return (raw || '').trim();
};

const TRUCK_SVG = `
<svg viewBox="0 0 120 92" width="80" height="60" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#c41e14" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M18 14 L84 14 L96 24 L96 64 L18 64 Z" fill="#fff5f3"/>
  <rect x="26" y="18" width="52" height="10" rx="1"/>
  <line x1="26" y1="23" x2="78" y2="23" stroke-width="1"/>
  <line x1="34" y1="18" x2="34" y2="28" stroke-width="1"/>
  <line x1="44" y1="18" x2="44" y2="28" stroke-width="1"/>
  <line x1="54" y1="18" x2="54" y2="28" stroke-width="1"/>
  <line x1="64" y1="18" x2="64" y2="28" stroke-width="1"/>
  <rect x="34" y="9" width="36" height="5" rx="2" fill="#c41e14" fill-opacity="0.15"/>
  <path d="M22 30 L82 30 L84 52 L84 68 L20 68 L20 52 Z" fill="#ffffff"/>
  <rect x="26" y="34" width="24" height="14" rx="1.5" fill="#fdecea"/>
  <rect x="54" y="34" width="24" height="14" rx="1.5" fill="#fdecea"/>
  <rect x="13" y="35" width="5" height="13" rx="1"/>
  <line x1="18" y1="38" x2="21" y2="38"/>
  <rect x="86" y="35" width="5" height="13" rx="1"/>
  <line x1="83" y1="38" x2="86" y2="38"/>
  <line x1="33" y1="47" x2="42" y2="39" stroke-width="1.2"/>
  <line x1="61" y1="47" x2="70" y2="39" stroke-width="1.2"/>
  <rect x="30" y="53" width="44" height="10" rx="1"/>
  <line x1="30" y1="56.5" x2="74" y2="56.5" stroke-width="1"/>
  <line x1="30" y1="60" x2="74" y2="60" stroke-width="1"/>
  <rect x="22" y="55" width="6" height="5" rx="1" fill="#fdecea"/>
  <rect x="76" y="55" width="6" height="5" rx="1" fill="#fdecea"/>
  <rect x="17" y="65" width="70" height="7" rx="1.5" fill="#c41e14" fill-opacity="0.12"/>
  <line x1="40" y1="68.5" x2="64" y2="68.5" stroke-width="1.4"/>
  <rect x="22" y="72" width="14" height="12" rx="2.5" fill="#c41e14" fill-opacity="0.85"/>
  <rect x="68" y="72" width="14" height="12" rx="2.5" fill="#c41e14" fill-opacity="0.85"/>
  <line x1="36" y1="77" x2="68" y2="77" stroke-width="2"/>
  <line x1="12" y1="86" x2="96" y2="86" stroke-width="1.2" stroke-dasharray="3 2"/>
  <line x1="84" y1="14" x2="108" y2="26" stroke-width="1.6"/>
  <line x1="108" y1="26" x2="108" y2="64" stroke-width="1.6"/>
  <line x1="84" y1="64" x2="108" y2="64" stroke-width="1.6"/>
  <circle cx="98" cy="69" r="6" fill="#c41e14" fill-opacity="0.8"/>
</svg>
`;

const renderCopyBlock = (lr: LRData, copyLabel: 'Duplicate' | 'Original'): string => {
  const lrDate = formatDisplayDate(lr['LR Date']);
  const lrNo = formatLrNo(lr['LR No']);
  const consignor = (lr['Consignor'] || '').trim();
  const consignee = (lr['Consignee'] || '').trim();
  const fromAddr = (lr['FROM'] || '').trim();
  const toAddr = (lr['TO'] || '').trim();
  const vehicleNo = (lr['Vehicle Number'] || '').trim();
  const vehicleType = (lr['Vehicle Type'] || '').trim();
  const invoiceNo = (lr['Invoice No'] || '').trim();
  const freight = Number(lr['Amount'] || 0);
  const grandTotal = Number.isFinite(freight) ? freight : 0;

  const goodsRows = parseGoodsRows(lr['Description of Goods'], lr['Quantity']);

  return `
  <div class="lr-copy">
    <!-- Top Header -->
    <div class="header-row">
      <div class="header-left">
        <div class="truck-wrap">${TRUCK_SVG}</div>
        <div class="tax-meta">
          <div>PAN No. BEOPK5684M</div>
          <div>E Way Bill - 27BEOPK5684M1ZL</div>
        </div>
      </div>

      <div class="header-center">
        <div class="brand-banner">
          <span class="brand-bar"></span>
          <span class="brand-title">CHINTAMANI TRANSPORT</span>
          <span class="brand-bar"></span>
        </div>
        <div class="brand-sub">FLEET OWNERS &amp; TRANSPORT CONTRACTORS</div>
        <div class="brand-risk">AT OWNERS RISK</div>
        <div class="brand-address">
          Office No.21, Shri Swami Samarth Nagar, Majarewadi, Hotgi Road,<br/>
          Solapur - 413003. Email - chintamanitrance@gmail.com
        </div>
      </div>

      <div class="header-right">
        <div class="prop-info">
          <div>Prop. S. K. Kokade</div>
          <div>Cell - 9763057093</div>
        </div>
        <table class="bank-box">
          <tr><th>B. Details</th></tr>
          <tr><td><span class="bank-lbl">AC No.</span><br/><strong>60314470848</strong></td></tr>
          <tr><td><span class="bank-lbl">IFSC</span><br/><strong>MAHB0000627</strong></td></tr>
        </table>
      </div>
    </div>

    <!-- Date, LR No & Copy Label -->
    <div class="meta-row">
      <div class="meta-date"><span class="meta-lbl">Date -</span> <span class="meta-val">${escapeHtml(lrDate)}</span></div>
      <div class="meta-lr"><span class="meta-lbl">LR No.</span> <span class="meta-val">${escapeHtml(lrNo)}</span></div>
      <div class="copy-label">${copyLabel}</div>
    </div>

    <!-- Party & Vehicle Grid -->
    <div class="party-grid">
      <div class="party-col">
        <div class="p-line">
          <span class="p-lbl">Consignor</span>
          <span class="p-val bold">${escapeHtml(consignor)}</span>
        </div>
        <div class="p-line tall">
          <span class="p-lbl">Address</span>
          <span class="p-val">${escapeHtml(fromAddr)}</span>
        </div>
        <div class="p-line">
          <span class="p-lbl">Vehicle No.</span>
          <span class="p-val bold">${escapeHtml(vehicleNo)}</span>
        </div>
      </div>

      <div class="party-col">
        <div class="p-line">
          <span class="p-lbl">Consignee</span>
          <span class="p-val bold">${escapeHtml(consignee)}</span>
        </div>
        <div class="p-line tall">
          <span class="p-lbl">Address</span>
          <span class="p-val">${escapeHtml(toAddr)}</span>
        </div>
        <div class="p-line">
          <span class="p-lbl">Vehicle Type</span>
          <span class="p-val bold">${escapeHtml(vehicleType)}</span>
        </div>
      </div>
    </div>

    <!-- Main Goods & Charges Table -->
    <div class="main-grid">
      <div class="goods-section">
        <table class="goods-table">
          <colgroup>
            <col style="width: 14%;" />
            <col style="width: 68%;" />
            <col style="width: 18%;" />
          </colgroup>
          <thead>
            <tr>
              <th>Qty</th>
              <th>Description</th>
              <th>Weight</th>
            </tr>
          </thead>
          <tbody>
            <tr class="goods-body-row">
              <td class="td-qty">${goodsRows.map((g) => `<div>${escapeHtml(g.qty)}</div>`).join('')}</td>
              <td class="td-desc">${goodsRows.map((g) => `<div>${escapeHtml(g.desc)}</div>`).join('')}</td>
              <td class="td-wt"></td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td></td>
              <td class="inv-line"><strong>Inv.No :</strong> <span class="inv-val">${escapeHtml(invoiceNo)}</span></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="charges-section">
        <div class="c-row">
          <span class="c-lbl">Freight</span>
          <span class="c-val">${grandTotal ? escapeHtml(grandTotal.toLocaleString('en-IN')) : '0'}</span>
        </div>
        <div class="c-row">
          <span class="c-lbl">Delivery Charge</span>
          <span class="c-val">0</span>
        </div>
        <div class="c-row">
          <span class="c-lbl">Loading Charge</span>
          <span class="c-val">0</span>
        </div>
        <div class="c-row">
          <span class="c-lbl">Unloading Charge</span>
          <span class="c-val">0</span>
        </div>
        <div class="c-row">
          <span class="c-lbl">Other Charge</span>
          <span class="c-val">0</span>
        </div>
        <div class="c-row grand">
          <span class="c-lbl">Grand Total</span>
          <span class="c-val">${grandTotal ? escapeHtml(grandTotal.toLocaleString('en-IN')) : '0'}</span>
        </div>
      </div>
    </div>

    <!-- Signatures -->
    <div class="sig-row">
      <div class="sig-right">
        <div class="sig-for">For CHINTAMANI TRANSPORT</div>
        <div class="sig-space"></div>
        <div class="sig-auth">Authorized Signatory</div>
      </div>
    </div>

    <!-- Terms -->
    <div class="terms">
      Transport does not take any responsibility for any loss or damage of goods in transit due to unexpected or uncontrollable situation such as
      robbery, fire or rain storm any other kind of accident whatsoever. Subject to Solapur jurisdiction.
    </div>
  </div>
  `;
};

export function renderChintamaniLrHtml(lr: LRData): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page {
    size: A4 portrait;
    margin: 3.5mm 6mm 2mm 6mm;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  body {
    font-family: Arial, "Liberation Sans", Helvetica, sans-serif;
    color: #9e1b13;
    background: #ffffff;
    font-size: 13px;
    line-height: 1.2;
  }
  .page {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 290mm;
  }
  .lr-copy {
    width: 100%;
    padding: 0;
  }
  .copy-divider {
    border-top: 1px dashed #cf8e89;
    margin: 2.2mm 0 3.8mm 0;
  }
  .header-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 6px;
  }
  .header-left {
    width: 158px;
    flex-shrink: 0;
  }
  .truck-wrap {
    padding-left: 4px;
  }
  .tax-meta {
    margin-top: 2px;
    font-size: 10.5px;
    font-weight: 400;
    color: #b42318;
    line-height: 1.28;
    font-family: Arial, "Liberation Sans", Helvetica, sans-serif;
    font-variant-numeric: lining-nums tabular-nums;
    white-space: nowrap;
  }
  .header-center {
    flex: 1;
    text-align: center;
    padding-top: 2px;
    min-width: 0;
  }
  .brand-banner {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin-bottom: 3px;
  }
  .brand-bar {
    display: inline-block;
    width: 3.5px;
    height: 31px;
    background: #c41e14;
    flex-shrink: 0;
  }
  .brand-title {
    font-family: "Times New Roman", "Liberation Serif", Georgia, serif;
    font-size: 29.5px;
    font-weight: 900;
    line-height: 1.05;
    letter-spacing: 0.1px;
    color: #c41e14;
    -webkit-text-stroke: 0.6px #c41e14;
    white-space: nowrap;
  }
  .brand-sub {
    font-family: "Times New Roman", "Liberation Serif", Georgia, serif;
    font-size: 18px;
    font-weight: 900;
    line-height: 1.15;
    color: #c41e14;
    -webkit-text-stroke: 0.35px #c41e14;
    letter-spacing: 0;
    margin-top: 2px;
    white-space: nowrap;
  }
  .brand-risk {
    font-family: "Times New Roman", "Liberation Serif", Georgia, serif;
    font-size: 18px;
    font-weight: 900;
    line-height: 1.15;
    color: #c41e14;
    -webkit-text-stroke: 0.35px #c41e14;
    margin-top: 2px;
    white-space: nowrap;
  }
  .brand-address {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 10px;
    color: #b42318;
    margin-top: 4px;
    line-height: 1.25;
  }
  .header-right {
    width: 138px;
    flex-shrink: 0;
    text-align: center;
  }
  .prop-info {
    font-family: Arial, "Liberation Sans", Helvetica, sans-serif;
    font-size: 11.5px;
    font-weight: 400;
    font-variant-numeric: lining-nums tabular-nums;
    color: #c41e14;
    line-height: 1.3;
    margin-bottom: 4px;
    white-space: nowrap;
  }
  .bank-box {
    width: 100%;
    border-collapse: collapse;
    font-family: Arial, "Liberation Sans", Helvetica, sans-serif;
    font-variant-numeric: lining-nums tabular-nums;
    font-size: 11.5px;
    color: #9e1b13;
  }
  .bank-box th {
    border: 1.2px solid #c41e14;
    padding: 3px 6px;
    text-align: center;
    font-size: 12px;
    font-weight: 700;
  }
  .bank-box td {
    border: 1.2px solid #c41e14;
    padding: 4px 6px;
    text-align: center;
    line-height: 1.28;
    font-size: 12px;
  }
  .bank-lbl {
    font-size: 10.5px;
    font-weight: 400;
    color: #b42318;
  }
  .copy-label {
    text-align: right;
    font-size: 13px;
    font-weight: 700;
    color: #dc0000;
    white-space: nowrap;
  }
  .meta-row {
    display: grid;
    grid-template-columns: 1fr 0.72fr auto;
    align-items: baseline;
    gap: 10px;
    padding: 2px 2px 3px 2px;
    font-size: 14px;
    color: #c41e14;
    font-weight: 700;
  }
  .meta-val {
    color: #111111;
    font-weight: 700;
    margin-left: 4px;
  }
  .party-grid {
    display: flex;
    gap: 10px;
    border-top: 1.2px solid #c41e14;
    padding-top: 2px;
  }
  .party-col {
    flex: 1;
  }
  .p-line {
    display: flex;
    align-items: flex-start;
    border-bottom: 1px solid #c41e14;
    padding: 2px 2px;
    min-height: 21px;
  }
  .p-line.tall {
    min-height: 36px;
  }
  .p-lbl {
    width: 90px;
    flex-shrink: 0;
    font-weight: 700;
    color: #c41e14;
    font-size: 13px;
  }
  .p-val {
    flex: 1;
    color: #111111;
    font-size: 13px;
    line-height: 1.2;
    word-break: break-word;
  }
  .p-val.bold {
    font-weight: 700;
  }
  .main-grid {
    display: flex;
    border: 1.2px solid #c41e14;
    margin-top: 4px;
  }
  .goods-section {
    flex: 1;
    display: flex;
    border-right: 1px solid #c41e14;
  }
  .goods-table {
    width: 100%;
    height: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  .goods-table th,
  .goods-table td {
    border-right: 1px solid #c41e14;
    vertical-align: top;
    font-size: 13.5px;
  }
  .goods-table th:last-child,
  .goods-table td:last-child {
    border-right: none;
  }
  .goods-table thead th {
    border-bottom: 1px solid #c41e14;
    font-weight: 700;
    color: #c41e14;
    text-align: center;
    padding: 4px 4px;
    font-size: 13.5px;
  }
  .goods-body-row td {
    height: 152px;
    padding: 5px 6px;
    color: #111111;
    font-size: 14px;
    line-height: 1.4;
  }
  .td-qty, .td-wt {
    text-align: center;
  }
  .goods-table tfoot td {
    border-top: 1px solid #c41e14;
    height: 36px;
    padding: 6px 6px;
    vertical-align: middle;
    font-size: 14px;
  }
  .inv-line {
    color: #c41e14;
  }
  .inv-val {
    color: #111111;
    font-weight: 700;
    margin-left: 4px;
  }
  .charges-section {
    width: 28%;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
  }
  .c-row {
    display: flex;
    flex: 1;
    border-bottom: 1px solid #c41e14;
    align-items: center;
    font-size: 12.5px;
    min-height: 28px;
  }
  .c-row:last-child {
    border-bottom: none;
  }
  .c-lbl {
    width: 66%;
    padding: 2px 5px;
    font-weight: 700;
    color: #c41e14;
    border-right: 1px solid #c41e14;
    height: 100%;
    display: flex;
    align-items: center;
    white-space: nowrap;
  }
  .c-val {
    width: 34%;
    padding: 2px 5px;
    text-align: right;
    color: #111111;
    font-weight: 700;
    font-size: 13.5px;
  }
  .c-row.grand .c-lbl {
    background: #dc0000;
    color: #ffffff;
  }
  .sig-row {
    display: flex;
    justify-content: flex-end;
    align-items: flex-end;
    margin-top: 3px;
    padding-right: 8px;
  }
  .sig-right {
    width: 195px;
    text-align: center;
  }
  .sig-for {
    font-size: 11.5px;
    font-weight: 700;
    color: #b42318;
    white-space: nowrap;
  }
  .sig-space {
    height: 18px;
    border-bottom: 1px solid #555;
    margin: 2px 10px;
  }
  .sig-auth {
    font-size: 11.5px;
    font-weight: 600;
    color: #b42318;
  }
  .terms {
    margin-top: 3px;
    font-size: 9.8px;
    font-weight: 700;
    color: #c41e14;
    line-height: 1.25;
  }
</style>
</head>
<body>
  <div class="page">
    ${renderCopyBlock(lr, 'Duplicate')}
    <div class="copy-divider"></div>
    ${renderCopyBlock(lr, 'Original')}
  </div>
</body>
</html>`;
}

function resolveChromiumExecutable(): string | undefined {
  const envCandidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROMIUM_PATH,
  ].filter((p): p is string => Boolean(p && p.trim()));

  for (const candidate of envCandidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  try {
    const bundled = puppeteer.executablePath();
    if (bundled && fs.existsSync(bundled)) return bundled;
  } catch {
    // Ignore when PUPPETEER_SKIP_DOWNLOAD is set on Railway
  }

  const systemCandidates = [
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  for (const candidate of systemCandidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  try {
    const found = execSync('which chromium chromium-browser google-chrome 2>/dev/null', {
      encoding: 'utf8',
    })
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line && fs.existsSync(line));
    if (found) return found;
  } catch {
    // Fall through to puppeteer default error
  }

  return undefined;
}

export async function generateChintamaniLrPdf(lr: LRData, submissionDate: string): Promise<string> {
  const outputDir = path.join(process.cwd(), 'invoices', submissionDate);
  fs.mkdirSync(outputDir, { recursive: true });

  const safeLrNo = (lr['LR No'] || 'LR').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = path.join(outputDir, `${safeLrNo}.pdf`);

  const html = renderChintamaniLrHtml(lr);

  const executablePath = resolveChromiumExecutable();
  const launchOpts: Parameters<typeof puppeteer.launch>[0] = {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
    ...(executablePath ? { executablePath } : {}),
  };

  const browser = await puppeteer.launch(launchOpts);
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({
      path: filePath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
    });
  } finally {
    await browser.close();
  }

  return filePath;
}
