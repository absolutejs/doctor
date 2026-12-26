// Each case changes one adapter option without removing valid credentials.
export const voiceCases = {
  assemblyai: ["endOfTurnConfidenceThreshold", "1", "1.01"],
  azureSTT: ["connectTimeoutMs", "10", "0"],
  azureTTS: ["styleDegree", "1", "-1"],
  cartesia: [
    "outputFormat",
    "{container:'raw',encoding:'pcm_f32le'}",
    "{container:'wav'}",
  ],
  deepgram: ["keepAliveMs", "0", "-1"],
  elevenlabs: [
    "websocket",
    "{inactivityTimeoutSec:180}",
    "{inactivityTimeoutSec:181}",
  ],
  gemini: ["responseModalities", "['AUDIO']", "['IMAGE']"],
  gladia: ["languages", "['en']", "['en','']"],
  googleSpeech: ["flushOnClose", "false", "true"],
  googleSpeechStream: [
    "recognizer",
    "'projects/test/locations/global/recognizers/_'",
    "'wrong'",
  ],
  lmnt: ["sampleRate", "8000", "16000"],
  neets: ["temperature", "0", "-1"],
  openai: ["maxOutputTokens", "'inf'", "0"],
  openaiWhisper: ["flushOnClose", "false", "true"],
  playht: ["sampleRate", "8000", "16000"],
  rime: ["sampleRate", "8000", "16000"],
  smallest: ["speed", "1", "0"],
  soniox: ["languageHints", "['en']", "[1]"],
  speechmatics: ["maxDelay", "1", "0"],
} as const;
export function extra(api: string) {
  switch (api) {
    case "elevenlabs":
      return "transport:'websocket',";
    case "lmnt":
      return "format:'mulaw',";
    case "playht":
      return "outputFormat:'mulaw',";
    case "rime":
      return "audioFormat:'mulaw',";
    default:
      return "";
  }
}
export const grant =
  "{tenant:'t',account:'a',session:'s',actor:'u',revision:'r',grantId:'id',provider:'deepgram',configDigest:'PRIVATE_MARKER',deadline:12345678900000,maxOperations:1000000,enforced:true,cost:{kind:'standalone',budget:'b',period:'p',maximumMicros:1}}";
export const ticket =
  "{tenant:'t',account:'a',session:'s',actor:'u',revision:'r',operation:'o',approval:'a',model:'m',settings:{},timeoutMs:300000,expiresAt:12345678900000}";
export const speech =
  "{grant:" +
  grant +
  ",voice:'a',text:'PRIVATE_MARKER',format:{channels:1,encoding:'pcm_s16le',container:'raw',sampleRateHz:8000}}";
export const model =
  "{grant:{maxRequests:1,maxOutputTokens:32768,expiresAt:12345678900000},gateway:{run(){}},input:'PRIVATE_MARKER'}";
