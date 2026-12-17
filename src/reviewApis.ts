import { agentApis } from "./agent.js";
import { exchangeApis } from "./exchange.js";
import { observationApis } from "./observability.js";
export function reviewApis(pkg: string) {
  return [...agentApis(pkg), ...exchangeApis(pkg), ...observationApis(pkg)];
}
