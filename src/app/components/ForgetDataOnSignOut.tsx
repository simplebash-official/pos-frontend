import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';

/**
 * Drops everything downloaded for a person (costs, reports, customers) once they are signed out,
 * whichever way that happened, so the next person at the till never sees it.
 */
export const ForgetDataOnSignOut = () => {
  const queryClient = useQueryClient();
  const userId = useAppSelector(selectAuthUser)?.id;
  const previousUserId = useRef(userId);

  useEffect(() => {
    if (previousUserId.current !== undefined && previousUserId.current !== userId) {
      queryClient.clear();
    }
    previousUserId.current = userId;
  }, [userId, queryClient]);

  return null;
};
