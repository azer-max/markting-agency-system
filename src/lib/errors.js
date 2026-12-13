export class DomainError extends Error {
  code;

  constructor(message, code = "DOMAIN_ERROR") {
    super(message);
    this.code = code;
    this.name = "DomainError";
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "You don't have permission to perform this action.") {
    super(message, "FORBIDDEN");
    this.name = "ForbiddenError";
  }
}

export class ValidationError extends DomainError {
  constructor(message) {
    super(message, "VALIDATION");
    this.name = "ValidationError";
  }
}

export const errorMessage = (error) => (error instanceof Error ? error.message : "Something went wrong.");
