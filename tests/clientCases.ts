type Case = [string, string, string, string, string];
export const clientCases: Case[] = [
  [
    "commerce-operations-promostandards",
    "createPromoStandardsAdapter",
    "stock",
    "{productId:'a',sizes:['s']}",
    "{productId:'a',sizes:[false]}",
  ],
  [
    "partnership",
    "createCandidateLedger",
    "entriesFor",
    "{ownerId:'a',intakeId:null},'person'",
    "{ownerId:'a',intakeId:null},'invalid'",
  ],
  [
    "handoff",
    "createHandoffRecorder",
    "record",
    "{correlationId:'a',service:'b',operation:'c',source:'host',outcome:'started'}",
    "{correlationId:'a',service:'b',operation:'c',source:'host',outcome:'oops'}",
  ],
  [
    "handoff",
    "createHandoffRecorder",
    "summary",
    "{correlationId:'a'}",
    "{correlationId:''}",
  ],
  ...["get", "post", "patch", "delete", "put"].map(
    (m): Case => [
      "absolute",
      "createApiClient",
      m,
      "'/orders'",
      "'//PRIVATE_MARKER'",
    ],
  ),
  [
    "chat-matrix",
    "createMatrixChatAdapter",
    "listMessages",
    "'!channel:example.org',null",
    "'bad',null",
  ],
  [
    "chat-matrix",
    "createMatrixChatAdapter",
    "listConversations",
    "null",
    "'next'",
  ],
  [
    "chat-matrix",
    "createMatrixChatAdapter",
    "readChanges",
    "'cursor'",
    "false",
  ],
  ...(["docusign", "dropbox-sign"] as const).flatMap((name): Case[] => {
    const path = "esign-" + name,
      api = name === "docusign" ? "docusignOAuth" : "dropboxSignOAuth";
    return [
      [
        path,
        api,
        "authorizationUrl",
        "{state:'a',redirectUri:'https://example.org'}",
        "{state:'',redirectUri:'https://example.org'}",
      ],
      [
        path,
        api,
        "exchangeCode",
        name === "docusign"
          ? "{code:'a',redirectUri:'https://example.org'}"
          : "{code:'a',state:'b'}",
        "{code:'PRIVATE_MARKER'}",
      ],
      [path, api, "refresh", "'PRIVATE_MARKER'", "''"],
      [
        path,
        api,
        name === "docusign" ? "accounts" : "account",
        "'PRIVATE_MARKER'",
        "false",
      ],
    ];
  }),
  ["hotkeys", "createHotkeyRegistry", "register", "'a',()=>{}", "'a',false"],
  ["hotkeys", "createHotkeyRegistry", "pushScope", "'modal'", "''"],
  ["hotkeys", "createHotkeyRegistry", "popScope", "'modal'", "false"],
  ["theme", "createThemeStore", "setPreference", "'system'", "'invalid'"],
  ["theme", "createThemeStore", "subscribe", "()=>{}", "false"],
];
