export interface ParsedLpa {
  smdpAddress: string;
  matchingId: string;
}

/** Splits "LPA:1$<SM-DP+ address>$<matching id>" for manual entry screens. */
export function parseLpa(activationCode: string): ParsedLpa | undefined {
  const match = /^LPA:1\$([^$]+)\$([^$]*)/.exec(activationCode.trim());
  if (!match) return undefined;
  return { smdpAddress: match[1], matchingId: match[2] };
}

/** Apple's universal link that opens eSIM installation directly (iOS 17.4+). */
export function appleInstallLink(activationCode: string): string {
  return `https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${encodeURIComponent(activationCode)}`;
}
