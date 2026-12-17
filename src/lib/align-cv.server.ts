import process from "node:process";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { zodToJsonSchema } from "zod-to-json-schema";
import { ALIGN_CV_PROMPT, alignmentResultSchema, alignCvInputSchema } from "./align-cv";
import { openAiModel, resolveAiProvider } from "./ai-provider";
import { callOpenAiResponses } from "./ai-provider.server";
import type { z } from "zod";

type AlignCvInput = z.infer<typeof alignCvInputSchema>;

// One request shape for both providers, so the prompt and documents can never drift apart.
function alignRequest(data: AlignCvInput) {
  return {
    instructions: ALIGN_CV_PROMPT,
    input: [{ role: "user" as const, content: [
      { type: "input_text" as const, text: `Output language: ${data.language}. Target role: ${data.target_role || "Select the role evidenced by the source CV"}. First document: candidate CV. Second document: client specification.` },
      { type: "input_file" as const, filename: data.candidate.name, file_data: `data:application/pdf;base64,${data.candidate.base64}` },
      { type: "input_file" as const, filename: data.specification.name, file_data: `data:application/pdf;base64,${data.specification.base64}` },
    ] }],
    text: { format: { type: "json_schema" as const, name: "aligned_cv", strict: true, schema: zodToJsonSchema(alignmentResultSchema, { $refStrategy: "none" }) } },
  };
}

function parseAlignment(output: string) {
  let json: unknown;
  try {
    json = JSON.parse(output);
  } catch {
    return { ok: false as const, error: "invalid" as const };
  }
  const result = alignmentResultSchema.safeParse(json);
  if (!result.success) return { ok: false as const, error: "invalid" as const };
  return { ok: true as const, result: result.data };
}

// Self-hosted path: the server's own OpenAI key, same request as the managed gateway.
async function generateWithOpenAi(data: AlignCvInput) {
  const answer = await callOpenAiResponses({ model: openAiModel(process.env, "align"), ...alignRequest(data) });
  if (answer.ok) return parseAlignment(answer.text);
  if (answer.reason === "refused") return { ok: false as const, error: "refused" as const };
  if (answer.reason === "incomplete") return { ok: false as const, error: "incomplete" as const };
  if (answer.reason === "credits") return { ok: false as const, error: "credits" as const };
  if (answer.reason === "rate") return { ok: false as const, error: "rate" as const };
  if (answer.reason === "access") return { ok: false as const, error: "access" as const };
  return { ok: false as const, error: "failed" as const };
}

// Provider boundary: replace this adapter when moving away from managed Lovable AI.
export async function generateAlignedCv(data: AlignCvInput) {
  if (resolveAiProvider(process.env) === "openai") return generateWithOpenAi(data);
  try {
    const response = await generateResponse({ model: "openai/gpt-6.1-sol", ...alignRequest(data) });
    const messages = response.output.filter((item) => item.type === "message");
    if (messages.some((item) => item.content.some((part) => part.type === "refusal"))) {
      return { ok: false as const, error: "refused" as const };
    }
    if (response.status !== "completed") return { ok: false as const, error: "incomplete" as const };
    const output = messages.flatMap((item) => item.content.flatMap((part) => part.type === "output_text" ? [part.text] : [])).join("");
    return parseAlignment(output);
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("Align CV gateway failure", { code: error.code, outcome: error.outcome, ids: error.ids });
      if (error.code === "payment_required") return { ok: false as const, error: "credits" as const };
      if (error.code === "rate_limited") return { ok: false as const, error: "rate" as const };
      if (error.code === "permission_denied") return { ok: false as const, error: "access" as const };
      if (error.outcome === "unknown") return { ok: false as const, error: "unknown" as const };
    }
    return { ok: false as const, error: "failed" as const };
  }
}