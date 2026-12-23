import type { AlignedCv } from "./align-cv";

// Count language-specific words, not names, programming languages or UI labels.
export function detectCvLanguage(text: string): "fr" | "en" | null {
  const words = text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[a-z]+/g) ?? [];
  const french = new Set("de du des le la les et une un avec pour dans au aux depuis competences experience professionnelle developpement conception gestion projet projets equipe formation diplome ingenieur referente responsabilites mise oeuvre donnees".split(" "));
  const english = new Set("the and with for from of in to a an years skills work professional development design management project projects team education degree engineer responsibilities implementation data developed built".split(" "));
  let fr = 0, en = 0;
  for (const word of words) { if (french.has(word)) fr++; if (english.has(word)) en++; }
  return fr === en ? null : fr > en ? "fr" : "en";
}

export function cvContentLanguage(cv: AlignedCv): "fr" | "en" | null {
  // Exclude structural JSON keys (which are always English).
  return detectCvLanguage([cv.role_title, cv.profile, ...cv.skill_groups, ...cv.additional,
    ...cv.experiences.flatMap(e => [e.title, e.description, ...e.bullets]),
    ...cv.educations.map(e => e.title), ...cv.projects.map(p => p.description)].join("\n"));
}

/** Browser-only: invoke from an effect, never during SSR. No file leaves the browser. */
export async function pdfCvLanguage(file: File): Promise<"fr" | "en" | null> {
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= document.numPages; i++) {
      const page = await document.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => "str" in item ? item.str : "").join(" "));
      page.cleanup();
    }
    return detectCvLanguage(pages.join("\n"));
  } finally { await task.destroy(); }
}