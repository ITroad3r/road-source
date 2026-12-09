import { createFileRoute, Navigate, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Copy, ExternalLink, Users, Lock, Unlock, FileText, UserPlus, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/useMyRoles";
import { can } from "@/lib/permissions";
import { useTx } from "@/hooks/use-tx";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DashHeader } from "@/components/dashboards/shared";
import { CONTRACT_TYPES, EDUCATION_LEVELS, WORK_MODES, contractLabel, educationLabel, jobSchema, workModeLabel } from "@/lib/jobs";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/job-openings")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Job Openings — RoadSource" },
    { name: "description", content: "Manage ITROAD job openings, review applicants and transfer selected CVs to the Talent Hub." },
    { property: "og:title", content: "Job Openings — RoadSource" },
    { property: "og:description", content: "Manage ITROAD job openings, review applicants and transfer selected CVs to the Talent Hub." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: JobOpeningsPage,
});

type Job = Tables<"job_openings">;
const blank = { title: "", location: "", department: "", contract_type: "cdi", work_mode: "onsite", description: "", responsibilities: "", requirements: "", skills: "", min_years_experience: "2", education_level: "bachelor", languages: "", salary_range: "" };

function JobOpeningsPage() {
  const { user } = Route.useRouteContext();
  const { data: roles, isLoading: rolesLoading, isError } = useMyRoles(user.id);
  const { tx, locale } = useTx();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"open" | "closed">("open");
  const [editing, setEditing] = useState<Job | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const [appsFor, setAppsFor] = useState<Job | null>(null);
  const allowed = can(roles, "jobs.manage");

  const jobs = useQuery({
    queryKey: ["job-openings"],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await supabase.from("job_openings").select("*, job_applications(count)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const parsed = jobSchema().safeParse({ ...form, skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean) });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "invalid");
      const row = { ...parsed.data, location: parsed.data.location || null, department: parsed.data.department || null, languages: parsed.data.languages || null, salary_range: parsed.data.salary_range || null };
      if (editing === "new") {
        const { error } = await supabase.from("job_openings").insert({ ...row, created_by: user.id });
        if (error) throw error;
      } else if (editing) {
        const { error } = await supabase.from("job_openings").update(row).eq("id", editing.id);
        if (error) throw error;
      }
    },
    onSuccess: () => { toast.success(tx("Job opening saved", "Offre enregistrée")); setEditing(null); qc.invalidateQueries({ queryKey: ["job-openings"] }); qc.invalidateQueries({ queryKey: ["public-jobs"] }); },
    onError: (e) => toast.error(e.message),
  });
  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "open" | "closed" }) => {
      const { error } = await supabase.from("job_openings").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["job-openings"] }),
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("job_openings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success(tx("Deleted", "Supprimée")); qc.invalidateQueries({ queryKey: ["job-openings"] }); },
    onError: (e) => toast.error(e.message),
  });

  if (rolesLoading) return null;
  if (isError || !allowed) return <Navigate to="/dashboard" replace />;

  const openEdit = (j: Job | "new") => {
    setEditing(j);
    setForm(j === "new" ? blank : {
      title: j.title, location: j.location ?? "", department: j.department ?? "", contract_type: j.contract_type ?? "cdi", work_mode: j.work_mode ?? "onsite",
      description: j.description ?? "", responsibilities: j.responsibilities ?? "", requirements: j.requirements ?? "", skills: (j.skills ?? []).join(", "),
      min_years_experience: String(j.min_years_experience ?? 0), education_level: j.education_level ?? "bachelor", languages: j.languages ?? "", salary_range: j.salary_range ?? "",
    });
  };
  const publicUrl = (id: string) => `${window.location.origin}/jobs/${id}`;
  const copy = async (id: string) => { await navigator.clipboard?.writeText(publicUrl(id)); toast.success(tx("Public link copied", "Lien public copié")); };
  const list = (jobs.data ?? []).filter((j) => j.status === tab);
  const count = (s: string) => (jobs.data ?? []).filter((j) => j.status === s).length;
  const F = (k: keyof typeof blank) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-start">
        <DashHeader title={tx("Job openings", "Offres d'emploi")} subtitle={tx("Publish openings on the public Job Openings page and review applications.", "Publiez des offres sur la page publique et consultez les candidatures.")} />
        <Button onClick={() => openEdit("new")}><Plus className="h-4 w-4" /><span className="hidden sm:inline">{tx("New job opening", "Nouvelle offre")}</span></Button>
      </div>
      <Tabs value={tab} onValueChange={(v) => setTab(v as "open" | "closed")}>
        <TabsList>
          <TabsTrigger value="open">{tx("Active", "Actives")} ({count("open")})</TabsTrigger>
          <TabsTrigger value="closed">{tx("Closed", "Fermées")} ({count("closed")})</TabsTrigger>
        </TabsList>
      </Tabs>
      {jobs.isLoading && <p className="text-muted-foreground">{tx("Loading…", "Chargement…")}</p>}
      {!jobs.isLoading && list.length === 0 && <p className="text-muted-foreground">{tx("No job openings here yet.", "Aucune offre ici pour le moment.")}</p>}
      <div className="grid gap-3">
        {list.map((j) => {
          const apps = (j.job_applications as unknown as { count: number }[])?.[0]?.count ?? 0;
          return (
            <Card key={j.id}>
              <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold truncate">{j.title}</h3>
                    <Badge variant={j.status === "open" ? "default" : "secondary"}>{j.status === "open" ? tx("Active", "Active") : tx("Closed", "Fermée")}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{[j.location, contractLabel(j.contract_type), workModeLabel(j.work_mode), `${j.min_years_experience ?? 0}+ ${tx("yrs", "ans")}`].filter(Boolean).join(" · ")} · {new Date(j.created_at).toLocaleDateString(locale)}</p>
                  <p className="text-xs text-muted-foreground truncate">{publicUrl(j.id)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setAppsFor(j)}><Users className="h-4 w-4" />{tx("Applications", "Candidatures")} ({apps})</Button>
                  <Button size="sm" variant="outline" onClick={() => copy(j.id)} aria-label={tx("Copy link", "Copier le lien")}><Copy className="h-4 w-4" /></Button>
                  <Button size="sm" variant="outline" asChild aria-label={tx("Open public page", "Ouvrir la page publique")}><Link to="/jobs/$jobId" params={{ jobId: j.id }} target="_blank"><ExternalLink className="h-4 w-4" /></Link></Button>
                  <Button size="sm" variant="outline" onClick={() => openEdit(j)} aria-label={tx("Edit", "Modifier")}><Pencil className="h-4 w-4" /></Button>
                  <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: j.id, status: j.status === "open" ? "closed" : "open" })}>
                    {j.status === "open" ? <><Lock className="h-4 w-4" />{tx("Close", "Fermer")}</> : <><Unlock className="h-4 w-4" />{tx("Reopen", "Rouvrir")}</>}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { if (confirm(tx("Delete this job opening and its applications?", "Supprimer cette offre et ses candidatures ?"))) remove.mutate(j.id); }} aria-label={tx("Delete", "Supprimer")}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing === "new" ? tx("New job opening", "Nouvelle offre") : tx("Edit job opening", "Modifier l'offre")}</DialogTitle></DialogHeader>
          <form id="job-form" className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <div className="sm:col-span-2"><Label htmlFor="j-title">{tx("Job title", "Intitulé du poste")} *</Label><Input id="j-title" {...F("title")} /></div>
            <div><Label htmlFor="j-loc">{tx("Location", "Lieu")}</Label><Input id="j-loc" {...F("location")} placeholder="Casablanca" /></div>
            <div><Label htmlFor="j-dep">{tx("Department / domain", "Département / domaine")}</Label><Input id="j-dep" {...F("department")} /></div>
            <div><Label>{tx("Contract", "Contrat")}</Label>
              <Select value={form.contract_type} onValueChange={(v) => setForm((f) => ({ ...f, contract_type: v }))}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CONTRACT_TYPES.map((c) => <SelectItem key={c} value={c}>{contractLabel(c)}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>{tx("Work mode", "Mode de travail")}</Label>
              <Select value={form.work_mode} onValueChange={(v) => setForm((f) => ({ ...f, work_mode: v }))}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{WORK_MODES.map((c) => <SelectItem key={c} value={c}>{workModeLabel(c)}</SelectItem>)}</SelectContent></Select></div>
            <div><Label htmlFor="j-years">{tx("Minimum years of experience", "Années d'expérience minimum")}</Label><Input id="j-years" type="number" min={0} max={40} {...F("min_years_experience")} /></div>
            <div><Label>{tx("Education required", "Formation requise")}</Label>
              <Select value={form.education_level} onValueChange={(v) => setForm((f) => ({ ...f, education_level: v }))}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{EDUCATION_LEVELS.map((c) => <SelectItem key={c} value={c}>{educationLabel(c)}</SelectItem>)}</SelectContent></Select></div>
            <div className="sm:col-span-2"><Label htmlFor="j-skills">{tx("Skills (comma separated)", "Compétences (séparées par des virgules)")}</Label><Input id="j-skills" {...F("skills")} placeholder="Java, Spring Boot, AWS" /></div>
            <div><Label htmlFor="j-lang">{tx("Languages", "Langues")}</Label><Input id="j-lang" {...F("languages")} placeholder={tx("French, English", "Français, Anglais")} /></div>
            <div><Label htmlFor="j-sal">{tx("Salary range (optional)", "Fourchette salariale (facultatif)")}</Label><Input id="j-sal" {...F("salary_range")} /></div>
            <div className="sm:col-span-2"><Label htmlFor="j-desc">{tx("Job description", "Description du poste")} *</Label><Textarea id="j-desc" rows={4} {...F("description")} /></div>
            <div className="sm:col-span-2"><Label htmlFor="j-resp">{tx("Responsibilities (one per line)", "Missions (une par ligne)")}</Label><Textarea id="j-resp" rows={4} {...F("responsibilities")} /></div>
            <div className="sm:col-span-2"><Label htmlFor="j-req">{tx("Candidate requirements (one per line)", "Profil recherché (un point par ligne)")}</Label><Textarea id="j-req" rows={4} {...F("requirements")} /></div>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>{tx("Cancel", "Annuler")}</Button>
            <Button type="submit" form="job-form" disabled={save.isPending}>{editing === "new" ? tx("Publish", "Publier") : tx("Save", "Enregistrer")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ApplicationsDialog job={appsFor} userId={user.id} canPromote={can(roles, "jobs.promote")} onClose={() => setAppsFor(null)} />
    </div>
  );
}

type Application = Tables<"job_applications">;

function ApplicationsDialog({ job, userId, canPromote, onClose }: { job: Job | null; userId: string; canPromote: boolean; onClose: () => void }) {
  const { tx, locale } = useTx();
  const qc = useQueryClient();
  const apps = useQuery({
    queryKey: ["job-applications", job?.id],
    enabled: !!job,
    queryFn: async () => {
      const { data, error } = await supabase.from("job_applications").select("*").eq("job_id", job!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const promote = useMutation({
    mutationFn: async (application: Application) => {
      if (application.talent_hub_cv_id) return application.talent_hub_cv_id;
      const { data: blob, error: downloadError } = await supabase.storage.from("job-applications").download(application.cv_path);
      if (downloadError || !blob) throw downloadError ?? new Error("CV download failed");

      const extension = application.cv_path.split(".").pop()?.toLowerCase();
      if (!extension || !["pdf", "doc", "docx"].includes(extension)) throw new Error("Unsupported CV format");
      const contentType = extension === "pdf"
        ? "application/pdf"
        : extension === "doc"
          ? "application/msword"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      const destination = `${userId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("cvs").upload(destination, blob, { contentType, upsert: false });
      if (uploadError) throw uploadError;

      const { data: cvId, error: promoteError } = await supabase.rpc("promote_job_application_to_hub", {
        _application_id: application.id,
        _cv_url: destination,
      });
      if (promoteError) {
        await supabase.storage.from("cvs").remove([destination]);
        throw promoteError;
      }
      return cvId;
    },
    onSuccess: (_cvId, application) => {
      toast.success(tx(`${application.full_name} was added to the CV Hub.`, `${application.full_name} a été ajouté au CV Hub.`));
      qc.invalidateQueries({ queryKey: ["job-applications", job?.id] });
      qc.invalidateQueries({ queryKey: ["talent-hub"] });
    },
    onError: () => toast.error(tx("The applicant could not be added to the CV Hub. Please try again.", "Impossible d'ajouter ce candidat au CV Hub. Réessayez.")),
  });

  const openCv = async (path: string) => {
    const { data, error } = await supabase.storage.from("job-applications").createSignedUrl(path, 300);
    if (error || !data) return toast.error(tx("Could not open CV", "Impossible d'ouvrir le CV"));
    window.open(data.signedUrl, "_blank", "noopener");
  };
  return (
    <Dialog open={!!job} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{tx("Applications", "Candidatures")} — {job?.title}</DialogTitle></DialogHeader>
        {apps.isLoading && <p className="text-muted-foreground">{tx("Loading…", "Chargement…")}</p>}
        {apps.data?.length === 0 && <p className="text-muted-foreground">{tx("No applications yet.", "Aucune candidature pour le moment.")}</p>}
        <div className="space-y-3">
          {apps.data?.map((a) => (
            <Card key={a.id}><CardContent className="p-4 space-y-2 text-sm">
              <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="font-bold">{a.full_name}</div>
                    {a.status === "duplicate" && <Badge variant="secondary">{tx("Duplicate", "Doublon")}</Badge>}
                    {a.talent_hub_cv_id && <Badge variant="secondary"><CheckCircle2 className="h-3 w-3" />{tx("In CV Hub", "Dans le CV Hub")}</Badge>}
                  </div>
                  <div className="text-muted-foreground text-xs">{new Date(a.created_at).toLocaleString(locale)}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => openCv(a.cv_path)}><FileText className="h-4 w-4" />CV</Button>
                  {a.talent_hub_cv_id ? (
                    <Button size="sm" variant="outline" asChild><Link to="/talent-hub/$cvId" params={{ cvId: a.talent_hub_cv_id }}>{tx("Open CV Hub profile", "Ouvrir le profil CV Hub")}</Link></Button>
                  ) : canPromote && a.status !== "duplicate" ? (
                    <Button size="sm" onClick={() => promote.mutate(a)} disabled={promote.isPending}>
                      <UserPlus className="h-4 w-4" />
                      {promote.isPending && promote.variables.id === a.id ? tx("Sending…", "Envoi…") : tx("Send to CV Hub", "Envoyer au CV Hub")}
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="break-all">{a.email} · {a.phone}</div>
              <div>{a.years_experience} {tx("yrs experience", "ans d'expérience")} · {educationLabel(a.education_level)}</div>
              {a.certifications && <div>{tx("Certifications", "Certifications")}: {a.certifications}</div>}
              {a.linkedin_url && <a href={a.linkedin_url} target="_blank" rel="noopener noreferrer" className="text-primary underline break-all">{a.linkedin_url}</a>}
              {a.message && <p className="text-muted-foreground whitespace-pre-line">{a.message}</p>}
            </CardContent></Card>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
