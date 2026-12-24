import type { Order } from '../types';

const row = (...cells: (string | number)[]) =>
  `${cells.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')}\n`;

export interface HQReport {
  store: string;
  period: string;
  figures: { label: string; value: string }[];
  stages: { label: string; value: number }[];
  orders: Order[];
}

export const hqReportCSV = ({ store, period, figures, stages, orders }: HQReport, now = new Date()) =>
  row('FreshCuts report') +
  row('Created', now.toLocaleString('en-IN')) +
  row('Store', store) +
  row('Period', period) +
  '\n' +
  figures.map(({ label, value }) => row(label, value)).join('') +
  '\n' +
  row('Orders by stage') +
  stages.map(({ label, value }) => row(label, value)).join('') +
  '\n' +
  row(`Latest ${orders.length} orders`) +
  row('Order', 'Customer', 'Store', 'Amount (INR)', 'Status', 'Payment') +
  orders
    .map((o) => row(o.orderNumber, o.customerName, o.warehouseLocation, o.totalAmount, o.status, o.paymentStatus))
    .join('');

export function downloadHQReport(report: HQReport) {
  // The leading mark makes Excel read ₹ and Indian names correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff', hqReportCSV(report)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `freshcuts-report-${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
