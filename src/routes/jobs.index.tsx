import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { MapPin, Briefcase, Search, ArrowRight, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTx } from "@/hooks/use-tx";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PublicJobsHeader } from "@/components/jobs/PublicJobsHeader";
import { contractLabel, workModeLabel } from "@/lib/jobs";

export const Route = createFileRoute("/jobs/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Job Openings — ITROAD Consulting" },
      { name: "description", content: "Browse open IT positions at ITROAD Consulting and apply online with your CV." },
      { property: "og:title", content: "Job Openings — ITROAD Consulting" },
      { property: "og:description", content: "Browse open IT positions and apply online." },
    ],
  }),
  component: JobsList,
});

function JobsList() {
  const { tx, locale } = useTx();
  const [q, setQ] = useState("");
  const { data, isLoading, isError } = useQuery({
    queryKey: ["public-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("job_openings")
        .select("id,title,location,contract_type,work_mode,skills,min_years_experience,created_at,description")
        .eq("status", "open")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const jobs = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((j) => !s || [j.title, j.location, ...(j.skills ?? [])].join(" ").toLowerCase().includes(s));
  }, [data, q]);

  return (
    <div className="min-h-screen bg-background">
      <PublicJobsHeader />
      <section className="bg-primary/5 border-b border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">{tx("Join our talent network", "Rejoignez notre réseau de talents")}</h1>
          <p className="mt-3 text-muted-foreground max-w-2xl">{tx("Explore our open IT positions and apply in a few minutes with your CV.", "Découvrez nos postes IT ouverts et postulez en quelques minutes avec votre CV.")}</p>
          <div className="mt-6 relative max-w-xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("Search by title, skill or city", "Rechercher par poste, compétence ou ville")} className="pl-9 bg-card" aria-label={tx("Search jobs", "Rechercher des offres")} />
          </div>
        </div>
      </section>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        {isLoading && <p className="text-muted-foreground">{tx("Loading…", "Chargement…")}</p>}
        {isError && <p className="text-destructive">{tx("Could not load job openings.", "Impossible de charger les offres.")}</p>}
        {!isLoading && !isError && jobs.length === 0 && (
          <p className="text-muted-foreground">{tx("No open positions right now. Check back soon!", "Aucun poste ouvert pour le moment. Revenez bientôt !")}</p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((j) => (
            <Link key={j.id} to="/jobs/$jobId" params={{ jobId: j.id }} className="group">
              <Card className="h-full transition-shadow group-hover:shadow-md">
                <CardContent className="p-5 flex flex-col gap-3 h-full">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-bold min-w-0">{j.title}</h2>
                    <ArrowRight className="h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {j.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{j.location}</span>}
                    <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{contractLabel(j.contract_type)} · {workModeLabel(j.work_mode)}</span>
                    {j.min_years_experience != null && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{j.min_years_experience}+ {tx("yrs", "ans")}</span>}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{j.description}</p>
                  <div className="flex flex-wrap gap-1.5 mt-auto">
                    {(j.skills ?? []).slice(0, 6).map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}
                  </div>
                  <p className="text-xs text-muted-foreground">{tx("Posted", "Publiée le")} {new Date(j.created_at).toLocaleDateString(locale)}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
