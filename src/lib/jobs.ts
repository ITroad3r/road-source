import { z } from "zod";
import { txNow } from "@/hooks/use-tx";

export const EDUCATION_LEVELS = ["none", "bac", "bac2", "bachelor", "master", "engineer", "doctorate"] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
export const educationLabel = (v: string | null | undefined) => {
  const m: Record<string, [string, string]> = {
    none: ["No degree required", "Aucun diplôme requis"],
    bac: ["High school (Bac)", "Baccalauréat"],
    bac2: ["Associate (Bac+2)", "Bac+2 (DUT/BTS)"],
    bachelor: ["Bachelor (Bac+3)", "Licence (Bac+3)"],
    master: ["Master (Bac+5)", "Master (Bac+5)"],
    engineer: ["Engineering degree", "Diplôme d'ingénieur"],
    doctorate: ["Doctorate (PhD)", "Doctorat"],
  };
  const p = v ? m[v] : undefined;
  return p ? txNow(p[0], p[1]) : v ?? "";
};
export const CONTRACT_TYPES = ["cdi", "cdd", "freelance", "internship"] as const;
export const contractLabel = (v: string | null | undefined) =>
  ({ cdi: "CDI", cdd: "CDD", freelance: "Freelance", internship: txNow("Internship", "Stage") } as Record<string, string>)[v ?? ""] ?? v ?? "";
export const WORK_MODES = ["onsite", "hybrid", "remote"] as const;
export const workModeLabel = (v: string | null | undefined) =>
  ({ onsite: txNow("On site", "Sur site"), hybrid: txNow("Hybrid", "Hybride"), remote: txNow("Remote", "Télétravail") } as Record<string, string>)[v ?? ""] ?? v ?? "";

export const CV_MAX_BYTES = 10 * 1024 * 1024;
export const CV_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
export function validateCvFile(file: File | null | undefined): string | null {
  if (!file) return txNow("Please attach your CV", "Veuillez joindre votre CV");
  if (!CV_TYPES.includes(file.type)) return txNow("CV must be a PDF or Word file", "Le CV doit être un fichier PDF ou Word");
  if (file.size > CV_MAX_BYTES) return txNow("CV must be 10 MB or less", "Le CV doit faire 10 Mo maximum");
  return null;
}

export const normalizeApplicationEmail = (email: string) => email.trim().toLowerCase();

/** PostgreSQL raises 23505 when the per-job, case-insensitive email index rejects a repeat. */
export const isDuplicateApplicationError = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "23505";

export const applicationSchema = () =>
  z.object({
    full_name: z.string().trim().min(2, txNow("Enter your full name", "Saisissez votre nom complet")).max(120),
    email: z.string().trim().email(txNow("Invalid email address", "Adresse e-mail invalide")).max(255).transform(normalizeApplicationEmail),
    phone: z.string().trim().regex(/^[+0-9 ()-]{6,40}$/, txNow("Invalid phone number", "Numéro de téléphone invalide")),
    years_experience: z.coerce.number().int().min(0).max(60),
    education_level: z.enum(EDUCATION_LEVELS, { message: txNow("Select your education", "Sélectionnez votre formation") }),
    certifications: z.string().trim().max(1000).optional().default(""),
    linkedin_url: z.union([z.literal(""), z.string().trim().url(txNow("Invalid URL", "URL invalide")).max(300)]).optional().default(""),
    message: z.string().trim().max(3000).optional().default(""),
  });

export const jobSchema = () =>
  z.object({
    title: z.string().trim().min(3, txNow("Title too short", "Titre trop court")).max(150),
    location: z.string().trim().max(120).optional().default(""),
    department: z.string().trim().max(120).optional().default(""),
    contract_type: z.enum(CONTRACT_TYPES),
    work_mode: z.enum(WORK_MODES),
    description: z.string().trim().min(20, txNow("Description too short", "Description trop courte")).max(8000),
    responsibilities: z.string().trim().max(8000).optional().default(""),
    requirements: z.string().trim().max(8000).optional().default(""),
    skills: z.array(z.string().trim().min(1).max(60)).max(40),
    min_years_experience: z.coerce.number().int().min(0).max(40),
    education_level: z.enum(EDUCATION_LEVELS),
    languages: z.string().trim().max(200).optional().default(""),
    salary_range: z.string().trim().max(120).optional().default(""),
  });

/** Splits multi-line text into bullet items. */
export const toLines = (s: string | null | undefined) =>
  (s ?? "").split(/\r?\n/).map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
