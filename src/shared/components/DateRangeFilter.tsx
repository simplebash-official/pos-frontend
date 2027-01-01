import { useState } from 'react';
import { rem } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { IconCalendar } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { t } from '@/shared/i18n/t';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import type { DayRange } from '@/shared/lib/date';

export interface DayRangePreset {
  label: string;
  value: DayRange;
}

export interface DateRangeFilterProps {
  /** What the days are about ("Created", "Promised date"); always shown, so two filters stay apart. */
  label: string;
  /** `null` when any day will do. */
  value: DayRange | null;
  onChange: (value: DayRange | null) => void;
  /** The usual choices, listed beside the calendar. */
  presets: readonly DayRangePreset[];
}

type PickerValue = [string | null, string | null];

/** "28 Dec", "1 Dec – 31 Dec"; the year is added when it is not this year. */
const shortRange = ({ from, to }: DayRange): string => {
  const thisYear = [from, to].every((day) => dayjs(day).isSame(dayjs(), 'year'));
  const short = (day: string) => dayjs(day).format(thisYear ? 'D MMM' : 'D MMM YYYY');
  return from === to ? short(from) : `${short(from)} – ${short(to)}`;
};

/** Narrows a list to a run of days: one tap for the usual choices, or a first and a last day. */
export const DateRangeFilter = ({ label, value, onChange, presets }: DateRangeFilterProps) => {
  const isMobile = useIsMobile();
  const height = rem(isMobile ? 44 : 36);
  /** The first day while the last one is still to be picked. */
  const [firstDay, setFirstDay] = useState<string | null>(null);

  const pick = ([from, to]: PickerValue) => {
    if (from !== null && to === null) {
      setFirstDay(from);
      return;
    }
    setFirstDay(null);
    if (from !== null && to !== null) onChange({ from, to });
    // Closed before the last day was picked: the picker empties itself, the filter stays as it was.
    else if (firstDay === null) onChange(null);
  };

  const describe = (range: DayRange): string => {
    const preset = presets.find(
      ({ value: { from, to } }) => from === range.from && to === range.to
    );
    return `${label}: ${preset === undefined ? shortRange(range) : preset.label}`;
  };

  const shown: PickerValue =
    firstDay !== null ? [firstDay, null] : value === null ? [null, null] : [value.from, value.to];

  return (
    <DatePickerInput
      type="range"
      allowSingleDateInRange
      clearable
      clearButtonProps={{ 'aria-label': `${t('Clear')}: ${label}` }}
      placeholder={label}
      leftSection={<IconCalendar size={16} />}
      dropdownType={isMobile ? 'modal' : 'popover'}
      popoverProps={{ withinPortal: true }}
      modalProps={{ title: label, withCloseButton: true, centered: true }}
      presets={presets.map((preset) => ({
        label: preset.label,
        value: [preset.value.from, preset.value.to] satisfies PickerValue,
      }))}
      value={shown}
      onChange={pick}
      valueFormatter={() => {
        if (firstDay !== null) return `${label}: ${shortRange({ from: firstDay, to: firstDay })} –`;
        return value === null ? '' : describe(value);
      }}
      style={isMobile ? { flex: '1 1 100%' } : { width: rem(290), flexShrink: 0 }}
      styles={{
        input: {
          height,
          minHeight: height,
          fontSize: isMobile ? rem(16) : undefined,
          background: 'var(--bg-app)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },
        // A phone is too narrow for the usual choices beside the calendar, so they go above it.
        ...(isMobile && {
          datePickerRoot: { flexDirection: 'column', alignItems: 'center' },
          presetsList: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            borderInlineEnd: 0,
            paddingInlineEnd: 0,
            marginInlineEnd: 0,
          },
          presetButton: { minHeight: rem(44) },
          day: { width: rem(42), height: rem(42) },
        }),
      }}
    />
  );
};
