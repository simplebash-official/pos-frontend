import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();
const phoneProblems = async (code: string) => {
  const [result] = await eslint.lintText(code, { filePath: 'src/features/customers/Example.tsx' });
  return result.messages.filter((message) => message.message.includes('formatPhone')).length;
};

describe('the raw phone lint rule', () => {
  it.each([
    'export const A = ({ c }: { c: { primaryPhone: string } }) => <b>{c.primaryPhone}</b>;',
    'export const A = ({ phone }: { phone: string }) => <b>{phone}</b>;',
    'export const A = ({ c }: { c: { phone?: string } }) => <b>{c.phone && c.phone}</b>;',
    "export const a = (p: { phone?: string }) => ({ value: 'a', description: p.phone });",
  ])(
    'refuses %s',
    async (code) => {
      expect(await phoneProblems(code)).toBe(1);
    },
    30_000
  );

  it.each([
    'export const A = ({ c }: { c: { phone: string } }) => <b>{formatPhone(c.phone)}</b>;',
    'export const A = ({ phone }: { phone: string }) => <PhoneDisplay primaryPhone={phone} />;',
    'export const A = ({ phone }: { phone: string }) => <TextInput value={phone} />;',
  ])(
    'allows %s',
    async (code) => {
      expect(await phoneProblems(code)).toBe(0);
    },
    30_000
  );
});
