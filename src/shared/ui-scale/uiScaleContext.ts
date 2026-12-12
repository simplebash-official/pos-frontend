import { createContext, useContext } from 'react';

export const UiScaleContext = createContext<number | null>(null);

/**
 * The interface scale now in force (1 = designed size). Use it only for JavaScript that measures
 * the screen: a measured width is divided by it (`toDesignPx`) before it is compared with a
 * threshold. Sizes themselves never read it: rem, Mantine tokens and CSS follow the scale on
 * their own.
 */
export const useUiScale = (): number => {
  const scale = useContext(UiScaleContext);
  if (scale === null) {
    throw new Error('useUiScale must be used within a UiScaleProvider');
  }
  return scale;
};
