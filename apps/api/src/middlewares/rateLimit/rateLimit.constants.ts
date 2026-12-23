import { EMAIL_MAX_LENGTH } from "@magista/shared";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export const LOGIN_MAX_FAILURES = 10;

export const LOGIN_MAX_FAILURES_PER_IP = 30;

export const PASSWORD_CHANGE_MAX_FAILURES = 5;

/** Emails sent to one address, or asked by one signed-in account, inside the window. */
export const EMAIL_SEND_MAX_REQUESTS = 5;

/** Loose on purpose: behind the production tunnel every player shares one IP. */
export const FORGOT_PASSWORD_MAX_REQUESTS_PER_IP = 60;

/** Apart from the one above, so that flooding the reset requests does not stop whoever already has a link. */
export const EMAIL_LINK_MAX_REQUESTS_PER_IP = 300;

/** Longest text of the body used as a limiter key: no valid login or email is longer. */
export const BODY_KEY_MAX_LENGTH = EMAIL_MAX_LENGTH + 1;

export const WRONG_PASSWORD_STATUS = 403;

export const API_WINDOW_MS = 60 * 1000;

/** Per signed-in account, known browser or, for strangers, IP. */
export const API_MAX_REQUESTS = 600;

/** Images have their own ceiling: opening a scene asks for hundreds at once. */
export const MEDIA_MAX_REQUESTS = 3000;

export const RATE_LIMIT_ERROR = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
