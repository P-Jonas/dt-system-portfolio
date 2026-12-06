const PH_TIME_ZONE = 'Asia/Manila';

export const parseAppDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;

  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return new Date(`${text}T00:00:00`);
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const formatAppDate = (value, options = {}) => {
  const date = parseAppDate(value);
  if (!date) return '';

  return date.toLocaleDateString('en-PH', {
    timeZone: PH_TIME_ZONE,
    ...options,
  });
};
