import { Global, Inject, Module } from '@nestjs/common';
import { loadConfig, type AppConfig } from './env.schema';

export const APP_CONFIG = Symbol('APP_CONFIG');
/** Inject the typed config: `constructor(@InjectConfig() private config: AppConfig)` */
export const InjectConfig = () => Inject(APP_CONFIG);

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => loadConfig() }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}

export type { AppConfig };
