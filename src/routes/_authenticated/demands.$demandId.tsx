import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useTx } from "@/hooks/use-tx";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Building2, MapPin, Calendar, Plus, Search, Trash2, User, Pencil, LayoutGrid, List, Send } from "lucide-react";
import { format } from "date-fns";
import { ActivityLog } from "@/components/ActivityLog";
import { LIFECYCLE_VALUES, LIFECYCLE_LABEL, LIFECYCLE_COLORS, OUTCOME_VALUES, OUTCOME_LABEL, OUTCOME_COLORS, type Lifecycle, type Outcome } from "@/lib/demand-status";
import { PipelineKanban, type KanbanStage } from "@/components/PipelineKanban";
import { SendPackageDialog } from "@/components/SendPackageDialog";
import { CandidateDecisions, type DecisionRow } from "@/components/CandidateDecisions";
import { CompensationSummary, type ProposalSummary } from "@/components/CompensationPanel";
import { useMyRoles } from "@/hooks/useMyRoles";
import { can } from "@/lib/permissions";
import { useTranslation } from "react-i18next";
import { CandidateCreateForm } from "@/components/CandidateCreateForm";
import { CandidateDossier } from "@/components/CandidateDossier";
import { CandidateDocumentPreview } from "@/components/CandidateDocumentPreview";
import { CandidateChat } from "@/components/CandidateChat";
import { CandidateInterview } from "@/components/CandidateInterview";
import { DemandJobSpecPreview } from "@/components/DemandJobSpecPreview";
import { canMoveCandidate } from "@/lib/pipeline-workflow";

export const Route = createFileRoute("/_authenticated/demands/$demandId")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Demand — RoadSource" },
    { name: "description", content: "Review a RoadSource client demand and its candidate qualification pipeline." },
    { property: "og:title", content: "Demand — RoadSource" },
    { property: "og:description", content: "Review a RoadSource client demand and its candidate qualification pipeline." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: DemandRoute,
});

function DemandRoute() {
  const hasChild = useRouterState({ select: (state) => state.matches.some((match) => match.routeId === "/_authenticated/demands/$demandId/edit") });
  return hasChild ? <Outlet /> : <DemandDetail />;
}

const STAGES = [
  "identified",
  "contacted",
  "screened",
  "submitted",
  "client_interview",
  "offer",
  "placed",
  "rejected",
  "withdrawn",
] as const;
type Stage = (typeof STAGES)[number];



const stageColors: Record<string, string> = {
  identified: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
  contacted: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
  screened: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/20",
  submitted: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20",
  client_interview: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20",
  offer: "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20",
  placed: "bg-green-500/10 text-green-700 dark:text-green-300 border-green-500/20",
  rejected: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20",
  withdrawn: "bg-muted text-muted-foreground border-border",
};

function DemandDetail() {
  const { tx } = useTx();
  const { demandId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const { i18n, t } = useTranslation();
  const fr = i18n.language.startsWith("fr");
  const [view, setView] = useState<"list" | "kanban">("kanban");
  const [packageOpen, setPackageOpen] = useState(false);
  const { data: myRoles } = useMyRoles(user.id);
  const canManageDemand = can(myRoles, "demands.manage");
  const canAddCandidate = can(myRoles, "candidates.edit");
  const canSeeComp = can(myRoles, "compensation.view");
  const one = <T,>(v: T[] | T | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);
  const compOf = (dc: { compensation_proposals?: unknown }) => one(dc.compensation_proposals as ProposalSummary[] | ProposalSummary | null);
  const decisionRow = (dc: { id: string; stage: string; qualification_status: DecisionRow["qualification_status"]; final_decision: DecisionRow["final_decision"]; candidate_financials: { tjm_status: "draft" | "approved" }[] | { tjm_status: "draft" | "approved" } | null; compensation_proposals?: unknown }): DecisionRow => {
    const fin = one(dc.candidate_financials);
    const comp = compOf(dc);
    return { id: dc.id, stage: dc.stage, qualification_status: dc.qualification_status, final_decision: dc.final_decision, tjm_status: fin?.tjm_status ?? null, comp: comp ? { status: comp.status, final_contract_type: comp.final_contract_type } : (dc as { requires_compensation?: boolean }).requires_compensation ? { status: "none", final_contract_type: null } : null };
  };
  const refreshCandidates = () => {
    qc.invalidateQueries({ queryKey: ["demand-candidates", demandId] });
    qc.invalidateQueries({ queryKey: ["dash"] });
    qc.invalidateQueries({ queryKey: ["financials-rows"] });
  };

  const { data: demand, isLoading } = useQuery({
    queryKey: ["demand", demandId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demands")
        .select("*, clients(name, industry, contact_name, contact_email)")
        .eq("id", demandId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: candidates } = useQuery({
    queryKey: ["demand-candidates", demandId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demand_candidates")
        .select("id, stage, notes, created_at, cv_id, qualification_status, final_decision, requires_compensation, candidate_financials(tjm_status), compensation_proposals(id, status, version, currency, proposed_contract_type, proposed_amount, manager_contract_type, manager_amount, final_contract_type, final_amount), talent_hub_cvs(id, full_name, headline, email, skills, years_experience, seniority, location, daily_rate, salary_expectation, cv_url, linkedin_url)")
        .eq("demand_id", demandId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const updateStage = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: Stage }) => {
      const candidate = candidates?.find((c) => c.id === id);
      if (!candidate || !canMoveCandidate(myRoles, candidate, stage)) throw new Error(t("workflow.stageBlocked"));
      const { error } = await supabase.from("demand_candidates").update({ stage }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["demand-candidates", demandId] });
      toast.success(tx("Stage updated", "Étape mise à jour"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeCandidate = useMutation({
    mutationFn: async (id: string) => {
      if (!can(myRoles, "candidates.delete")) throw new Error(t("workflow.stageBlocked"));
      const { error } = await supabase.from("demand_candidates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["demand-candidates", demandId] });
      toast.success(tx("Candidate removed", "Candidat retiré"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateLifecycle = useMutation({
    mutationFn: async (lifecycle: Lifecycle) => {
      if (!canManageDemand) throw new Error(tx("Demand management access required", "Accès à la gestion des demandes requis"));
      const { error } = await supabase.from("demands").update({ lifecycle }).eq("id", demandId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["demand", demandId] });
      toast.success(tx("Lifecycle updated", "Cycle de vie mis à jour"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateOutcome = useMutation({
    mutationFn: async ({ outcome, lost_reason }: { outcome: Outcome; lost_reason?: string | null }) => {
      if (!canManageDemand) throw new Error(tx("Demand management access required", "Accès à la gestion des demandes requis"));
      const { error } = await supabase
        .from("demands")
        .update({
          commercial_outcome: outcome,
          lost_reason: outcome === "lost" ? (lost_reason ?? null) : null,
        })
        .eq("id", demandId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["demand", demandId] });
      toast.success(tx("Outcome updated", "Résultat mis à jour"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="p-4 md:p-8 text-sm text-muted-foreground">{tx("Loading…", "Chargement…")}</div>;
  if (!demand) return <div className="p-4 md:p-8">{tx("Demand not found.", "Demande introuvable.")}</div>;

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-6xl">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link to="/dashboard"><ArrowLeft className="h-4 w-4 mr-1" /> {tx("Back to My Demands", "Retour à mes demandes")}</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="text-2xl">{demand.title}</CardTitle>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" />
                {demand.clients?.name ?? "—"}
                {demand.clients?.industry && <span className="opacity-60">· {demand.clients.industry}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {canManageDemand && <>
              <Button asChild variant="outline" size="sm">
                <Link to="/demands/$demandId/edit" params={{ demandId }}>
                  <Pencil className="h-3.5 w-3.5 mr-1" /> {tx("Edit", "Modifier")}
                </Link>
              </Button>
              <Select value={demand.lifecycle} onValueChange={(v) => updateLifecycle.mutate(v as Lifecycle)}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LIFECYCLE_VALUES.map((s) => <SelectItem key={s} value={s}>{LIFECYCLE_LABEL[s]}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select
                value={demand.commercial_outcome}
                onValueChange={(v) => {
                  const outcome = v as Outcome;
                  if (outcome === "lost") {
                    const reason = window.prompt("Reason demand was lost:", demand.lost_reason ?? "");
                    if (!reason || !reason.trim()) return;
                    updateOutcome.mutate({ outcome, lost_reason: reason.trim() });
                  } else {
                    updateOutcome.mutate({ outcome });
                  }
                }}
              >
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {OUTCOME_VALUES.map((s) => <SelectItem key={s} value={s}>{OUTCOME_LABEL[s]}</SelectItem>)}
                </SelectContent>
              </Select>
              </>}
              <Badge variant="outline" className={LIFECYCLE_COLORS[demand.lifecycle as Lifecycle]}>{LIFECYCLE_LABEL[demand.lifecycle as Lifecycle]}</Badge>
              <Badge variant="outline" className={OUTCOME_COLORS[demand.commercial_outcome as Outcome]}>{OUTCOME_LABEL[demand.commercial_outcome as Outcome]}</Badge>
              {demand.is_rfo && (
                <Badge variant="outline" className="bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20">
                  RFO{demand.rfo_deadline ? ` · due ${format(new Date(demand.rfo_deadline), "MMM d, HH:mm")}` : ""}
                </Badge>
              )}
              <Badge variant="secondary" className="capitalize">{demand.engagement}</Badge>
              {demand.positions_count > 1 && <Badge variant="outline">{demand.positions_count} {tx("positions", "postes")}</Badge>}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {demand.commercial_outcome === "lost" && demand.lost_reason && (
            <div className="rounded-md bg-red-500/10 border border-red-500/20 px-3 py-2 text-sm">
              <span className="font-medium text-red-700 dark:text-red-300">{tx("Lost reason:", "Motif de perte :")} </span>
              <span className="text-red-700 dark:text-red-300">{demand.lost_reason}</span>
            </div>
          )}
          {demand.description && <p className="text-sm whitespace-pre-wrap">{demand.description}</p>}
          {demand.job_spec_path && (
            <div className="flex flex-col gap-3 rounded-md border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium">{tx("Job specification", "Fiche de poste")}</p>
                <p className="truncate text-xs text-muted-foreground">{demand.job_spec_name ?? "PDF"}</p>
              </div>
              <DemandJobSpecPreview path={demand.job_spec_path} fileName={demand.job_spec_name} demandTitle={demand.title} />
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {demand.required_skills?.map((s: string) => (
              <Badge key={s} variant="secondary" className="text-xs font-normal">{s}</Badge>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground pt-1">
            {demand.location && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{demand.location}</span>}
            {(demand.budget_min || demand.budget_max) && (
              <span>{demand.engagement === "freelance" ? "TJM" : tx("Salary", "Salaire")} : {demand.budget_min ?? "?"} – {demand.budget_max ?? "?"}</span>
            )}
            {demand.start_date && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{tx("Start", "Début")} {format(new Date(demand.start_date), "dd/MM/yyyy")}</span>}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-xl font-semibold">Pipeline ({candidates?.length ?? 0})</h2>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-md border bg-background">
            <Button
              variant={view === "kanban" ? "default" : "ghost"}
              size="sm"
              className="rounded-r-none"
              onClick={() => setView("kanban")}
            >
              <LayoutGrid className="h-3.5 w-3.5 mr-1" /> Kanban
            </Button>
            <Button
              variant={view === "list" ? "default" : "ghost"}
              size="sm"
              className="rounded-l-none"
              onClick={() => setView("list")}
            >
              <List className="h-3.5 w-3.5 mr-1" /> {tx("List", "Liste")}
            </Button>
          </div>
          <Button variant="outline" onClick={() => setPackageOpen(true)} disabled={!candidates?.length}>
            <Send className="h-4 w-4 mr-1" /> {tx("Send Package", "Envoyer le dossier")}
          </Button>
          {canAddCandidate && <>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-1" />{fr ? "Ajouter depuis le CV Hub" : "Add from CV Hub"}</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>{tx("Add candidate from Talent Hub", "Ajouter un candidat depuis le Talent Hub")}</DialogTitle></DialogHeader>
              {addOpen && <AddCandidatePicker
                demandId={demandId}
                existingCvIds={new Set((candidates ?? []).map((c) => c.cv_id))}
                onAdded={() => {
                  qc.invalidateQueries({ queryKey: ["demand-candidates", demandId] });
                  setAddOpen(false);
                }}
              />}
            </DialogContent>
          </Dialog>
          <Dialog open={manualOpen} onOpenChange={setManualOpen}>
            <DialogTrigger asChild><Button variant="outline"><Plus className="h-4 w-4 mr-1" />{fr ? "Ajouter manuellement" : "Add manually"}</Button></DialogTrigger>
            <DialogContent className="w-[calc(100%-1rem)] max-w-3xl max-h-[90dvh] overflow-y-auto">
              <DialogHeader><DialogTitle>{fr ? "Nouveau candidat" : "New candidate"}</DialogTitle></DialogHeader>
              {manualOpen && <CandidateCreateForm userId={user.id} demandId={demandId} onCancel={() => setManualOpen(false)} onSaved={() => {
                void refreshCandidates();
                void qc.invalidateQueries({ queryKey: ["talent-hub"] });
                void qc.invalidateQueries({ queryKey: ["talent-hub-picker"] });
                setManualOpen(false);
              }} />}
            </DialogContent>
          </Dialog>
          </>}
        </div>
      </div>

      {view === "kanban" ? (
        <PipelineKanban
          candidates={(candidates ?? []).map((dc) => ({
            id: dc.id,
            stage: dc.stage as KanbanStage,
            cv: dc.talent_hub_cvs
              ? {
                  id: dc.talent_hub_cvs.id,
                  full_name: dc.talent_hub_cvs.full_name,
                  headline: dc.talent_hub_cvs.headline,
                  seniority: dc.talent_hub_cvs.seniority,
                  daily_rate: dc.talent_hub_cvs.daily_rate,
                  skills: dc.talent_hub_cvs.skills,
                }
              : null,
          }))}
          onStageChange={(id, stage) => updateStage.mutate({ id, stage: stage as Stage })}
          canMove={(id, stage) => { const dc = candidates?.find((c) => c.id === id); return !!dc && canMoveCandidate(myRoles, dc, stage); }}
          canRemove={can(myRoles, "candidates.delete")}
          onRemove={(id) => removeCandidate.mutate(id)}
          renderExtra={(id) => {
            const dc = candidates?.find((c) => c.id === id);
            return dc ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <CandidateDocumentPreview cvId={dc.cv_id} path={dc.talent_hub_cvs?.cv_url ?? null} name={dc.talent_hub_cvs?.full_name ?? tx("Candidate", "Candidat")} />
                  <CandidateDossier dcId={dc.id} name={dc.talent_hub_cvs?.full_name ?? tx("Candidate", "Candidat")} stage={dc.stage} roles={myRoles} />
                  <CandidateChat dcId={dc.id} name={dc.talent_hub_cvs?.full_name ?? tx("Candidate", "Candidat")} roles={myRoles} userId={user.id} assigned={demand.assigned_to === user.id} />
                  <CandidateInterview dcId={dc.id} name={dc.talent_hub_cvs?.full_name ?? tx("Candidate", "Candidat")} roles={myRoles} assigned={demand.assigned_to === user.id} />
                </div>
                <CandidateDecisions compact row={decisionRow(dc)} roles={myRoles} onChanged={refreshCandidates} />
                {canSeeComp && <CompensationSummary compact dcId={dc.id} candidateName={dc.talent_hub_cvs?.full_name ?? ""} proposal={compOf(dc)} roles={myRoles} isAssignedSourceur={demand?.assigned_to === user.id} />}
              </div>
            ) : null;
          }}
        />
      ) : (
        <div className="space-y-3">
          {candidates?.length === 0 && (
            <Card><CardContent className="p-4 md:p-8 text-center text-muted-foreground">{tx("No candidates yet. Add one from the Talent Hub.", "Aucun candidat pour le moment. Ajoutez-en un depuis le Talent Hub.")}</CardContent></Card>
          )}
          {candidates?.map((dc) => {
            const cv = dc.talent_hub_cvs;
            if (!cv) return null;
            return (
              <Card key={dc.id}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <Link to="/talent-hub/$cvId" params={{ cvId: cv.id }} className="font-semibold hover:text-primary transition-colors">{cv.full_name}</Link>
                          <div className="text-sm text-muted-foreground">{cv.headline ?? "—"}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Select value={dc.stage} onValueChange={(v) => updateStage.mutate({ id: dc.id, stage: v as Stage })}>
                            <SelectTrigger className="w-44">
                              <Badge variant="outline" className={stageColors[dc.stage]}>{t(`dash.stage.${dc.stage}`)}</Badge>
                            </SelectTrigger>
                            <SelectContent>
                              {STAGES.map((s) => <SelectItem key={s} value={s} disabled={!canMoveCandidate(myRoles, dc, s)}>{t(`dash.stage.${s}`)}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          {can(myRoles, "candidates.delete") && <Button variant="ghost" size="icon" onClick={() => removeCandidate.mutate(dc.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>}
                        </div>
                      </div>
                      {cv.skills && cv.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {cv.skills.slice(0, 10).map((s: string) => (
                            <Badge key={s} variant="secondary" className="text-xs font-normal">{s}</Badge>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {cv.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{cv.location}</span>}
                        {cv.years_experience != null && <span>{cv.years_experience} yrs</span>}
                        {cv.seniority && <span className="capitalize">{cv.seniority}</span>}
                        {cv.daily_rate != null && <span>TJM: MAD {cv.daily_rate}</span>}
                        {cv.salary_expectation != null && <span>{tx("Salary", "Salaire")}: MAD {cv.salary_expectation}</span>}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="flex flex-wrap gap-2 sm:col-span-2">
                          <CandidateDocumentPreview cvId={dc.cv_id} path={cv.cv_url} name={cv.full_name} />
                          <CandidateDossier dcId={dc.id} name={cv.full_name} stage={dc.stage} roles={myRoles} />
                          <CandidateChat dcId={dc.id} name={cv.full_name} roles={myRoles} userId={user.id} assigned={demand.assigned_to === user.id} />
                          <CandidateInterview dcId={dc.id} name={cv.full_name} roles={myRoles} assigned={demand.assigned_to === user.id} />
                        </div>
                        <CandidateDecisions row={decisionRow(dc)} roles={myRoles} onChanged={refreshCandidates} />
                        {canSeeComp && <CompensationSummary dcId={dc.id} candidateName={cv.full_name} proposal={compOf(dc)} roles={myRoles} isAssignedSourceur={demand?.assigned_to === user.id} />}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <SendPackageDialog
        open={packageOpen}
        onOpenChange={setPackageOpen}
        demand={{
          id: demand.id,
          title: demand.title,
          clients: demand.clients
            ? {
                name: demand.clients.name,
                contact_email: demand.clients.contact_email,
                contact_name: demand.clients.contact_name,
              }
            : null,
        }}
        candidates={(candidates ?? []).map((dc) => ({
          id: dc.id,
          stage: dc.stage,
          qualification_status: dc.qualification_status,
          final_decision: dc.final_decision,
          cv: dc.talent_hub_cvs
            ? {
                id: dc.talent_hub_cvs.id,
                full_name: dc.talent_hub_cvs.full_name,
                headline: dc.talent_hub_cvs.headline,
                seniority: dc.talent_hub_cvs.seniority,
                years_experience: dc.talent_hub_cvs.years_experience,
                daily_rate: dc.talent_hub_cvs.daily_rate,
                location: dc.talent_hub_cvs.location,
                skills: dc.talent_hub_cvs.skills,
                cv_url: dc.talent_hub_cvs.cv_url,
                linkedin_url: dc.talent_hub_cvs.linkedin_url,
              }
            : null,
        }))}
      />

      <ActivityLog scope={{ demandId }} currentUserId={user.id} />
    </div>
  );
}

function AddCandidatePicker({
  demandId,
  existingCvIds,
  onAdded,
}: {
  demandId: string;
  existingCvIds: Set<string>;
  onAdded: () => void;
}) {
  const { tx } = useTx();
  const [q, setQ] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: cvs } = useQuery({
    queryKey: ["talent-hub-picker"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("talent_hub_cvs")
        .select("id, full_name, headline, skills, location, seniority")
        .order("updated_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (cvs ?? []).filter((c) => {
      if (existingCvIds.has(c.id)) return false;
      if (!term) return true;
      const hay = [c.full_name, c.headline ?? "", c.location ?? "", (c.skills ?? []).join(" ")].join(" ").toLowerCase();
      return hay.includes(term);
    }).slice(0, 25);
  }, [cvs, q, existingCvIds]);

  async function attach() {
    if (!selectedId) return;
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("demand_candidates").insert({
      demand_id: demandId,
      cv_id: selectedId,
      stage: "identified",
      notes: notes || null,
      submitted_by: u.user?.id,
    });
    if (error) return toast.error(error.message);
    toast.success(tx("Candidate added to pipeline", "Candidat ajouté au pipeline"));
    onAdded();
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder={tx("Search Talent Hub…", "Rechercher dans le Talent Hub…")} value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
      </div>
      <div className="max-h-72 overflow-auto border rounded-md divide-y">
        {filtered.length === 0 && <div className="p-4 text-sm text-muted-foreground text-center">{tx("No matches", "Aucun résultat")}</div>}
        {filtered.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedId(c.id)}
            className={`w-full text-left p-3 hover:bg-accent transition ${selectedId === c.id ? "bg-accent" : ""}`}
          >
            <div className="font-medium text-sm">{c.full_name}</div>
            <div className="text-xs text-muted-foreground">{c.headline ?? "—"} {c.location ? `· ${c.location}` : ""}</div>
          </button>
        ))}
      </div>
      <Textarea placeholder={tx("Optional notes…", "Notes (facultatif)…")} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      <Button onClick={attach} disabled={!selectedId} className="w-full">{tx("Add to pipeline", "Ajouter au pipeline")}</Button>
    </div>
  );
}
