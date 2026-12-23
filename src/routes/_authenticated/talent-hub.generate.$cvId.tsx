import { createFileRoute, Link } from "@tanstack/react-router";
import { useTx } from "@/hooks/use-tx";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Loader2, FileText } from "lucide-react";
import { saveAs } from "file-saver";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { parseFullCv } from "@/lib/api/cv-deep-parser.functions";
import { AlignCvWorkspace } from "@/components/AlignCvWorkspace";
import { blankWorkspaceCv, toWorkspaceCv } from "@/lib/cv-workspace";
import type { AlignedCv } from "@/lib/align-cv";
import { buildAlignedDocx } from "@/components/cv-template/buildAlignedDocx";

export const Route = createFileRoute("/_authenticated/talent-hub/generate/$cvId")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { source?: string } => typeof search["source"] === "string" ? { source: search["source"] } : {},
  head: () => ({ meta: [
    { title: "Generate ITROAD CV — RoadSource" },
    { name: "description", content: "Brand a candidate CV with ITROAD Consulting, optionally align it with a job specification, then edit, preview and save it." },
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
  const queryClient = useQueryClient();
  const { data: candidate } = useQuery({
    queryKey: ["talent-hub", cvId, "for-generate"],
    queryFn: async () => {
      const { data, error } = await supabase.from("talent_hub_cvs")
        .select("id, full_name, headline, cv_url, skills").eq("id", cvId).maybeSingle();
      if (error) throw error; return data;
    },
  });
  const stored = source ?? candidate?.cv_url ?? null;
  const storedIsFile = !!stored && !/^https?:\/\//i.test(stored);
  const storedIsPdf = storedIsFile && /\.pdf$/i.test(stored);
  // The stored PDF is handed to the workspace so it reads the complete CV, with or without a job specification.
  const { data: sourceFile, isError: sourceFailed } = useQuery({
    queryKey: ["talent-hub", cvId, "source-file", stored],
    enabled: storedIsPdf,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("cvs").download(stored ?? "");
      if (error) throw error;
      const name = `${(candidate?.full_name || "CV").replace(/[^\p{L}\p{N}_-]+/gu, "_")}.pdf`;
      return new File([data], name, { type: "application/pdf" });
    },
  });
  const [cv, setCv] = useState<AlignedCv | null>(null);
  const [parsing, setParsing] = useState(false);
  // Word files cannot be sent with a job specification; they keep the basic reader.
  async function parseWord() {
    if (!stored) return;
    setParsing(true);
    try {
      const parsed = await parseFn({ data: { storage_path: stored } });
      if (!parsed.cv.full_name || !Array.isArray(parsed.cv.experiences)) throw new Error(tx("The CV could not be read. Try another file.", "Le CV n’a pas pu être lu. Essayez un autre fichier."));
      setCv(toWorkspaceCv(parsed.cv));
    } catch (error) { toast.error(error instanceof Error ? error.message : tx("CV processing failed.", "Échec du traitement du CV.")); }
    finally { setParsing(false); }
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
      await queryClient.invalidateQueries({ queryKey: ["generated-cvs", cvId] });
      toast.success(tx("Saved. This version now opens from the CV button on the candidate’s tickets.", "Enregistré. Cette version s’ouvre désormais depuis le bouton CV des fiches du candidat."));
    } catch (error) { if (uploaded.length) await supabase.storage.from("cvs").remove(uploaded); throw error; }
  }
  const waiting = !candidate || (storedIsPdf && !sourceFile && !sourceFailed);
  return <>
    <div className="mx-auto max-w-6xl space-y-2 p-4 md:px-8">
      <Button variant="ghost" size="sm" asChild><Link to="/talent-hub/$cvId" params={{ cvId }}><ArrowLeft className="mr-1 h-4 w-4" />{tx("Back to candidate", "Retour au candidat")}</Link></Button>
      {candidate && !waiting && !sourceFile ? <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/40 p-3 text-sm">
        <span className="min-w-0 flex-1">{storedIsFile && !storedIsPdf
          ? tx("The stored CV is a Word file. Upload it as a PDF below to keep all its content, or read it with the basic reader.", "Le CV enregistré est un fichier Word. Importez-le en PDF ci-dessous pour conserver tout son contenu, ou lisez-le avec le lecteur simple.")
          : tx("No stored CV file could be loaded. Upload the candidate’s CV as a PDF below.", "Aucun fichier CV enregistré n’a pu être chargé. Importez le CV du candidat en PDF ci-dessous.")}</span>
        {storedIsFile && !storedIsPdf ? <Button variant="outline" size="sm" disabled={parsing} onClick={parseWord}>{parsing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}{tx("Read stored Word CV", "Lire le CV Word enregistré")}</Button> : null}
      </div> : null}
    </div>
    {waiting ? <p className="mx-auto max-w-6xl p-4 text-muted-foreground md:px-8">{tx("Loading the candidate’s CV…", "Chargement du CV du candidat…")}</p>
      : <AlignCvWorkspace key={cv ? "word" : "source"} {...(cv ? { initialCv: cv } : {})} sourceFile={sourceFile ?? null}
        blankCv={blankWorkspaceCv(candidate.full_name ?? "", candidate.headline ?? "", candidate.skills ?? [])}
        onSave={save} onDownloadDocx={async (edited, anonymous, language, branded) => saveAs(await buildAlignedDocx(edited, anonymous, language, branded), `ITROAD_${edited.full_name.replace(/[^\p{L}\p{N}_-]/gu, "_")}_CV.docx`)} />}
  </>;
}
