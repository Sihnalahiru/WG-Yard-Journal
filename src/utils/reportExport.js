import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getOrderExpiryInfo, getPendingSubOptionsCount } from '../data/initialData.js';

function escapeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

function parseAmount(val) {
  return parseFloat(String(val ?? '0').replace(/,/g, '')) || 0;
}

function formatYardDisplay(record) {
  if (record?.yardLocation === 'Offsite') {
    return record?.handOverBranch ? `Offsite (${record.handOverBranch})` : 'Offsite';
  }
  if (record?.yardLocation === '0' || !record?.yardLocation) {
    return 'Not In Yard';
  }
  return String(record.yardLocation);
}

export function exportJournalCSV(records = [], options = {}) {
  const list = Array.isArray(records) ? records.filter(Boolean) : [];
  if (list.length === 0) {
    return { ok: false, count: 0 };
  }

  const { scopeLabel = 'Full' } = options;
  const headers = [
    'Contract No',
    'Client Name',
    'Vehicle No',
    'Vehicle Category',
    'Serial No',
    'Seizer Name',
    'Seizer ID',
    'Action Type',
    'Charge Type',
    'Order Print Date',
    'Order Issued Date',
    'Seized Date',
    'Computed Order Status',
    'Days Left',
    'Saved Status',
    'Pending Audit Fields',
    'Seizer Payment',
    'Payment Release Date',
    'Hand Over By',
    'Hand Over Date',
    'Release Type',
    'Reprocess Request',
    'H Number',
    'Yard Location',
    'Recovery Officer',
    'Hand Over Branch',
    'Order Cancel Date',
    'Yard Date',
    'Charge Amount (Rs.)',
    'Client Paid',
    'Seizer Payment Status',
    'Special Termination Case',
    'Docs'
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  list.forEach((r) => {
    const expiry = getOrderExpiryInfo(r.orderPrintDate, r.status, r.orderCancelDate);
    const pendingCount = getPendingSubOptionsCount(r);
    const row = [
      r.contractNo || '',
      r.clientName || '',
      r.vehicleNo || '',
      r.vehicleType || '',
      r.serialNo || '',
      r.seizerName || '',
      r.seizerID || '',
      r.actionType || '',
      r.chargeType || '',
      r.orderPrintDate || '',
      r.orderIssuedDate || '',
      r.seizedDate || '',
      expiry.status,
      expiry.status === 'ACTIVE' && r.orderPrintDate ? expiry.daysLeft : '',
      r.status || '',
      pendingCount === 0 ? 'Complete' : `${pendingCount} Pending`,
      r.seizerSpecialApprove ? 'Special Approved' : 'Normal',
      r.seizerPaymentReleaseDate || '',
      r.handOverBy || '',
      r.handOverDate || '',
      r.releaseType || '',
      r.reprocessRequest || '',
      r.hNumber || '',
      r.yardLocation || '',
      r.recoveryOfficer || '',
      r.handOverBranch || '',
      r.orderCancelDate || '',
      r.yardDate || '',
      parseAmount(r.chargeAmount),
      r.clientPaid || 'No',
      r.seizerPaymentStatus || '',
      r.specialTerminationCase ? 'Yes' : 'No',
      r.docs || ''
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  });

  const csvContent = '\uFEFF' + lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeScope = scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  link.href = url;
  link.download = `WG_Yard_Journal_${safeScope}_${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { ok: true, count: list.length };
}

export function exportJournalPDF(records = [], options = {}) {
  const list = Array.isArray(records) ? records.filter(Boolean) : [];
  if (list.length === 0) {
    return { ok: false, count: 0 };
  }

  const {
    scopeLabel = 'Current View',
    filterSummary = 'All Records'
  } = options;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 32;
  const generatedAt = new Date().toLocaleString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

  // Compute report summary figures for the exported dataset
  const activeCount = list.filter(
    (r) => getOrderExpiryInfo(r.orderPrintDate, r.status, r.orderCancelDate).status === 'ACTIVE'
  ).length;
  const pendingAuditCount = list.filter((r) => getPendingSubOptionsCount(r) > 0).length;
  const inYardCount = list.filter(
    (r) => r.yardLocation === 'Kurunegala Yard' || r.yardLocation === 'Homagama Yard'
  ).length;
  const totalAmount = list.reduce((sum, r) => sum + parseAmount(r.chargeAmount), 0);

  // Header Banner
  doc.setFillColor(139, 21, 27); // #8B151B Corporate Crimson
  doc.rect(0, 0, pageWidth, 62, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('WG - Yard Journal | External Operations Report', marginX, 27);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Scope: ${scopeLabel} (${list.length} records)  |  Filters: ${filterSummary}`,
    marginX,
    45
  );
  doc.text(`Generated: ${generatedAt}`, pageWidth - marginX, 45, { align: 'right' });

  // Executive KPI Summary Bar
  const summaryY = 76;
  const summaryW = pageWidth - marginX * 2;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, summaryY, summaryW, 38, 4, 4, 'FD');

  const kpis = [
    { label: 'Exported Entries', value: String(list.length) },
    { label: 'Active Orders', value: String(activeCount) },
    { label: 'In Yard (KRN / HOM)', value: String(inYardCount) },
    { label: 'Pending Audits', value: String(pendingAuditCount) },
    { label: 'Total Fee Value', value: `Rs. ${totalAmount.toLocaleString()}` }
  ];

  const colW = summaryW / kpis.length;
  kpis.forEach((item, idx) => {
    const x = marginX + idx * colW + 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label, x, summaryY + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(item.value, x, summaryY + 29);
  });

  // Table Rows
  const tableRows = list.map((r) => {
    const expiry = getOrderExpiryInfo(r.orderPrintDate, r.status, r.orderCancelDate);
    const pending = getPendingSubOptionsCount(r);
    const statusText =
      expiry.status === 'ACTIVE' && r.orderPrintDate
        ? `ACTIVE (${expiry.daysLeft}d)`
        : expiry.status;

    return [
      String(r.contractNo || '-'),
      String(r.vehicleNo || '-'),
      String(r.clientName || '-'),
      String(r.vehicleType || '-'),
      String(r.seizerName || '-'),
      String(r.chargeType || 'Seizing Charge'),
      statusText,
      pending > 0 ? `${pending} Pending` : 'Complete',
      formatYardDisplay(r),
      String(r.hNumber || '-'),
      String(r.recoveryOfficer || '-'),
      parseAmount(r.chargeAmount).toLocaleString()
    ];
  });

  autoTable(doc, {
    startY: summaryY + 50,
    margin: { left: marginX, right: marginX, bottom: 36 },
    head: [[
      'Contract No',
      'Vehicle No',
      'Client Name',
      'Category',
      'Seizer',
      'Charge Type',
      'Order Status',
      'Audit',
      'Yard / Branch',
      'H-No',
      'Officer',
      'Fee (Rs.)'
    ]],
    body: tableRows,
    theme: 'striped',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 4.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
      overflow: 'linebreak'
    },
    headStyles: {
      fillColor: [139, 21, 27],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    columnStyles: {
      0: { cellWidth: 66, fontStyle: 'bold' },
      1: { cellWidth: 62 },
      2: { cellWidth: 90 },
      3: { cellWidth: 54 },
      4: { cellWidth: 74 },
      5: { cellWidth: 72 },
      6: { cellWidth: 60 },
      7: { cellWidth: 48 },
      8: { cellWidth: 84 },
      9: { cellWidth: 46 },
      10: { cellWidth: 66 },
      11: { cellWidth: 56, halign: 'right', fontStyle: 'bold' }
    },
    didDrawPage: () => {
      const pageNumber = doc.internal.getCurrentPageInfo().pageNumber;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Commercial Credit · WG Yard Journal External Report',
        marginX,
        pageHeight - 16
      );
      doc.text(
        `Page ${pageNumber}`,
        pageWidth - marginX,
        pageHeight - 16,
        { align: 'right' }
      );
    }
  });

  // Update footer with total page count on every page
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(255, 255, 255);
    doc.rect(pageWidth - marginX - 80, pageHeight - 26, 80, 16, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 16, { align: 'right' });
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeScope = scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  doc.save(`WG_Yard_Journal_${safeScope}_${dateStamp}.pdf`);

  return { ok: true, count: list.length };
}
