import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, RefreshCw } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Table, Column } from '../components/common/Table';
import { PageHeader } from '../components/layout/PageHeader';
import { average, Change, Loading, LoadProblem, SalesChart } from '../components/stores/SalesFigures';
import { useShopScope } from '../context/ShopScopeContext';
import { NEW_ORDER_EVENT } from '../hooks/useLiveOrderAlerts';
import { useOverview } from '../hooks/useOverview';
import { inr } from '../lib/stores';
import { orderService } from '../services/orderService';
import { queryKeys } from '../services/queryKeys';
import type { Order } from '../types';
import type { Metric, OrderHealthCounts } from '../types/overview.types';
import { downloadHQReport } from '../utils/exportReport';

const STAGES: { key: keyof OrderHealthCounts; label: string; color: string }[] = [
  { key: 'placed', label: 'New', color: '#92600A' },
  { key: 'preparing', label: 'Preparing', color: '#7C3AED' },
  { key: 'packed', label: 'Packed', color: '#0E7490' },
  { key: 'out_for_delivery', label: 'Out for delivery', color: '#2563EB' },
  { key: 'delivered', label: 'Delivered', color: '#0B7A3B' },
  { key: 'cancelled', label: 'Cancelled', color: '#667085' },
  { key: 'refunded', label: 'Refunded', color: '#CBCED6' },
];

const orderColumns: Column<Order>[] = [
  { header: 'Order', accessorKey: 'orderNumber', isMono: true },
  { header: 'Customer', accessorKey: 'customerName' },
  { header: 'Store', accessorKey: 'warehouseLocation' },
  {
    header: 'Amount',
    cell: (row) => <span className="font-mono-num font-bold text-ink">₹{row.totalAmount.toFixed(2)}</span>,
  },
  {
    header: 'Status',
    cell: (row) => <Badge variant={row.status === 'Delivered' ? 'success' : 'info'}>{row.status}</Badge>,
  },
  {
    header: 'Payment',
    cell: (row) => <Badge variant={row.paymentStatus === 'Paid' ? 'success' : 'warning'}>{row.paymentStatus}</Badge>,
  },
];

/** What HQ sees first. Every number is the server's; a part it could not work out says so. */
export const HQCommandCenter: React.FC = () => {
  const { activeShopId, activeShop } = useShopScope();
  const sales = useOverview({ range: '7d' });
  const latest = useQuery({
    queryKey: queryKeys.adminOrders.list(activeShopId ?? 'all', { latest: true }),
    queryFn: orderService.getOrders,
    refetchInterval: 60_000,
  });

  const { refetch } = sales;
  useEffect(() => {
    const onNewOrder = () => void refetch();
    window.addEventListener(NEW_ORDER_EVENT, onNewOrder);
    return () => window.removeEventListener(NEW_ORDER_EVENT, onNewOrder);
  }, [refetch]);

  // After a store switch the previous store's figures linger as placeholder data.
  const overview = sales.isError || sales.isPlaceholderData ? undefined : sales.data;
  // The server answers 200 with a part missing when only that part failed.
  const failed = (part: string) => sales.isError || !!overview?.section_errors?.[part];
  const retry = () => void refetch();

  const kpis = overview?.kpis;
  const figures: { label: string; metric?: Metric; money?: boolean }[] = [
    { label: 'Net sales', metric: kpis?.net_revenue, money: true },
    { label: 'Orders', metric: kpis?.orders },
    { label: 'Average order', metric: average(kpis), money: true },
    { label: 'Refunds', metric: kpis?.refunds, money: true },
  ];
  const show = ({ metric, money }: (typeof figures)[number]) =>
    metric?.value == null ? '–' : money ? inr(metric.value) : metric.value.toLocaleString('en-IN');

  const counts = overview?.order_health?.current;
  const stages = counts && STAGES.map((stage) => ({ ...stage, value: counts[stage.key] }));

  const store = activeShopId ? activeShop?.name ?? 'Selected store' : 'All stores';
  const orders = latest.isError ? undefined : latest.data;
  const refreshing = sales.isFetching || latest.isFetching;

  return (
    <div>
      <PageHeader
        title="HQ Operations Command Center"
        subtitle={`${store}, last 7 days`}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />}
              onClick={() => {
                retry();
                void latest.refetch();
              }}
              disabled={refreshing}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() =>
                stages && orders && downloadHQReport({
                  store,
                  period: 'Last 7 days',
                  figures: figures.map((figure) => ({ label: figure.label, value: show(figure) })),
                  stages,
                  orders,
                })
              }
              disabled={!kpis || !stages || !orders}
            >
              Export Report
            </Button>
          </div>
        }
      />

      {failed('financials') || (overview && !kpis) ? (
        <Card title="Sales figures" className="mb-6"><LoadProblem onRetry={retry} /></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {figures.map((figure) => (
            <Card key={figure.label}>
              <p className="text-sm text-muted-foreground">{figure.label}</p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-ink">{kpis ? show(figure) : '…'}</p>
              <p className="mt-1 text-sm">
                {kpis && !failed('financials_prev') && <Change metric={figure.metric} lowerIsBetter={figure.label === 'Refunds'} />}
              </p>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Card title={failed('series') ? 'Net sales' : undefined} className="lg:col-span-2">
          {failed('series') ? <LoadProblem onRetry={retry} /> : !overview ? <Loading /> : <SalesChart sales={sales} />}
        </Card>

        <Card title="Orders by stage">
          {failed('order_health') || (overview && !stages) ? <LoadProblem onRetry={retry} /> : !stages ? <Loading /> : (
            <>
              {stages.some((stage) => stage.value > 0) ? (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={stages.filter((stage) => stage.value > 0)} innerRadius={55} outerRadius={75} paddingAngle={2} dataKey="value" nameKey="label" isAnimationActive={false}>
                        {stages.filter((stage) => stage.value > 0).map((stage) => <Cell key={stage.key} fill={stage.color} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="pb-4 text-sm text-muted-foreground">No orders in the last 7 days.</p>
              )}
              <dl className="grid grid-cols-2 gap-2 border-t border-border pt-3">
                {stages.map((stage) => (
                  <div key={stage.key} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: stage.color }} />
                    <dt className="text-muted-foreground">{stage.label}</dt>
                    <dd className="font-bold tabular-nums text-ink">{stage.value.toLocaleString('en-IN')}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Card>
      </div>

      <Card title="Latest orders">
        {latest.isError ? (
          <LoadProblem onRetry={() => void latest.refetch()} />
        ) : (
          <Table columns={orderColumns} data={orders ?? []} keyExtractor={(r) => r.id} isLoading={!orders} emptyText="No orders yet" />
        )}
      </Card>
    </div>
  );
};
