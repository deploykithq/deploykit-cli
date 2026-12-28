import { pollUntil } from "../shared/wait.js";
import { containerExec, containerPostJson } from "../system/docker.js";
import {
  API_CONTAINER,
  API_READY_ATTEMPTS,
  API_URL,
  POLL_INTERVAL_MS,
} from "./constants.js";

/** Resolves to false when the API does not answer in time. */
export const waitForApi = (): Promise<boolean> =>
  pollUntil(
    async () => {
      const probe = await containerExec(
        API_CONTAINER,
        `curl -sf ${API_URL}/health >/dev/null 2>&1`,
      );
      return probe.ok;
    },
    { attempts: API_READY_ATTEMPTS, intervalMs: POLL_INTERVAL_MS },
  );

/** The first user to register becomes admin. */
export const registerUser = async (
  email: string,
  password: string,
): Promise<boolean> => {
  const { ok, stdout } = await containerPostJson(
    API_CONTAINER,
    `${API_URL}/trpc/auth.register?batch=1`,
    { "0": { email, password } },
  );
  return ok && stdout.includes('"result"');
};
