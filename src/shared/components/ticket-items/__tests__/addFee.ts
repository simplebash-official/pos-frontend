import { act } from 'react';
import { vi } from 'vitest';

export const itemSearchBox = () =>
  document.querySelector<HTMLInputElement>('input[placeholder="Scan or search items"]');

const typeInto = (box: HTMLInputElement, value: string) =>
  act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });

/** Types a name into a job's search box and adds it as a service fee, as a person would. */
export const addFee = async (name: string): Promise<void> => {
  const box = itemSearchBox();
  if (box === null) throw new Error('The job has no search box.');
  await typeInto(box, name);
  // The list under the box opens with a short animation.
  const add = await vi.waitFor(() => {
    const found = [...document.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Add as Service fee'
    );
    if (found === undefined) throw new Error('"Add as Service fee" is not offered.');
    return found;
  });
  await act(async () => add.click());
};

/** The same on a print job, with the price for one typed too, so the job can be saved. */
export const addPricedPrintFee = async (name: string, rupees: string): Promise<void> => {
  await addFee(name);
  const price = document.querySelector<HTMLInputElement>(
    `input[aria-label="Price for one: ${name}"]`
  );
  if (price === null) throw new Error(`"${name}" has no price box.`);
  await typeInto(price, rupees);
};
