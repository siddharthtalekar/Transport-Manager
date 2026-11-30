import { Share } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatDate, formatRupees } from '@/utils/formatters';
import { getLocalizedVegetableName, type TripDetail } from './tripsRepo';

/** Build plain-text trip slip for WhatsApp / SMS / Share Sheet */
export function buildTripShareText(detail: TripDetail, lang: string): string {
  const lines: string[] = [];
  lines.push(`*Transport Manager — Trip List*`);
  lines.push(`Date: ${formatDate(detail.tripDate)}`);
  if (detail.destination) lines.push(`Market: ${detail.destination}`);
  if (detail.vehicleNo) lines.push(`Vehicle: ${detail.vehicleNo}`);
  if (detail.driver) lines.push(`Driver: ${detail.driver}`);
  lines.push(`Status: ${detail.status.toUpperCase()}`);
  lines.push('');

  lines.push('*Items:*');
  if (detail.items.length === 0) {
    lines.push('  (No items)');
  } else {
    detail.items.forEach((item, idx) => {
      const vegName = getLocalizedVegetableName(
        {
          nameEn: item.vegetableNameEn,
          nameMr: item.vegetableNameMr,
          nameHi: item.vegetableNameHi,
        },
        lang,
      );
      const cratesDetail =
        item.smallCrates > 0
          ? `Big: ${item.bigCrates}, Small: ${item.smallCrates} (Total: ${item.crates})`
          : `${item.crates} crates`;
      const ratePart =
        item.amountPaise > 0
          ? ` = ${formatRupees(item.amountPaise)}`
          : '';
      const bhadaPart =
        item.bhadaPaise > 0
          ? ` | Bhada: ${formatRupees(item.bhadaPaise)} (${formatRupees(item.bhadaPerCratePaise)}/crate)`
          : '';
      lines.push(
        `${idx + 1}. ${item.farmerName}${item.farmerVillage ? ` (${item.farmerVillage})` : ''} — ${vegName}: ${cratesDetail}${ratePart}${bhadaPart}`,
      );
    });
  }

  lines.push('');
  lines.push('*Summary by Vegetable:*');
  for (const v of detail.summary.byVegetable) {
    lines.push(
      `• ${v.vegetableName}: ${v.totalCrates} crates${v.totalAmountPaise > 0 ? ` (${formatRupees(v.totalAmountPaise)})` : ''}`,
    );
  }

  lines.push('');
  lines.push('*Summary by Farmer:*');
  for (const f of detail.summary.byFarmer) {
    lines.push(
      `• ${f.farmerName}: ${f.totalCrates} crates${f.totalAmountPaise > 0 ? ` (${formatRupees(f.totalAmountPaise)})` : ''}`,
    );
  }

  lines.push('');
  lines.push(`*Total Crates:* ${detail.summary.totalCrates}`);
  if (detail.summary.totalBhadaPaise > 0) {
    lines.push(`*Total Bhada:* ${formatRupees(detail.summary.totalBhadaPaise)}`);
  }
  if (detail.summary.totalAmountPaise > 0) {
    lines.push(`*Total Amount:* ${formatRupees(detail.summary.totalAmountPaise)}`);
  }

  return lines.join('\n');
}

export async function shareTripAsText(detail: TripDetail, lang: string): Promise<void> {
  const message = buildTripShareText(detail, lang);
  await Share.share({ message });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildTripPdfHtml(detail: TripDetail, lang: string): string {
  const itemRows = detail.items
    .map((item, idx) => {
      const vegName = getLocalizedVegetableName(
        {
          nameEn: item.vegetableNameEn,
          nameMr: item.vegetableNameMr,
          nameHi: item.vegetableNameHi,
        },
        lang,
      );
      const cratesCell =
        item.smallCrates > 0
          ? `${item.crates}<br/><small>B:${item.bigCrates} S:${item.smallCrates}</small>`
          : String(item.crates);
      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${escapeHtml(item.farmerName)}${item.farmerVillage ? `<br/><small>${escapeHtml(item.farmerVillage)}</small>` : ''}</td>
          <td>${escapeHtml(vegName)}</td>
          <td class="num">${cratesCell}</td>
          <td class="num">${item.bhadaPaise > 0 ? formatRupees(item.bhadaPaise) : '-'}</td>
          <td class="num">${item.ratePerCratePaise > 0 ? formatRupees(item.ratePerCratePaise) : '-'}</td>
          <td class="num">${item.amountPaise > 0 ? formatRupees(item.amountPaise) : '-'}</td>
        </tr>
      `;
    })
    .join('');

  const vegRows = detail.summary.byVegetable
    .map(
      (v) => `
      <tr>
        <td>${escapeHtml(v.vegetableName)}</td>
        <td class="num">${v.totalCrates}</td>
        <td class="num">${v.totalAmountPaise > 0 ? formatRupees(v.totalAmountPaise) : '-'}</td>
      </tr>
    `,
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Helvetica, Arial, sans-serif; color: #0F172A; padding: 24px; }
    h1 { color: #1D4ED8; margin: 0 0 4px 0; font-size: 22px; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th { background: #1D4ED8; color: #FFFFFF; text-align: left; padding: 8px; }
    td { border-bottom: 1px solid #E2E8F0; padding: 8px; vertical-align: top; }
    .num { text-align: right; }
    .totals { background: #EFF6FF; font-weight: bold; }
    h2 { color: #1E3A8A; font-size: 15px; margin: 16px 0 8px 0; }
    small { color: #64748B; }
  </style>
</head>
<body>
  <h1>Transport Manager — Trip Slip</h1>
  <div class="meta">
    <strong>Date:</strong> ${escapeHtml(formatDate(detail.tripDate))} &nbsp;|&nbsp;
    <strong>Market:</strong> ${escapeHtml(detail.destination || '-')} &nbsp;|&nbsp;
    <strong>Vehicle:</strong> ${escapeHtml(detail.vehicleNo || '-')} &nbsp;|&nbsp;
    <strong>Driver:</strong> ${escapeHtml(detail.driver || '-')} &nbsp;|&nbsp;
    <strong>Status:</strong> ${escapeHtml(detail.status.toUpperCase())}
  </div>

  <h2>Trip Items</h2>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Farmer</th>
        <th>Vegetable</th>
        <th class="num">Crates</th>
        <th class="num">Bhada</th>
        <th class="num">Rate</th>
        <th class="num">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows || '<tr><td colspan="7">No items</td></tr>'}
      <tr class="totals">
        <td colspan="3">Total</td>
        <td class="num">${detail.summary.totalCrates}</td>
        <td class="num">${formatRupees(detail.summary.totalBhadaPaise)}</td>
        <td></td>
        <td class="num">${formatRupees(detail.summary.totalAmountPaise)}</td>
      </tr>
    </tbody>
  </table>

  <h2>Summary by Vegetable</h2>
  <table>
    <thead>
      <tr>
        <th>Vegetable</th>
        <th class="num">Crates</th>
        <th class="num">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${vegRows || '<tr><td colspan="3">-</td></tr>'}
    </tbody>
  </table>
</body>
</html>`;
}

export async function shareTripAsPdf(detail: TripDetail, lang: string): Promise<void> {
  const html = buildTripPdfHtml(detail, lang);
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Trip ${formatDate(detail.tripDate)}`,
      UTI: 'com.adobe.pdf',
    });
  }
}
