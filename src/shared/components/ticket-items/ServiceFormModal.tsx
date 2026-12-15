import { useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  NumberInput,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { profileProblem } from '@/features/warranties';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { getErrorMessage } from '@/shared/lib/error';
import { fromCents, toCents } from '@/shared/lib/money';
import { costBoxValue, typedCostCents } from './costToShop';
import type { CatalogService, ServiceCatalogActions, ServiceCatalogCopy } from './serviceCatalog';
import { cleanWarranty, NO_COVER } from './warranty';
import { WorkWarrantyFields } from './WorkWarrantyFields';

const sectionLabel = (text: string) => (
  <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
    {text}
  </Text>
);

export interface ServiceFormModalProps {
  /** The service to edit, or `null` to add one. */
  service: CatalogService | null;
  copy: ServiceCatalogCopy;
  actions: ServiceCatalogActions;
  onClose: () => void;
  /** Reopens the form on the newest saved copy, after a save was refused as stale. */
  onLoadLatest: (key: string) => void;
}

/** Adds or changes one of the shop's ready-made services. */
export const ServiceFormModal = (props: ServiceFormModalProps) => {
  const { service, copy, onClose } = props;
  const isMobile = useIsMobile();

  return (
    <Modal
      opened
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {service === null ? copy.addTitle : `${t('Edit:')} ${service.name}`}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      {/* A newer copy starts the fields again. */}
      <ServiceForm key={service?.version} {...props} />
    </Modal>
  );
};

const ServiceForm = ({ service, copy, actions, onClose, onLoadLatest }: ServiceFormModalProps) => {
  const isMobile = useIsMobile();
  const [name, setName] = useState(service === null ? '' : service.name);
  const [price, setPrice] = useState<number | string>(
    service === null ? '' : fromCents(service.priceCents)
  );
  const [cost, setCost] = useState<number | string>(
    service === null ? '' : costBoxValue(service.costCents)
  );
  const [warranty, setWarranty] = useState(service === null ? NO_COVER : service.warranty);
  const [active, setActive] = useState(service === null ? true : service.active);
  const [tried, setTried] = useState(false);

  const nameProblem = name.trim() === '' ? t('Give the service a name.') : null;
  const warrantyProblem = profileProblem(warranty);
  const stale = actions.failure?.code === 'VERSION_CONFLICT';

  /** A refusal is about what was typed before, so typing again takes it away. */
  const typed =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      if (actions.failure !== null && !stale) actions.reset();
      set(value);
    };

  const save = async () => {
    setTried(true);
    if (nameProblem !== null || warrantyProblem !== null) return;
    const input = {
      name: name.trim(),
      // An empty box is a service with no usual charge: it is typed on the job.
      priceCents: price === '' ? 0 : toCents(Number(price)),
      costCents: typedCostCents(cost),
      warranty: cleanWarranty(warranty),
      active,
    };
    try {
      if (service === null) {
        await actions.create(input);
      } else {
        await actions.update(service.key, service.version, input);
      }
      onClose();
    } catch {
      // The notification and the inline message below say what went wrong.
    }
  };

  const size = isMobile ? 'md' : 'sm';

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Stack gap="md">
        <TextInput
          label={t('What is the service called?')}
          placeholder={copy.namePlaceholder}
          value={name}
          onChange={(event) => typed(setName)(event.currentTarget.value)}
          error={tried ? nameProblem : null}
          maxLength={80}
          size={size}
          data-autofocus={isMobile ? undefined : true}
        />
        <NumberInput
          label={copy.priceFieldLabel}
          description={t('Filled in when the service is added to a job; you can change it there.')}
          placeholder="0"
          prefix="Rs. "
          min={0}
          allowNegative={false}
          thousandSeparator=","
          value={price}
          onChange={typed(setPrice)}
          size={size}
        />
        <NumberInput
          label={copy.costFieldLabel}
          description={t('Optional. Filled in on the job; you can change it there.')}
          placeholder={t('Optional')}
          prefix="Rs. "
          min={0}
          allowNegative={false}
          thousandSeparator=","
          value={cost}
          onChange={typed(setCost)}
          size={size}
        />
        <Stack gap="xs">
          {sectionLabel(t('Usual warranty'))}
          <WorkWarrantyFields value={warranty} onChange={typed(setWarranty)} />
          {tried && warrantyProblem !== null && (
            <Text size="xs" c="error">
              {warrantyProblem}
            </Text>
          )}
        </Stack>
        <Switch
          label={copy.offerLabel}
          description={t('Turn off to hide a service you no longer do. Old jobs keep it.')}
          checked={active}
          onChange={(event) => typed(setActive)(event.currentTarget.checked)}
        />
        {stale ? (
          <Alert color="warn" icon={<IconAlertTriangle size={16} />} role="alert">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{t('This service was changed by someone else.')}</Text>
              <Text size="sm">{t('Loading the latest replaces what you typed.')}</Text>
              <Button
                variant="default"
                h={isMobile ? 44 : undefined}
                onClick={() => service !== null && onLoadLatest(service.key)}
              >
                {t('Load the latest')}
              </Button>
            </Stack>
          </Alert>
        ) : (
          actions.failure !== null && (
            <Text size="sm" c="error" role="alert">
              {getErrorMessage(actions.failure)}
            </Text>
          )
        )}
        <Group justify="flex-end" mt="md" gap="sm">
          <Button variant="default" onClick={onClose} disabled={actions.saving}>
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            color="brand"
            loading={actions.saving}
            disabled={stale}
            data-log-id={copy.logId}
          >
            {service === null ? t('Add the service') : t('Save Changes')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
