import type { ScholarOpsClient } from "./api";
import type { FeaturesResponse, ModelInfo } from "./types";

export interface Session {
  client: ScholarOpsClient;
  baseUrl: string;
  model: ModelInfo;
  metadata: FeaturesResponse;
}
