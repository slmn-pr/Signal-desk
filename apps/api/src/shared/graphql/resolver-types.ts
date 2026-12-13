import type { GraphQLContext } from "./context.js";

export type ResolverMap = Record<string, Record<string, (...args: never[]) => unknown>>;

export type ContextResolverMap = Record<string, Record<string, unknown>>;
export type { GraphQLContext };
