import { Injectable } from '@nestjs/common';
import { IDENTITY_CONFIG } from '../identity.config';
import { UsersRepository } from './users.repository';

/**
 * The (small) set of suspended account IDs, kept in memory so every request can be checked without a
 * database query. Updated straight away when this server suspends or reinstates someone, and reloaded
 * every minute in case another process did.
 */
@Injectable()
export class SuspendedUsers {
  private ids = new Set<string>();
  private loadedAt = 0;
  private loading: Promise<void> | null = null;

  constructor(private readonly users: UsersRepository) {}

  async has(userId: string): Promise<boolean> {
    if (Date.now() - this.loadedAt > IDENTITY_CONFIG.suspendedCacheMs) await this.reload();
    return this.ids.has(userId);
  }

  add(userId: string): void {
    this.ids.add(userId);
  }

  remove(userId: string): void {
    this.ids.delete(userId);
  }

  private reload(): Promise<void> {
    this.loading ??= this.users.suspendedIds().then((ids) => {
      this.ids = new Set(ids);
      this.loadedAt = Date.now();
    }).finally(() => { this.loading = null; });
    return this.loading;
  }
}
