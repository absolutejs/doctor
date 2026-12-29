// The census contract stays pinned to the earlier releases. These differences
// come from the rechecked public declarations on the provider release lines.
import { contracts } from "../src/censusContracts.ts";
const added = {
  "autoscaler#createAutoscaler": "selectVictims",
  "git/gitlab-user#createGitLabUserClient": "connectorProvider",
  "meeting-discord#createDiscordMeetingSource": "reconnectWithinMs",
  "rag-pinecone#createPineconeStore": "requestTimeoutMs",
  "rag-sqlite#createSQLiteRAGStore": "busyTimeoutMs",
  "rules#createRuleEngine": "onError",
};
export function rejectedFields(name) {
  const probes = [];
  for (const [path, api, , fields] of contracts) {
    if (path.split("/")[0] !== name) continue;
    const id = path + "#" + api;
    const keys = Object.keys(fields);
    if (added[id]) keys.push(added[id]);
    for (const key of keys) {
      if (name === "rag-postgres" && key === "schemaName") continue;
      const value = key
        .split(".")
        .reduceRight((obj, field) => "{" + field + ":" + obj + "}", "null");
      const alias = "probe" + probes.length;
      probes.push({
        key,
        code:
          "import { " +
          api +
          " as " +
          alias +
          ' } from "@absolutejs/' +
          path +
          '"; ' +
          alias +
          "(" +
          value +
          ");",
      });
    }
  }
  return probes;
}

// Verify interactions that single-field type checks cannot capture.
export const interactions = {
  telemetry: [
    "telemetry/otlp-http",
    "createOtlpTracerProvider",
    "{maxBatchSize:2,maxQueueSize:1}",
    "warn",
  ],
  sync: [
    "sync/client",
    "createSyncClient",
    "{reconnectMs:300,maxReconnectMs:100}",
    "warn",
  ],
  cli: ["cli", "defineConfig", "{secrets:{resolve(){}}}", "fail"],
  "secure-transfer": [
    "secure-transfer",
    "createSecureTransferClient",
    "{store:{},policy:{},access:{},cryptoProvider:{}}",
    "fail",
  ],
  "devices-expo": [
    "devices-expo/push-notifications",
    "createExpoPushNotificationsCapability",
    "{onRegistration(){}}",
    "warn",
  ],
  eden: [
    "eden",
    "withResponseDeadline",
    'fetcher=>fetcher,{ms:100,methods:["POST"]}',
    "warn",
  ],
  doctor: [
    "doctor",
    "runDiagnostics",
    '{build:true,metadataOnly:true,packages:["voice"]}',
    "fail",
  ],
};
