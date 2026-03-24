const PATTERNS: Array<{ name: string; re: RegExp; replacement: string }> = [
  {
    name: 'email',
    re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: '[EMAIL]',
  },
  {
    name: 'phone_kr',
    re: /01[0-9]-?\d{3,4}-?\d{4}/g,
    replacement: '[PHONE]',
  },
  {
    name: 'rrn',
    re: /\d{6}-?[1-4]\d{6}/g,
    replacement: '[RRN]',
  },
  {
    name: 'jwt',
    re: /eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g,
    replacement: '[JWT]',
  },
  {
    name: 'ip_address',
    re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    replacement: '[IP]',
  },
  {
    name: 'credit_card',
    re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[CARD]',
  },
];

export function maskPII(text: string): string {
  let masked = text;
  for (const pattern of PATTERNS) {
    masked = masked.replace(pattern.re, pattern.replacement);
  }
  return masked;
}
