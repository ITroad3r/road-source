// Which AI provider serves the CV features (CV reading, branded CV, Align CV).
// Lovable-hosted deployments have LOVABLE_API_KEY; self-hosted ones bring an OpenAI key.
// Pure helpers only: the network call lives in ai-provider.server.ts.

export type AiProvider = "lovable" | "openai";
export type AiTask = "align" | "parse";
type Env = Record<string, string | undefined>;

export const DEFAULT_OPENAI_MODEL = "gpt-6.1-sol";
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";

export function resolveAiProvider(env: Env): AiProvider | null {
  const forced = env["AI_PROVIDER"]?.trim().toLowerCase();
  if (forced === "openai") return env["OPENAI_API_KEY"] ? "openai" : null;
  if (forced === "lovable") return env["LOVABLE_API_KEY"] ? "lovable" : null;
  if (env["LOVABLE_API_KEY"]) return "lovable";
  if (env["OPENAI_API_KEY"]) return "openai";
  return null;
}

export function openAiModel(env: Env, task: AiTask): string {
  const specific = task === "align" ? env["OPENAI_ALIGN_MODEL"] : env["OPENAI_PARSE_MODEL"];
  return specific?.trim() || env["OPENAI_MODEL"]?.trim() || DEFAULT_OPENAI_MODEL;
}

export function openAiBaseUrl(env: Env): string {
  return (env["OPENAI_BASE_URL"]?.trim() || DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, "");
}

export type AiFailure = "refused" | "incomplete" | "rate" | "credits" | "access" | "failed";
export type AiTextResult = { ok: true; text: string } | { ok: false; reason: AiFailure };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// Reads the text of an OpenAI Responses API result, reporting refusals and cut-off answers.
export function readResponsesOutput(payload: unknown): AiTextResult {
  if (!isRecord(payload) || !Array.isArray(payload["output"])) return { ok: false, reason: "failed" };
  let text = "";
  for (const item of payload["output"]) {
    if (!isRecord(item) || item["type"] !== "message" || !Array.isArray(item["content"])) continue;
    for (const part of item["content"]) {
      if (!isRecord(part)) continue;
      if (part["type"] === "refusal") return { ok: false, reason: "refused" };
      if (part["type"] === "output_text" && typeof part["text"] === "string") text += part["text"];
    }
  }
  if (payload["status"] !== "completed") return { ok: false, reason: "incomplete" };
  if (!text) return { ok: false, reason: "failed" };
  return { ok: true, text };
}

export function openAiFailureFromStatus(status: number, code: string | undefined): AiFailure {
  if (status === 429) return code === "insufficient_quota" ? "credits" : "rate";
  if (status === 401 || status === 403) return "access";
  return "failed";
}
