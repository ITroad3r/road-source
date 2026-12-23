import { describe, expect, it } from "vitest";
import { detectCvLanguage, cvContentLanguage } from "./cv-language";
import { alignedCvSchema } from "./align-cv";

describe("CV source language", () => {
  it("detects French content even with English technical terms", () => {
    expect(detectCvLanguage("Référente technique Java Spring Boot. Conception et développement des projets avec une équipe. Gestion des données depuis 2022.")).toBe("fr");
  });
  it("detects English content independently of the UI", () => {
    expect(detectCvLanguage("Professional engineer with four years of experience. Developed data projects for the team and built services.")).toBe("en");
  });
  it("does not guess from names or technologies alone", () => {
    expect(detectCvLanguage("Hakima Java Spring Boot SQL")).toBeNull();
  });
  it("ignores English structure keys when detecting a stored French CV", () => {
    const cv = alignedCvSchema.parse({ full_name: "Candidate", role_title: "Ingénieur", profile: "Conception et développement des projets avec une équipe", skill_groups: [], languages: [], educations: [], experiences: [], projects: [], additional: [] });
    expect(cvContentLanguage(cv)).toBe("fr");
  });
});