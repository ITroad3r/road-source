import { Document, Packer, Paragraph, TextRun, ImageRun, BorderStyle } from "docx";
import type { AlignedCv } from "@/lib/align-cv";
import { consultingLogo } from "./consulting-logo";

export async function buildAlignedDocx(cv: AlignedCv, anonymous: boolean, language: "en" | "fr" = "en", branded = true): Promise<Blob> {
  const fr = language === "fr";
  const heading = (text: string) => new Paragraph({ spacing: { before: 240, after: 100 }, border: { bottom: { color: "2D9FDB", style: BorderStyle.SINGLE, size: 8 } }, children: [new TextRun({ text, bold: true, color: "2C3E50", size: 26 })] });
  const line = (text: string, bold = false) => new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text, bold, size: 20 })] });
  const bytes = Uint8Array.from(atob(consultingLogo.split(",")[1] ?? ""), c => c.charCodeAt(0));
  const children: Paragraph[] = [new Paragraph({ shading: { fill: "2C3E50" }, children: [
    ...(branded ? [new ImageRun({ type: "png", data: bytes, transformation: { width: 120, height: 76 } })] : []),
    new TextRun({ text: `  ${anonymous ? (fr ? "Profil candidat" : "Candidate profile") : cv.full_name}`, bold: true, size: 32, color: "FFFFFF" }),
  ] }), line(cv.role_title, true), heading(fr ? "Profil" : "Profile"), line(cv.profile)];
  if (cv.skill_groups.length) children.push(heading(fr ? "Compétences" : "Skills"), ...cv.skill_groups.map(s => line(s)));
  if (cv.languages.length) children.push(heading(fr ? "Langues" : "Languages"), ...cv.languages.map(s => line(s)));
  if (cv.experiences.length) children.push(heading(fr ? "Expériences professionnelles" : "Professional experience"));
  for (const e of cv.experiences) children.push(line(`${e.title} · ${e.company}`, true), line(e.period), line(e.description), ...e.bullets.map(s => line(`• ${s}`)), ...(e.environment ? [line(e.environment)] : []));
  if (cv.educations.length) children.push(heading(fr ? "Formation" : "Education"));
  for (const e of cv.educations) children.push(line(`${e.title} · ${e.school}`, true), line(`${e.period} · ${e.location}`));
  if (cv.projects.length) children.push(heading(fr ? "Projets et certifications" : "Projects and certifications"));
  for (const p of cv.projects) children.push(line(p.name, true), line(p.description), line(p.technologies));
  const additional = cv.additional.filter(s => s.trim());
  if (additional.length) children.push(heading(fr ? "Informations complémentaires" : "Additional information"), ...additional.map(s => line(s)));
  return Packer.toBlob(new Document({ sections: [{ children }] }));
}
