import { useEffect, useRef, useState } from "react";
import { txNow } from "@/hooks/use-tx";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import { FileText, Upload, Sparkles, Loader2, Download, Eye, Pencil, AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { alignCv, translateCv } from "@/lib/align-cv.functions";
import { validateAlignmentFile, type AlignedCv, type AlignmentResult } from "@/lib/align-cv";
import { toast } from "sonner";
import { workspaceResult } from "@/lib/cv-workspace";
import { cvContentLanguage, pdfCvLanguage } from "@/lib/cv-language";

async function fileData(file: File) {
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result.split(",")[1] ?? "") : reject(new Error(txNow("Invalid file", "Fichier invalide")));
    reader.onerror = () => reject(new Error(txNow("Cannot read file", "Impossible de lire le fichier"))); reader.readAsDataURL(file);
  });
  return { name: file.name, base64 };
}

export function AlignCvWorkspace({ initialCv, sourceFile, blankCv, onSave, onDownloadDocx }: {
  initialCv?: AlignedCv;
  /** The candidate's stored CV, preselected so the user does not upload it again. */
  sourceFile?: File | null;
  blankCv?: AlignedCv;
  onSave?: (cv: AlignedCv, blob: Blob, anonymous: boolean, language: "fr" | "en", branded: boolean) => Promise<void>;
  onDownloadDocx?: (cv: AlignedCv, anonymous: boolean, language: "fr" | "en", branded: boolean) => Promise<void>;
}) {
  const { i18n } = useTranslation();
  const fr = i18n.language.startsWith("fr");
  const tx = (en: string, french: string) => fr ? french : en;
  const callAlign = useServerFn(alignCv);
  const callTranslate = useServerFn(translateCv);
  const hub = !!onSave;
  const [candidate, setCandidate] = useState<File | null>(sourceFile ?? null);
  const [analysed, setAnalysed] = useState(false);
  const [specKey, setSpecKey] = useState(0);
  useEffect(() => { if (sourceFile) setCandidate((current) => current ?? sourceFile); }, [sourceFile]);
  const [specification, setSpecification] = useState<File | null>(null);
  const [language, setLanguage] = useState<"fr" | "en">(() => initialCv ? cvContentLanguage(initialCv) ?? "en" : "en");
  const [sourceLanguage, setSourceLanguage] = useState<"fr" | "en">(() => initialCv ? cvContentLanguage(initialCv) ?? "en" : "en");
  const [detectingLanguage, setDetectingLanguage] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [beforeTranslation, setBeforeTranslation] = useState<{ cv: AlignedCv; language: "fr" | "en" } | null>(null);
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AlignmentResult | null>(() => initialCv ? workspaceResult(initialCv) : null);
  const [cv, setCv] = useState<AlignedCv | null>(initialCv ?? null);
  const [anonymous, setAnonymous] = useState(false);
  const [branded, setBranded] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [tab, setTab] = useState(initialCv ? "edit" : "review");
  const [previewUrl, setPreviewUrl] = useState("");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const version = useRef(0);
  useEffect(() => () => { version.current++; }, []);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  useEffect(() => {
    if (!candidate) return;
    let cancelled = false;
    setDetectingLanguage(true);
    void pdfCvLanguage(candidate).then(detected => {
      if (!cancelled && detected) {
        setLanguage(detected); setSourceLanguage(detected); setConfirmed(false); setPreviewUrl("");
      }
    }).catch(() => { /* Scanned PDFs fall back to extracted CV content after AI reading. */ })
      .finally(() => { if (!cancelled) setDetectingLanguage(false); });
    return () => { cancelled = true; };
  }, [candidate]);
  function update(next: AlignedCv) { setCv(next); setConfirmed(false); setPreviewUrl(""); }
  function choose(file: File | null, setter: (f: File | null) => void) {
    if (file && !validateAlignmentFile(file)) { toast.error(tx("Choose a PDF up to 10 MB.", "Choisissez un PDF de 10 Mo maximum.")); return; }
    setter(file); setError("");
  }
  async function align() {
    if (!candidate || busy || translating || detectingLanguage) return;
    setBusy(true); setError("");
    const current = ++version.current;
    try {
      const [source, job] = await Promise.all([fileData(candidate), specification ? fileData(specification) : null]);
      const response = await callAlign({ data: { candidate: source, ...(job ? { specification: job } : {}), language, target_role: job ? target : "" } });
      if (current !== version.current) return;
      if (!response.ok) {
        const messages = {
          credits: tx("AI credits are exhausted. Add credits before generating again.", "Les crédits IA sont épuisés. Ajoutez des crédits avant une nouvelle génération."),
          rate: tx("AI is busy. Please wait before another request.", "L’IA est très sollicitée. Patientez avant une nouvelle demande."),
          access: tx("Workspace AI access is restricted. An owner must restore access.", "L’accès IA de l’espace est restreint. Le propriétaire doit le rétablir."),
          unknown: tx("Generation may have started, but no result was received. Check AI usage before trying again.", "La génération a peut-être démarré, sans résultat reçu. Vérifiez l’usage IA avant de réessayer."),
          refused: tx("AI could not process these documents. Your files have been preserved.", "L’IA n’a pas pu traiter ces documents. Vos fichiers sont conservés."),
          incomplete: tx("The result was incomplete. Your files have been preserved.", "Le résultat est incomplet. Vos fichiers sont conservés."),
          invalid: tx("AI returned an invalid result. Your files have been preserved.", "L’IA a renvoyé un résultat invalide. Vos fichiers sont conservés."),
          failed: tx("Alignment failed. Your files and previous result have been preserved.", "L’alignement a échoué. Vos fichiers et le résultat précédent sont conservés."),
        };
        setError(messages[response.error]); return;
      }
      setResult(response.result); setCv(response.result.cv); setConfirmed(false); setPreviewUrl(""); setAnalysed(!!job); setTab(job ? "review" : "edit");
      setLanguage(response.sourceLanguage); setSourceLanguage(response.sourceLanguage);
      setBeforeTranslation(null);
    } catch { setError(tx("Alignment failed. Your documents have been preserved.", "L’alignement a échoué. Vos documents sont conservés.")); }
    finally { if (current === version.current) setBusy(false); }
  }
  async function translate(languageTarget: "fr" | "en") {
    if (!cv || translating || busy || exporting || languageTarget === language) return;
    setTranslating(true); setError("");
    const original = { cv, language };
    try {
      const response = await callTranslate({ data: { cv, language: languageTarget } });
      if (!response.ok) {
        const reason = response.error === "credits" ? tx("AI credits are exhausted.", "Les crédits IA sont épuisés.")
          : response.error === "rate" ? tx("AI is busy. Please try later.", "L’IA est très sollicitée. Réessayez plus tard.")
          : response.error === "access" ? tx("AI access is restricted.", "L’accès IA est restreint.")
          : tx("Translation failed or changed the CV structure.", "La traduction a échoué ou modifié la structure du CV.");
        setError(reason + " " + tx("Your CV has been preserved.", "Votre CV a été conservé.")); return;
      }
      setBeforeTranslation(previous => previous ?? original);
      update(response.cv); setLanguage(languageTarget); setTab("edit");
      toast.success(tx("CV translated. Review the content before exporting.", "CV traduit. Vérifiez le contenu avant l’export."));
    } catch { setError(tx("Translation failed. Your CV has been preserved.", "La traduction a échoué. Votre CV a été conservé.")); }
    finally { setTranslating(false); }
  }
  async function exportPdf(download: boolean, save = false) {
    if (!cv || translating || exporting || ((download || save) && !confirmed)) return;
    setExporting(true);
    try {
      const [{ pdf }, { AlignedCvPdf, readCvPalette }, { createElement }] = await Promise.all([import("@react-pdf/renderer"), import("@/components/cv-template/AlignedCvPdf"), import("react")]);
      const blob = await pdf(createElement(AlignedCvPdf, { cv, palette: readCvPalette(), language, anonymous, branded })).toBlob();
      if (save && onSave) { await onSave(cv, blob, anonymous, language, branded); }
      else if (download) {
        const { saveAs } = await import("file-saver");
        const filename = (anonymous ? "Candidate" : cv.full_name).replace(/[^\p{L}\p{N}_-]+/gu, "_");
        saveAs(blob, `${branded ? "ITROAD_" : ""}${filename}_Aligned_CV.pdf`);
      } else { setPreviewUrl(URL.createObjectURL(blob)); setTab("preview"); }
    } catch { toast.error(tx("PDF generation failed.", "La génération du PDF a échoué.")); }
    finally { setExporting(false); }
  }
  const changeSettings = () => { setConfirmed(false); setPreviewUrl(""); };
  return <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
    <div className="flex items-start gap-3"><div className="rounded-md bg-primary/10 p-3"><Sparkles className="h-6 w-6 text-primary" /></div><div><h1 className="text-2xl font-bold">{hub ? tx("Generate ITROAD CV", "Générer le CV ITROAD") : "Align CV"}</h1><p className="mt-1 text-sm text-muted-foreground">ITROAD Consulting · {tx("Candidate profile & client requirements", "Profil candidat & exigences client")}</p></div></div>
    <section className="space-y-4 border-y py-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <UploadDocument title={tx("Candidate CV", "CV candidat")} file={candidate} disabled={busy || translating} onChange={(file) => choose(file, setCandidate)} fr={fr} />
        <div className="min-w-0 space-y-1"><UploadDocument key={specKey} title={tx("Job specification (optional)", "Fiche de poste (facultatif)")} file={specification} disabled={busy || translating} onChange={(file) => choose(file, setSpecification)} fr={fr} />
          {specification ? <Button type="button" variant="ghost" size="sm" disabled={busy || translating} onClick={() => { setSpecification(null); setSpecKey((key) => key + 1); }}>{tx("Remove job specification", "Retirer la fiche de poste")}</Button> : null}</div>
      </div>
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_160px_auto]">
        {specification ? <Field label={tx("Target position (optional)", "Poste ciblé (facultatif)")}><Input value={target} maxLength={200} disabled={busy || translating} onChange={(e) => setTarget(e.target.value)} /></Field> : <p className="text-sm text-muted-foreground">{tx("No job specification: the CV keeps all its content and only receives the ITROAD design.", "Sans fiche de poste : le CV conserve tout son contenu et reçoit uniquement le design ITROAD.")}</p>}
        <p className="text-sm text-muted-foreground">{tx("Source language", "Langue source")}: {detectingLanguage ? tx("Detecting…", "Détection…") : sourceLanguage === "fr" ? "Français" : "English"}. {tx("Alignment keeps the original language; translation is available afterward.", "L’alignement conserve la langue d’origine ; la traduction est disponible ensuite.")}</p>
        <Button disabled={busy || translating || detectingLanguage || !candidate} onClick={align}>{busy || detectingLanguage ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}{detectingLanguage ? tx("Detecting CV language…", "Détection de la langue du CV…") : busy ? (specification ? tx("Aligning…", "Alignement…") : tx("Reading CV…", "Lecture du CV…")) : specification ? tx("Align with job specification", "Aligner sur la fiche de poste") : tx("Brand CV only", "Appliquer le design ITROAD")}</Button>
      </div>
      <p className="text-xs text-muted-foreground">{hub ? tx("Check the CV content, preview it, then save the new version to the candidate profile. ", "Vérifiez le contenu du CV, prévisualisez-le, puis enregistrez la nouvelle version dans le profil candidat. ") : ""}{tx("Documents are processed by the configured AI service. They are not automatically saved to the CV Hub.", "Documents traités par le service IA configuré. Ils ne sont pas enregistrés automatiquement dans le CV Hub.")}</p>
      {blankCv && !cv ? <Button type="button" variant="ghost" size="sm" disabled={busy || translating} onClick={() => { setResult(workspaceResult(blankCv)); setCv(blankCv); setAnalysed(false); setTab("edit"); }}>{tx("Start from a blank form", "Partir d’un formulaire vierge")}</Button> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </section>
    {result && cv ? <>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{cv.role_title}</h2><p className="text-sm text-muted-foreground">{cv.full_name}</p></div><Button variant="ghost" size="sm" disabled={busy || translating} onClick={() => { setCv(null); setResult(null); setPreviewUrl(""); setConfirmed(false); setError(""); setBeforeTranslation(null); }}><RotateCcw className="mr-2 h-4 w-4" />{tx("Start over", "Recommencer")}</Button></div>
        {result.requires_anonymous || result.requires_no_branding ? <div className="flex gap-3 border-l-4 border-chart-4 bg-muted p-4"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-foreground" /><p className="text-sm">{tx("The client requires", "Le client exige")}{result.requires_anonymous ? tx(" an anonymous CV", " un CV anonyme") : ""}{result.requires_anonymous && result.requires_no_branding ? tx(" and", " et") : ""}{result.requires_no_branding ? tx(" no agency logo", " aucun logo de cabinet") : ""}. {tx("Check export options before client submission.", "Vérifiez les options d’export avant l’envoi au client.")}</p></div> : null}
        <div className="flex flex-wrap gap-x-8 gap-y-3"><label className="flex items-center gap-2 text-sm"><Switch disabled={translating || busy} checked={branded} onCheckedChange={(value) => { setBranded(value); changeSettings(); }} />{tx("ITROAD branding", "Logo ITROAD")}</label><label className="flex items-center gap-2 text-sm"><Switch disabled={translating || busy} checked={anonymous} onCheckedChange={(value) => { setAnonymous(value); changeSettings(); }} />{tx("Anonymous profile", "Profil anonyme")}</label></div>
      </section>
      <section className="space-y-3 rounded-md border p-4">
        <h3 className="font-semibold">{tx("Translate aligned CV", "Traduire le CV aligné")}</h3>
        <p className="text-sm text-muted-foreground">{tx("Translate the complete edited content, then review it before exporting. The pre-translation version stays available.", "Traduisez l’ensemble du contenu modifié, puis vérifiez-le avant l’export. La version avant traduction reste disponible.")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">{tx("CV language", "Langue du CV")}: {language === "fr" ? "Français" : "English"}</span>
          <Button variant="outline" disabled={busy || translating || exporting || language === "en"} onClick={() => translate("en")}>{tx("Translate to English", "Traduire en anglais")}</Button>
          <Button variant="outline" disabled={busy || translating || exporting || language === "fr"} onClick={() => translate("fr")}>{tx("Translate to French", "Traduire en français")}</Button>
          {translating ? <span role="status" className="text-sm">{tx("Translating…", "Traduction…")}</span> : null}
          {beforeTranslation ? <Button variant="ghost" disabled={busy || translating || exporting} onClick={() => { update(beforeTranslation.cv); setLanguage(beforeTranslation.language); setBeforeTranslation(null); setError(""); setTab("edit"); }}>{tx("Restore pre-translation CV", "Restaurer le CV avant traduction")}</Button> : null}
        </div>
      </section>
      <fieldset disabled={translating || busy} className="min-w-0">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-flex"><TabsTrigger value="review"><CheckCircle2 className="mr-1 h-4 w-4" />{tx("Review", "Analyse")}</TabsTrigger><TabsTrigger value="edit"><Pencil className="mr-1 h-4 w-4" />{tx("CV content", "Contenu CV")}</TabsTrigger><TabsTrigger value="preview"><Eye className="mr-1 h-4 w-4" />{tx("Preview", "Aperçu")}</TabsTrigger></TabsList>
        <TabsContent value="review" className="space-y-6 pt-4">
          {!analysed ? <p className="text-sm text-muted-foreground">{tx("Branding only: no job specification was used, so the content was not changed and there is no analysis. Check everything under “CV content”.", "Design uniquement : aucune fiche de poste n’a été utilisée, le contenu n’a donc pas été modifié et il n’y a pas d’analyse. Vérifiez tout dans « Contenu CV ».")}</p> : null}
          <div className={analysed ? "" : "hidden"}><h3 className="mb-3 font-semibold">{tx("Supported requirements", "Exigences justifiées")}</h3><div className="divide-y">{result.matches.map((match, index) => <div key={index} className="grid gap-2 py-3 sm:grid-cols-2"><p className="text-sm font-medium">{match.requirement}</p><p className="text-sm text-muted-foreground">{match.evidence}</p></div>)}</div></div>
          <Report title={tx("Missing or unconfirmed requirements", "Exigences manquantes ou à confirmer")} lines={result.gaps} />
          <Report title={tx("Editorial changes", "Adaptations rédactionnelles")} lines={result.changes} />
          <Report title={tx("Client submission requirements", "Conditions de présentation au client")} lines={result.submission_requirements} />
        </TabsContent>
        <TabsContent value="edit" className="space-y-5 pt-4">
          <div className="grid gap-3 sm:grid-cols-2"><Field label={tx("Candidate name", "Nom candidat")}><Input value={cv.full_name} onChange={(e) => update({ ...cv, full_name: e.target.value })} /></Field><Field label={tx("Professional title", "Titre professionnel")}><Input value={cv.role_title} onChange={(e) => update({ ...cv, role_title: e.target.value })} /></Field></div>
          <Field label={tx("Profile", "Profil")}><Textarea rows={8} value={cv.profile} onChange={(e) => update({ ...cv, profile: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2"><Field label={tx("Skills", "Compétences")}><Textarea rows={5} value={cv.skill_groups.join("\n")} onChange={(e) => update({ ...cv, skill_groups: e.target.value.split("\n") })} /></Field><Field label={tx("Languages", "Langues")}><Textarea rows={5} value={cv.languages.join("\n")} onChange={(e) => update({ ...cv, languages: e.target.value.split("\n") })} /></Field></div>
          <Field label={tx("Additional information (certifications, interests…)", "Informations complémentaires (certifications, centres d’intérêt…)")}><Textarea rows={3} value={cv.additional.join("\n")} onChange={(e) => update({ ...cv, additional: e.target.value.split("\n") })} /></Field>
          <h3 className="font-semibold">{tx("Experience", "Expériences")}</h3>
          <Button variant="outline" size="sm" onClick={() => update({ ...cv, experiences: [...cv.experiences, { title: "", company: "", period: "", description: "", bullets: [], environment: "" }] })}>{tx("Add experience", "Ajouter une expérience")}</Button>
          {cv.experiences.map((experience, index) => <div key={index} className="space-y-3 border-t py-4">
            <div className="grid gap-3 sm:grid-cols-3">{(["title", "company", "period"] as const).map((key) => <Field key={key} label={key === "title" ? tx("Position", "Poste") : key === "company" ? tx("Employer", "Employeur") : tx("Dates", "Dates")}><Input value={experience[key]} onChange={(e) => update({ ...cv, experiences: cv.experiences.map((item, i) => i === index ? { ...item, [key]: e.target.value } : item) })} /></Field>)}</div>
            <Field label={tx("Project / context", "Projet / contexte")}><Textarea value={experience.description} onChange={(e) => update({ ...cv, experiences: cv.experiences.map((item, i) => i === index ? { ...item, description: e.target.value } : item) })} /></Field>
            <Field label={tx("Responsibilities", "Missions")}><Textarea rows={5} value={experience.bullets.join("\n")} onChange={(e) => update({ ...cv, experiences: cv.experiences.map((item, i) => i === index ? { ...item, bullets: e.target.value.split("\n") } : item) })} /></Field>
            <Field label={tx("Technical environment", "Environnement technique")}><Input value={experience.environment} onChange={(e) => update({ ...cv, experiences: cv.experiences.map((item, i) => i === index ? { ...item, environment: e.target.value } : item) })} /></Field>
            <Button variant="ghost" size="sm" onClick={() => update({ ...cv, experiences: cv.experiences.filter((_, i) => i !== index) })}>{tx("Remove experience", "Retirer l’expérience")}</Button>
          </div>)}
          <h3 className="font-semibold">{tx("Education", "Formation")}</h3>
          <Button variant="outline" size="sm" onClick={() => update({ ...cv, educations: [...cv.educations, { school: "", title: "", period: "", location: "" }] })}>{tx("Add education", "Ajouter une formation")}</Button>
          {cv.educations.map((education, index) => <div key={index} className="grid gap-3 border-t py-3 sm:grid-cols-2">{(["school", "title", "period", "location"] as const).map((key) => <Field key={key} label={{ school: tx("School", "Établissement"), title: tx("Qualification", "Diplôme"), period: "Dates", location: tx("Location", "Lieu") }[key]}><Input value={education[key]} onChange={(e) => update({ ...cv, educations: cv.educations.map((item, i) => i === index ? { ...item, [key]: e.target.value } : item) })} /></Field>)}<Button variant="ghost" size="sm" onClick={() => update({ ...cv, educations: cv.educations.filter((_, i) => i !== index) })}>{tx("Remove education", "Retirer la formation")}</Button></div>)}
          <h3 className="font-semibold">{tx("Projects", "Projets")}</h3>
          <Button variant="outline" size="sm" onClick={() => update({ ...cv, projects: [...cv.projects, { name: "", description: "", technologies: "" }] })}>{tx("Add project", "Ajouter un projet")}</Button>
          {cv.projects.map((project, index) => <div key={index} className="space-y-3 border-t py-3">{(["name", "description", "technologies"] as const).map((key) => <Field key={key} label={{ name: tx("Project", "Projet"), description: "Description", technologies: "Technologies" }[key]}><Textarea value={project[key]} onChange={(e) => update({ ...cv, projects: cv.projects.map((item, i) => i === index ? { ...item, [key]: e.target.value } : item) })} /></Field>)}<Button variant="ghost" size="sm" onClick={() => update({ ...cv, projects: cv.projects.filter((_, i) => i !== index) })}>{tx("Remove project", "Retirer le projet")}</Button></div>)}
        </TabsContent>
        <TabsContent value="preview" className="pt-4">{previewUrl ? <iframe title={tx("Aligned CV preview", "Aperçu du CV aligné")} src={previewUrl} className="h-[720px] max-h-[75vh] w-full rounded-md border bg-card" /> : <div className="flex min-h-52 items-center justify-center border bg-muted/40"><Button variant="outline" disabled={exporting || translating || busy} onClick={() => exportPdf(false)}><Eye className="mr-2 h-4 w-4" />{tx("Generate preview", "Générer l’aperçu")}</Button></div>}</TabsContent>
      </Tabs>
      </fieldset>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t bg-background py-4">
        <label className="mr-auto flex max-w-lg items-center gap-2 text-sm"><Switch disabled={translating || busy} checked={confirmed} onCheckedChange={setConfirmed} />{analysed ? tx("I have verified the CV facts and client requirements.", "J’ai vérifié les informations du CV et les exigences client.") : tx("I have verified the CV content.", "J’ai vérifié le contenu du CV.")}</label>
        <Button variant="outline" disabled={exporting || translating || busy} onClick={() => exportPdf(false)}><Eye className="mr-2 h-4 w-4" />{tx("Preview", "Aperçu")}</Button>
        <Button disabled={!confirmed || exporting || translating || busy} onClick={() => exportPdf(true)}>{exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}{tx("Download PDF", "Télécharger PDF")}</Button>
        {onDownloadDocx && <Button variant="outline" disabled={!confirmed || exporting || translating || busy} onClick={async () => { if (!cv) return; setExporting(true); try { await onDownloadDocx(cv, anonymous, language, branded); } catch { toast.error(tx("DOCX generation failed.", "La génération DOCX a échoué.")); } finally { setExporting(false); } }}>{tx("Download DOCX", "Télécharger DOCX")}</Button>}
        {onSave && <Button disabled={!confirmed || exporting || translating || busy} onClick={() => exportPdf(false, true)}>{tx("Save to profile", "Enregistrer dans le profil")}</Button>}
      </div>
    </> : null}
  </div>;
}

function UploadDocument({ title, file, onChange, disabled, fr }: { title: string; file: File | null; onChange: (file: File | null) => void; disabled: boolean; fr: boolean }) {
  return <label className="flex min-h-36 min-w-0 cursor-pointer flex-col items-start justify-center gap-2 rounded-md border border-dashed bg-card p-5 hover:border-primary"><span className="flex items-center gap-2 font-semibold"><FileText className="h-5 w-5 text-primary" />{title}</span><span className="flex max-w-full items-center gap-2 text-sm text-muted-foreground"><Upload className="h-4 w-4 shrink-0" /><span className="break-all">{file ? file.name : fr ? "Choisir un document" : "Choose a document"}</span></span><span className="text-xs text-muted-foreground">PDF · 10 {fr ? "Mo" : "MB"}</span><input type="file" aria-label={title} accept=".pdf,application/pdf" className="sr-only" disabled={disabled} onChange={(e) => onChange(e.target.files?.[0] ?? null)} /></label>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block min-w-0 space-y-1.5"><Label asChild><span className="text-xs">{label}</span></Label>{children}</label>; }
function Report({ title, lines }: { title: string; lines: string[] }) { return lines.length ? <div className="space-y-2 border-t pt-4"><h3 className="font-semibold">{title}</h3><ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">{lines.map((line, i) => <li key={i}>{line}</li>)}</ul></div> : null; }
