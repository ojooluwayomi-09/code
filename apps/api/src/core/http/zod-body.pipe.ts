import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { ErrorCode } from '@r2t/contracts';
import { AppError } from './app-error';

/** Validates a request body against a contract schema: `@Body(new ZodBody(schema))`. */
export class ZodBody<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): z.output<S> {
    const result = this.schema.safeParse(value ?? {});
    if (result.success) return result.data;
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      422,
      'Some fields need attention',
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
}

/** The same validation for query strings: `@Query(new ZodQuery(route.query))`. */
export const ZodQuery = ZodBody;
