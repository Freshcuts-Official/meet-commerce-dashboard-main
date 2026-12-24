import React, { createContext, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthContext';
import { useShopScope } from './ShopScopeContext';
import { orderService } from '../services/orderService';
import { queryKeys } from '../services/queryKeys';
import { isOpenTicket, supportService, type RecallIncident } from '../services/supportService';

/** `undefined` means "not known" (loading, or the request failed): show nothing, never 0. */
interface ScopeContextType {
  waitingOrders?: number;
  openTickets?: number;
  activeRecalls?: RecallIncident[];
  recallsFailed: boolean;
  refreshGlobalCounts: () => void;
}

const ScopeContext = createContext<ScopeContextType | undefined>(undefined);

export const ScopeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { myShopId } = useAuth();
  const { activeShopId } = useShopScope();
  const queryClient = useQueryClient();
  // HQ-wide counts: a store login may not read them and has no use for them.
  const live = { enabled: !myShopId, refetchInterval: 60_000 };

  const orders = useQuery({
    ...live,
    queryKey: queryKeys.adminOrders.waiting(activeShopId ?? 'all'),
    queryFn: orderService.getWaitingCount,
  });
  const tickets = useQuery({ ...live, queryKey: queryKeys.supportTickets.all, queryFn: supportService.getTickets });
  const recalls = useQuery({ ...live, queryKey: queryKeys.recalls.all, queryFn: supportService.getRecalls });

  const refreshGlobalCounts = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.adminOrders.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.supportTickets.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.recalls.all });
  };

  return (
    <ScopeContext.Provider
      value={{
        // A failed refresh keeps the last answer in `data`; it is no longer known to be true.
        waitingOrders: orders.isError ? undefined : orders.data,
        openTickets: tickets.isError ? undefined : tickets.data?.filter(isOpenTicket).length,
        activeRecalls: recalls.isError ? undefined : recalls.data?.filter((r) => r.status === 'Active'),
        recallsFailed: recalls.isError,
        refreshGlobalCounts,
      }}
    >
      {children}
    </ScopeContext.Provider>
  );
};

export const useScope = () => {
  const context = useContext(ScopeContext);
  if (!context) {
    throw new Error('useScope must be used within a ScopeProvider');
  }
  return context;
};
