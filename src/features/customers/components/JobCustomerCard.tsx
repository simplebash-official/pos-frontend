import { Link } from 'react-router-dom';
import { Badge, Skeleton, Text, UnstyledButton, VisuallyHidden, rem } from '@mantine/core';
import { useClipboard } from '@mantine/hooks';
import {
  IconAlertTriangle,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconUser,
} from '@tabler/icons-react';
import { DrawerBoxError, DrawerCard } from '@/shared/components/drawer';
import { t } from '@/shared/i18n/t';
import { usePanelLinkState } from '@/shared/panelTrail';
import { formatPhone, plainPhone } from '@/shared/lib/phone';
import { useCustomer } from '../hooks/useCustomerLedger';
import { customerLink } from '../lib/customerLink';

/** How long a row shows the tick before it offers to copy again. */
const COPIED_MS = 2000;

const COPY_LOOKS = {
  ready: { icon: <IconCopy size={18} />, label: 'Copy' },
  copied: { icon: <IconCheck size={18} />, label: 'Copied' },
  failed: { icon: <IconAlertTriangle size={18} />, label: 'Could not copy' },
};

/** One phone number; clicking anywhere on the row copies it. */
const PhoneCopyRow = ({
  phone,
  primary,
  tagged,
}: {
  phone: string;
  primary: boolean;
  /** Whether the row says "Primary"; it only helps when there is another number. */
  tagged: boolean;
}) => {
  const clipboard = useClipboard({ timeout: COPIED_MS });
  const state = clipboard.error !== null ? 'failed' : clipboard.copied ? 'copied' : 'ready';
  const look = COPY_LOOKS[state];
  return (
    <UnstyledButton
      className={`drawer-box-row drawer-box-button job-customer-phone${primary ? ' drawer-box-tint' : ''}`}
      data-state={state}
      onClick={() => clipboard.copy(plainPhone(phone))}
    >
      <span className="job-customer-phone-number">
        <span className="job-customer-phone-digits">{formatPhone(phone)}</span>
        {tagged && (
          <Badge size="xs" variant="light" color="ok">
            {t('Primary')}
          </Badge>
        )}
      </span>
      <span className="job-customer-copy" aria-live="polite">
        {look.icon}
        {/* The symbol says it; only a failure is put in words on screen. */}
        {state === 'failed' ? t(look.label) : <VisuallyHidden>{t(look.label)}</VisuallyHidden>}
      </span>
    </UnstyledButton>
  );
};

/** The customer's numbers as they are now; the job itself only keeps the one it was made with. */
const CustomerPhones = ({ customerKey }: { customerKey: string }) => {
  const query = useCustomer(customerKey);
  if (query.data !== undefined) {
    const { primaryPhone, secondaryPhone } = query.data;
    return (
      <>
        <PhoneCopyRow
          key={`primary-${primaryPhone}`}
          phone={primaryPhone}
          primary
          tagged={secondaryPhone !== undefined}
        />
        {secondaryPhone !== undefined && (
          <PhoneCopyRow
            key={`secondary-${secondaryPhone}`}
            phone={secondaryPhone}
            primary={false}
            tagged={false}
          />
        )}
      </>
    );
  }
  if (query.isError) {
    return (
      <DrawerBoxError
        message={t('Could not load this customer')}
        error={query.error}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return (
    <div className="drawer-box-row" aria-busy="true">
      <Skeleton h={rem(20)} />
    </div>
  );
};

export interface JobCustomerCardProps {
  customerKey: string;
  /** As written on the job, so it matches the job list and the slip. */
  customerName: string;
}

/** Who a repair or print job is for: their name, which opens their record, and numbers to copy. */
export const JobCustomerCard = ({ customerKey, customerName }: JobCustomerCardProps) => {
  const from = usePanelLinkState();
  return (
    <DrawerCard label={t('Customer')} icon={<IconUser size={14} />}>
      <div className="drawer-box">
        <UnstyledButton
          component={Link}
          to={customerLink(customerKey)}
          state={from}
          className="drawer-box-row drawer-box-button job-customer-name"
        >
          <Text span fw={700}>
            {customerName}
          </Text>
          <IconChevronRight size={16} className="job-customer-chevron" />
        </UnstyledButton>
        <CustomerPhones key={customerKey} customerKey={customerKey} />
      </div>
    </DrawerCard>
  );
};
