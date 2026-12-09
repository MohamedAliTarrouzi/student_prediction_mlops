import { useEffect, useState } from "react";
import { errorMessage, getHistory } from "../services/api";
import type { PredictionResponse } from "../types";

type Result =
  | { state: "ready"; records: PredictionResponse[] }
  | { state: "error"; message: string };

export function useHistory(apiKey: string, limit: number, offset: number, revision = 0) {
  const [attempt, setAttempt] = useState(0);
  const requestId = `${limit}/${offset}/${revision}/${attempt}`;
  const [settled, setSettled] = useState<{ requestId: string; result: Result }>();
  // A request generation matches only its own offset, revision and retry.
  useEffect(() => {
    const controller = new AbortController();
    void getHistory(apiKey, limit, offset, controller.signal).then(
      (records) => {
        if (!controller.signal.aborted) setSettled({ requestId, result: { state: "ready", records } });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setSettled({ requestId, result: { state: "error", message: errorMessage(error) } });
      },
    );
    return () => controller.abort();
  }, [apiKey, limit, offset, requestId]);

  return {
    result: settled?.requestId === requestId ? settled.result : { state: "loading" as const },
    refresh: () => setAttempt((previous) => previous + 1),
  };
}
