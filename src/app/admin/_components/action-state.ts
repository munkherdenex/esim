export interface ActionState {
  ok?: boolean;
  message?: string;
  error?: string;
  /** Login only: echoed back so React 19's automatic form reset keeps it. */
  username?: string;
}

export const initialActionState: ActionState = {};
