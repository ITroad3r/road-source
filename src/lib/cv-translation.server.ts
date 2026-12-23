import process from "node:process";
import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { zodToJsonSchema } from "zod-to-json-schema";
import { alignedCvSchema } from "./align-cv";
import { TRANSLATE_CV_PROMPT, preservesCvStructure, translateCvInputSchema } from "./cv-translation";
import { resolveAiProvider, openAiModel } from "./ai-provider";
import { callOpenAiResponses } from "./ai-provider.server";
import type { z } from "zod";

export async function translateCvContent(data: z.infer<typeof translateCvInputSchema>) {
  const request = {
    instructions: TRANSLATE_CV_PROMPT,
    input: [{ role: "user" as const, content: [{ type: "input_text" as const, text: `Translate into ${data.language === "fr" ? "French" : "English"}. Return JSON. CV:\n${JSON.stringify(data.cv)}` }] }],
    text: { format: { type: "json_schema" as const, name: "translated_cv", strict: true, schema: zodToJsonSchema(alignedCvSchema, { $refStrategy: "none" }) } },
  };
  try {
    let output = "";
    if (resolveAiProvider(process.env) === "openai") {
      const response = await callOpenAiResponses({ model: openAiModel(process.env, "align"), ...request });
      if (!response.ok) return { ok: false as const, error: response.reason };
      output = response.text;
    } else {
      const stream = await streamResponse({ model: "openai/gpt-6.1-sol", ...request, reasoning: { effort: "low" } });
      let completed = false;
      for await (const event of stream) {
        if (event.type === "response.completed") {
          completed = true;
          const messages = event.response.output.filter(item => item.type === "message");
          if (messages.some(item => item.content.some(part => part.type === "refusal"))) return { ok: false as const, error: "refused" };
          output = messages.flatMap(item => item.content.flatMap(part => part.type === "output_text" ? [part.text] : [])).join("");
        }
      }
      if (!completed) return { ok: false as const, error: "incomplete" };
    }
    const translated = alignedCvSchema.safeParse(JSON.parse(output));
    if (!translated.success || !preservesCvStructure(data.cv, translated.data)) return { ok: false as const, error: "invalid" };
    return { ok: true as const, cv: translated.data };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("CV translation failure", { code: error.code, ids: error.ids });
      if (error.code === "payment_required") return { ok: false as const, error: "credits" };
      if (error.code === "rate_limited") return { ok: false as const, error: "rate" };
      if (error.code === "permission_denied") return { ok: false as const, error: "access" };
      if (error.outcome === "unknown") return { ok: false as const, error: "unknown" };
    }
    return { ok: false as const, error: "failed" };
  }
}