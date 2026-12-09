import { supabase } from "@/integrations/supabase/client";
import { txNow } from "@/hooks/use-tx";

export const DEMAND_JOB_SPEC_BUCKET = "demand-specs";
export const DEMAND_JOB_SPEC_MAX_BYTES = 10 * 1024 * 1024;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validDemandJobSpecFile(file: Pick<File, "name" | "size" | "type">): boolean {
  return /\.pdf$/i.test(file.name)
    && (!file.type || file.type === "application/pdf")
    && file.size > 0
    && file.size <= DEMAND_JOB_SPEC_MAX_BYTES;
}

export async function hasPdfSignature(file: Blob): Promise<boolean> {
  const signature = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
  return signature === "%PDF-";
}

export function demandJobSpecPath(demandId: string, fileId = crypto.randomUUID()): string {
  if (!UUID.test(demandId) || !UUID.test(fileId)) throw new Error("Invalid demand document path");
  return `${demandId}/${fileId}.pdf`;
}

export async function uploadDemandJobSpec(demandId: string, file: File): Promise<string> {
  if (!validDemandJobSpecFile(file)) {
    throw new Error(txNow("Choose a PDF file of 10 MB or less", "Choisissez un fichier PDF de 10 Mo maximum"));
  }
  if (!(await hasPdfSignature(file))) {
    throw new Error(txNow("Invalid PDF file", "Fichier PDF invalide"));
  }

  const path = demandJobSpecPath(demandId);
  const { error: uploadError } = await supabase.storage
    .from(DEMAND_JOB_SPEC_BUCKET)
    .upload(path, file, { contentType: "application/pdf", upsert: false });
  if (uploadError) throw uploadError;

  const { error: updateError } = await supabase
    .from("demands")
    .update({ job_spec_path: path, job_spec_name: file.name })
    .eq("id", demandId);
  if (updateError) {
    await supabase.storage.from(DEMAND_JOB_SPEC_BUCKET).remove([path]);
    throw updateError;
  }
  return path;
}
