import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareText } from "lucide-react";
import { useTx } from "@/hooks/use-tx";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { can } from "@/lib/permissions";
import { readyForHrbp } from "@/lib/pipeline-workflow";
import { finalApprovalBlocker, type CompGate, type FinalDecision, type QualificationStatus, type TjmStatus } from "@/lib/decisions";

export type DecisionRow = {
  id: string;
  stage: string;
  qualification_status: QualificationStatus;
  final_decision: FinalDecision;
  tjm_status: TjmStatus | null; // null = no rate row (or not visible to this role)
  comp?: CompGate; // compensation proposal gate (null = legacy candidature)
};

const Q_COLORS: Record<QualificationStatus, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
  qualified: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  rejected: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20",
};
const D_COLORS: Record<FinalDecision, string> = {
  pending: "bg-muted text-muted-foreground border-border",
  approved: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  rejected: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20",
};

type Action = { field: "qualification" | "decision"; value: string } | null;

export function CandidateDecisions({ row, roles, onChanged, compact }: { row: DecisionRow; roles: string[] | undefined; onChanged: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const [action, setAction] = useState<Action>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const { tx, locale } = useTx();
  const qc = useQueryClient();
  const review = useQuery({
    queryKey: ["candidate-review-notes", row.id],
    enabled: showNotes,
    queryFn: async () => {
      const [{ data, error }, team] = await Promise.all([
        supabase
          .from("demand_candidates")
          .select("qualification_status, qualification_notes, qualified_by, qualified_at, final_decision, decision_notes, decided_by, decided_at")
          .eq("id", row.id)
          .single(),
        supabase.rpc("list_team_members"),
      ]);
      if (error) throw error;
      const names = new Map((team.data ?? []).map((m) => [m.id, m.full_name]));
      return {
        ...data,
        qualifiedByName: data.qualified_by ? (names.get(data.qualified_by) ?? null) : null,
        decidedByName: data.decided_by ? (names.get(data.decided_by) ?? null) : null,
      };
    },
  });
  const canQualify = can(roles, "pipeline.qualify");
  const canDecide = can(roles, "pipeline.finalDecision");
  const blocker = finalApprovalBlocker(row.qualification_status, row.tjm_status, row.comp);

  async function submit() {
    if (!action || (action.field === "qualification" ? !canQualify || !readyForHrbp(row.stage) : !canDecide || !!blocker)) return;
    setBusy(true);
    const patch = action.field === "qualification"
      ? { qualification_status: action.value as QualificationStatus, qualification_notes: notes || null }
      : { final_decision: action.value as FinalDecision, decision_notes: notes || null };
    const { error } = await supabase.from("demand_candidates").update(patch).eq("id", row.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t("decisions.saved"));
    setAction(null); setNotes(""); onChanged();
    qc.invalidateQueries({ queryKey: ["candidate-review-notes", row.id] });
  }

  const size = compact ? "h-6 px-2 text-[11px]" : "h-7 px-2 text-xs";
  return (
    <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="flex flex-wrap items-center gap-1 rounded-md text-left cursor-pointer hover:opacity-80 focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => setShowNotes(true)}
        aria-label={tx("View review comments", "Voir les commentaires de revue")}
        title={tx("View review comments", "Voir les commentaires de revue")}
      >
        <Badge variant="outline" className={`text-[10px] ${Q_COLORS[row.qualification_status]}`}>
          {t(`decisions.q.${row.qualification_status}`)}
        </Badge>
        <Badge variant="outline" className={`text-[10px] ${D_COLORS[row.final_decision]}`}>
          {t(`decisions.d.${row.final_decision}`)}
        </Badge>
        <MessageSquareText className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
      </button>
      {canQualify && readyForHrbp(row.stage) && row.final_decision === "pending" && (
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="outline" className={size} onClick={() => setAction({ field: "qualification", value: "qualified" })}>{t("decisions.qualify")}</Button>
          <Button size="sm" variant="outline" className={size} onClick={() => setAction({ field: "qualification", value: "rejected" })}>{t("decisions.reject")}</Button>
        </div>
      )}
      {canDecide && row.qualification_status === "qualified" && row.final_decision === "pending" && (
        <div className="space-y-1">
          <div className="flex flex-wrap gap-1">
            <Button size="sm" className={size} disabled={!!blocker} onClick={() => setAction({ field: "decision", value: "approved" })}>{t("decisions.approve")}</Button>
            <Button size="sm" variant="outline" className={size} disabled={!!blocker} onClick={() => setAction({ field: "decision", value: "rejected" })}>{t("decisions.rejectFinal")}</Button>
          </div>
          {blocker && <p className="text-[11px] text-muted-foreground">{t(`decisions.blocker.${blocker}`)}</p>}
        </div>
      )}
      {!canQualify && !canDecide && row.final_decision === "pending" && (
        <p className="text-[11px] text-muted-foreground">
          {row.qualification_status === "pending" ? t("decisions.awaitHrbp") : row.qualification_status === "qualified" ? t("decisions.awaitOps") : t("decisions.rejectedByHrbp")}
        </p>
      )}

      <Dialog open={!!action} onOpenChange={(o) => { if (!o) { setAction(null); setNotes(""); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{action ? t(`decisions.dialog.${action.field}.${action.value}`) : ""}</DialogTitle></DialogHeader>
          <Textarea placeholder={t("decisions.notesPlaceholder")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)}>{t("common.cancel", "Cancel")}</Button>
            <Button onClick={submit} disabled={busy}>{t("decisions.confirm")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showNotes} onOpenChange={setShowNotes}>
        <DialogContent>
          <DialogHeader><DialogTitle>{tx("Review comments", "Commentaires de revue")}</DialogTitle></DialogHeader>
          {review.isLoading && <p className="text-sm text-muted-foreground">{tx("Loading…", "Chargement…")}</p>}
          {review.isError && <p className="text-sm text-destructive">{tx("Comments could not be loaded.", "Impossible de charger les commentaires.")}</p>}
          {review.data && (
            <div className="space-y-3">
              <ReviewNote
                title={tx("HRBP — qualification", "HRBP — qualification")}
                badge={<Badge variant="outline" className={`text-[10px] ${Q_COLORS[review.data.qualification_status]}`}>{t(`decisions.q.${review.data.qualification_status}`)}</Badge>}
                author={review.data.qualifiedByName}
                at={review.data.qualified_at}
                note={review.data.qualification_notes}
                decided={review.data.qualification_status !== "pending"}
                locale={locale}
              />
              <ReviewNote
                title={tx("Operations — candidate approval", "Opérations — approbation du candidat")}
                badge={<Badge variant="outline" className={`text-[10px] ${D_COLORS[review.data.final_decision]}`}>{t(`decisions.d.${review.data.final_decision}`)}</Badge>}
                author={review.data.decidedByName}
                at={review.data.decided_at}
                note={review.data.decision_notes}
                decided={review.data.final_decision !== "pending"}
                locale={locale}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReviewNote({ title, badge, author, at, note, decided, locale }: { title: string; badge: ReactNode; author: string | null; at: string | null; note: string | null; decided: boolean; locale: string }) {
  const { tx } = useTx();
  return (
    <div className="rounded-md border p-3 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{title}</p>
        {badge}
      </div>
      {decided && (author || at) && (
        <p className="text-xs text-muted-foreground">
          {[author, at ? new Date(at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : null].filter(Boolean).join(" · ")}
        </p>
      )}
      <p className={`text-sm whitespace-pre-wrap ${note ? "" : "text-muted-foreground"}`}>
        {note || (decided ? tx("No comment was added.", "Aucun commentaire ajouté.") : tx("Not reviewed yet.", "Pas encore examiné."))}
      </p>
    </div>
  );
}
