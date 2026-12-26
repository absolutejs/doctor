import { actionApis } from "./agentExecution.js";
import { authApis } from "./auth.js";
import { declaredApis } from "./declaredOptions.js";
import { censusApis } from "./censusChecks.js";
import { integrationApis } from "./integrations.js";
import { adapterApis } from "./adapterChecks.js";
import { toolingApis } from "./tooling.js";
import { alertApis } from "./syncAlerts.js";
import { webPushApis } from "./webPush.js";
import { intakeApis } from "./dispatchIntake.js";
import { checkpointApis } from "./checkpoints.js";
import { linkedApis } from "./linked.js";
import { emailApis } from "./email.js";
import { networkApis } from "./network.js";
import { egressApis } from "./egress.js";
import { secretApis } from "./secrets.js";
import { paymentApis } from "./payments.js";
import { controlApis } from "./control.js";
import { agentApis } from "./agent.js";
import { exchangeApis } from "./exchange.js";
import { observationApis } from "./observability.js";
export function reviewApis(pkg: string) {
  return [
    ...actionApis(pkg),
    ...authApis(pkg),
    ...declaredApis(pkg),
    ...censusApis(pkg),
    ...integrationApis(pkg),
    ...adapterApis(pkg),
    ...toolingApis(pkg),
    ...webPushApis(pkg),
    ...intakeApis(pkg),
    ...alertApis(pkg),
    ...networkApis(pkg),
    ...emailApis(pkg),
    ...linkedApis(pkg),
    ...checkpointApis(pkg),
    ...egressApis(pkg),
    ...secretApis(pkg),
    ...paymentApis(pkg),
    ...controlApis(pkg),
    ...agentApis(pkg),
    ...exchangeApis(pkg),
    ...observationApis(pkg),
  ];
}
