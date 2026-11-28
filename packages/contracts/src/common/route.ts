import type { z } from 'zod';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * One API endpoint, described once and used by BOTH sides:
 *  - apps/api controllers take `path` and validate with `body`
 *  - packages/api-client builds a typed function from it
 * If a schema changes here, TypeScript flags every caller in web and api.
 */
export type RouteDef<
  M extends HttpMethod = HttpMethod,
  P extends string = string,
  B extends z.ZodType | undefined = z.ZodType | undefined,
  R extends z.ZodType = z.ZodType,
> = {
  method: M;
  path: P;
  /** Always an object or array schema — never a bare nullable (see PROJECT_STRUCTURE.md §11). */
  response: R;
  /** 'public' = no session needed; 'session' = signed-in user. Role checks live in the API. */
  auth: 'public' | 'session';
  /** URL query parameters (GET filters). Fill them with `withQuery`; the API validates with the same schema. */
  query?: z.ZodType;
} & (B extends z.ZodType ? { body: B } : { body?: undefined });

export const defineRoute = <
  M extends HttpMethod,
  P extends string,
  R extends z.ZodType,
  B extends z.ZodType | undefined = undefined,
  Q extends z.ZodType | undefined = undefined,
>(route: RouteDef<M, P, B, R> & { query?: Q }) => route as RouteDef<M, P, B, R> & { query: Q };

/** All paths are served under this prefix. */
export const API_PREFIX = '/api/v1';

/**
 * Fill path parameters, e.g. withParams(teacherRoutes.publicProfile, { slug: 'amara-o-x7k2' }).
 * Throws if a parameter is missing so a bad URL never reaches the network.
 */
export function withParams<R extends { path: string }>(route: R, params: Record<string, string>): R {
  const path = route.path.replace(/:([A-Za-z]+)/g, (_, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing path parameter "${key}" for ${route.path}`);
    return encodeURIComponent(value);
  });
  return { ...route, path };
}

/**
 * Add query parameters, e.g. withQuery(jobRoutes.publicList, { subjectCode: 'MATHEMATICS' }).
 * Empty values are dropped so optional filters can be passed straight from a form.
 */
export function withQuery<R extends { path: string; query?: z.ZodType }>(
  route: R,
  params: R['query'] extends z.ZodType ? Partial<Record<keyof z.input<R['query']>, string | number | undefined | null>> : never,
): R {
  const s = Object.entries(params as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return s ? { ...route, path: `${route.path}?${s}` } : route;
}
