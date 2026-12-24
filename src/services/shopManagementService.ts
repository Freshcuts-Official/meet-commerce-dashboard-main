import { apiClient } from './apiClient';

export interface Shop {
  id: string;
  name: string;
  slug: string;
  branch_code: string;
  description: string | null;
  logo_url: string | null;
  banner_url: string | null;
  phone: string | null;
  email: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  pincode: string;
  lat: string | number;
  lng: string | number;
  serviceable_pincodes: string[];
  delivery_radius_km: string | number;
  pincode_only: boolean;
  is_active: boolean;
  is_verified: boolean;
  operating_hours: Record<string, { open: string; close: string; closed?: boolean }>;
  commission_rate: string | number;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_name: string | null;
  bank_holder_name: string | null;
  gst_number: string | null;
  pan_number: string | null;
  /** Live figures; present on the list, not on a single shop. */
  total_orders: number;
  total_revenue: string | number;
  open_orders?: number;
  staff_count?: number;
  product_count?: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

// Body shape accepted by POST /api/v1/shops (see backend shops.schema.js
// createShopSchema) — only the fields the dashboard actually collects.
export interface ShopCreateInput {
  name: string;
  description?: string;
  logo_url?: string;
  banner_url?: string;
  phone?: string;
  email?: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  serviceable_pincodes?: string[];
  delivery_radius_km?: number;
  pincode_only?: boolean;
  operating_hours?: Record<string, { open: string; close: string; closed?: boolean }>;
  commission_rate?: number;
  bank_account_number?: string;
  bank_ifsc?: string;
  bank_name?: string;
  bank_holder_name?: string;
  gst_number?: string;
  pan_number?: string;
  is_active?: boolean;
}

export type ShopUpdateInput = Partial<ShopCreateInput> & { is_verified?: boolean };

// Two shapes accepted by POST /api/v1/shops/:shopId/staff (see backend
// shop-staff.schema.js) — attach an existing user, or provision a new one.
export type ShopStaffCreateInput =
  | { user_id: string; role: ShopStaff['role']; permissions?: string[]; is_active?: boolean }
  | {
      email: string;
      name: string;
      phone?: string;
      role: ShopStaff['role'];
      permissions?: string[];
      is_active?: boolean;
      generate_temp_password?: boolean;
      password?: string;
    };

export interface ShopStaffUpdateInput {
  role?: ShopStaff['role'];
  permissions?: string[];
  is_active?: boolean;
}

export interface ShopStaff {
  id: string;
  user_id: string;
  shop_id: string;
  role: 'SHOP_ADMIN' | 'SHOP_MANAGER' | 'SHOP_STAFF' | 'SHOP_VIEWER';
  is_active: boolean;
  user_name: string | null;
  user_email: string | null;
  user_phone: string | null;
  created_at: string;
}

export type StaffCreated = ShopStaff & { temp_password?: string; existing_account?: boolean };

export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'PAID' | 'HELD';

/** One settled day. Weekly and monthly rows repeat the same money: never mix them. */
export interface DailyPayout {
  id: string;
  period_start: string;
  gross_revenue: string | number;
  total_orders: number;
  platform_commission: string | number;
  delivery_costs: string | number;
  refund_amount: string | number;
  payout_amount: string | number;
  payout_status: PayoutStatus;
  paid_at: string | null;
}

export interface LedgerEntry {
  id: string;
  type: string;
  amount: string | number;
  direction: 'CREDIT' | 'DEBIT' | null;
  description: string | null;
  order_number: string | null;
  created_at: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
}

export interface ShopBlockers {
  open_orders: number;
  scheduled_orders: number;
  bulk_orders: number;
  supply_orders: number;
  pending_refunds: number;
}

export interface ShopSummary extends ShopBlockers {
  all_orders: number;
  staff_total: number;
  staff_active: number;
  riders: number;
  customers: number;
  products: number;
  available_products: number;
  low_stock: number;
  out_of_stock: number;
  units: number;
  stock_value: number;
  uncosted_products: number;
  pending_payout: number;
  held_payout: number;
  paid_payout: number;
  last_settled_day: string | null;
  recent_orders: {
    id: string;
    order_number: string;
    status: string;
    payment_method: string | null;
    payment_status: string | null;
    total_payable: number;
    created_at: string;
    customer_name: string | null;
  }[];
  blockers: ShopBlockers;
  can_delete: boolean;
}

// GET /api/v1/shops returns { shops: [...], total, page, limit } — NOT a
// flat array. The dashboard previously assumed a flat array and silently
// rendered nothing (confirmed while building the fee-settings shop
// selector in mini-phase 2).
export const shopManagementService = {
  async getShops(): Promise<Shop[]> {
    const shops: Shop[] = [];
    for (let page = 1; ; page++) {
      const res = await apiClient.get<{ shops: Shop[]; total: number }>('/api/v1/shops', { page, limit: 100 });
      if (!res.success || !Array.isArray(res.data?.shops)) throw new Error('Failed to fetch shops');
      shops.push(...res.data.shops);
      if (res.data.shops.length === 0 || shops.length >= res.data.total) return shops;
    }
  },

  async getSummary(id: string): Promise<ShopSummary> {
    const res = await apiClient.get<ShopSummary>(`/api/v1/shops/${id}/summary`);
    return res.data;
  },

  async getShop(id: string): Promise<Shop> {
    const res = await apiClient.get<{ shop: Shop } | Shop>(`/api/v1/shops/${id}`);
    if (res.success && res.data) {
      return 'shop' in (res.data as any) ? (res.data as any).shop : (res.data as Shop);
    }
    throw new Error('Failed to fetch shop');
  },

  async createShop(input: ShopCreateInput): Promise<Shop> {
    const res = await apiClient.post<{ shop: Shop } | Shop>('/api/v1/shops', input);
    if (res.success && res.data) {
      return 'shop' in (res.data as any) ? (res.data as any).shop : (res.data as Shop);
    }
    throw new Error(res.message || 'Failed to create shop');
  },

  async updateShop(id: string, input: ShopUpdateInput): Promise<Shop> {
    const res = await apiClient.patch<{ shop: Shop } | Shop>(`/api/v1/shops/${id}`, input);
    if (res.success && res.data) {
      return 'shop' in (res.data as any) ? (res.data as any).shop : (res.data as Shop);
    }
    throw new Error(res.message || 'Failed to update shop');
  },

  async deleteShop(id: string): Promise<void> {
    const res = await apiClient.delete(`/api/v1/shops/${id}`);
    if (!res.success) throw new Error(res.message || 'Failed to delete shop');
  },

  async getStaff(shopId: string): Promise<ShopStaff[]> {
    const res = await apiClient.get<{ staff: ShopStaff[] }>(`/api/v1/shops/${shopId}/staff`, { limit: 100 });
    if (res.success && res.data) return res.data.staff;
    throw new Error('Failed to fetch shop staff');
  },

  async createStaff(shopId: string, input: ShopStaffCreateInput): Promise<StaffCreated> {
    const res = await apiClient.post<{ staff: StaffCreated } | StaffCreated>(
      `/api/v1/shops/${shopId}/staff`,
      input
    );
    if (res.success && res.data) {
      return 'staff' in (res.data as any) ? (res.data as any).staff : (res.data as any);
    }
    throw new Error(res.message || 'Failed to add staff member');
  },

  async updateStaff(shopId: string, staffId: string, input: ShopStaffUpdateInput): Promise<ShopStaff> {
    const res = await apiClient.patch<{ staff: ShopStaff } | ShopStaff>(`/api/v1/shops/${shopId}/staff/${staffId}`, input);
    if (res.success && res.data) {
      return 'staff' in (res.data as any) ? (res.data as any).staff : (res.data as ShopStaff);
    }
    throw new Error(res.message || 'Failed to update staff member');
  },

  async deleteStaff(shopId: string, staffId: string): Promise<void> {
    const res = await apiClient.delete(`/api/v1/shops/${shopId}/staff/${staffId}`);
    if (!res.success) throw new Error(res.message || 'Failed to remove staff member');
  },

  async resetStaffPassword(shopId: string, staffId: string): Promise<{ temp_password: string }> {
    const res = await apiClient.post<{ temp_password: string }>(`/api/v1/shops/${shopId}/staff/${staffId}/reset-password`);
    if (res.success && res.data) return res.data;
    throw new Error(res.message || 'Failed to reset password');
  },

  async getDailyPayouts(shopId: string, page = 1, limit = 10): Promise<Paged<DailyPayout>> {
    const res = await apiClient.get<Paged<DailyPayout>>(
      '/api/v1/shop-financials', { period_type: 'DAILY', page, limit }, { 'X-Shop-Id': shopId });
    return res.data;
  },

  async markPayoutPaid(shopId: string, payoutId: string): Promise<void> {
    await apiClient.post(`/api/v1/admin/finance/shops/${shopId}/payouts/${payoutId}/mark-paid`);
  },

  async holdPayout(payoutId: string): Promise<void> {
    await apiClient.post(`/api/v1/shop-financials/${payoutId}/payout-hold`);
  },

  async releasePayout(payoutId: string): Promise<void> {
    await apiClient.post(`/api/v1/shop-financials/${payoutId}/payout-release`);
  },

  async getLedger(shopId: string, page: number, direction?: 'CREDIT' | 'DEBIT'): Promise<Paged<LedgerEntry>> {
    const res = await apiClient.get<LedgerEntry[]>(
      '/api/v1/shop-finance/transactions', { page, limit: 20, direction }, { 'X-Shop-Id': shopId });
    // This endpoint puts `total` beside `data`, not inside it.
    return { items: res.data, total: (res as { total?: number }).total ?? res.data.length };
  },

  downloadLedger(shopId: string): Promise<Blob> {
    return apiClient.getBlob('/api/v1/shop-finance/export', undefined, { 'X-Shop-Id': shopId });
  },
};
