import process from "node:process";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { zodToJsonSchema } from "zod-to-json-schema";
import { ALIGN_CV_PROMPT, BRAND_CV_PROMPT, alignedCvSchema, alignmentResultSchema, alignCvInputSchema } from "./align-cv";
import { workspaceResult } from "./cv-workspace";
import { openAiModel, resolveAiProvider } from "./ai-provider";
import { callOpenAiResponses } from "./ai-provider.server";
import type { z } from "zod";
import { z as schema } from "zod";

type AlignCvInput = z.infer<typeof alignCvInputSchema>;
const brandedOutput = schema.object({ source_language: schema.enum(["fr", "en"]), cv: alignedCvSchema });
const alignedOutput = schema.object({ source_language: schema.enum(["fr", "en"]), result: alignmentResultSchema });

// One request shape for both providers, so the prompt and documents can never drift apart.
function alignRequest(data: AlignCvInput) {
  const candidate = { type: "input_file" as const, filename: data.candidate.name, file_data: `data:application/pdf;base64,${data.candidate.base64}` };
  // Without a job specification the CV is only moved into the branded template, content untouched.
  if (!data.specification) return {
    instructions: BRAND_CV_PROMPT,
    input: [{ role: "user" as const, content: [
      { type: "input_text" as const, text: "Detect the candidate CV's original language (fr/en) in source_language. Copy the complete content of this CV into cv without changing or translating it. Return JSON." },
      candidate,
    ] }],
    text: { format: { type: "json_schema" as const, name: "branded_cv", strict: true, schema: zodToJsonSchema(brandedOutput, { $refStrategy: "none" }) } },
  };
  return {
    instructions: ALIGN_CV_PROMPT,
    input: [{ role: "user" as const, content: [
      { type: "input_text" as const, text: `Detect the FIRST document's original language (fr/en) in source_language. Write all result content in that same language, regardless of the client specification's language. Do not translate the candidate CV. Return JSON. Target role: ${data.target_role || "Select the role evidenced by the source CV"}. First document: candidate CV. Second document: client specification.` },
      candidate,
      { type: "input_file" as const, filename: data.specification.name, file_data: `data:application/pdf;base64,${data.specification.base64}` },
    ] }],
    text: { format: { type: "json_schema" as const, name: "aligned_cv", strict: true, schema: zodToJsonSchema(alignedOutput, { $refStrategy: "none" }) } },
  };
}

function parseAlignment(output: string, brandingOnly: boolean) {
  let json: unknown;
  try {
    json = JSON.parse(output);
  } catch {
    return { ok: false as const, error: "invalid" as const };
  }
  if (brandingOnly) {
    const cv = brandedOutput.safeParse(json);
    return cv.success ? { ok: true as const, result: workspaceResult(cv.data.cv), sourceLanguage: cv.data.source_language } : { ok: false as const, error: "invalid" as const };
  }
  const result = alignedOutput.safeParse(json);
  if (!result.success) return { ok: false as const, error: "invalid" as const };
  return { ok: true as const, result: result.data.result, sourceLanguage: result.data.source_language };
}

// Self-hosted path: the server's own OpenAI key, same request as the managed gateway.
async function generateWithOpenAi(data: AlignCvInput) {
  const answer = await callOpenAiResponses({ model: openAiModel(process.env, "align"), ...alignRequest(data) });
  if (answer.ok) return parseAlignment(answer.text, !data.specification);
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
    // Copying a CV into the template needs no deliberation; low effort keeps the wait short.
    const response = await generateResponse({ model: "openai/gpt-6.1-sol", ...alignRequest(data), ...(data.specification ? {} : { reasoning: { effort: "low" as const } }) });
    const messages = response.output.filter((item) => item.type === "message");
    if (messages.some((item) => item.content.some((part) => part.type === "refusal"))) {
      return { ok: false as const, error: "refused" as const };
    }
    if (response.status !== "completed") return { ok: false as const, error: "incomplete" as const };
    const output = messages.flatMap((item) => item.content.flatMap((part) => part.type === "output_text" ? [part.text] : [])).join("");
    return parseAlignment(output, !data.specification);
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