import type { ReactNode } from 'react';
import { Button, Center, Group, Skeleton, Stack, Text } from '@mantine/core';
import { IconSearchOff } from '@tabler/icons-react';
import type { PagedList } from '@/shared/hooks/usePagedList';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import type { HistorySearch } from './types';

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

/** The longer list to look in when a short one, such as unpaid bills, has no match. */
export interface WiderSearch {
  label: string;
  onClick: () => void;
}

/** What a list says when nothing in it matches the search. */
export const NoMatches = ({ search, wider }: { search: HistorySearch; wider?: WiderSearch }) => {
  const isMobile = useIsMobile();
  const height = isMobile ? 44 : undefined;
  return (
    <Center py="lg">
      <Stack gap={8} align="center" role="status">
        <IconSearchOff size={22} style={{ color: 'var(--text-muted)' }} />
        <Text size="sm" c="dimmed" ta="center">
          {t('Nothing here matches your search.')}
        </Text>
        <Group gap="xs" justify="center">
          {wider !== undefined && (
            <Button size="xs" variant="light" h={height} onClick={wider.onClick}>
              {wider.label}
            </Button>
          )}
          <Button size="xs" variant="default" h={height} onClick={search.clear}>
            {t('Clear search')}
          </Button>
        </Group>
      </Stack>
    </Center>
  );
};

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
  search: HistorySearch;
  wider?: WiderSearch;
  children: (row: Row, index: number) => ReactNode;
}

/**
 * A list that loads a page at a time: loading, empty, no match, failed, and "Show more" when there
 * is more.
 */
export const PagedRows = <Row,>({ list, empty, search, wider, children }: PagedRowsProps<Row>) => {
  const isMobile = useIsMobile();
  if (list.rows === undefined) {
    return list.isError ? (
      <FailedRows text={t('Could not load this list.')} onRetry={list.retry} />
    ) : (
      <LoadingRows />
    );
  }
  if (list.rows.length === 0) {
    return search.terms.length > 0 ? (
      <NoMatches search={search} wider={wider} />
    ) : (
      <EmptyRows {...empty} />
    );
  }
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
