import type { Client, Config } from './generated/client/index.ts';
export * from './generated/index.ts';
export type { Client, Config };
export interface ApiClientOptions {
    /** Origin of the API, without `/v1` (the contract's paths carry it), for example `https://api.veryheard.com`. */
    baseUrl: string;
    /** Replaces the global `fetch`, for tests and server runtimes. */
    fetch?: typeof fetch;
}
/** A client for the Veryheard `/v1` API. Pass it as `client` to every generated operation. */
export declare function createApiClient(options: ApiClientOptions): Client;
