import { describe, it, expect } from "vitest";
import { applicationSchema, isDuplicateApplicationError, normalizeApplicationEmail, validateCvFile } from "./jobs";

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
  it("normalizes email casing and whitespace so the same address cannot apply twice", () => {
    const result = applicationSchema().safeParse({ full_name: "Ana Diaz", email: "  Ana.Diaz@Example.COM ", phone: "+212 600 000000", years_experience: 3, education_level: "master" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("ana.diaz@example.com");
    expect(normalizeApplicationEmail(" TEST@ITROAD.MA ")).toBe("test@itroad.ma");
  });
  it("recognizes the database duplicate-application rejection", () => {
    expect(isDuplicateApplicationError({ code: "23505" })).toBe(true);
    expect(isDuplicateApplicationError({ code: "42501" })).toBe(false);
    expect(isDuplicateApplicationError(new Error("network"))).toBe(false);
  });
});
