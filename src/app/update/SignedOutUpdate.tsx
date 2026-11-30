import type { ReactNode } from 'react';
import { Box } from '@mantine/core';
import { HeaderUpdateIndicator } from '@/app/layout/HeaderUpdateIndicator';
import { UpdateSpotlight } from './UpdateSpotlight';

/**
 * The update button for the screens before sign-in (login, first-run setup). An app too old to
 * sync cannot download its shop, so updating must not need an account.
 */
export const SignedOutUpdate = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <Box pos="fixed" top={16} right={16} style={{ zIndex: 150 }}>
      <HeaderUpdateIndicator />
    </Box>
    <UpdateSpotlight />
  </>
);
