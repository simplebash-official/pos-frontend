// Where the floating calculator is, and what is saved so it survives a refresh.
import type { CalculatorState } from './types';

const STORAGE_KEY = 'simplebash_calculator_window';

/** The window's top left corner, in screen pixels. */
export interface Place {
  x: number;
  y: number;
}

export interface SavedCalculator {
  /** Whose calculator it is: the next person at the till never sees it. */
  userId: string;
  open: boolean;
  /** Whether the calculator opens as a floating window. */
  floating: boolean;
  place: Place;
  sum: Omit<CalculatorState, 'history' | 'errorVersion'>;
}

export interface Size {
  width: number;
  height: number;
}

/** The nearest place where the whole window is on the screen; its title bar wins over its foot. */
export const keepOnScreen = (place: Place, size: Size, screen: Size): Place => ({
  x: Math.max(0, Math.min(place.x, screen.width - size.width)),
  y: Math.max(0, Math.min(place.y, screen.height - size.height)),
});

export const readSaved = (userId: string): SavedCalculator | null => {
  try {
    const saved: SavedCalculator | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return saved?.userId === userId ? saved : null;
  } catch {
    return null;
  }
};

export const writeSaved = (saved: SavedCalculator): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Storage can be full or blocked; the window still works, it is only not there after a refresh.
  }
};

export const forgetSaved = (): void => localStorage.removeItem(STORAGE_KEY);
