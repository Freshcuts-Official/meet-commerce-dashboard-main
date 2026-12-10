import { apiClient } from './apiClient';

export type FooterTileTargetType = 'category' | 'tab' | 'product' | 'url';

export interface FooterTileSettings {
  enabled: boolean;
  label: string;
  imageUrl: string | null;
  backgroundColor: string;
  targetType: FooterTileTargetType;
  targetId: string | null;
  updatedAt: string | null;
}

export type SaveFooterTilePayload = Partial<Omit<FooterTileSettings, 'updatedAt' | 'imageUrl' | 'targetId'>> & {
  imageUrl?: string;
  targetId?: string;
};

/** Admin endpoints for the mobile bottom-nav centre tile (public read is /api/v1/footer-tile). */
export const footerTileService = {
  async get(): Promise<FooterTileSettings> {
    const res = await apiClient.get<FooterTileSettings>('/api/v1/admin/footer-tile');
    if (res.success && res.data) return res.data;
    throw new Error(res.message || 'Failed to fetch footer tile');
  },

  async save(payload: SaveFooterTilePayload): Promise<FooterTileSettings> {
    const res = await apiClient.put<FooterTileSettings>('/api/v1/admin/footer-tile', payload);
    if (res.success && res.data) return res.data;
    throw new Error(res.message || 'Failed to save footer tile');
  },
};
