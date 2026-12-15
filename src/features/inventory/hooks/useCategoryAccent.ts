import { useCategoryLookup } from './useCategories';
import type { Product } from '../types';
import { CATEGORY_NOT_LOADED } from '@/styles/colors';

/** The item's category colour name, for tinting a card to match its icon tile. */
export const useCategoryAccent = (product: Product): string => {
  const { getCategory } = useCategoryLookup();
  const category = getCategory(product.categoryKey);
  return category ? category.color : CATEGORY_NOT_LOADED;
};
