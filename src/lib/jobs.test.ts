import { describe, it, expect } from "vitest";
import { applicationSchema, validateCvFile } from "./jobs";

describe("job applications", () => {
  it("requires a CV", () => expect(validateCvFile(null)).not.toBeNull());
  it("rejects non-PDF/Word CVs", () =>
    expect(validateCvFile(new File(["x"], "a.png", { type: "image/png" }))).not.toBeNull());
  it("accepts a PDF CV", () =>
    expect(validateCvFile(new File(["x"], "a.pdf", { type: "application/pdf" }))).toBeNull());
  it("requires email, phone, years and education", () => {
    const r = applicationSchema().safeParse({ full_name: "Ana Diaz", email: "bad", phone: "x", years_experience: 3, education_level: "master" });
    expect(r.success).toBe(false);
    const ok = applicationSchema().safeParse({ full_name: "Ana Diaz", email: "a@b.co", phone: "+212 600 000000", years_experience: 3, education_level: "master" });
    expect(ok.success).toBe(true);
  });
});
