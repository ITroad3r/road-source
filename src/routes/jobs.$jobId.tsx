import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { MapPin, Briefcase, Clock, GraduationCap, Languages, Wallet, CheckCircle2, ArrowLeft, Share2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTx } from "@/hooks/use-tx";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PublicJobsHeader } from "@/components/jobs/PublicJobsHeader";
import { EDUCATION_LEVELS, applicationSchema, contractLabel, educationLabel, isDuplicateApplicationError, toLines, validateCvFile, workModeLabel } from "@/lib/jobs";

export const Route = createFileRoute("/jobs/$jobId")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Apply for a Job — ITROAD Consulting" },
    { name: "description", content: "Review an ITROAD job opening and submit your application and CV." },
    { property: "og:title", content: "Apply for a Job — ITROAD Consulting" },
    { property: "og:description", content: "Review an ITROAD job opening and submit your application and CV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: JobDetail,
});

const empty = { full_name: "", email: "", phone: "", years_experience: "", education_level: "", certifications: "", linkedin_url: "", message: "" };

function JobDetail() {
  const { jobId } = Route.useParams();
  const { tx, locale } = useTx();
  const [form, setForm] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  const { data: job, isLoading } = useQuery({
    queryKey: ["public-job", jobId],
    queryFn: async () => {
      const { data, error } = await supabase.from("job_openings").select("*").eq("id", jobId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const apply = useMutation({
    mutationFn: async () => {
      const parsed = applicationSchema().safeParse(form);
      const fileErr = validateCvFile(file);
      const errs: Record<string, string> = {};
      if (!parsed.success) for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      if (fileErr) errs.cv = fileErr;
      setErrors(errs);
      if (!parsed.success || fileErr || !file) throw new Error("invalid");

      const d = parsed.data;
      const { data: existing, error: lookupError } = await supabase
        .from("job_applications")
        .select("id")
        .eq("job_id", jobId)
        .eq("email", d.email)
        .neq("status", "duplicate")
        .limit(1);
      if (lookupError) throw lookupError;
      if (existing.length) throw new Error("duplicate");

      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "pdf";
      const path = `${jobId}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("job-applications").upload(path, file, { contentType: file.type });
      if (up.error) throw up.error;
      const { error } = await supabase.from("job_applications").insert({
        job_id: jobId, full_name: d.full_name, email: d.email, phone: d.phone,
        years_experience: d.years_experience, education_level: d.education_level,
        certifications: d.certifications || null, linkedin_url: d.linkedin_url || null, message: d.message || null, cv_path: path,
      });
      if (error) {
        await supabase.storage.from("job-applications").remove([path]);
        if (isDuplicateApplicationError(error)) throw new Error("duplicate");
        throw error;
      }
    },
    onSuccess: () => {
      setDone(true);
      setForm(empty);
      setFile(null);
      setFileInputKey((key) => key + 1);
      setErrors({});
    },
    onError: (error) => {
      if (error.message === "invalid") return;
      if (error.message === "duplicate") {
        const message = tx("This email address has already been used to apply for this job.", "Cette adresse e-mail a déjà été utilisée pour postuler à cette offre.");
        setErrors((current) => ({ ...current, email: message }));
        toast.error(message);
        return;
      }
      toast.error(tx("Your application could not be sent. Please try again.", "Votre candidature n'a pas pu être envoyée. Réessayez."));
    },
  });

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const share = async () => {
    await navigator.clipboard?.writeText(window.location.href);
    toast.success(tx("Link copied", "Lien copié"));
  };

  if (isLoading) return <div className="min-h-screen"><PublicJobsHeader /><p className="p-10 text-muted-foreground">{tx("Loading…", "Chargement…")}</p></div>;
  if (!job || job.status !== "open")
    return (
      <div className="min-h-screen"><PublicJobsHeader />
        <div className="max-w-3xl mx-auto p-10 text-center">
          <h1 className="text-2xl font-bold">{tx("This job opening is no longer available", "Cette offre n'est plus disponible")}</h1>
          <Link to="/jobs" className="mt-4 inline-block text-primary underline">{tx("See all openings", "Voir toutes les offres")}</Link>
        </div>
      </div>
    );

  const Section = ({ title, text }: { title: string; text: string | null }) =>
    toLines(text).length ? (
      <section>
        <h2 className="text-lg font-bold mb-2">{title}</h2>
        <ul className="space-y-1.5">{toLines(text).map((l, i) => <li key={i} className="flex gap-2 text-sm"><CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-accent" /><span>{l}</span></li>)}</ul>
      </section>
    ) : null;
  const Err = ({ k }: { k: string }) => (errors[k] ? <p className="text-xs text-destructive mt-1">{errors[k]}</p> : null);

  return (
    <div className="min-h-screen bg-background">
      <PublicJobsHeader />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6 min-w-0">
          <Link to="/jobs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />{tx("All openings", "Toutes les offres")}</Link>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">{job.title}</h1>
            {job.department && <p className="text-muted-foreground mt-1">{job.department}</p>}
            <p className="text-xs text-muted-foreground mt-1">{tx("Posted", "Publiée le")} {new Date(job.created_at).toLocaleDateString(locale)}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {job.location && <Fact icon={MapPin} label={tx("Location", "Lieu")} value={job.location} />}
            <Fact icon={Briefcase} label={tx("Contract", "Contrat")} value={`${contractLabel(job.contract_type)} · ${workModeLabel(job.work_mode)}`} />
            <Fact icon={Clock} label={tx("Experience", "Expérience")} value={`${job.min_years_experience ?? 0}+ ${tx("years", "ans")}`} />
            <Fact icon={GraduationCap} label={tx("Education", "Formation")} value={educationLabel(job.education_level)} />
            {job.languages && <Fact icon={Languages} label={tx("Languages", "Langues")} value={job.languages} />}
            {job.salary_range && <Fact icon={Wallet} label={tx("Salary", "Rémunération")} value={job.salary_range} />}
          </div>
          {job.skills?.length ? (
            <section><h2 className="text-lg font-bold mb-2">{tx("Required skills", "Compétences requises")}</h2>
              <div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div></section>
          ) : null}
          <section><h2 className="text-lg font-bold mb-2">{tx("About the job", "À propos du poste")}</h2><p className="text-sm whitespace-pre-line">{job.description}</p></section>
          <Section title={tx("Responsibilities", "Missions")} text={job.responsibilities} />
          <Section title={tx("What we expect from you", "Profil recherché")} text={job.requirements} />
          <Button variant="outline" size="sm" onClick={share}><Share2 className="h-4 w-4" />{tx("Copy job link", "Copier le lien de l'offre")}</Button>
        </div>

        <Card className="h-fit lg:sticky lg:top-20" id="apply">
          <CardContent className="p-5">
            <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); apply.mutate(); }}>
              <h2 className="text-xl font-bold">{tx("Apply for this job", "Postuler à cette offre")}</h2>
              <div><Label htmlFor="a-name">{tx("Full name", "Nom complet")} *</Label><Input id="a-name" value={form.full_name} onChange={set("full_name")} maxLength={120} /><Err k="full_name" /></div>
              <div><Label htmlFor="a-email">{tx("Email", "E-mail")} *</Label><Input id="a-email" type="email" value={form.email} onChange={set("email")} maxLength={255} /><Err k="email" /></div>
              <div><Label htmlFor="a-phone">{tx("Phone number", "Numéro de téléphone")} *</Label><Input id="a-phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={40} /><Err k="phone" /></div>
              <div><Label htmlFor="a-years">{tx("Years of experience", "Années d'expérience")} *</Label><Input id="a-years" type="number" min={0} max={60} value={form.years_experience} onChange={set("years_experience")} /><Err k="years_experience" /></div>
              <div><Label>{tx("Highest education", "Niveau d'études")} *</Label>
                <Select value={form.education_level} onValueChange={(v) => setForm((f) => ({ ...f, education_level: v }))}>
                  <SelectTrigger aria-label={tx("Highest education", "Niveau d'études")}><SelectValue placeholder={tx("Select", "Sélectionner")} /></SelectTrigger>
                  <SelectContent>{EDUCATION_LEVELS.filter((e) => e !== "none").map((e) => <SelectItem key={e} value={e}>{educationLabel(e)}</SelectItem>)}</SelectContent>
                </Select><Err k="education_level" /></div>
              <div><Label htmlFor="a-cert">{tx("Certifications", "Certifications")}</Label><Input id="a-cert" value={form.certifications} onChange={set("certifications")} placeholder="AWS, Scrum, PMP…" maxLength={1000} /></div>
              <div><Label htmlFor="a-li">LinkedIn</Label><Input id="a-li" value={form.linkedin_url} onChange={set("linkedin_url")} placeholder="https://linkedin.com/in/…" maxLength={300} /><Err k="linkedin_url" /></div>
              <div><Label htmlFor="a-cv">{tx("CV (PDF or Word, max 10 MB)", "CV (PDF ou Word, 10 Mo max)")} *</Label><Input key={fileInputKey} id="a-cv" type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><Err k="cv" /></div>
              <div><Label htmlFor="a-msg">{tx("Message (optional)", "Message (facultatif)")}</Label><Textarea id="a-msg" rows={3} value={form.message} onChange={set("message")} maxLength={3000} /></div>
              <Button type="submit" className="w-full" disabled={apply.isPending}>{apply.isPending ? tx("Sending…", "Envoi…") : tx("Submit application", "Envoyer ma candidature")}</Button>
            </form>
          </CardContent>
        </Card>
      </main>

      <Dialog open={done} onOpenChange={setDone}>
        <DialogContent className="max-w-md text-center">
          <DialogHeader className="items-center text-center">
            <CheckCircle2 className="h-14 w-14 text-accent" />
            <DialogTitle className="text-2xl">{tx("Thank you for applying!", "Merci pour votre candidature !")}</DialogTitle>
            <DialogDescription className="text-center leading-relaxed">
              {tx(
                `Thank you for applying for the “${job.title}” position at ITROAD. Our Talent Acquisition team will review your application and contact you if your profile matches our requirements.`,
                `Merci d'avoir postulé au poste de « ${job.title} » chez ITROAD. Notre équipe de recrutement étudiera votre candidature et vous contactera si votre profil correspond à nos besoins.`,
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
            <Button asChild className="w-full"><Link to="/jobs">{tx("Explore other job openings", "Découvrir d'autres offres")}</Link></Button>
            <Button variant="outline" className="w-full" onClick={() => setDone(false)}>{tx("Submit another application", "Envoyer une autre candidature")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-3">
      <Icon className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
      <div className="min-w-0"><div className="text-xs text-muted-foreground">{label}</div><div className="font-medium">{value}</div></div>
    </div>
  );
}
