import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { useIsMobile } from '@/shared/hooks/useResponsive';

export interface HistorySwitchProps<V extends string> {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: { value: V; label: string }[];
}

/** The choice of list inside one tab of the customer drawer. */
export const HistorySwitch = <V extends string>({
  label,
  value,
  onChange,
  options,
}: HistorySwitchProps<V>) => {
  const isMobile = useIsMobile();
  return (
    <SegmentedToggle
      fullWidth
      size={isMobile ? 'md' : 'sm'}
      aria-label={label}
      value={value}
      onChange={(next) => onChange(next as V)}
      data={options}
    />
  );
};
