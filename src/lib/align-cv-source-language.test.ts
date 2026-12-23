import { describe, expect, it, vi } from "vitest";
import { blankWorkspaceCv, workspaceResult } from "./cv-workspace";
const { generateResponse } = vi.hoisted(() => ({ generateResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateResponse, GatewayError: class extends Error {} }));
vi.mock("./ai-provider", () => ({ resolveAiProvider: () => "lovable", openAiModel: () => "unused" }));
import { generateAlignedCv } from "./align-cv.server";
const cv = { ...blankWorkspaceCv("Candidate"), profile: "Ingénieur en développement des projets" };
const candidate = { name: "cv.pdf", base64: "JVBERi0xLjQ=" };
function response(output: unknown) { return { status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(output) }] }] }; }
describe("Alignment retains source language", () => {
  it("brands in French even if the UI request previously selected English", async () => {
    generateResponse.mockResolvedValue(response({ source_language: "fr", cv }));
    const result = await generateAlignedCv({ candidate, language: "en", target_role: "" });
    expect(result).toEqual({ ok: true, sourceLanguage: "fr", result: workspaceResult(cv) });
    const prompt = generateResponse.mock.lastCall?.[0].input[0].content[0].text;
    expect(prompt).toContain("without changing or translating");
  });
  it("aligns to a job spec without using its language or the UI language", async () => {
    generateResponse.mockResolvedValue(response({ source_language: "fr", result: workspaceResult(cv) }));
    const result = await generateAlignedCv({ candidate, specification: candidate, language: "en", target_role: "Java" });
    expect(result.ok && result.sourceLanguage).toBe("fr");
    expect(generateResponse.mock.lastCall?.[0].input[0].content[0].text).toContain("regardless of the client specification's language");
  });
});
