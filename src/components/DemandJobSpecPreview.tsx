import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { DEMAND_JOB_SPEC_BUCKET } from "@/lib/demand-job-spec";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PdfDocumentView } from "./PdfDocumentView";

export function DemandJobSpecPreview({ path, fileName, demandTitle }: { path: string; fileName: string | null; demandTitle: string }) {
  const { i18n } = useTranslation();
  const fr = i18n.language.startsWith("fr");
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const name = fileName || (fr ? "fiche-de-poste.pdf" : "job-specification.pdf");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setPreviewError("");
    setPreviewUrl(null);
    async function load() {
      const { data, error } = await supabase.storage.from(DEMAND_JOB_SPEC_BUCKET).createSignedUrl(path, 600);
      if (cancelled) return;
      if (error || !data?.signedUrl) {
        setPreviewError(fr ? "Document indisponible" : "Document unavailable");
      } else {
        setPreviewUrl(data.signedUrl);
      }
      setLoading(false);
    }
    void load();
    return () => { cancelled = true; };
  }, [open, path, fr]);

  async function download() {
    setDownloading(true);
    const { data, error } = await supabase.storage
      .from(DEMAND_JOB_SPEC_BUCKET)
      .createSignedUrl(path, 600, { download: name });
    setDownloading(false);
    if (error || !data?.signedUrl) {
      toast.error(fr ? "Le document n’a pas pu être téléchargé" : "The document could not be downloaded");
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = data.signedUrl;
    anchor.download = name;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
          <FileText className="h-4 w-4 mr-1" />{fr ? "Aperçu" : "Preview"}
        </Button>
        <DialogContent className="w-[calc(100%-1rem)] max-w-5xl max-h-[90dvh] overflow-auto">
          <DialogHeader className="pr-7">
            <DialogTitle className="break-words">{demandTitle} · {fr ? "Fiche de poste" : "Job specification"}</DialogTitle>
          </DialogHeader>
          {loading && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{fr ? "Chargement…" : "Loading…"}</p>}
          {previewError && <p role="alert" className="text-destructive">{previewError}</p>}
          {previewUrl && <PdfDocumentView url={previewUrl} />}
        </DialogContent>
      </Dialog>
      <Button type="button" variant="outline" size="sm" onClick={() => void download()} disabled={downloading}>
        {downloading ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />}
        {fr ? "Télécharger" : "Download"}
      </Button>
    </div>
  );
}
