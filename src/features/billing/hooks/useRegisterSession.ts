import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import {
  cancelClose,
  closeSession,
  convertVariance,
  createCashMovement,
  getCashMovement,
  reverseCashMovement,
  getActiveSessionsSummary,
  getCurrentSession,
  getDrawerState,
  getSession,
  getZReport,
  listCashMovements,
  listSessions,
  openSession,
  reopenSession,
  setPin,
  submitBlindCount,
  verifyPin,
} from '../api/sessionsApi';
import type {
  CashMovementListQuery,
  CloseSessionInput,
  ConvertVarianceInput,
  CreateCashMovementInput,
  ReverseCashMovementInput,
  OpenSessionInput,
  ReopenSessionInput,
  SessionListQuery,
  SetPinInput,
  SubmitBlindCountInput,
  VerifyPinInput,
} from '../types';

export const useCurrentSession = (terminalId?: string, options?: { enabled: boolean }) => {
  const query = useQuery({
    queryKey: queryKeys.billing.sessions.current(terminalId),
    queryFn: () => getCurrentSession(terminalId),
    refetchInterval: 15_000,
    enabled: options === undefined || options.enabled,
  });
  return { ...query, session: query.data ?? null };
};

export const useDrawerState = () => {
  const query = useQuery({
    queryKey: queryKeys.billing.sessions.drawerState(),
    queryFn: getDrawerState,
  });
  return { ...query, drawerState: query.data ?? null };
};

export const useActiveSessionsSummary = () => {
  return useQuery({
    queryKey: queryKeys.billing.sessions.activeSummary(),
    queryFn: getActiveSessionsSummary,
    refetchOnWindowFocus: true,
  });
};

export const useSessionDetail = (key?: string) => {
  const query = useQuery({
    queryKey: queryKeys.billing.sessions.detail(key ?? ''),
    queryFn: () => getSession(key as string),
    enabled: Boolean(key),
  });
  return { ...query, session: query.data ?? null };
};

export const useSessionList = (query?: SessionListQuery) => {
  return useQuery({
    queryKey: queryKeys.billing.sessions.list(query as Record<string, unknown>),
    queryFn: () => listSessions(query),
  });
};

export const useCashMovementList = (query?: CashMovementListQuery) => {
  return useQuery({
    queryKey: queryKeys.billing.sessions.movements(query as Record<string, unknown>),
    queryFn: () => listCashMovements(query),
  });
};

export const useZReport = (key?: string) => {
  return useQuery({
    queryKey: queryKeys.billing.sessions.zReport(key ?? ''),
    queryFn: () => getZReport(key as string),
    enabled: Boolean(key),
  });
};

export const useOpenSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: OpenSessionInput) => openSession(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
};

export const useSubmitBlindCount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: SubmitBlindCountInput }) =>
      submitBlindCount(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
    },
  });
};

export const useCancelClose = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => cancelClose(key),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
    },
  });
};

export const useCloseSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: CloseSessionInput }) =>
      closeSession(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
};

export const useReopenSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: ReopenSessionInput }) =>
      reopenSession(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
    },
  });
};

export const useConvertVariance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: ConvertVarianceInput }) =>
      convertVariance(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
    },
  });
};

export const useCreateCashMovement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCashMovementInput) => createCashMovement(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
      // A supplier payment can pay supplier bills.
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
      // Movement counts rank the category and payee pickers.
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
      // A drawer payment is a cost on the Expenses page and counts towards a regular bill.
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.income.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.moneyReports.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });
    },
  });
};

/** One cash movement; waits until a key is given. */
export const useCashMovement = (key: string | null) =>
  useQuery({
    queryKey: queryKeys.billing.cash.movement(key),
    queryFn: () => getCashMovement(key as string),
    enabled: key !== null,
  });

export const useReverseCashMovement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, input }: { key: string; input: ReverseCashMovementInput }) =>
      reverseCashMovement(key, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.sessions.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing.cash.all });
      // A reversed supplier payment stops counting against the supplier's bills.
      void queryClient.invalidateQueries({ queryKey: queryKeys.receipts.all });
      // A reversed drawer payment stops counting as a cost.
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.income.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.moneyReports.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.balances.all });
    },
  });
};

export const useVerifyPin = () => {
  return useMutation({
    mutationFn: (input: VerifyPinInput) => verifyPin(input),
  });
};

export const useSetPin = () => {
  return useMutation({
    mutationFn: (input: SetPinInput) => setPin(input),
  });
};
