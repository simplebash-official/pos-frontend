import type { ReactNode } from 'react';
import { Button, Center, Skeleton, Stack, Text } from '@mantine/core';
import type { PagedList } from '@/shared/hooks/usePagedList';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';

/** What a list says when it has nothing to show. */
export const EmptyRows = ({ icon, text }: { icon: ReactNode; text: string }) => (
  <Center py="lg">
    <Stack gap={6} align="center" c="dimmed">
      {icon}
      <Text size="sm" ta="center">
        {text}
      </Text>
    </Stack>
  </Center>
);

/** Grey rows shown while a list is on its way. */
export const LoadingRows = () => (
  <Stack gap="xs" aria-busy="true">
    {[0, 1, 2, 3].map((row) => (
      <Skeleton key={row} height={44} />
    ))}
  </Stack>
);

export const FailedRows = ({ text, onRetry }: { text: string; onRetry: () => void }) => {
  const isMobile = useIsMobile();
  return (
    <Center py="md">
      <Stack gap={8} align="center" role="alert">
        <Text size="sm" c="dimmed" ta="center">
          {text}
        </Text>
        <Button size="xs" variant="light" h={isMobile ? 44 : undefined} onClick={onRetry}>
          {t('Try again')}
        </Button>
      </Stack>
    </Center>
  );
};

export interface PagedRowsProps<Row> {
  list: PagedList<Row>;
  empty: { icon: ReactNode; text: string };
  children: (row: Row, index: number) => ReactNode;
}

/** A list that loads a page at a time: loading, empty, failed, and "Show more" when there is more. */
export const PagedRows = <Row,>({ list, empty, children }: PagedRowsProps<Row>) => {
  const isMobile = useIsMobile();
  if (list.rows === undefined) {
    return list.isError ? (
      <FailedRows text={t('Could not load this list.')} onRetry={list.retry} />
    ) : (
      <LoadingRows />
    );
  }
  if (list.rows.length === 0) return <EmptyRows {...empty} />;
  return (
    <div>
      {list.rows.map(children)}
      {list.isError ? (
        <FailedRows text={t('Could not refresh this list.')} onRetry={list.retry} />
      ) : (
        list.hasMore && (
          <Button
            fullWidth
            mt="xs"
            variant="light"
            h={isMobile ? 44 : undefined}
            loading={list.isLoadingMore}
            onClick={list.loadMore}
          >
            {t('Show more')}
          </Button>
        )
      )}
    </div>
  );
};
