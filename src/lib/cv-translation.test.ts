import { describe, expect, it, vi, beforeEach } from "vitest";
import { preservesCvStructure, translateCvInputSchema } from "./cv-translation";
import { blankWorkspaceCv } from "./cv-workspace";
const { streamResponse, callOpenAiResponses, provider } = vi.hoisted(() => ({ streamResponse: vi.fn(), callOpenAiResponses: vi.fn(), provider: { value: "lovable" } }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse, GatewayError: class extends Error {} }));
vi.mock("./ai-provider", () => ({ resolveAiProvider: () => provider.value, openAiModel: () => "unused" }));
vi.mock("./ai-provider.server", () => ({ callOpenAiResponses }));
import { translateCvContent } from "./cv-translation.server";
const source = { ...blankWorkspaceCv("Candidate"), profile: "Ingénieur avec quatre ans d’expérience.", experiences: [{ title: "Ingénieur", company: "ITROAD", period: "2022–2026", description: "Projet", bullets: ["Développement des services"], environment: "Java" }] };
const translated = { ...source, profile: "Engineer with four years of experience.", experiences: source.experiences.map(e => ({ ...e, title: "Engineer", description: "Project", bullets: ["Developed services"] })) };
function completed(cv: unknown) { return (async function* () { yield { type: "response.completed", response: { output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(cv) }] }] } }; })(); }
beforeEach(() => { streamResponse.mockReset(); callOpenAiResponses.mockReset(); provider.value = "lovable"; });
describe("Post-alignment translation", () => {
  it("accepts only complete CVs and English/French targets", () => {
    expect(translateCvInputSchema.safeParse({ cv: source, language: "en" }).success).toBe(true);
    expect(translateCvInputSchema.safeParse({ cv: source, language: "de" }).success).toBe(false);
  });
  it("accepts translated text while preserving names, dates and bullet counts", () => {
    expect(preservesCvStructure(source, translated)).toBe(true);
  });
  it("rejects omitted responsibilities or changed employer/date", () => {
    for (const changes of [{ bullets: [] }, { company: "Different" }, { period: "2020" }]) {
      expect(preservesCvStructure(source, { ...translated, experiences: translated.experiences.map(e => ({ ...e, ...changes })) })).toBe(false);
    }
  });
  it("returns translated content only after the provider completes", async () => {
    streamResponse.mockResolvedValue(completed(translated));
    expect(await translateCvContent({ cv: source, language: "en" })).toEqual({ ok: true, cv: translated });
    expect(streamResponse.mock.calls[0]?.[0].input[0].content[0].text).toContain("Translate into English");
  });
  it("translates English back into French using the self-hosted provider", async () => {
    provider.value = "openai";
    callOpenAiResponses.mockResolvedValue({ ok: true, text: JSON.stringify(source) });
    expect(await translateCvContent({ cv: translated, language: "fr" })).toEqual({ ok: true, cv: source });
    expect(callOpenAiResponses.mock.lastCall?.[0].input[0].content[0].text).toContain("Translate into French");
    expect(streamResponse).not.toHaveBeenCalled();
  });
  it("rejects incomplete provider streams", async () => {
    streamResponse.mockResolvedValue((async function* () { yield { type: "response.output_text.delta", delta: "partial" }; })());
    expect(await translateCvContent({ cv: source, language: "en" })).toEqual({ ok: false, error: "incomplete" });
  });
  it("preserves the input when translation fails validation", async () => {
    streamResponse.mockResolvedValue(completed({ ...translated, experiences: [] }));
    const copy = JSON.stringify(source);
    expect(await translateCvContent({ cv: source, language: "en" })).toEqual({ ok: false, error: "invalid" });
    expect(JSON.stringify(source)).toBe(copy);
  });
});
