import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useTx, txNow } from "@/hooks/use-tx";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, X } from "lucide-react";
import { useMyRoles } from "@/hooks/useMyRoles";
import { can } from "@/lib/permissions";
import { useTranslation } from "react-i18next";
import { DemandJobSpecPreview } from "@/components/DemandJobSpecPreview";
import { uploadDemandJobSpec, validDemandJobSpecFile } from "@/lib/demand-job-spec";
import {
  LIFECYCLE_VALUES,
  LIFECYCLE_LABEL,
  OUTCOME_VALUES,
  OUTCOME_LABEL,
  type Lifecycle,
  type Outcome,
} from "@/lib/demand-status";

export const Route = createFileRoute("/_authenticated/demands/$demandId/edit")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Edit Demand — RoadSource" },
    { name: "description", content: "Operations workspace for updating RoadSource demand details and assignments." },
    { property: "og:title", content: "Edit Demand — RoadSource" },
    { property: "og:description", content: "Operations workspace for updating RoadSource demand details and assignments." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: EditDemandAccess,
});

function EditDemandAccess() {
  const { user } = Route.useRouteContext();
  const { data: roles, isPending, isError } = useMyRoles(user.id);
  const { t } = useTranslation();
  if (isPending) return <div className="p-4 md:p-8 text-sm text-muted-foreground">{t("common.loading")}</div>;
  if (isError || !can(roles, "demands.manage")) return <Navigate to="/dashboard" replace />;
  // Mount form queries only after roles have resolved and management is authorized.
  return <EditDemand />;
}

const buildDemandSchema = () => z.object({
  client_id: z.string().uuid({ message: txNow("Select a client", "Sélectionnez un client") }),
  title: z.string().trim().min(3, txNow("Title too short", "Titre trop court")).max(200),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  engagement: z.enum(["freelance", "permanent"]),
  location: z.string().trim().max(200).optional().or(z.literal("")),
  budget_min: z.string().optional(),
  budget_max: z.string().optional(),
  start_date: z.string().optional().or(z.literal("")),
  priority: z.string(),
  assigned_to: z.string().optional().or(z.literal("")),
  lifecycle: z.enum(LIFECYCLE_VALUES),
  commercial_outcome: z.enum(OUTCOME_VALUES),
  lost_reason: z.string().trim().max(1000).optional().or(z.literal("")),
  is_rfo: z.boolean(),
  rfo_deadline: z.string().optional().or(z.literal("")),
  positions_count: z.string(),
}).refine(
  (d) => d.commercial_outcome !== "lost" || (d.lost_reason && d.lost_reason.trim().length > 0),
  { path: ["lost_reason"], message: txNow("Lost reason is required when outcome is Lost", "Le motif de perte est obligatoire lorsque le résultat est Perdu") },
);

function EditDemand() {
  const { tx } = useTx();
  const { demandId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const { data: roles } = useMyRoles(user.id);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: demand, isLoading } = useQuery({
    queryKey: ["demand", demandId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demands")
        .select("*")
        .eq("id", demandId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: clients } = useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id, name, industry").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: users } = useQuery({
    queryKey: ["team-members"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_team_members");
      if (error) throw error;
      return (data ?? []) as { id: string; full_name: string | null }[];
    },
  });

  const [clientId, setClientId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [engagement, setEngagement] = useState<"freelance" | "permanent">("freelance");
  const [location, setLocation] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [startDate, setStartDate] = useState("");
  const [priority, setPriority] = useState("3");
  const [assignedTo, setAssignedTo] = useState("");
  const [lifecycle, setLifecycle] = useState<Lifecycle>("open");
  const [outcome, setOutcome] = useState<Outcome>("pending");
  const [lostReason, setLostReason] = useState("");
  const [isRfo, setIsRfo] = useState(false);
  const [rfoDeadline, setRfoDeadline] = useState("");
  const [positionsCount, setPositionsCount] = useState("1");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [jobSpecFile, setJobSpecFile] = useState<File | null>(null);
  const [removeJobSpec, setRemoveJobSpec] = useState(false);
  const [jobSpecInputKey, setJobSpecInputKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!demand) return;
    setClientId(demand.client_id ?? "");
    setTitle(demand.title ?? "");
    setDescription(demand.description ?? "");
    setEngagement(demand.engagement as "freelance" | "permanent");
    setLocation(demand.location ?? "");
    setBudgetMin(demand.budget_min != null ? String(demand.budget_min) : "");
    setBudgetMax(demand.budget_max != null ? String(demand.budget_max) : "");
    setStartDate(demand.start_date ? demand.start_date.slice(0, 10) : "");
    setPriority(String(demand.priority ?? 3));
    setAssignedTo(demand.assigned_to ?? "");
    setLifecycle(demand.lifecycle as Lifecycle);
    setOutcome(demand.commercial_outcome as Outcome);
    setLostReason(demand.lost_reason ?? "");
    setIsRfo(!!demand.is_rfo);
    setRfoDeadline(demand.rfo_deadline ? demand.rfo_deadline.slice(0, 16) : "");
    setPositionsCount(String(demand.positions_count ?? 1));
    setSkills(demand.required_skills ?? []);
  }, [demand]);

  function addSkill() {
    const s = skillInput.trim();
    if (!s || skills.includes(s) || s.length > 50) return;
    setSkills([...skills, s]);
    setSkillInput("");
  }

  const updateMutation = useMutation({
    mutationFn: async (values: z.infer<ReturnType<typeof buildDemandSchema>>) => {
      if (!can(roles, "demands.manage")) throw new Error(tx("Demand management access required", "Accès à la gestion des demandes requis"));
      let detailsSaved = false;
      try {
        const { error } = await supabase
          .from("demands")
          .update({
            client_id: values.client_id,
            title: values.title.trim(),
            description: values.description?.trim() || null,
            engagement: values.engagement,
            required_skills: skills,
            location: values.location?.trim() || null,
            budget_min: values.budget_min ? Number(values.budget_min) : null,
            budget_max: values.budget_max ? Number(values.budget_max) : null,
            start_date: values.start_date || null,
            priority: Number(values.priority),
            assigned_to: values.assigned_to || null,
            lifecycle: values.lifecycle,
            commercial_outcome: values.commercial_outcome,
            lost_reason: values.commercial_outcome === "lost" ? (values.lost_reason || null) : null,
            is_rfo: values.is_rfo,
            rfo_deadline: values.is_rfo && values.rfo_deadline ? new Date(values.rfo_deadline).toISOString() : null,
            positions_count: Math.max(1, Number(values.positions_count) || 1),
          })
          .eq("id", demandId);
        if (error) throw error;
        detailsSaved = true;

        const previousPath = demand?.job_spec_path ?? null;
        let obsoletePath: string | null = null;
        if (jobSpecFile) {
          await uploadDemandJobSpec(demandId, jobSpecFile);
          obsoletePath = previousPath;
        } else if (removeJobSpec && previousPath) {
          const { error: removeError } = await supabase
            .from("demands")
            .update({ job_spec_path: null, job_spec_name: null })
            .eq("id", demandId);
          if (removeError) throw removeError;
          obsoletePath = previousPath;
        }

        if (obsoletePath) {
          const { error: cleanupError } = await supabase.storage.from("demand-specs").remove([obsoletePath]);
          if (cleanupError) return { cleanupWarning: true };
        }
        return { cleanupWarning: false };
      } catch (error) {
        if (detailsSaved) {
          throw new Error(`${tx("Demand details were saved, but the PDF change failed", "Les informations ont été enregistrées, mais la modification du PDF a échoué")}: ${(error as Error).message}`);
        }
        throw error;
      }
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["demand", demandId] });
      qc.invalidateQueries({ queryKey: ["demands", "list"] });
      toast.success(tx("Demand updated", "Demande mise à jour"));
      if (result.cleanupWarning) {
        toast.warning(tx("The old PDF could not be removed from storage", "L’ancien PDF n’a pas pu être supprimé du stockage"));
      }
      navigate({ to: "/demands/$demandId", params: { demandId } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = buildDemandSchema().safeParse({
      client_id: clientId, title, description, engagement, location,
      budget_min: budgetMin, budget_max: budgetMax, start_date: startDate, priority,
      assigned_to: assignedTo, lifecycle, commercial_outcome: outcome, lost_reason: lostReason,
      is_rfo: isRfo, rfo_deadline: rfoDeadline, positions_count: positionsCount,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSubmitting(true);
    updateMutation.mutate(parsed.data);
    setSubmitting(false);
  }

  if (isLoading) return <div className="p-4 md:p-8 text-sm text-muted-foreground">{tx("Loading…", "Chargement…")}</div>;
  if (!demand) return <div className="p-4 md:p-8">{tx("Demand not found.", "Demande introuvable.")}</div>;

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <div className="mb-6">
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link to="/demands/$demandId" params={{ demandId }}>
            <ArrowLeft className="h-4 w-4 mr-1" /> {tx("Back to demand", "Retour à la demande")}
          </Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight mt-2">{tx("Edit Demand", "Modifier la demande")}</h1>
        <p className="text-muted-foreground mt-1">{tx("Update the details below.", "Mettez à jour les informations ci-dessous.")}</p>
      </div>

      <form onSubmit={submit}>
        <Card>
          <CardHeader><CardTitle>{tx("Details", "Détails")}</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>Client *</Label>
              <Select key={clientId || "no-client"} value={clientId} onValueChange={setClientId}>
                <SelectTrigger><SelectValue placeholder={tx("Select a client", "Sélectionnez un client")} /></SelectTrigger>
                <SelectContent>
                  {clients?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}{c.industry ? ` · ${c.industry}` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{tx("Title *", "Titre *")}</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} rows={5} />
            </div>

            <div className="space-y-3 rounded-md border bg-muted/30 p-4">
              <Label htmlFor="edit-demand-job-spec">
                {demand.job_spec_path
                  ? tx("Replace job specification (PDF)", "Remplacer la fiche de poste (PDF)")
                  : tx("Job specification (PDF)", "Fiche de poste (PDF)")}
              </Label>
              {demand.job_spec_path && !removeJobSpec && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="min-w-0 truncate text-xs text-muted-foreground">{demand.job_spec_name ?? "PDF"}</p>
                  <DemandJobSpecPreview path={demand.job_spec_path} fileName={demand.job_spec_name} demandTitle={title} />
                </div>
              )}
              <Input
                key={jobSpecInputKey}
                id="edit-demand-job-spec"
                type="file"
                accept="application/pdf,.pdf"
                disabled={updateMutation.isPending || removeJobSpec}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (file && !validDemandJobSpecFile(file)) {
                    toast.error(tx("Choose a PDF file of 10 MB or less", "Choisissez un fichier PDF de 10 Mo maximum"));
                    e.target.value = "";
                    setJobSpecFile(null);
                    return;
                  }
                  setJobSpecFile(file);
                  if (file) setRemoveJobSpec(false);
                }}
              />
              <p className="text-xs text-muted-foreground">
                {jobSpecFile?.name ?? tx("Optional · PDF only · 10 MB maximum", "Facultatif · PDF uniquement · 10 Mo maximum")}
              </p>
              {demand.job_spec_path && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={removeJobSpec}
                    onChange={(e) => {
                      setRemoveJobSpec(e.target.checked);
                      if (e.target.checked) {
                        setJobSpecFile(null);
                        setJobSpecInputKey((key) => key + 1);
                      }
                    }}
                  />
                  {tx("Remove the current PDF when saving", "Supprimer le PDF actuel lors de l’enregistrement")}
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>{tx("Engagement *", "Type d'engagement *")}</Label>
                <Select value={engagement} onValueChange={(v) => setEngagement(v as "freelance" | "permanent")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="freelance">Freelance</SelectItem>
                    <SelectItem value="permanent">{tx("Permanent", "CDI")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{tx("Priority", "Priorité")}</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">{tx("1 — Critical", "1 — Critique")}</SelectItem>
                    <SelectItem value="2">{tx("2 — High", "2 — Haute")}</SelectItem>
                    <SelectItem value="3">{tx("3 — Normal", "3 — Normale")}</SelectItem>
                    <SelectItem value="4">{tx("4 — Low", "4 — Basse")}</SelectItem>
                    <SelectItem value="5">{tx("5 — Nice to have", "5 — Optionnelle")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{tx("Positions", "Postes")}</Label>
                <Input type="number" min={1} max={50} value={positionsCount} onChange={(e) => setPositionsCount(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{tx("Lifecycle", "Cycle de vie")}</Label>
                <Select value={lifecycle} onValueChange={(v) => setLifecycle(v as Lifecycle)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LIFECYCLE_VALUES.map((s) => <SelectItem key={s} value={s}>{LIFECYCLE_LABEL[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{tx("Commercial outcome", "Résultat commercial")}</Label>
                <Select value={outcome} onValueChange={(v) => setOutcome(v as Outcome)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {OUTCOME_VALUES.map((s) => <SelectItem key={s} value={s}>{OUTCOME_LABEL[s]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {outcome === "lost" && (
              <div className="space-y-2">
                <Label>{tx("Lost reason *", "Motif de perte *")}</Label>
                <Textarea
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  rows={2}
                  maxLength={1000}
                  placeholder={tx("Why was this demand lost? (e.g. client picked another vendor, budget cut…)", "Pourquoi cette demande a-t-elle été perdue ? (ex. autre prestataire choisi, budget réduit…)")}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>{tx("Required skills", "Compétences requises")}</Label>
              <div className="flex gap-2">
                <Input
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
                  placeholder={tx("Type a skill and press Enter", "Saisissez une compétence puis Entrée")}
                  maxLength={50}
                />
                <Button type="button" variant="outline" onClick={addSkill}>{tx("Add", "Ajouter")}</Button>
              </div>
              {skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {skills.map((s) => (
                    <Badge key={s} variant="secondary" className="gap-1">
                      {s}
                      <button type="button" onClick={() => setSkills(skills.filter((x) => x !== s))}>
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>{tx("Location", "Localisation")}</Label>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={200} />
              </div>
              <div className="space-y-2">
                <Label>Budget min (MAD)</Label>
                <Input type="number" min={0} value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Budget max (MAD)</Label>
                <Input type="number" min={0} value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{tx("Start date", "Date de démarrage")}</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>{tx("Assign to", "Assigner à")}</Label>
                <Select value={assignedTo} onValueChange={setAssignedTo}>
                  <SelectTrigger><SelectValue placeholder={tx("Unassigned", "Non assignée")} /></SelectTrigger>
                  <SelectContent>
                    {users?.map((u) => (
                      <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.id.slice(0,8)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-md border p-4 space-y-3 bg-muted/30">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-medium">{tx("Request For Offer (RFO)", "Appel d'offres (RFO)")}</Label>
                  <p className="text-xs text-muted-foreground">{tx("Competitive bid — multiple CVs sent, client picks one.", "Mise en concurrence — plusieurs CV envoyés, le client en choisit un.")}</p>
                </div>
                <Switch checked={isRfo} onCheckedChange={setIsRfo} />
              </div>
              {isRfo && (
                <div className="space-y-2">
                  <Label>{tx("RFO deadline", "Date limite RFO")}</Label>
                  <Input type="datetime-local" value={rfoDeadline} onChange={(e) => setRfoDeadline(e.target.value)} />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => navigate({ to: "/demands/$demandId", params: { demandId } })}>{tx("Cancel", "Annuler")}</Button>
              <Button type="submit" disabled={submitting || updateMutation.isPending}>
                {submitting || updateMutation.isPending ? tx("Saving…", "Enregistrement…") : tx("Save changes", "Enregistrer")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
