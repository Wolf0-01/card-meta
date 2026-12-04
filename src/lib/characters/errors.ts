export type CharacterErrorCode =
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT";

export interface CharacterIssue {
  path: string;
  message: string;
}

export class CharacterError extends Error {
  readonly code: CharacterErrorCode;

  readonly status: number;

  readonly issues: CharacterIssue[];

  constructor(
    code: CharacterErrorCode,
    message: string,
    issues: CharacterIssue[] = []
  ) {
    super(message);

    this.name = "CharacterError";

    this.code = code;

    this.status = {
      VALIDATION: 422,
      NOT_FOUND: 404,
      CONFLICT: 409,
    }[code];

    this.issues = issues;
  }
}
