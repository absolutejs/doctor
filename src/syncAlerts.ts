const legacyHandoffs = [
  "createVoiceWebhookHandoffAdapter",
  "deliverVoiceHandoff",
  "deliverVoiceHandoffDelivery",
  "createVoiceTwilioRedirectHandoffAdapter",
  "createVoiceHandoffDeliveryWorker",
  "createVoiceHandoffDeliveryWorkerLoop",
  "createVoiceTransferCallTool",
  "createVoiceHandoffHealthHTMLHandler",
  "createVoiceHandoffHealthJSONHandler",
  "createVoiceHandoffHealthRoutes",
  "applyVoiceTelephonyOutcome",
  "createVoiceMonitorSession",
  "syntheticTwilioHandoff",
  "syntheticHandoffNotifications",
];
const legacyWorkflows = [
  "deliverVoiceIntegrationEvent",
  "createVoiceIntegrationSinkWorker",
  "createVoiceIntegrationSinkWorkerLoop",
  "createVoiceOpsTaskProcessorWorker",
  "createVoiceOpsTaskProcessorWorkerLoop",
  "createVoiceOpsTaskWorker",
  "createVoiceWebhookDeliveryWorker",
  "createVoiceWebhookDeliveryWorkerLoop",
  "createVoiceOpsRuntime",
  "createVoiceCRMActivitySink",
  "createVoiceHelpdeskTicketSink",
  "createVoiceHubSpotTaskSink",
  "createVoiceHubSpotTaskSyncSinks",
  "createVoiceHubSpotTaskUpdateSink",
  "createVoiceIntegrationHTTPSink",
  "createVoiceLinearIssueSink",
  "createVoiceLinearIssueSyncSinks",
  "createVoiceLinearIssueUpdateSink",
  "createVoiceZendeskTicketSink",
  "createVoiceZendeskTicketSyncSinks",
  "createVoiceZendeskTicketUpdateSink",
  "deliverVoiceIntegrationEventToSinks",
  "recordVoiceRuntimeOps",
  "buildVoicePostCallAnalysisReport",
  "createVoiceOpsWebhookReceiverRoutes",
  "createVoiceOpsWebhookSink",
  "createVoiceOpsRecoveryRoutes",
  "createVoiceOpsConsoleRoutes",
  "createVoiceOpsStatusRoutes",
  "buildVoiceOperationsRecord",
  "createVoiceOperationsRecordRoutes",
  "createVoiceLiveOpsController",
  "createVoicePostCallSurvey",
  "installVoiceWorkflowFixtures",
  "syntheticWorkflowVendor",
  "createVoiceMemoryLiveOpsControlStore",
];
const legacyDiagnostics = [
  "createVoiceLiveOpsRoutes",
  "createVoiceIncidentTimelineRoutes",
  "createVoiceSessionListRoutes",
  "createVoiceSessionsHTMLHandler",
  "createVoiceSessionsJSONHandler",
  "createVoiceCostDashboardHTMXRoute",
  "createVoiceHTMXDashboardRoutes",
  "createVoiceHTMXDashboardRoutesFromStores",
  "createVoiceLiveCallViewerHTMXRoute",
  "createVoiceReplayTimelineHTMXRoute",
  "createVoiceIncidentBundleRoutes",
  "createVoicePostCallAnalysisRoutes",
  "createVoiceAuditTrailRoutes",
  "createVoiceAuditHTTPSink",
  "createVoiceAuditS3Sink",
  "createVoiceAuditSinkDeliveryWorker",
  "createVoiceAuditSinkDeliveryWorkerLoop",
  "createVoiceAuditSinkStore",
  "deliverVoiceAuditEventsToSinks",
  "createVoiceAuditDeliveryHTMLHandler",
  "createVoiceAuditDeliveryJSONHandler",
  "createVoiceAuditDeliveryRoutes",
  "createVoiceDiagnosticsRoutes",
  "createVoiceDeliverySinkPair",
  "createVoiceDeliverySinkRoutes",
  "createVoiceFileDeliverySink",
  "createVoicePostgresDeliverySink",
  "createVoiceS3DeliverySink",
  "createVoiceSQLiteDeliverySink",
  "createVoiceWebhookDeliverySink",
  "createVoiceOpsActionAuditRoutes",
  "createVoiceSessionSnapshotRoutes",
  "createVoiceCallDebuggerRoutes",
  "createVoiceProviderDecisionTraceRoutes",
  "createVoiceDeliveryRuntime",
  "createVoiceDeliveryRuntimeRoutes",
  "createVoiceDataControlRoutes",
  "createVoiceSessionReplayHTMLHandler",
  "createVoiceSessionReplayJSONHandler",
  "createVoiceSessionReplayRoutes",
  "createVoiceOTELHTTPExporter",
  "createVoiceSessionObservabilityRoutes",
  "createVoiceObservabilityExportRoutes",
  "createVoiceObservabilityExportReplayRoutes",
  "deliverVoiceObservabilityExport",
  "createVoiceTraceHTTPSink",
  "createVoiceTraceS3Sink",
  "createVoiceTraceSinkStore",
  "deliverVoiceTraceEventsToSinks",
  "createVoiceTraceDeliveryHTMLHandler",
  "createVoiceTraceDeliveryJSONHandler",
  "createVoiceTraceDeliveryRoutes",
  "createVoiceTraceTimelineRoutes",
  "createVoiceTraceSinkDeliveryWorker",
  "createVoiceTraceSinkDeliveryWorkerLoop",
  "createVoiceDeliveryRuntimePresetConfig",
  "applyVoiceDataRetentionPolicy",
  "purgeVoiceRetentionStore",
  "pruneVoiceTraceEvents",
  "createVoiceZeroRetentionPolicy",
  "createVoiceMemoryTraceEventStore",
  "createVoiceFileTraceEventStore",
  "createVoiceMemoryAuditEventStore",
  "createVoiceFileAuditEventStore",
  "createVoiceScopedTraceEventStore",
  "createVoiceScopedAuditEventStore",
  "createVoiceProofTraceStore",
];
const memoryFixtures = [
  "createVoiceMemoryAssistantMemoryStore",
  "createVoiceFileAssistantMemoryStore",
  "createVoiceDrizzleAssistantMemoryStore",
  "createVoiceAssistantMemoryHandle",
  "summarizeVoiceCallerTranscript",
  "createVoiceRAGTool",
];
const fixtureRoutes = [
  "createVoiceProviderRouter",
  "createOpenAIVoiceAssistantModel",
  "createGeminiVoiceAssistantModel",
  "createAnthropicVoiceAssistantModel",
  "createJSONVoiceAssistantModel",
  "createVoiceTTSProviderRouter",
  "createVoiceSTTProviderRouter",
  "createCachedTTS",
  "createAIVoiceModel",
];
const inbound = [
  "managedVoiceInbound",
  "createVoicePhoneAgent",
  "createTwilioVoiceRoutes",
  "createTelnyxVoiceRoutes",
  "createPlivoVoiceRoutes",
  "createVoiceTelephonyWebhookRoutes",
  "createVoiceTelephonyWebhookHandler",
  "createTelnyxMediaStreamBridge",
  "createPlivoMediaStreamBridge",
  "createTwilioMediaStreamBridge",
];
const campaigns = [
  "createVoiceCampaign",
  "createVoiceCampaignRoutes",
  "createVoiceCampaignWorker",
  "createVoiceTwilioCampaignDialer",
  "createVoiceTelnyxCampaignDialer",
  "createVoicePlivoCampaignDialer",
  "managedVoiceCampaigns",
  "voiceCarrierGateway",
  "syntheticCampaignGateway",
];
import { factoryReview } from "./factoryReview.js";
import {
  absent,
  unknown,
  type ImportedCall,
  type SourceLocation,
} from "./source.js";
const packs = new Map<string, [number, string[]]>([
  ["@absolutejs/media", [0, ["createFFmpegNoiseSuppressor"]]],
  [
    "@absolutejs/voice",
    [
      3,
      [
        "createAcousticBargeInDetector",
        ...fixtureRoutes,
        ...memoryFixtures,
        ...legacyDiagnostics,
        ...legacyWorkflows,
        ...legacyHandoffs,
        "managedVoiceHandoffs",
        "voiceHandoffReceiver",
        "twilioHandoffControl",
        "managedVoiceWorkflows",
        "managedVoiceWorkflowConsole",
        "managedVoiceWorkflowWebhook",
        "voiceWorkflowVendor",
        "managedVoiceDiagnostics",
        "managedVoiceDiagnosticRoutes",
        "managedVoiceMemory",
        "createVoiceAgent",
        "createVoiceAssistant",
        ...campaigns,
        ...inbound,
        "managedVoiceRecordings",
        "createVoiceSession",
        "applyBrowserNoiseSuppression",
        "managedBrowserVoice",
        "createVoiceLiveMonitorRoutes",
        "createVoiceFileRecordingStore",
        "createVoiceMemoryRecordingStore",
        "createVoiceS3RecordingStore",
        "redactVoiceRecording",
        "deriveVoiceRecordingRedactionRanges",
        "voice",
      ],
    ],
  ],
  [
    "@absolutejs/stock-images",
    [3, ["managedStockImages", "createStockImages", "createProviderHttp"]],
  ],
  ["@absolutejs/stock-images-pexels", [2, ["createPexelsProvider"]]],
  ["@absolutejs/stock-images-unsplash", [2, ["createUnsplashProvider"]]],
  [
    "@absolutejs/artifacts",
    [
      8,
      [
        "managedArtifacts",
        "createArtifactService",
        "createArtifactTools",
        "createMemoryArtifactStore",
        "createMemoryArtifactAssetStore",
        "createArtifactGeneratorRegistry",
      ],
    ],
  ],
  ["@absolutejs/sync-pack-counters", [3, ["createCountersPack"]]],
  [
    "@absolutejs/sync-pack-presence",
    [
      8,
      [
        "createManagedPresence",
        "createPresencePack",
        "createInMemoryPresenceStore",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-favorites",
    [
      6,
      [
        "createManagedFavorites",
        "createFavoritesPack",
        "createInMemoryFavoritesStore",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-triage",
    [
      7,
      [
        "createManagedTriage",
        "createTriageWake",
        "createTriagePack",
        "createInMemoryTriageStore",
      ],
    ],
  ],
  ["@absolutejs/sync-pack-utils", [1, ["postgresScopedStore"]]],
  [
    "@absolutejs/sync-pack-chat",
    [
      3,
      [
        "createManagedChat",
        "createManagedChatPack",
        "createChatPack",
        "refreshChatHistory",
        "ingestChatPage",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-comments",
    [
      9,
      [
        "createManagedComments",
        "createCommentsPack",
        "createInMemoryCommentsStore",
        "createPersistentCommentsPack",
        "postgresCommentsStore",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-digest",
    [
      5,
      ["createDigestPack", "createManagedDigest", "createInMemoryDigestStore"],
    ],
  ],
  [
    "@absolutejs/sync-pack-mentions",
    [
      5,
      [
        "createMentionsPack",
        "createManagedMentions",
        "createInMemoryMentionsStore",
      ],
    ],
  ],
  [
    "@absolutejs/sync-pack-notifications",
    [
      7,
      [
        "createNotificationsPack",
        "createPersistentNotificationsPack",
        "createInMemoryNotificationsStore",
        "createActorInbox",
        "createManagedNotificationsPack",
        "postgresInboxStore",
      ],
    ],
  ],
]);
export function alertApis(pkg: string): [string, string[]][] {
  if (pkg === "@absolutejs/voice")
    return [
      [pkg, packs.get(pkg)![1]],
      [pkg + "/client", ["createMicrophoneCapture"]],
      [pkg + "/drizzle", ["createVoiceDrizzleAssistantMemoryStore"]],
      [
        pkg + "/spend",
        [
          "postgresVoiceProviderLedger",
          "postgresVoiceRouteStore",
          "managedVoiceRouting",
          "managedVoiceProviders",
          "installVoiceProviderFixtures",
        ],
      ],
    ];
  if (pkg === "@absolutejs/artifacts")
    return [
      [pkg, packs.get(pkg)![1]],
      [pkg + "/drizzle", ["createDrizzleArtifactStore"]],
      [
        pkg + "/rag",
        ["artifactToRAGUploads", "createArtifactRAGIndexCoordinator"],
      ],
    ];
  const p = packs.get(pkg);
  return p ? [[pkg, p[1]]] : [];
}
export function inspectAlerts(
  call: ImportedCall,
  loc: SourceLocation,
  pkg: string,
  production: boolean,
  version?: string,
) {
  const p = packs.get(pkg);
  if (
    !p ||
    call.method ||
    !alertApis(pkg).some(
      ([from, names]) => call.from === from && names.includes(call.name),
    ) ||
    (version?.startsWith("0.") &&
      Number(version.split(".")[1]) < p[0] &&
      !(pkg === "@absolutejs/voice" && campaigns.includes(call.name)))
  )
    return;
  const admission = pkg === "@absolutejs/voice" && inbound.includes(call.name);
  const campaign = pkg === "@absolutejs/voice" && campaigns.includes(call.name);
  const recording = pkg === "@absolutejs/voice" || pkg === "@absolutejs/media";
  if (
    pkg === "@absolutejs/media" &&
    version &&
    /^0\.0\.1-beta\.[0-9]+$/.test(version) &&
    Number(version.split(".").at(-1)) < 30
  )
    return;
  const {
    api,
    text,
    get,
    object,
    callback,
    errors,
    pending,
    prod,
    finish,
    required,
    limit,
  } = factoryReview(
    call,
    loc,
    pkg,
    production,
    admission && !call.name.endsWith("StreamBridge")
      ? "inbound"
      : campaign
        ? "campaigns"
        : recording
          ? "recordings"
          : pkg.startsWith("@absolutejs/stock-images")
            ? "stock-images"
            : pkg === "@absolutejs/artifacts"
              ? "artifacts"
              : "sync-alerts",
  );

  if (pkg === "@absolutejs/voice" && api === "createAcousticBargeInDetector") {
    if (call.invalidOptions) errors.add("Supply detector options");
    limit("sustainedMs");
    if (get("interruptionCues") !== absent) {
      const cues = call.members?.("interruptionCues", "list");
      if (!cues) {
        if (
          get("interruptionCues") === unknown &&
          !call.objectLiteral?.("interruptionCues")
        )
          pending.add("interruption cues");
        else errors.add("Use a list of interruption cues");
      }
      for (const cue of cues ?? []) {
        const v = cue.literal("$self");
        if (v === unknown) pending.add("interruption cue");
        else if (typeof v !== "string" || !v.trim())
          errors.add("Supply nonblank interruption cues");
      }
    }
    return finish();
  }
  if (
    call.from === "@absolutejs/voice/spend" &&
    ["postgresVoiceProviderLedger", "postgresVoiceRouteStore"].includes(api)
  ) {
    if (object("$self")) callback("begin");
    return finish();
  }
  if (
    pkg === "@absolutejs/voice" &&
    ["applyBrowserNoiseSuppression", "createMicrophoneCapture"].includes(api)
  ) {
    if (prod || get("synthetic") !== true)
      errors.add(
        "Use managed Voice capture with verified device and worklet approval",
      );
    return finish();
  }
  if (
    pkg === "@absolutejs/voice" &&
    [
      "managedBrowserVoice",
      "voice",
      "createVoiceSession",
      "createVoiceLiveMonitorRoutes",
    ].includes(api)
  ) {
    if (
      !prod &&
      api !== "managedBrowserVoice" &&
      get("browser") === absent &&
      get("recording") === absent
    )
      return;
    if (prod && version && Bun.semver.satisfies(version, "<0.8.0"))
      errors.add("Upgrade to Voice 0.8 for managed browser sessions");
    if (prod && (api === "createVoiceSession" || get("synthetic") === true))
      errors.add("Use managed browser sessions in production");
    if (api === "managedBrowserVoice") {
      if (object("capture")) {
        callback("capture.policy");
        callback("capture.consume");
        callback("capture.overlap");
      }
      if (prod && version && Bun.semver.satisfies(version, "<0.16.0"))
        errors.add("Require Voice 0.16 capture admission and ordered frames");
      pending.add(
        "verify registered source and platform policy, single-use proofs, mixing grant, explicit restart and native attestation",
      );
      callback("reconcileInterruption");
      if (prod && version && Bun.semver.satisfies(version, "<0.15.0"))
        errors.add(
          "Upgrade Voice and browser monitors together for exact scoped stop commands",
        );
      pending.add(
        "verify version 4 offline adoption, exact stop acknowledgements, provider cancellation and reviewed resume grants",
      );
      callback("history");
      if (prod && version && Bun.semver.satisfies(version, "<0.11.0"))
        errors.add("Require Voice 0.11 browser history cutover");
      text("origin");
      text("path");
      const origin = get("origin"),
        path = get("path");
      if (typeof origin === "string")
        try {
          const url = new URL(origin);
          if (url.protocol !== "https:" || url.origin !== origin)
            errors.add("Use an exact HTTPS origin");
        } catch {
          errors.add("Invalid browser origin");
        }
      if (
        typeof path === "string" &&
        (!/^\/[\w/-]+$/.test(path) || path.includes("//") || path.endsWith("/"))
      )
        errors.add("Invalid browser path");
      if (object("ledger")) {
        callback("ledger.transaction");
        callback("ledger.budget");
      }
      for (const k of [
        "identify",
        "authorize",
        "approve",
        "live",
        "providers",
        "turnKey",
        "turn",
        "verify",
        "stopped",
        "statement",
        "review",
      ])
        callback(k);
      pending.add(
        "protected receipts, all-in spending enforcement and stopped-worker evidence",
      );
    } else if (api !== "createVoiceSession") {
      if (prod || get("browser") !== absent) object("browser");
      pending.add("single-use cookie grants and independent permission checks");
    }
    return finish();
  }

  if (pkg === "@absolutejs/voice" && legacyHandoffs.includes(api)) {
    if (prod)
      errors.add(
        "Replace legacy transfers and handoff workers with managedVoiceHandoffs",
      );
    return finish();
  }
  if (
    pkg === "@absolutejs/voice" &&
    [
      "managedVoiceHandoffs",
      "voiceHandoffReceiver",
      "twilioHandoffControl",
    ].includes(api)
  ) {
    if (version && Bun.semver.satisfies(version, "<0.14.0"))
      errors.add("Require Voice 0.14");
    if (prod && get("synthetic") === true)
      errors.add("Remove handoff fixtures");
    if (api === "twilioHandoffControl") {
      text("accountSid");
      callback("credential");
      callback("bridge");
      for (const k of ["fetch", "transport", "url", "retries"])
        if (get(k) !== absent) errors.add("Remove custom " + k);
      pending.add(
        "verify Twilio account, approved destination and independent bridge and participant evidence",
      );
    } else {
      object("ledger");
      object("codec");
      callback("authorize");
      if (api === "voiceHandoffReceiver") {
        callback("enqueue");
        callback("registration");
        pending.add(
          "verify signed registration and atomic durable receipt with enqueue",
        );
      } else {
        for (const k of ["control", "termination", "notification"]) object(k);
        for (const k of [
          "coverage",
          "review",
          "stopped",
          "grant",
          "settlement",
        ])
          callback(k);
        pending.add(
          "verify handoff migration, consent, all-leg reservation, independent notification receipts and supervised termination",
        );
      }
    }
    return finish();
  }
  if (pkg === "@absolutejs/voice" && legacyWorkflows.includes(api)) {
    if (prod)
      errors.add(
        "Replace legacy post-call workers, consoles and integrations with managedVoiceWorkflows",
      );
    return finish();
  }
  if (
    pkg === "@absolutejs/voice" &&
    [
      "managedVoiceWorkflows",
      "managedVoiceWorkflowConsole",
      "managedVoiceWorkflowWebhook",
      "voiceWorkflowVendor",
    ].includes(api)
  ) {
    if (version && Bun.semver.satisfies(version, "<0.13.0"))
      errors.add("Require Voice 0.13");
    if (prod && get("synthetic") === true)
      errors.add("Remove workflow fixtures");
    if (api === "voiceWorkflowVendor") {
      text("account");
      text("route");
      object("destination");
      callback("credential");
      for (const k of ["fetch", "transport", "url", "retries"])
        if (get(k) !== absent) errors.add("Remove custom " + k);
      pending.add(
        "verify immutable route, credential account and exact provider evidence",
      );
    } else {
      object("ledger");
      object("codec");
      for (const k of [
        "authorize",
        "review",
        "grant",
        "submit",
        "lookup",
        "stopped",
      ])
        callback(k);
      pending.add(
        "verify exact session, transactional grants, protected migration, stopped-worker evidence and retention receipts",
      );
      if (api === "managedVoiceWorkflowConsole")
        pending.add("verify HTTPS origin and operator permissions");
      if (api === "managedVoiceWorkflowWebhook")
        pending.add("verify scoped signature keys and raw body limits");
    }
    return finish();
  }
  if (pkg === "@absolutejs/voice" && legacyDiagnostics.includes(api)) {
    if (prod)
      errors.add(
        "Migrate legacy diagnostics and retention to managedVoiceDiagnostics before production",
      );
    return finish();
  }
  if (
    pkg === "@absolutejs/voice" &&
    ["managedVoiceDiagnostics", "managedVoiceDiagnosticRoutes"].includes(api)
  ) {
    if (version && Bun.semver.satisfies(version, "<0.12.0"))
      errors.add("Require Voice 0.12");
    if (prod && get("synthetic") === true)
      errors.add("Remove synthetic diagnostics");
    object("ledger");
    object("codec");
    required("sinks");
    if (get("strict") === unknown) pending.add("strict mode");
    else if (typeof get("strict") !== "boolean")
      errors.add("Choose strict retention explicitly");
    for (const k of [
      "authorize",
      "review",
      "inventory",
      "send",
      "acceptance",
      "stopped",
      "erase",
      "deletion",
    ])
      callback(k);
    if (get("strict") === true)
      for (const k of [
        "retain",
        "recordings",
        "metadata",
        "transcripts",
        "raw",
        "payload",
      ])
        if (get(k) !== absent)
          errors.add("Remove " + k + " from strict diagnostics");
    pending.add(
      "verify session permission locks, protected ledger, offline cutover, exact review and independent deletion receipts",
    );
    if (api === "managedVoiceDiagnosticRoutes")
      pending.add("verify authenticated request scope");
    return finish();
  }
  if (pkg === "@absolutejs/voice" && memoryFixtures.includes(api)) {
    if (prod)
      errors.add(
        "Legacy memory and retrieval require isolated fixtures. Use managedVoiceMemory",
      );
    return finish();
  }
  if (
    pkg === "@absolutejs/voice" &&
    ["createVoiceAgent", "createVoiceAssistant"].includes(api)
  ) {
    if (prod && (get("syntheticHistory") === true || get("memory") !== absent))
      errors.add("Remove raw caller history and memory bindings");
    if (get("contextAccess") !== absent) {
      callback("contextAccess");
      pending.add("check scoped history and attachment approval for each turn");
    }
    if (prod && version && Bun.semver.satisfies(version, "<0.11.0"))
      errors.add("Use Voice 0.11 for verified history");
    return finish();
  }
  if (pkg === "@absolutejs/voice" && api === "managedVoiceMemory") {
    if (version && Bun.semver.satisfies(version, "<0.11.0"))
      errors.add("Require Voice 0.11");
    if (object("ledger")) callback("ledger.transaction");
    if (object("codec")) {
      callback("codec.seal");
      callback("codec.open");
    }
    for (const k of ["authorize", "live", "review", "search", "source"])
      callback(k);
    if (required("maxAgeMs")) limit("maxAgeMs", 1);
    const age = get("maxAgeMs");
    if (typeof age === "number" && age > 365 * 86400000)
      errors.add("Limit voice memory retention to one year");
    pending.add(
      "verify subject, current consent, transactional permission checks, independent source lookup and scheduled purge",
    );
    return finish();
  }
  if (pkg === "@absolutejs/voice" && fixtureRoutes.includes(api)) {
    if (prod)
      errors.add(
        "Offline Voice fixtures cannot route live traffic. Use managedVoiceRouting",
      );
    return finish();
  }
  if (
    call.from === "@absolutejs/voice/spend" &&
    api === "managedVoiceRouting"
  ) {
    if (version && Bun.semver.satisfies(version, "<0.10.0"))
      errors.add("Require Voice 0.10");
    if (object("store")) callback("store.transaction");
    if (object("codec")) {
      callback("codec.seal");
      callback("codec.open");
    }
    if (object("providers"))
      for (const method of ["bind", "inspect", "reconcile"])
        callback("providers." + method);
    for (const k of ["authorize", "live", "verify", "review"]) callback(k);
    pending.add(
      "check exact route approval, protected storage, prompt sharing, expiry purge and independent Billing evidence",
    );
    return finish();
  }
  if (call.from === "@absolutejs/voice/spend") {
    if (api === "installVoiceProviderFixtures") {
      if (prod) errors.add("Provider fixtures are test-only");
    } else {
      if (version && Bun.semver.satisfies(version, "<0.9.0"))
        errors.add("Require Voice 0.9");
      if (object("ledger")) {
        callback("ledger.transaction");
        callback("ledger.budget");
      }
      for (const k of ["authorize", "live", "statement", "review"]) callback(k);
      pending.add(
        "independent statement, exact provider binding and all-in enforcement",
      );
    }
    return finish();
  }
  if (admission) {
    if (prod && version && Bun.semver.satisfies(version, "<0.7.0"))
      errors.add("Upgrade to Voice 0.7 for supervised carrier admission");
    const bridge = api.endsWith("StreamBridge");
    if (
      prod &&
      (get("synthetic") === true ||
        (bridge && call.argumentLiteral?.(1, "synthetic") === true))
    )
      errors.add("Remove fixture mode from live Voice routes");
    if (api === "managedVoiceInbound") {
      for (const k of [
        "tenant",
        "account",
        "provider",
        "secret",
        "webhookURL",
        "answerURL",
        "streamURL",
      ])
        text(k);
      for (const k of [
        "authorize",
        "resolve",
        "approve",
        "apply",
        "verifyResult",
        "review",
        "live",
        "open",
      ])
        callback(k);
      if (object("ledger")) callback("ledger.transaction");
      if (prod || get("synthetic") !== true) {
        if (prod && get("transport") !== absent)
          errors.add("Do not inject live carrier transports");
        if (object("operations")) {
          text("operations.credential");
          for (const k of [
            "contract",
            "current",
            "statement",
            "alert",
            "budget",
          ])
            callback("operations." + k);
        }
        const carrier = get("provider");
        if (
          typeof carrier === "string" &&
          !["twilio", "telnyx", "plivo"].includes(carrier)
        )
          errors.add("Use a verified carrier");
        if (
          carrier === "plivo" &&
          get("campaigns") !== absent &&
          get("campaigns") !== unknown
        )
          callback("verifyPlivoMapping");
        pending.add(
          "Check reviewed activation, the whole-call contract, transactional Billing, independent statements, worker liveness and audited hangup recovery",
        );
      }
      for (const k of ["webhookURL", "answerURL", "streamURL"]) {
        const value = get(k);
        if (
          typeof value === "string" &&
          !value.startsWith(k === "streamURL" ? "wss://" : "https://")
        )
          errors.add("Require secure " + k);
      }
      if (get("queue.protectedJobs.durable") === false)
        errors.add("Use protected durable Queue jobs");
      pending.add(
        "Review legacy fences, protected ledger, single-use admission, spend limits and independent supervision",
      );
    } else if (bridge) {
      pending.add(
        "Verify guarded socket and session cancellation in the managed open callback",
      );
      if (
        api !== "createTwilioMediaStreamBridge" ||
        get("recording") === absent
      )
        return finish();
    } else if (prod || get("synthetic") !== true) {
      required("inbound");
      pending.add("Confirm verified authority and carrier-specific admission");
    }
    if (!bridge) return finish();
  }
  if (campaign) {
    if (version && Bun.semver.satisfies(version, "<0.5.0") && prod)
      errors.add("Upgrade to Voice 0.5 for managed campaigns");
    if (api === "managedVoiceCampaigns") {
      if (object("operations")) {
        callback("operations.alert");
        if (required("operations.overdueMs")) limit("operations.overdueMs", 1);
        const ms = get("operations.overdueMs");
        if (typeof ms === "number" && ms > 86400000)
          errors.add("Limit the overdue threshold to one day");
      }
      for (const k of ["identity", "authorize", "permission", "review"])
        callback(k);
      if (object("ledger")) callback("ledger.transaction");
      if (object("gateway"))
        for (const k of ["submit", "lookup"]) callback("gateway." + k);
      for (const k of ["maxConcurrent", "maxStartsPerMinute"])
        if (required(k)) limit(k, 1);
      pending.add(
        "protected ledger, suppression, single-use grants and Billing policies",
      );
    } else if (api === "voiceCarrierGateway") {
      if (prod && (get("synthetic") === true || get("transport") !== absent))
        errors.add("Reserve mock transports for fixtures");
      for (const k of [
        "account",
        "from",
        "tenant",
        "terms",
        "instructions",
        "credential",
      ])
        text(k);
      callback("statement");
      text("webhookURL");
      const hook = get("webhookURL");
      if (typeof hook === "string") {
        try {
          const endpoint = new URL(hook);
          if (
            endpoint.protocol !== "https:" ||
            endpoint.username ||
            endpoint.password ||
            endpoint.search ||
            endpoint.hash ||
            endpoint.href !== hook
          )
            throw Error();
        } catch {
          errors.add(
            "Use an exact HTTPS callback URL without credentials, query or fragment",
          );
        }
      }
      if (get("carrier") === "telnyx") text("publicKey");
      if (get("carrier") === "plivo") callback("plivoMapping");
      for (const k of ["maximumMicros", "maximumSeconds", "expires"])
        if (required(k)) limit(k, 1);
      const duration = get("maximumSeconds");
      if (typeof duration === "number" && duration > 3600)
        errors.add("Maximum duration is one hour");
      if (get("bindingAllInCeiling") !== true)
        errors.add("Verify binding account terms");
      if (!["telnyx", "twilio", "plivo"].includes(String(get("carrier"))))
        errors.add("Select an approved carrier");
      pending.add("independent final charge and current carrier terms");
    } else if (prod || get("synthetic") !== true)
      errors.add(
        "Use managedVoiceCampaigns for live calls. Legacy campaign helpers are offline fixtures.",
      );
    return finish();
  }
  if (recording) {
    if (api === "createFFmpegNoiseSuppressor") {
      limit("timeoutMs", 1);
      limit("maxBytes", 2);
      for (const [k, max] of [
        ["timeoutMs", 60000],
        ["maxBytes", 16777216],
      ] as const) {
        const v = get(k);
        if (typeof v === "number" && v > max)
          errors.add("Reduce " + k + " to at most " + max);
      }
      if (get("spawn") !== absent) pending.add("killable custom process");
    } else if (api === "managedVoiceRecordings") {
      object("db");
      limit("maxRetentionMs", 1);
      const ms = get("maxRetentionMs");
      if (
        required("maxRetentionMs") &&
        typeof ms === "number" &&
        ms > 31536000000
      )
        errors.add("Limit retention to 365 days or less");
      if (object("codec")) {
        callback("codec.open");
        callback("codec.seal");
      }
      for (const name of [
        "identity",
        "authorize",
        "review",
        "verifyCoverage",
        "captureAllowed",
      ])
        callback(name);
    } else if (
      ["voice", "createVoiceSession", "createTwilioMediaStreamBridge"].includes(
        api,
      )
    ) {
      if (get("recording") === absent) return;
      if (call.callback?.("recording") === true)
        pending.add("per-session recording grant");
      else if (object("recording")) {
        if (
          prod &&
          (get("recording.synthetic") === true ||
            get("recording.store") !== absent)
        )
          errors.add(
            "Use a managed per-session recording permit in production",
          );
        if (get("recording.synthetic") !== true) required("recording.permit");
        const cap = get("recording.maxBytesPerChannel");
        limit("recording.maxBytesPerChannel", 2);
        if (typeof cap === "number" && cap > 52428800)
          errors.add("Limit recording capacity to 50 MiB per channel");
      }
    } else if (prod)
      errors.add(
        "Reserve raw recording helpers for offline fixtures. Use managedVoiceRecordings for production.",
      );
    return finish();
  }
  if (pkg.startsWith("@absolutejs/stock-images")) {
    if (api === "managedStockImages") {
      text("route");
      required("providers");
      if (object("ledger")) {
        if (get("ledger.protected") !== true)
          errors.add("Require protected placement storage");
        callback("ledger.transaction");
      }
      for (const k of [
        "identity",
        "authorize",
        "approve",
        "review",
        "insert",
        "lookup",
      ])
        callback(k);
      if (get("media") !== absent && object("media")) {
        if (get("media.singleAttempt") !== true)
          errors.add("Disable media retries");
        callback("media.transport");
        callback("media.validate");
        object("media.blob");
      }
    } else if (
      api === "createStockImages" ||
      api === "createProviderHttp" ||
      get("synthetic") === true
    ) {
      if (prod)
        errors.add(
          "Use managed stock selection in production. Reserve raw calls for fixtures.",
        );
    } else {
      if (get("singleAttempt") === unknown) pending.add("singleAttempt");
      else if (get("singleAttempt") !== true)
        errors.add("Disable provider retries");
      if (get("synthetic") === unknown) pending.add("synthetic");
      callback("transport");
      if (api === "createUnsplashProvider") text("appName");
    }
    return finish();
  }
  if (api === "managedArtifacts") {
    object("store");
    object("registry");
    object("blob");
    for (const k of [
      "identity",
      "authorize",
      "share",
      "asset",
      "grant",
      "review",
    ])
      callback(k);
    if (get("adapter") !== absent && object("adapter"))
      for (const k of ["submit", "lookup", "verify"]) callback("adapter." + k);
    if (version?.startsWith("0.8.")) callback("billing", true);
    else {
      callback("maintenance");
      if (object("authority")) {
        object("authority.agency");
        text("authority.agentId");
        text("authority.executor");
        required("authority.scopes");
        if (get("authority.durable") === unknown)
          pending.add("authority.durable");
        else if (get("authority.durable") !== true)
          errors.add("Require durable Agency execution");
      }
      if (get("billing") !== absent && object("billing")) {
        callback("billing.policy");
        callback("billing.reconcile");
        callback("billing.prepare", true);
      }
    }
    return finish();
  }
  if (api === "createCountersPack") {
    if (get("synthetic") === true) {
      if (prod) errors.add("Synthetic counters are offline fixtures only");
    } else {
      if (get("synthetic") === unknown) pending.add("synthetic");
      callback("identify");
      callback("allowRow");
      if (object("counters")) {
        const entries = call.members?.("counters", "registry");
        if (!entries) pending.add("counter definitions");
        for (const entry of entries ?? []) {
          const v = entry.literal("visibility");
          if (v === unknown) pending.add("counter visibility");
          else if (v !== "private" && v !== "public")
            errors.add("Declare private or public visibility for each counter");
          for (const k of ["authorize", "compute"]) {
            const c = entry.callback(k);
            if (c === unknown) pending.add(k);
            else if (c !== true) errors.add("Provide per-counter " + k);
          }
        }
      }
    }
    return finish();
  } else if (api === "createManagedPresence") {
    callback("identify");
    callback("authorize");
    for (const field of ["maxLifetimeMs", "ttlMs", "maxRows"]) {
      required(field);
      limit(field);
    }
    limit("typingMs");
    const ttl = get("ttlMs"),
      lifetime = get("maxLifetimeMs");
    if (
      typeof ttl === "number" &&
      typeof lifetime === "number" &&
      ttl > lifetime
    )
      errors.add("ttlMs must fit the session lifetime");
  } else if (
    api === "createManagedFavorites" ||
    api === "createManagedTriage"
  ) {
    callback("identify");
    callback("authorize");
    callback("verifyAdoption");
    object("store");
    if (get("store.durable") === false)
      errors.add("Use durable transactional storage");
    if (object("codec")) {
      callback("codec.seal");
      callback("codec.open");
    }
    if (api === "createManagedTriage") callback("activity");
    else callback("joinResource", true);
  } else if (api === "createTriageWake") {
    for (const field of ["tenant", "workspace", "id", "configuration"])
      text(field);
    object("agency");
    object("store");
    if (get("store.durable") === false || get("synthetic") !== absent)
      errors.add("Use durable Queue scheduling with Agency");
    for (const field of [
      "authorize",
      "verifyReview",
      "invalidate",
      "confirmed",
    ])
      callback(field);
  } else if (api === "postgresScopedStore") callback("transaction");
  else if (api === "createManagedComments" || api === "createManagedChat") {
    object("store");
    if (get("store.durable") === false) errors.add("Use a durable store");
    if (object("codec")) {
      callback("codec.seal");
      callback("codec.open");
    }
    callback("authorize");
    if (api === "createManagedComments") {
      for (const name of [
        "identify",
        "inbox",
        "verifyAdoption",
        "resolveMention",
      ])
        callback(name);
      callback("joinAuthor", true);
      callback("email", true);
      const k = get("topK");
      if (
        typeof k === "number" &&
        (!Number.isSafeInteger(k) || k < 1 || k > 100)
      )
        errors.add("Use topK from 1 to 100");
    } else {
      if (object("scope"))
        for (const name of [
          "tenant",
          "actor",
          "provider",
          "connectionId",
          "revision",
        ])
          text("scope." + name);
      callback("verifyAdapter");
      callback("verifyReview");
    }
  } else if (api === "createManagedChatPack") callback("resolve");
  else if (api === "postgresCommentsStore") callback("transaction");
  else if (api === "refreshChatHistory" || api === "ingestChatPage") {
    if (prod)
      errors.add(
        "Use managed Chat. Legacy page functions are offline fixtures",
      );
  } else if (api === "createManagedDigest") {
    text("kind");
    object("inbox");
    object("store");
    callback("build");
    if (object("schedule")) {
      text("schedule.id");
      text("schedule.configuration");
      object("schedule.agency");
      object("schedule.store");
      callback("schedule.authorize");
      callback("schedule.verifyReview");
      callback("schedule.enqueue", true);
      if (get("schedule.synthetic") !== absent)
        errors.add("Use durable Queue scheduling with Agency");
    }
  } else if (api === "createManagedMentions") {
    text("kind");
    callback("verifySource");
    callback("resolve");
    callback("compose");
  } else if (api === "createActorInbox") {
    text("tenant");
    text("actor");
    object("store");
    callback("permission");
    callback("visibleMention", true);
    callback("verify");
    if (object("codec")) {
      callback("codec.seal");
      callback("codec.open");
    }
    if (get("email") !== absent && object("email")) {
      object("email.adapter");
      object("email.protection");
      if (object("email.preferences")) {
        callback("email.preferences.prepare");
        callback("email.preferences.verify");
      }
    }
  } else if (api === "postgresInboxStore") callback("transaction");
  else if (api === "createManagedNotificationsPack") {
    text("table");
    callback("resolve");
  } else if (api === "createDigestPack" && get("dryRun") === true) {
    callback("buildDigest");
    callback("listActors");
  } else if (
    !prod &&
    pkg === "@absolutejs/artifacts" &&
    get("synthetic") === unknown
  )
    pending.add("synthetic");
  else if (prod || get("synthetic") !== true)
    errors.add(
      "Use the managed factory for live delivery. Restrict synthetic callbacks to offline fixtures",
    );
  return finish();
}
