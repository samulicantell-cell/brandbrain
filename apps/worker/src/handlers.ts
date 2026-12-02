import type { Stores } from "engine";

export type JobHandler = (payload: Record<string, unknown>, stores: Stores) => Promise<Record<string, unknown>>;

/** Job kinds the worker consumes. Phases 2–5 add crawl, extract, render, check. */
export const handlers: Record<string, JobHandler> = {
  ping: async (payload) => ({ pong: true, echo: payload }),
};
