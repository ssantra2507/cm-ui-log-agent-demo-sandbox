const EMAIL_WITH_TLD = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (value: string | null | undefined): boolean => EMAIL_WITH_TLD.test(value ?? '');
