// Display formats shared by web and Flutter (docs/design/foundations/copy-and-formats.md › Display formats).
// Stub: dates, durations, money and phones arrive with the screens that show them; every rule gets a case in
// fixtures.json, which the Flutter suite runs too (docs/delivery/testing/parity.md).

/**
 * `FWM-1042`: the company prefix and the number. A case number is never shown without its prefix, which is 2–4
 * capital letters (`organisations.case_prefix`, docs/contracts/data/identity.md).
 */
export function formatCaseNumber(prefix: string, number: number): string {
  if (!/^[A-Z]{2,4}$/.test(prefix)) {
    throw new RangeError('A case number needs its company prefix (2–4 capital letters).');
  }
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new RangeError('A case number is a positive whole number.');
  }
  return `${prefix}-${String(number)}`;
}
