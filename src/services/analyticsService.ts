import { apiClient } from './apiClient';

export interface CategoryDemand {
  category: string;
  orders: number;
  revenue: number;
}

export interface CohortRetention {
  month: string;
  retentionPct: number;
}

export interface ReportsSummary {
  categoryDemand: CategoryDemand[];
  cohortRetention: CohortRetention[];
}

export const analyticsService = {
  async getReportsSummary(): Promise<ReportsSummary> {
    const res = await apiClient.get<ReportsSummary>('/api/v1/reports/summary');
    if (res.success && res.data) {
      return res.data;
    }
    throw new Error('Failed to fetch analytics summary report from API');
  },
};
