import { secretApis } from "./secrets.js";
import { paymentApis } from "./payments.js";
import { controlApis } from "./control.js";
import { agentApis } from "./agent.js";
import { exchangeApis } from "./exchange.js";
import { observationApis } from "./observability.js";
export function reviewApis(pkg: string) {
  return [
    ...secretApis(pkg),
    ...paymentApis(pkg),
    ...controlApis(pkg),
    ...agentApis(pkg),
    ...exchangeApis(pkg),
    ...observationApis(pkg),
  ];
}
