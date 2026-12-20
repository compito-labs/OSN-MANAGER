export type FieldErrors = Record<string, string>;

/** `code` and every value in `fields` are i18n keys. */
export class AppError extends Error {
  code: string;
  fields: FieldErrors;
  constructor(code: string, fields: FieldErrors = {}) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.fields = fields;
  }
}
