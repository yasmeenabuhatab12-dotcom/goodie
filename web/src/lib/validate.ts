import i18n from '../i18n';
import { ApiError } from '../api/client';

export const isJoPhone = (s: string) => {
  let d = s.replace(/[\s\-()]/g, '').replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  d = d.replace(/^\+/, '').replace(/^00/, '').replace(/^962/, '').replace(/^0/, '');
  return /^7[789]\d{7}$/.test(d);
};

/** Server field errors → translated messages (server text in English UI, generic text in Arabic UI). */
export const serverFieldErrors = (e: unknown): Record<string, string> =>
  e instanceof ApiError
    ? Object.fromEntries(e.fields.map((x) => [x.field, i18n.language === 'en' ? x.message : i18n.t('errors.fieldInvalid')]))
    : {};
