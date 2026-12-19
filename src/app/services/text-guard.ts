const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const INVISIBLE = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

export const cleanText = (s: string): string =>
  s
    .normalize('NFC')
    .replace(CONTROL, '')
    .replace(INVISIBLE, '')
    .replace(/\r\n?/g, '\n')
    .trim();

export const hasMarkup = (s: string): boolean => /[<>]/.test(s);

export const cleanSearch = (s: string): string =>
  cleanText(s).replace(/[<>]/g, '').replace(/\s+/g, ' ').slice(0, 60);