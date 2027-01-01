import { Text } from '@mantine/core';

/**
 * The red star after a heading that is not a field's own label, such as the question above a row
 * of choices. A field with a `label` uses Mantine's `required` instead.
 */
export const RequiredMark = () => (
  <Text span inherit c="error" aria-hidden>
    {' *'}
  </Text>
);
