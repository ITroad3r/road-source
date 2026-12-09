import { format, parseISO, isValid } from "date-fns";
import { enGB, fr } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { useTx } from "@/hooks/use-tx";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { periodBounds, type PeriodSearch } from "@/lib/analytics-period";

export function AnalyticsPeriodControl({ value, onChange, options }: { value: PeriodSearch; onChange: (value: PeriodSearch) => void; options: readonly string[] }) {
  const { tx, isFr } = useTx();
  const labels: Record<string, string> = {
    all: tx("All time", "Toute la période"), today: tx("Today", "Aujourd'hui"),
    "this-week": tx("This week", "Cette semaine"), "last-week": tx("Last week", "Semaine dernière"),
    "last-month": tx("Last month", "Mois dernier"), custom: tx("Custom dates", "Dates personnalisées"),
  };
  const dateLocale = isFr ? fr : enGB;
  const bounds = periodBounds(value.period ?? "all", value.from, value.to);
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2">
      <Select value={value.period ?? "all"} onValueChange={(period) => {
        const initial = periodBounds("30");
        onChange({ ...value, period, ...(period === "custom" ? { from: value.from ?? initial!.fromDay, to: value.to ?? initial!.toDay } : {}) });
      }}>
        <SelectTrigger aria-label={tx("Time range", "Période")} className="w-full sm:w-48"><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((p) => <SelectItem key={p} value={p}>{labels[p] ?? tx(`Last ${p} days`, `${p} derniers jours`)}</SelectItem>)}</SelectContent>
      </Select>
      {value.period === "custom" && (["from", "to"] as const).map((key) => {
        const label = key === "from" ? tx("From date", "Date de début") : tx("To date", "Date de fin");
        const parsed = value[key] ? parseISO(value[key]!) : undefined;
        const date = parsed && isValid(parsed) ? parsed : undefined;
        return <Popover key={key}><PopoverTrigger asChild>
          <Button variant="outline" aria-label={label} className="justify-start font-normal"><CalendarIcon className="h-4 w-4 mr-2" />{label}: {date ? format(date, "PP", { locale: dateLocale }) : tx("Pick a date", "Choisir une date")}</Button>
        </PopoverTrigger><PopoverContent className="w-auto p-0" align="start">
          <Calendar mode="single" selected={date} defaultMonth={date} onSelect={(d) => d && onChange({ ...value, [key]: format(d, "yyyy-MM-dd") })} locale={dateLocale} autoFocus className="p-3 pointer-events-auto" />
        </PopoverContent></Popover>;
      })}
    </div>
    {bounds && <p className="text-xs text-muted-foreground">{tx("Period", "Période")}: {format(parseISO(bounds.fromDay), "PP", { locale: dateLocale })} – {format(parseISO(bounds.toDay), "PP", { locale: dateLocale })}</p>}
  </div>;
}