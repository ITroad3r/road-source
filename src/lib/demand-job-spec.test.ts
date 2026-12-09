import { describe, expect, it } from "vitest";
import {
  DEMAND_JOB_SPEC_MAX_BYTES,
  demandJobSpecPath,
  hasPdfSignature,
  validDemandJobSpecFile,
} from "./demand-job-spec";

const file = (name = "fiche.pdf", type = "application/pdf", size = 1024) => ({ name, type, size });

describe("demand job specification files", () => {
  it("accepts a non-empty PDF up to 10 MB", () => {
    expect(validDemandJobSpecFile(file())).toBe(true);
    expect(validDemandJobSpecFile(file("fiche.PDF", "", DEMAND_JOB_SPEC_MAX_BYTES))).toBe(true);
  });

  it("rejects non-PDF names and MIME types", () => {
    expect(validDemandJobSpecFile(file("fiche.docx"))).toBe(false);
    expect(validDemandJobSpecFile(file("fiche.pdf", "text/plain"))).toBe(false);
  });

  it("rejects empty files and files over 10 MB", () => {
    expect(validDemandJobSpecFile(file("fiche.pdf", "application/pdf", 0))).toBe(false);
    expect(validDemandJobSpecFile(file("fiche.pdf", "application/pdf", DEMAND_JOB_SPEC_MAX_BYTES + 1))).toBe(false);
  });

  it("checks the PDF signature rather than trusting only the extension", async () => {
    expect(await hasPdfSignature(new Blob(["%PDF-1.7"]))).toBe(true);
    expect(await hasPdfSignature(new Blob(["not a pdf"]))).toBe(false);
  });

  it("places each PDF inside its demand folder", () => {
    const demandId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const fileId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    expect(demandJobSpecPath(demandId, fileId)).toBe(`${demandId}/${fileId}.pdf`);
    expect(() => demandJobSpecPath("not-a-demand", fileId)).toThrow("Invalid demand document path");
  });
});
