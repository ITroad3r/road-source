import { describe, expect, it } from "vitest";
import { openAiBaseUrl, openAiFailureFromStatus, openAiModel, readResponsesOutput, resolveAiProvider } from "./ai-provider";

describe("AI provider selection", () => {
  it("keeps Lovable AI wherever its key exists", () => {
    expect(resolveAiProvider({ LOVABLE_API_KEY: "l", OPENAI_API_KEY: "o" })).toBe("lovable");
  });
  it("uses OpenAI on a self-hosted server that only has an OpenAI key", () => {
    expect(resolveAiProvider({ OPENAI_API_KEY: "o" })).toBe("openai");
  });
  it("honours an explicit provider only when that provider's key is set", () => {
    expect(resolveAiProvider({ AI_PROVIDER: "openai", LOVABLE_API_KEY: "l", OPENAI_API_KEY: "o" })).toBe("openai");
    expect(resolveAiProvider({ AI_PROVIDER: "openai", LOVABLE_API_KEY: "l" })).toBeNull();
  });
  it("reports no provider when nothing is configured", () => {
    expect(resolveAiProvider({})).toBeNull();
  });
  it("picks the task model, then the shared model, then the default", () => {
    expect(openAiModel({ OPENAI_ALIGN_MODEL: "a", OPENAI_MODEL: "m" }, "align")).toBe("a");
    expect(openAiModel({ OPENAI_ALIGN_MODEL: "a", OPENAI_MODEL: "m" }, "parse")).toBe("m");
    expect(openAiModel({}, "parse")).toBe("gpt-6.1-sol");
  });
  it("normalises a custom base URL", () => {
    expect(openAiBaseUrl({ OPENAI_BASE_URL: "https://proxy.example/v1/" })).toBe("https://proxy.example/v1");
    expect(openAiBaseUrl({})).toBe("https://api.openai.com/v1");
  });
});

describe("OpenAI response reading", () => {
  const message = (content: unknown[]) => ({ type: "message", content });
  it("joins the answer text of a completed response", () => {
    const payload = { status: "completed", output: [{ type: "reasoning" }, message([{ type: "output_text", text: '{"a":' }, { type: "output_text", text: "1}" }])] };
    expect(readResponsesOutput(payload)).toEqual({ ok: true, text: '{"a":1}' });
  });
  it("reports a refusal instead of returning text", () => {
    expect(readResponsesOutput({ status: "completed", output: [message([{ type: "refusal", refusal: "no" }])] })).toEqual({ ok: false, reason: "refused" });
  });
  it("reports a cut-off answer", () => {
    expect(readResponsesOutput({ status: "incomplete", output: [message([{ type: "output_text", text: "{" }])] })).toEqual({ ok: false, reason: "incomplete" });
  });
  it("treats an unexpected payload as a failure", () => {
    expect(readResponsesOutput(null)).toEqual({ ok: false, reason: "failed" });
  });
  it("maps provider errors to the app's failure reasons", () => {
    expect(openAiFailureFromStatus(429, "insufficient_quota")).toBe("credits");
    expect(openAiFailureFromStatus(429, "rate_limit_exceeded")).toBe("rate");
    expect(openAiFailureFromStatus(401, undefined)).toBe("access");
    expect(openAiFailureFromStatus(500, undefined)).toBe("failed");
  });
});
