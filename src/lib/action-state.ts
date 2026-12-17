/**
 * Shared state shape returned by Server Actions used with React's useActionState.
 * Kept in a plain module so both client and server code can import it.
 */
export type ActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  /** First error message per form field. */
  fieldErrors?: Record<string, string>;
  /** Submitted raw values, returned on error so the form can keep them. */
  values?: Record<string, string>;
  /** General list of errors (e.g. CSV import rows). */
  errors?: string[];
  /** Optional follow-up links (e.g. manage a saved search). */
  links?: Array<{ href: string; label: string }>;
};

export const INITIAL_ACTION_STATE: ActionState = { status: "idle" };

export function errorState(
  message: string,
  options: { fieldErrors?: Record<string, string>; values?: Record<string, string>; errors?: string[] } = {},
): ActionState {
  return { status: "error", message, ...options };
}

export function successState(
  message: string,
  options: { errors?: string[]; links?: Array<{ href: string; label: string }> } = {},
): ActionState {
  return {
    status: "success",
    message,
    ...(options.errors ? { errors: options.errors } : {}),
    ...(options.links ? { links: options.links } : {}),
  };
}
