import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { RoadSourceLogo } from "@/components/RoadSourceLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Button } from "@/components/ui/button";

export function PublicJobsHeader() {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-40 bg-card/90 backdrop-blur border-b border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
        <Link to="/" className="shrink-0"><RoadSourceLogo /></Link>
        <div className="flex items-center gap-2">
          <Link to="/jobs" className="text-sm font-semibold text-primary hover:underline px-2">{t("landing.navJobs")}</Link>
          <LanguageSwitcher />
          <Link to="/auth" className="hidden sm:block"><Button variant="ghost" size="sm">{t("common.signIn")}</Button></Link>
        </div>
      </div>
    </header>
  );
}
