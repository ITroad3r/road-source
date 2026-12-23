import { describe, expect, it } from "vitest";
import { toWorkspaceCv, workspaceResult } from "./cv-workspace";

describe("Hub CV shared workspace", () => {
  it("preserves career history, education notes and other facts without fabricating a profile", () => {
    const cv = toWorkspaceCv({ full_name: "Candidate", role_title: "Developer", skill_groups: ["Java"],
      experiences: [{ title: "Engineer", company: "Client", period: "2020–2024", location: "Rabat", project: "Migration", bullets: ["Built services"] }],
      educations: [{ title: "Master", school: "School", period: "2020", location: "Rabat", notes: ["Honours"] }], others: ["AWS certification"] });
    expect(cv.profile).toBe("");
    expect(cv.experiences[0]).toEqual({ title: "Engineer", company: "Client", period: "2020–2024 · Rabat", description: "Migration", bullets: ["Built services"], environment: "" });
    expect(cv.educations[0]?.title).toBe("Master\nHonours");
    expect(cv.projects[0]?.description).toBe("AWS certification");
  });
  it("does not invent job requirements for a branding-only generation", () => {
    const cv = toWorkspaceCv({ full_name: "Candidate", role_title: "Developer", skill_groups: [], experiences: [], educations: [], others: [] });
    const result = workspaceResult(cv);
    expect(result.cv).toBe(cv);
    expect(result.matches).toEqual([]);
    expect(result.requires_anonymous).toBe(false);
  });
});