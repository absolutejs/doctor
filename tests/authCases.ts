export const base = "getUser(){},providersConfiguration:{}";
export const issuer = "https://auth.example";
export const guide = `{serviceName:'Test',authorizationServer:'${issuer}',resources:[{name:'app',metadataUrl:'https://api.example/meta',resource:'https://api.example',scopes:['read']}]}`;
export const registration =
  "{postClaimScopes:['read'],allowAnonymous:true,revokeAccessTokens(){},guideRoute:'/register'}";
export const stores =
  "getUserId(){},clientStore:{findClient(){}},authorizationCodeStore:{consumeCode(){},deleteForUserClient(){},saveCode(){}},refreshTokenStore:{consumeToken(){},deleteForUser(){},deleteForUserClient(){},getToken(){},listClientIdsForUser(){},listConnections(){},revokeByConsumedToken(){},rotateToken(){},saveToken(){}},signingKey:{kid:'demo',publicJwk:{},sign(){}}";
export const host = `{${base},oidc:{${stores},issuer:'${issuer}'},agentAuth:{authorizationServer:'${issuer}',scopes:['read'],agentRegistration:${registration},oauthGuide:${guide}}}`;
export const mobile =
  "{issuer:'https://auth.example',clientId:'PRIVATE_MARKER',redirectUri:'app://callback',storage:{get(){},set(){},remove(){}},links:{getLaunchUrl(){},openExternal(){},onOpen(){}}}";
export const service = "VA" + "1".repeat(32);
export const provider = `{profile:{verifyServiceSid:'${service}',client:{verify:{v2:{services(){}}}}},serviceTokenTtlMs:120000}`;
export const start =
  "{channel:'sms',purpose:'step_up',subject:'PRIVATE_MARKER',to:'+15550000000'}";
export const challenge =
  start.slice(0, -1) +
  ",reference:'VE" +
  "2".repeat(32) +
  "',code:'PRIVATE_MARKER'}";
const transport = "{fetchOptional(){},signIn(){},signOut(){}}";
export const cases: Record<string, [string, string]> = {
  auth: [host, host.replace("'read'", "'write'")],
  createAuthApplications: [
    host,
    host.replace("revokeAccessTokens(){}", "revokeAccessTokens:false"),
  ],
  generateAgentOAuthGuide: [
    guide,
    guide.replace("https://api.example/meta", "http://api.example/meta"),
  ],
  providersFromEnv: [
    "{google:{scope:['profile']}}",
    "{google:{scope:'profile'}}",
  ],
  createRedisAuthSessionStore: [
    "{keys(){},set(){},del(){},get(){}},v=>v",
    "{set(){},get(){},del(){}},v=>v",
  ],
  createPostgresAuthSessionStore: [
    "{select(){},insert(){},delete(){}},v=>v",
    "{select(){},insert(){},delete(){}},false",
  ],
  createNeonAuthSessionStore: [
    "'postgres://db/app',v=>v",
    "'https://example.org',v=>v",
  ],
  createMobileAuthClient: [
    mobile,
    mobile.replace("remove(){}", "remove:false"),
  ],
  createMobileAuthTransport: [
    transport + ",{baseUrl:'https://app.example'}",
    transport + ",{baseUrl:'relative'}",
  ],
  createTwilioVerificationProvider: [
    provider,
    provider.replace("120000", "119999"),
  ],
  "createTwilioVerificationProvider.start": [
    start,
    start.replace("+15550000000", "123"),
  ],
  "createTwilioVerificationProvider.check": [
    challenge,
    challenge.replace("VE", "VA"),
  ],
  "createTwilioVerificationProvider.cancel": [
    challenge,
    challenge.replace("VE", "VA"),
  ],
  "createMobileAuthClient.signIn": [
    "{authorizationParameters:{login_hint:'PRIVATE_MARKER'}}",
    "{authorizationParameters:{state:'PRIVATE_MARKER'}}",
  ],
  "createAbsoluteExpoAuthClient.signIn": [
    "{}",
    "{authorizationParameters:{redirect_uri:'PRIVATE_MARKER'}}",
  ],
};
