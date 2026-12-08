import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function formatINR(amount, showDecimals = false) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function downloadCsv(filename, rows) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (val) => {
    const s = String(val ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function generateInvoicePdf(invoice, shop) {
  const doc = new jsPDF();
  const shopName = shop?.name || 'MotoDesk Pro Bike Service & Spares';

  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(shopName, 14, 18);

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (shop?.address) doc.text(shop.address, 14, 24);
  const contactLine = [
    shop?.phone ? `Ph: ${shop.phone}` : '',
    shop?.gstin ? `GSTIN: ${shop.gstin}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) doc.text(contactLine, 14, 29);

  doc.setFontSize(14);
  doc.setTextColor(249, 115, 22);
  doc.text('TAX INVOICE', 196, 18, { align: 'right' });

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Invoice #: ${invoice.invoiceNumber}`, 196, 25, { align: 'right' });
  doc.text(`Date: ${formatDate(invoice.invoiceDate)}`, 196, 30, { align: 'right' });
  doc.text(`Status: ${invoice.paymentStatus}`, 196, 35, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.line(14, 39, 196, 39);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Billed To:', 14, 46);
  doc.setFontSize(11);
  doc.text(invoice.customer?.name || 'Walk-in Customer', 14, 52);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (invoice.customer?.phone) doc.text(`Phone: ${invoice.customer.phone}`, 14, 57);
  if (invoice.customer?.address) doc.text(invoice.customer.address, 14, 62);

  const tableRows = (invoice.items || []).map((item, idx) => [
    idx + 1,
    `${item.productName} (${item.sku})`,
    item.quantity,
    `Rs. ${Number(item.unitPrice).toFixed(2)}`,
    `${Number(item.gstRate)}%`,
    `Rs. ${Number(item.gstAmount).toFixed(2)}`,
    `Rs. ${Number(item.totalPrice).toFixed(2)}`,
  ]);

  autoTable(doc, {
    startY: 68,
    head: [['#', 'Item / Part Description', 'Qty', 'Rate', 'GST%', 'GST Amt', 'Total']],
    body: tableRows,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 3 },
  });

  const finalY = (doc.lastAutoTable?.finalY || 110) + 10;
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Subtotal: Rs. ${Number(invoice.subtotal).toFixed(2)}`, 196, finalY, { align: 'right' });
  doc.text(`GST Total: Rs. ${Number(invoice.gstAmount).toFixed(2)}`, 196, finalY + 6, {
    align: 'right',
  });
  doc.text(`Discount: Rs. ${Number(invoice.discountAmount).toFixed(2)}`, 196, finalY + 12, {
    align: 'right',
  });

  doc.setFontSize(12);
  doc.setTextColor(249, 115, 22);
  doc.text(`Grand Total: Rs. ${Number(invoice.totalAmount).toFixed(2)}`, 196, finalY + 20, {
    align: 'right',
  });

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Paid: Rs. ${Number(invoice.paidAmount).toFixed(2)}   |   Balance Due: Rs. ${Number(
      invoice.pendingAmount
    ).toFixed(2)}`,
    196,
    finalY + 27,
    { align: 'right' }
  );

  doc.setFontSize(8.5);
  doc.text('Thank you for your business! Ride Safe.', 14, finalY + 34);

  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export function generateReportPdf(title, columns, rows) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 14, 16);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on ${new Date().toLocaleString('en-IN')} — MotoDesk Pro`, 14, 22);

  autoTable(doc, {
    startY: 28,
    head: [columns],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2.5 },
  });

  doc.save(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
}
