import { Link } from 'react-router-dom';
import { Anchor } from '@mantine/core';
import { usePanelLinkState } from '@/shared/panelTrail';
import { customerLink } from '../lib/customerLink';

export interface CustomerLinkProps {
  /** Absent for a walk-in, whose name is plain text. */
  customerKey: string | undefined;
  name: string;
}

/** A customer's name that opens everything on record about them. */
export const CustomerLink = ({ customerKey, name }: CustomerLinkProps) => {
  const from = usePanelLinkState();
  return customerKey === undefined ? (
    name
  ) : (
    <Anchor
      component={Link}
      to={customerLink(customerKey)}
      state={from}
      className="customer-link"
      inherit
      // A row around the name opens something else.
      onClick={(event) => event.stopPropagation()}
    >
      {name}
    </Anchor>
  );
};
