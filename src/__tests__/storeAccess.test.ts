import { describe, expect, it } from 'vitest';
import { storeRoleCan } from '@/hooks/useStoreAccess';
import { isRouteAllowed } from '@/utils/permissions';

describe('store logins', () => {
  it('only the people who run the store see money actions', () => {
    const roles = ['SHOP_ADMIN', 'SHOP_MANAGER', 'SHOP_STAFF', 'SHOP_VIEWER', null];
    expect(roles.map((r) => storeRoleCan(r, 'orders.refund'))).toEqual([true, true, false, false, false]);
    expect(roles.map((r) => storeRoleCan(r, 'orders.update'))).toEqual([true, true, true, false, false]);
    expect(roles.map((r) => storeRoleCan(r, 'products.addRemove'))).toEqual([true, true, false, false, false]);
  });

  it('open their own pages, never the master catalogue or the store list', () => {
    for (const role of ['Shop Manager', 'Shop Staff'] as const) {
      expect(isRouteAllowed('/orders', role)).toBe(true);
      expect(isRouteAllowed('/store-products', role)).toBe(true);
      for (const path of ['/catalogue', '/shops', '/finance', '/products/bulk-import']) expect(isRouteAllowed(path, role)).toBe(false);
    }
  });
});
