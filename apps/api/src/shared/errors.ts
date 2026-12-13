import { GraphQLError } from "graphql";

export function badRequest(message: string): never {
  throw new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });
}

export function unauthenticated(): never {
  throw new GraphQLError("Authentication is required", {
    extensions: { code: "UNAUTHENTICATED" },
  });
}

export function forbidden(): never {
  throw new GraphQLError("You do not have permission to perform this action", {
    extensions: { code: "FORBIDDEN" },
  });
}

export function notFound(resource: string): never {
  throw new GraphQLError(`${resource} was not found`, {
    extensions: { code: "NOT_FOUND" },
  });
}

export function conflict(message: string): never {
  throw new GraphQLError(message, { extensions: { code: "CONFLICT" } });
}

export function validationError(message: string): never {
  throw new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });
}

export function requireValidId(id: string): void {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    badRequest("ID must be a valid MongoDB ObjectId");
  }
}
