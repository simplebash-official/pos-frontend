import { Text } from '@mantine/core';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { formatDate, formatTime } from '@/shared/lib/date';
import type { SearchTerm } from '@/shared/lib/search';
import { foundIn } from '../../lib/historySearch';

/** A date and clock time. Only the date is searched, so only the date is marked. */
export const When = ({ at, terms }: { at: string; terms: readonly SearchTerm[] }) => (
  <>
    <SearchHighlight text={formatDate(at)} terms={terms} />, {formatTime(at)}
  </>
);

/**
 * Why a row was found when the words are in something it does not show, such as an item on a bill.
 * Nothing while not searching, and nothing when none of `texts` was found.
 */
export const FoundIn = ({
  label,
  texts,
  kind,
  terms,
}: {
  label: string;
  texts: readonly string[];
  kind: 'text' | 'sequence';
  terms: readonly SearchTerm[];
}) => {
  const found = foundIn(texts, kind, terms);
  if (found.length === 0) return null;
  return (
    <Text size="xs" c="dimmed" lineClamp={2}>
      {label}: <SearchHighlight text={found.join(' · ')} terms={terms} />
    </Text>
  );
};
