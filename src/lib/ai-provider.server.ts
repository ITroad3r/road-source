import process from "node:process";
import {
  openAiBaseUrl,
  openAiFailureFromStatus,
  openAiModel,
  readResponsesOutput,
  type AiFailure,
  type AiTextResult,
} from "./ai-provider";

// Server-only: direct OpenAI access for self-hosted deployments (no Lovable AI key there).
export async function callOpenAiResponses(body: Record<string, unknown>): Promise<AiTextResult> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) return { ok: false, reason: "access" };
  let response: Response;
  try {
    response = await fetch(`${openAiBaseUrl(process.env)}/responses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error("OpenAI request failed", error instanceof Error ? error.message : "unknown error");
    return { ok: false, reason: "failed" };
  }
  if (!response.ok) {
    const detail: unknown = await response.json().catch(() => null);
    const errorInfo =
      typeof detail === "object" && detail !== null ? (detail as { error?: { code?: unknown; type?: unknown } }).error : undefined;
    const code = typeof errorInfo?.code === "string" ? errorInfo.code : undefined;
    console.error("OpenAI error", { status: response.status, code, type: errorInfo?.type });
    return { ok: false, reason: openAiFailureFromStatus(response.status, code) };
  }
  return readResponsesOutput(await response.json().catch(() => null));
}

const PARSE_ERRORS: Record<AiFailure, string> = {
  rate: "Rate limit reached. Please try again in a moment.",
  credits: "AI credits exhausted. Please check the AI provider account.",
  access: "AI provider rejected the request. Check the configured API key and model.",
  refused: "The AI provider declined to read this document.",
  incomplete: "The AI answer was cut off. Please try again.",
  failed: "AI provider error. Please try again.",
};

// Sends one uploaded document and returns the model's JSON text.
export async function extractDocumentJsonWithOpenAi(options: {
  instructions: string;
  prompt: string;
  mime: string;
  base64: string;
  filename: string;
}): Promise<string> {
  const dataUrl = `data:${options.mime};base64,${options.base64}`;
  const document = options.mime.startsWith("image/")
    ? { type: "input_image", image_url: dataUrl }
    : { type: "input_file", filename: options.filename, file_data: dataUrl };
  const result = await callOpenAiResponses({
    model: openAiModel(process.env, "parse"),
    instructions: options.instructions,
    input: [{ role: "user", content: [{ type: "input_text", text: options.prompt }, document] }],
    text: { format: { type: "json_object" } },
  });
  if (!result.ok) throw new Error(PARSE_ERRORS[result.reason]);
  return result.text;
}
