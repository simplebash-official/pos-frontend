import { Textarea, TextInput } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import { ITEM_DESCRIPTION_MAX, NOTE_MAX } from '../lib/itemDescription';

interface TextFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** The thing the money went on, in the person's own words. Optional where a supplier explains it. */
export const ItemDescriptionField = ({
  value,
  onChange,
  required,
}: TextFieldProps & { required: boolean }) => (
  <TextInput
    label={
      required ? t('What exactly was it spent on?') : t('What exactly was it spent on? (optional)')
    }
    placeholder={t('e.g. 2 black toners for the counter printer')}
    value={value}
    onChange={(e) => onChange(e.currentTarget.value)}
    required={required}
    maxLength={ITEM_DESCRIPTION_MAX}
  />
);

/** A free note on its own row; it grows with what is typed, then scrolls. */
export const ExpenseNoteField = ({ value, onChange }: TextFieldProps) => (
  <Textarea
    label={t('Note (optional)')}
    value={value}
    onChange={(e) => onChange(e.currentTarget.value)}
    autosize
    minRows={2}
    maxRows={6}
    maxLength={NOTE_MAX}
  />
);
