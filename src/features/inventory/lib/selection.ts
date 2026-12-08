/** The select-all box in a product table's header. */
export interface SelectAllBox {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  ariaLabel: string;
}

/** Toggles a set of product ids in a selection: all on when any is off, otherwise all off. */
export const toggleAll = (selected: readonly string[], ids: readonly string[]): string[] => {
  const chosen = new Set(selected);
  const rows = new Set(ids);
  if (ids.every((id) => chosen.has(id))) return selected.filter((id) => !rows.has(id));
  return Array.from(new Set([...selected, ...ids]));
};

/** Adds or removes one product from a selection. */
export const toggleOne = (selected: readonly string[], id: string): string[] =>
  selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id];

/** The header box's state for a set of rows. */
export const selectAllState = (
  selectedIds: ReadonlySet<string>,
  ids: readonly string[]
): Pick<SelectAllBox, 'checked' | 'indeterminate'> => {
  const all = ids.length > 0 && ids.every((id) => selectedIds.has(id));
  return { checked: all, indeterminate: !all && ids.some((id) => selectedIds.has(id)) };
};
