import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

/** Validates req.body against a Zod schema and replaces it with the cleaned result. */
export const validate =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    req.body = schema.parse(req.body); // a ZodError is handled by errorHandler as a 400
    next();
  };
