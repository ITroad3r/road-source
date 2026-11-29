import { createFileRoute, Link } from "@tanstack/react-router";
import { useTx } from "@/hooks/use-tx";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, MapPin, Mail, ExternalLink, User, Plus, FileText } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/talent-hub/")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Talent Hub \u2014 RoadSource" },
    { name: "description", content: "Search the RoadSource CV Hub by skills, experience and availability." },
    { property: "og:title", content: "Talent Hub \u2014 RoadSource" },
    { property: "og:description", content: "Search the RoadSource CV Hub by skills, experience and availability." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TalentHub,
});

type CV = {
  id: string;
  full_name: string;
  email: string | null;
  headline: string | null;
  summary: string | null;
  skills: string[] | null;
  years_experience: number | null;
  seniority: string | null;
  location: string | null;
  availability: string | null;
  engagement_preference: string | null;
  daily_rate: number | null;
  salary_expectation: number | null;
  cv_url: string | null;
  linkedin_url: string | null;
};

function TalentHub() {
  const { tx } = useTx();
  const [q, setQ] = useState("");
  const [engagement, setEngagement] = useState<string>("all");
  const [availability, setAvailability] = useState<string>("all");
  const [seniority, setSeniority] = useState<string>("all");

  const { data: cvs, isLoading } = useQuery({
    queryKey: ["talent-hub"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("talent_hub_cvs")
        .select("id,full_name,email,headline,summary,skills,years_experience,seniority,location,availability,engagement_preference,daily_rate,salary_expectation,cv_url,linkedin_url")
        .order("updated_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as unknown as CV[];
    },
  });

  const filtered = useMemo(() => {
    const tokens = q.trim().toLowerCase().split(/[\s,;]+/).filter(Boolean);
    const scored = (cvs ?? [])
      .filter((c) => {
        if (engagement !== "all" && c.engagement_preference !== engagement) return false;
        if (availability !== "all" && c.availability !== availability) return false;
        if (seniority !== "all" && c.seniority !== seniority) return false;
        return true;
      })
      .map((c) => {
        if (!tokens.length) return { c, score: 0 };
        const skillsLc = (c.skills ?? []).map((s) => s.toLowerCase());
        const text = [c.full_name, c.headline ?? "", c.summary ?? "", c.location ?? ""]
          .join(" ")
          .toLowerCase();
        let score = 0;
        let matched = 0;
        for (const t of tokens) {
          let hit = false;
          if (skillsLc.some((s) => s === t)) { score += 5; hit = true; }
          else if (skillsLc.some((s) => s.includes(t))) { score += 3; hit = true; }
          if (text.includes(t)) { score += 1; hit = true; }
          if (hit) matched++;
        }
        return { c, score, matched };
      })
      .filter((r) => !tokens.length || (r.matched ?? 0) > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.c);
    return scored;
  }, [cvs, q, engagement, availability, seniority]);

  async function openCv(cvUrl: string) {
    if (/^https?:\/\//i.test(cvUrl)) { window.open(cvUrl, "_blank"); return; }
    const { data, error } = await supabase.storage.from("cvs").createSignedUrl(cvUrl, 60);
    if (error || !data) return toast.error(error?.message ?? tx("Could not open CV", "Impossible d'ouvrir le CV"));
    window.open(data.signedUrl, "_blank");
  }

  return (
    <div className="p-4 md:p-8 space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Talent Hub</h1>
          <p className="text-muted-foreground mt-1">{tx("Search the candidate database by skill, role, location or availability.", "Recherchez dans la base candidats par compétence, poste, localisation ou disponibilité.")}</p>
        </div>
        <Button asChild>
          <Link to="/talent-hub/new"><Plus className="h-4 w-4 mr-1" /> {tx("Add candidate", "Ajouter un candidat")}</Link>
        </Button>
      </header>

      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={tx("Search by name, skill, headline, location…", "Rechercher par nom, compétence, titre, localisation…")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={engagement} onValueChange={setEngagement}>
            <SelectTrigger className="md:w-44"><SelectValue placeholder="Engagement" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tx("All engagements", "Tous types d'engagement")}</SelectItem>
              <SelectItem value="freelance">Freelance</SelectItem>
              <SelectItem value="permanent">{tx("Permanent", "CDI")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={availability} onValueChange={setAvailability}>
            <SelectTrigger className="md:w-44"><SelectValue placeholder={tx("Availability", "Disponibilité")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tx("Any availability", "Toute disponibilité")}</SelectItem>
              <SelectItem value="available">{tx("Available", "Disponible")}</SelectItem>
              <SelectItem value="available_soon">{tx("Available soon", "Bientôt disponible")}</SelectItem>
              <SelectItem value="unavailable">{tx("Unavailable", "Indisponible")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={seniority} onValueChange={setSeniority}>
            <SelectTrigger className="md:w-40"><SelectValue placeholder={tx("Seniority", "Séniorité")} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tx("All levels", "Tous niveaux")}</SelectItem>
              <SelectItem value="junior">Junior</SelectItem>
              <SelectItem value="mid">{tx("Mid", "Confirmé")}</SelectItem>
              <SelectItem value="senior">Senior</SelectItem>
              <SelectItem value="lead">Lead</SelectItem>
              <SelectItem value="principal">Principal</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <div className="text-sm text-muted-foreground">
        {isLoading ? tx("Loading…", "Chargement…") : `${filtered.length} candidate${filtered.length === 1 ? "" : "s"}`}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((c) => (
          <Card key={c.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <Link to="/talent-hub/$cvId" params={{ cvId: c.id }} className="flex items-start gap-3 min-w-0 flex-1 group">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold truncate group-hover:text-primary transition-colors">{c.full_name}</div>
                    <div className="text-sm text-muted-foreground truncate">{c.headline ?? "—"}</div>
                  </div>
                </Link>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {c.availability && (
                    <Badge variant={c.availability === "available" ? "default" : "secondary"} className="text-xs capitalize">
                      {c.availability.replace("_", " ")}
                    </Badge>
                  )}
                  {c.seniority && <Badge variant="outline" className="text-xs capitalize">{c.seniority}</Badge>}
                </div>
              </div>


              {c.skills && c.skills.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {c.skills.slice(0, 10).map((s) => (
                    <Badge key={s} variant="secondary" className="text-xs font-normal">{s}</Badge>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {c.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{c.location}</span>}
                {c.years_experience != null && <span>{c.years_experience} {tx("yrs exp", "ans d'exp.")}</span>}
                {c.daily_rate != null && <span>TJM: MAD {c.daily_rate}</span>}
                {c.salary_expectation != null && <span>{tx("Salary", "Salaire")}: MAD {c.salary_expectation}</span>}
              </div>

              <div className="flex items-center gap-3 pt-1 text-sm">
                {c.email && (
                  <a href={`mailto:${c.email}`} className="flex items-center gap-1 text-primary hover:underline">
                    <Mail className="h-3.5 w-3.5" /> {tx("Email", "E-mail")}
                  </a>
                )}
                {c.linkedin_url && (
                  <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-primary hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" /> LinkedIn
                  </a>
                )}
                {c.cv_url && (
                  <button type="button" onClick={() => openCv(c.cv_url!)} className="flex items-center gap-1 text-primary hover:underline">
                    <FileText className="h-3.5 w-3.5" /> CV
                  </button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {!isLoading && filtered.length === 0 && (
          <Card className="lg:col-span-2">
            <CardContent className="p-10 text-center text-muted-foreground">
              {tx("No candidates match the current filters.", "Aucun candidat ne correspond aux filtres.")}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
