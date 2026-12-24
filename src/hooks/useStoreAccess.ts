import { useAuth } from '../context/AuthContext';

/** What a store login may do, mirroring the server's defaults (backend
 * utils/permissions.js). The server decides; this only hides dead buttons. */
export type StoreAction =
  | 'orders.update' | 'orders.assignRider' | 'orders.cancel' | 'orders.refund' | 'orders.export' | 'orders.money'
  | 'products.edit' | 'products.addRemove';

const RUNS_STORE: StoreAction[] = [
  'orders.update', 'orders.assignRider', 'orders.cancel', 'orders.refund', 'orders.export', 'orders.money',
  'products.edit', 'products.addRemove',
];
const STORE_ACTIONS: Record<string, StoreAction[]> = {
  SHOP_ADMIN: RUNS_STORE,
  SHOP_MANAGER: RUNS_STORE,
  SHOP_STAFF: ['orders.update', 'products.edit'],
  SHOP_VIEWER: ['orders.money'],
};

export const storeRoleCan = (role: string | null, action: StoreAction) => (STORE_ACTIONS[role ?? ''] ?? []).includes(action);

export function useStoreAccess() {
  const { myShopId, myShopRole } = useAuth();
  const isStore = !!myShopId;
  return { isStore, can: (action: StoreAction) => !isStore || storeRoleCan(myShopRole, action) };
}
