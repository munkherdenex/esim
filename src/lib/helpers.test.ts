import { describe, expect, it } from 'vitest';
import { formatMongolianPhone, maskPhone, normalizeMongolianPhone } from './phone';
import { appleInstallLink, parseLpa } from './lpa';
import { formatBytes, formatDataGb, formatPriceMnt } from './catalog';

describe('normalizeMongolianPhone', () => {
  it.each([
    ['99112233', '99112233'],
    ['9911 2233', '99112233'],
    ['9911-2233', '99112233'],
    ['+976 9911 2233', '99112233'],
    ['976-88112233', '88112233'],
    ['(8011) 2233', '80112233'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeMongolianPhone(input)).toBe(expected);
  });

  it.each(['', '1234567', '123456789', '11223344', '+1 415 555 0100', '9911abcd', '99112233; drop'])(
    'rejects %s',
    (input) => {
      expect(normalizeMongolianPhone(input)).toBeUndefined();
    },
  );

  it('formats and masks', () => {
    expect(formatMongolianPhone('99112233')).toBe('9911 2233');
    expect(maskPhone('99112233')).toBe('9911 **33');
  });
});

describe('parseLpa', () => {
  it('splits the SM-DP+ address and matching id', () => {
    expect(parseLpa('LPA:1$rsp-eu.redteamobile.com$451F9802E6854E3E85FB985235EDB4E5')).toEqual({
      smdpAddress: 'rsp-eu.redteamobile.com',
      matchingId: '451F9802E6854E3E85FB985235EDB4E5',
    });
    expect(parseLpa('not an lpa')).toBeUndefined();
  });

  it('builds the Apple one-tap install link with the code URL-encoded', () => {
    expect(appleInstallLink('LPA:1$a.b$C')).toBe(
      'https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=LPA%3A1%24a.b%24C',
    );
  });
});

describe('formatting', () => {
  it('formats MNT like ₮35,000', () => {
    expect(formatPriceMnt(35000)).toBe('₮35,000');
    expect(formatPriceMnt(1500000)).toBe('₮1,500,000');
  });

  it('formats data amounts', () => {
    expect(formatDataGb(3)).toBe('3 GB');
    expect(formatDataGb(0.5)).toBe('512 MB');
    expect(formatBytes(1.5 * 1024 ** 3)).toBe('1.50 GB');
    expect(formatBytes(300 * 1024 ** 2)).toBe('300 MB');
  });
});
