import type { z } from 'zod';
import { API_PREFIX, CSRF_HEADER, ErrorCode, identityRoutes, type ProblemDetails, type RouteDef } from '@r2t/contracts';

/** Thrown for every non-2xx response. Switch on `code`, never on the message. */
export class ApiError extends Error {
  constructor(public readonly problem: ProblemDetails) {
    super(problem.title);
  }
  get code(): string {
    return this.problem.code;
  }
  get status(): number {
    return this.problem.status;
  }
  fieldError(path: string): string | undefined {
    return this.problem.errors?.find((e) => e.path === path)?.message;
  }
}

type BodyArg<R extends RouteDef> = R['body'] extends z.ZodType ? [body: z.input<R['body']>] : [];
export type ResponseOf<R extends RouteDef> = z.output<R['response']>;

export interface ApiClientOptions {
  /** '' in the browser (same origin, via the Next.js rewrite); the API's internal URL on the server. */
  baseUrl: string;
  /** Extra headers, e.g. forwarded cookies for server-side calls. */
  headers?: () => Record<string, string> | Promise<Record<string, string>>;
  /** Retry once after refreshing the session on a 401. Browser only. */
  autoRefresh?: boolean;
}

export function createApiClient(options: ApiClientOptions) {
  async function raw(route: RouteDef, body: unknown): Promise<Response> {
    const extra = (await options.headers?.()) ?? {};
    return fetch(`${options.baseUrl}${API_PREFIX}${route.path}`, {
      method: route.method,
      credentials: 'include',
      headers: {
        accept: 'application/json',
        ...(route.method !== 'GET' ? { [CSRF_HEADER]: '1', 'content-type': 'application/json' } : {}),
        ...extra,
      },
      body: route.method !== 'GET' && body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  }

  async function toError(res: Response): Promise<ApiError> {
    const fallback: ProblemDetails = { type: 'about:blank', title: 'Network error', status: res.status, code: ErrorCode.INTERNAL };
    const problem = (await res.json().catch(() => fallback)) as ProblemDetails;
    return new ApiError(problem);
  }

  /** Call any route: `api.call(identityRoutes.requestOtp, { phone })` — fully typed both ways. */
  async function call<R extends RouteDef>(route: R, ...args: BodyArg<R>): Promise<ResponseOf<R>> {
    const body = args[0];
    let res = await raw(route, body);
    if (res.status === 401 && options.autoRefresh && route.path !== identityRoutes.refresh.path) {
      const refreshed = await raw(identityRoutes.refresh, undefined);
      if (refreshed.ok) res = await raw(route, body);
    }
    if (!res.ok) throw await toError(res);
    // Validate what the server sent against the shared contract: drift fails loudly.
    return route.response.parse(await res.json()) as ResponseOf<R>;
  }

  return { call };
}

export type ApiClient = ReturnType<typeof createApiClient>;
