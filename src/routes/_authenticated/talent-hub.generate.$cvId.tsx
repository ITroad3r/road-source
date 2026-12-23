import { createFileRoute, Link } from "@tanstack/react-router";
import { useTx } from "@/hooks/use-tx";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Loader2, FileText } from "lucide-react";
import { saveAs } from "file-saver";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { parseFullCv } from "@/lib/api/cv-deep-parser.functions";
import { AlignCvWorkspace } from "@/components/AlignCvWorkspace";
import { toWorkspaceCv } from "@/lib/cv-workspace";
import type { AlignedCv } from "@/lib/align-cv";
import { buildAlignedDocx } from "@/components/cv-template/buildAlignedDocx";

export const Route = createFileRoute("/_authenticated/talent-hub/generate/$cvId")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { source?: string } => typeof search["source"] === "string" ? { source: search["source"] } : {},
  head: () => ({ meta: [
    { title: "Generate ITROAD CV — RoadSource" },
    { name: "description", content: "Edit, preview and export branded ITROAD Consulting CVs in the shared Align CV workspace." },
    { property: "og:title", content: "Generate ITROAD CV — RoadSource" },
    { property: "og:description", content: "Reviewed, editable ITROAD Consulting candidate profiles." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: GenerateCvPage,
});

function GenerateCvPage() {
  const { tx } = useTx();
  const { cvId } = Route.useParams();
  const { source } = Route.useSearch();
  const parseFn = useServerFn(parseFullCv);
  const { data: candidate } = useQuery({
    queryKey: ["talent-hub", cvId, "for-generate"],
    queryFn: async () => {
      const { data, error } = await supabase.from("talent_hub_cvs")
        .select("id, full_name, headline, cv_url, skills").eq("id", cvId).maybeSingle();
      if (error) throw error; return data;
    },
  });
  const [cv, setCv] = useState<AlignedCv | null>(null);
  const [parsing, setParsing] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  async function parse(upload = false) {
    const stored = source ?? candidate?.cv_url;
    if (!upload && (!stored || /^https?:\/\//i.test(stored))) return toast.error(tx("Upload a CV file below.", "Importez un fichier CV ci-dessous."));
    setParsing(true);
    let temporary: string | null = null;
    try {
      let path = stored ?? "";
      if (upload) {
        if (!file || !/\.(pdf|docx?)$/i.test(file.name) || file.size > 10 * 1024 * 1024 || file.size === 0) throw new Error(tx("Choose a PDF/DOC/DOCX up to 10 MB.", "Choisissez un PDF/DOC/DOCX de 10 Mo maximum."));
        temporary = `tmp/${cvId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.\-]/g, "_")}`;
        const { error } = await supabase.storage.from("cvs").upload(temporary, file, { contentType: file.type, upsert: false });
        if (error) throw error; path = temporary;
      }
      const parsed = await parseFn({ data: { storage_path: path } });
      if (!parsed.cv.full_name || !Array.isArray(parsed.cv.experiences)) throw new Error(tx("The CV could not be read. Try another file.", "Le CV n’a pas pu être lu. Essayez un autre fichier."));
      setCv(toWorkspaceCv(parsed.cv));
    } catch (error) { toast.error(error instanceof Error ? error.message : tx("CV processing failed.", "Échec du traitement du CV.")); }
    finally { if (temporary) await supabase.storage.from("cvs").remove([temporary]); setParsing(false); }
  }
  async function save(cv: AlignedCv, pdf: Blob, anonymous: boolean, language: "fr" | "en", branded: boolean) {
    const docx = await buildAlignedDocx(cv, anonymous, language, branded);
    const { data: auth } = await supabase.auth.getUser();
    const base = `generated/${cvId}/${crypto.randomUUID()}-ITROAD_CV`;
    const uploaded: string[] = [];
    try {
      for (const [format, blob] of [["pdf", pdf], ["docx", docx]] as const) {
        const path = `${base}.${format}`;
        const { error } = await supabase.storage.from("cvs").upload(path, blob, { contentType: blob.type, upsert: false });
        if (error) throw error; uploaded.push(path);
      }
      const { error } = await supabase.from("generated_cvs").insert((["pdf", "docx"] as const).map(format => ({
        cv_id: cvId, format, storage_path: `${base}.${format}`, display_name: cv.full_name,
        role_title: cv.role_title, anonymized: anonymous, generated_by: auth.user?.id ?? null,
      })));
      if (error) throw error;
      toast.success(tx("Saved a new version to the candidate profile.", "Nouvelle version enregistrée dans le profil candidat."));
    } catch (error) { if (uploaded.length) await supabase.storage.from("cvs").remove(uploaded); throw error; }
  }
  return <>
    <div className="mx-auto max-w-6xl p-4 md:px-8"><Button variant="ghost" size="sm" asChild><Link to="/talent-hub/$cvId" params={{ cvId }}><ArrowLeft className="mr-1 h-4 w-4" />{tx("Back to candidate", "Retour au candidat")}</Link></Button></div>
    {!cv ? <Card className="mx-4 md:mx-auto md:max-w-5xl"><CardHeader><CardTitle>{tx("Generate ITROAD CV · Align CV workspace", "Générer le CV ITROAD · Espace Align CV")}</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-sm text-muted-foreground">{tx("Use the candidate’s CV, edit its content, and preview the same branded design as Align CV. No job specification is required.", "Utilisez le CV du candidat, modifiez son contenu et prévisualisez le même modèle qu’Align CV. Aucune fiche de poste n’est nécessaire.")}</p>
      <Button variant="outline" disabled={parsing || !(source ?? candidate?.cv_url)} onClick={() => parse()}>{parsing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}{source ? tx("Edit saved CV", "Modifier le CV enregistré") : tx("Use stored CV", "Utiliser le CV enregistré")}</Button>
      <input aria-label={tx("Upload CV", "Importer un CV")} type="file" accept=".pdf,.doc,.docx" disabled={parsing} onChange={e => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" />
      <Button disabled={parsing || !file} onClick={() => parse(true)}>{tx("Parse uploaded file", "Analyser le fichier importé")}</Button>
      <Button variant="ghost" disabled={parsing || !candidate} onClick={() => setCv({ full_name: candidate?.full_name ?? "", role_title: candidate?.headline ?? "", profile: "", skill_groups: candidate?.skills ?? [], languages: [], experiences: [], educations: [], projects: [] })}>{tx("Start from a blank form", "Partir d’un formulaire vierge")}</Button>
    </CardContent></Card> : <AlignCvWorkspace initialCv={cv} onSave={save} onDownloadDocx={async (edited, anonymous, language, branded) => saveAs(await buildAlignedDocx(edited, anonymous, language, branded), `ITROAD_${edited.full_name.replace(/[^\p{L}\p{N}_-]/gu, "_")}_CV.docx`)} />}
  </>;
}
