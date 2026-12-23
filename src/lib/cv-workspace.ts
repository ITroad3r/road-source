import type { CvData } from "@/components/cv-template/types";
import type { AlignedCv, AlignmentResult } from "./align-cv";

// Keep source facts when moving legacy Hub CVs into the shared Align CV editor.
export function toWorkspaceCv(cv: CvData): AlignedCv {
  return {
    full_name: cv.full_name, role_title: cv.role_title, profile: "",
    skill_groups: cv.skill_groups, languages: [],
    experiences: cv.experiences.map(e => ({ title: e.title, company: e.company,
      period: [e.period, e.location].filter(Boolean).join(" · "), description: e.project ?? "", bullets: e.bullets, environment: "" })),
    educations: cv.educations.map(e => ({ school: e.school, period: e.period, location: e.location,
      title: [e.title, ...e.notes].filter(Boolean).join("\n") })),
    projects: cv.others.filter(Boolean).map(description => ({ name: "", description, technologies: "" })),
    additional: [],
  };
}

export function blankWorkspaceCv(full_name = "", role_title = "", skill_groups: string[] = []): AlignedCv {
  return { full_name, role_title, profile: "", skill_groups, languages: [], experiences: [], educations: [], projects: [], additional: [] };
}

export function workspaceResult(cv: AlignedCv): AlignmentResult {
  return { cv, job_title: cv.role_title, matches: [], gaps: [], changes: [],
    submission_requirements: [], requires_anonymous: false, requires_no_branding: false };
}