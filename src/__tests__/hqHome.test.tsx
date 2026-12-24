import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TopHeaderBar } from '../components/layout/TopHeaderBar';
import { SidebarNav } from '../components/layout/SidebarNav';
import { ScopeProvider } from '../context/ScopeContext';
import { HQCommandCenter } from '../pages/HQCommandCenter';
import { hqReportCSV } from '../utils/exportReport';
import { installFetch, jsonResponse, NETWORK_ERROR } from './session/testUtils';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ role: 'HQ Admin', setRole: vi.fn(), myShopId: null, userName: 'Asha', userEmail: '', userPhone: '' }) }));
vi.mock('../context/ShopScopeContext', () => ({ useShopScope: () => ({ shops: [], isLoading: false, activeShopId: null, activeShop: null, setActiveShop: vi.fn() }) }));
vi.mock('../components/domain/LiveOrdersIndicator', () => ({ LiveOrdersIndicator: () => null }));

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const metric = (value: number, previous: number | null = null) => ({ value, previous, change_pct: previous ? (value / previous - 1) * 100 : null });
const counts = { placed: 3, preparing: 0, packed: 1, out_for_delivery: 0, delivered: 7, cancelled: 2, refunded: 0, return_requested: 0, total: 13 };
const overview = {
  range: { key: '7d', label: 'Last 7 days', days: 7, from: '2026-12-17T18:30:00Z', to: '2026-12-24T18:30:00Z', bucket: 'day' },
  kpis: { net_revenue: metric(6120, 5100), orders: metric(11), refunds: metric(0) },
  series: [],
  order_health: { current: counts },
  section_errors: {},
};
const order = { id: 'o1', order_number: 'HWH-0007', customer_name: 'Ravi', shop_name: 'Howrah', total_payable: '540', status: 'DELIVERED', payment_status: 'PAID' };
const recall = (id: string, status: string, title: string) => ({ id, status, title, reason: 'Late cold van', lot_number: '', affected_units: '4' });

type Reply = unknown | typeof NETWORK_ERROR;
let replies: { overview: Reply; orders: Reply; tickets: Reply; recalls: Reply };

beforeEach(() => {
  replies = {
    overview,
    orders: { orders: [order], pagination: { total: 4 } },
    tickets: ['OPEN', 'IN_PROGRESS', 'REOPENED', 'CLOSED'].map((status, i) => ({ id: `t${i}`, status })),
    recalls: [recall('r1', 'ACTIVE', 'Prawns, batch 12'), recall('r2', 'COMPLETED', 'Old mutton')],
  };
  installFetch(({ path }) => {
    const key = path.endsWith('/overview') ? 'overview' : path.endsWith('/orders') ? 'orders' : path.endsWith('/tickets') ? 'tickets' : 'recalls';
    const data = replies[key];
    return data === NETWORK_ERROR ? NETWORK_ERROR : jsonResponse(200, { success: true, data });
  });
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <ScopeProvider><SidebarNav /><TopHeaderBar /><main><HQCommandCenter /></main></ScopeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
const main = () => within(screen.getByRole('main'));
const menuBadge = (label: string) => screen.getByText(label).closest('a')!.textContent!.replace(label, '');

describe('HQ home', () => {
  it('shows the figures the server sent', async () => {
    show();
    await main().findByText('₹6,120');
    expect(main().getByText('+20%')).toBeTruthy();
    expect(main().getByText('₹556')).toBeTruthy();
    expect(main().getByText('New').nextSibling?.textContent).toBe('3');
    expect(await main().findByText('HWH-0007')).toBeTruthy();
  });

  it('shows no number at all while loading or after a failed request, and can retry', async () => {
    Object.assign(replies, { overview: NETWORK_ERROR, orders: NETWORK_ERROR, tickets: NETWORK_ERROR, recalls: NETWORK_ERROR });
    show();
    expect(main().queryByText(/₹|%/)).toBeNull();
    await waitFor(() => expect(main().getAllByText(/could not be loaded/)).toHaveLength(4));
    expect(screen.getByRole('main').textContent!.replace('last 7 days', '')).not.toMatch(/\d/);
    expect(menuBadge('Orders & Evidence') + menuBadge('Support Desk Inbox') + menuBadge('Quality & Recalls')).toBe('');
    expect(main().getByRole('button', { name: /Export/ })).toHaveProperty('disabled', true);

    replies.overview = overview;
    fireEvent.click(main().getAllByRole('button', { name: 'Try again' })[0]);
    expect(await main().findByText('₹6,120')).toBeTruthy();
  });

  it('does not turn a part the server could not work out into zeros', async () => {
    replies.overview = { ...overview, kpis: null, order_health: null, section_errors: { financials: 'x', series: 'x', order_health: 'x' } };
    show();
    await waitFor(() => expect(main().getAllByText(/could not be loaded/)).toHaveLength(3));
    expect(main().queryByText(/₹0/)).toBeNull();
  });
});

describe('header and menu', () => {
  it('counts what the server reports', async () => {
    show();
    // 4 orders in each of the two waiting statuses.
    await waitFor(() => expect(menuBadge('Orders & Evidence')).toBe('8'));
    await waitFor(() => expect(menuBadge('Support Desk Inbox')).toBe('3'));
    await waitFor(() => expect(menuBadge('Quality & Recalls')).toBe('1'));
  });

  it('lists only active recalls under the bell', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Active recalls' }));
    expect(await screen.findByText('Prawns, batch 12')).toBeTruthy();
    expect(screen.queryByText('Old mutton')).toBeNull();
    expect(screen.queryByText(/6\.8|8842|Mumbai/)).toBeNull();
  });

  it('says when recalls could not be loaded, rather than that there are none', async () => {
    replies.recalls = NETWORK_ERROR;
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Active recalls' }));
    const header = within(screen.getByRole('banner'));
    expect(await header.findByText(/could not be loaded/)).toBeTruthy();
    expect(header.queryByText('No active recalls.')).toBeNull();
  });
});

it('exports the same figures, with quotes kept intact', () => {
  const csv = hqReportCSV({
    store: 'All stores', period: 'Last 7 days',
    figures: [{ label: 'Net sales', value: '₹6,120' }], stages: [{ label: 'New', value: 3 }],
    orders: [{ orderNumber: 'A1', customerName: 'Ravi "R" Sen', warehouseLocation: 'Howrah', totalAmount: 540, status: 'Delivered', paymentStatus: 'Paid' } as never],
  });
  expect(csv).toContain('"Net sales","₹6,120"');
  expect(csv).toContain('"A1","Ravi ""R"" Sen","Howrah","540","Delivered","Paid"');
});
