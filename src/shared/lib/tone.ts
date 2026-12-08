/** A colour that stays a colour on dark: the theme's `-light-color` turns near white there. */
export const toneText = (tone: string) =>
  `light-dark(var(--mantine-color-${tone}-7), var(--mantine-color-${tone}-4))`;
