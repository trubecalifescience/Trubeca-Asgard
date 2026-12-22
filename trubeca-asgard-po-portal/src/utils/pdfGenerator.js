import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getCompanyMeta } from '../config/brand';
import { formatDate, getEffectivePOValue, getPaymentStatus } from './format';

function formatRsPDF(val) {
  if (val === null || val === undefined || val === '' || Number.isNaN(Number(val))) return '-';
  return 'Rs. ' + new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(val));
}

function loadImageAsDataURL(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve({ dataUrl: canvas.toDataURL('image/png'), width: img.naturalWidth, height: img.naturalHeight });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadPOPdf(po, supplier) {
  const brand = getCompanyMeta(po.company || 'trubeca');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Top accent bar
  doc.setFillColor(...brand.accentRgb);
  doc.rect(0, 0, pageWidth, 4, 'F');

  // Letterhead with logo
  const logo = await loadImageAsDataURL(brand.logoPath);
  let headerTextX = margin;
  if (logo && logo.dataUrl) {
    const logoH = 14;
    const logoW = Math.min(44, (logo.width / logo.height) * logoH);
    doc.addImage(logo.dataUrl, 'PNG', margin, 10, logoW, logoH);
    headerTextX = margin + logoW + 5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...brand.headerRgb);
  doc.text(brand.name, headerTextX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(brand.tagline, headerTextX, 21);
  doc.text(`${brand.address}  |  ${brand.phone}  |  ${brand.email}`, headerTextX, 25.5);

  // Right title badge
  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(186, 230, 253);
  doc.roundedRect(pageWidth - margin - 52, 10, 52, 16, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...brand.headerRgb);
  doc.text('PURCHASE ORDER', pageWidth - margin - 26, 16.5, { align: 'center' });
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(po.poNumber || '', pageWidth - margin - 26, 22.5, { align: 'center' });

  // Divider line
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, 31, pageWidth - margin, 31);

  // Supplier & PO Info Boxes
  const boxY = 35;
  const colW = (pageWidth - margin * 2 - 6) / 2;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, boxY, colW, 30, 2, 2, 'FD');
  doc.roundedRect(margin + colW + 6, boxY, colW, 30, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(13, 148, 136);
  doc.text('SUPPLIER / MANUFACTURER', margin + 3, boxY + 5.5);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(supplier?.name || po.supplierName || 'N/A', margin + 3, boxY + 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  let sy = boxY + 15.5;
  if (supplier?.contactPerson) {
    doc.text(`Contact: ${supplier.contactPerson}`, margin + 3, sy);
    sy += 4;
  }
  if (supplier?.phone || supplier?.email) {
    doc.text([supplier.phone, supplier.email].filter(Boolean).join('  |  '), margin + 3, sy);
    sy += 4;
  }
  if (supplier?.address) {
    const addrLines = doc.splitTextToSize(supplier.address, colW - 6);
    doc.text(addrLines.slice(0, 2), margin + 3, sy);
  }

  // Right PO Metadata
  const rx = margin + colW + 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(13, 148, 136);
  doc.text('ORDER DETAILS', rx, boxY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const metaRows = [
    ['PO Date:', formatDate(po.poDate)],
    ['Expected Delivery:', formatDate(po.expectedDeliveryDate)],
    ['Status:', po.status || 'Ordered'],
    ['Invoice No.:', po.invoiceNumber ? `${po.invoiceNumber} (${formatDate(po.invoiceDate)})` : '-'],
  ];
  metaRows.forEach(([label, val], i) => {
    const y = boxY + 11 + i * 4.6;
    doc.setFont('helvetica', 'bold');
    doc.text(label, rx, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(val), rx + 32, y);
  });

  // Items Table
  const isReceived = po.status === 'Received' || po.status === 'Partially Received';
  const head = isReceived
    ? [['#', 'Medicine & Composition', 'Pack', 'Ord / Rec Qty', 'Rate (Rs)', 'MRP (Rs)', 'Batch / Exp', 'Amount (Rs)']]
    : [['#', 'Medicine & Composition', 'Pack', 'Qty (Packs)', 'Rate (Rs)', 'MRP (Rs)', 'Line Total (Rs)']];

  const body = (po.items || []).map((item, idx) => {
    const desc = `${item.name}\n${item.composition || ''}`;
    const pack = [item.packSize, item.packingStyle].filter(Boolean).join(' • ');
    if (isReceived) {
      const rQty = item.receivedQuantity ?? item.quantity;
      const rRate = item.actualRate ?? item.rate;
      const rMrp = item.actualMrp ?? item.mrp;
      const lineAmt = (Number(rQty) || 0) * (Number(rRate) || 0);
      const batchExp = [item.batchNumber || '-', item.expiryDate ? formatDate(item.expiryDate) : '-'].join('\n');
      return [
        idx + 1,
        desc,
        pack,
        `${item.quantity} / ${rQty}`,
        formatRsPDF(rRate),
        formatRsPDF(rMrp),
        batchExp,
        formatRsPDF(lineAmt),
      ];
    }
    return [
      idx + 1,
      desc,
      pack,
      item.quantity,
      formatRsPDF(item.rate),
      formatRsPDF(item.mrp),
      formatRsPDF(item.lineTotal),
    ];
  });

  autoTable(doc, {
    startY: boxY + 35,
    head,
    body,
    theme: 'grid',
    headStyles: { fillColor: brand.headerRgb, textColor: 255, fontSize: 8, fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.8, textColor: [30, 41, 59], cellPadding: 2.5 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: isReceived
      ? {
          0: { cellWidth: 8, halign: 'center' },
          1: { cellWidth: 56 },
          3: { halign: 'center' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          7: { halign: 'right', fontStyle: 'bold' },
        }
      : {
          0: { cellWidth: 9, halign: 'center' },
          1: { cellWidth: 74 },
          3: { halign: 'center' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right', fontStyle: 'bold' },
        },
    margin: { left: margin, right: margin },
  });

  const finalY = (doc.lastAutoTable?.finalY || 120) + 6;
  const effectiveTotal = getEffectivePOValue(po);
  const amountPaid = Number(po.amountPaid) || 0;
  const balanceDue = Math.max(0, effectiveTotal - amountPaid);

  const summaryX = pageWidth - margin - 76;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  const summaryH = isReceived ? 36 : 24;
  doc.roundedRect(summaryX, finalY, 76, summaryH, 2, 2, 'FD');

  let ty = finalY + 6;
  const drawTotalRow = (label, value, bold = false, color = [30, 41, 59]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 9.5 : 8.5);
    doc.setTextColor(...color);
    doc.text(label, summaryX + 4, ty);
    doc.text(value, summaryX + 72, ty, { align: 'right' });
    ty += 5.5;
  };

  drawTotalRow('Items Subtotal:', formatRsPDF(po.subtotal));
  drawTotalRow('Freight / Transport:', formatRsPDF(po.freight || 0));
  drawTotalRow('Total Bill Value:', formatRsPDF(effectiveTotal), true, brand.headerRgb);
  if (isReceived) {
    drawTotalRow(`Amount Paid (${getPaymentStatus(effectiveTotal, amountPaid)}):`, formatRsPDF(amountPaid));
    drawTotalRow('Balance Due:', formatRsPDF(balanceDue), true, balanceDue > 0 ? [185, 28, 28] : [5, 150, 105]);
  }

  if (po.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Notes / Special Instructions:', margin, finalY + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const noteLines = doc.splitTextToSize(po.notes, summaryX - margin - 8);
    doc.text(noteLines, margin, finalY + 10);
  }

  const pageHeight = doc.internal.pageSize.getHeight();
  const sigY = Math.min(pageHeight - 28, Math.max(finalY + summaryH + 18, 235));
  doc.setDrawColor(148, 163, 184);
  doc.line(pageWidth - margin - 52, sigY, pageWidth - margin, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`For ${brand.name}`, pageWidth - margin - 26, sigY + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Signatory', pageWidth - margin - 26, sigY + 9, { align: 'center' });

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(brand.footerText, pageWidth / 2, pageHeight - 8, { align: 'center' });

  doc.save(`${brand.name.replace(/[^a-zA-Z0-9]/g, '')}_${po.poNumber || 'PO'}.pdf`);
}
