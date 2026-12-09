// Single source of truth for role -> capability mapping.
// Mirrors the database RLS policies; the database is the real enforcement.
export const APP_ROLES = ["sourceur", "hrbp", "operations", "ceo", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const CAPABILITIES = {
  "demands.viewAll": ["hrbp", "operations", "ceo"],
  "demands.manage": ["hrbp", "operations"], // create, edit, dispatch, delete
  "clients.view": ["sourceur", "hrbp", "operations", "ceo"],
  "clients.manage": ["hrbp", "operations"],
  "candidates.view": ["sourceur", "hrbp", "operations", "ceo"],
  "candidates.edit": ["sourceur", "hrbp", "operations"],
  "cv.align": ["sourceur", "hrbp", "ceo"],
  "jobs.manage": ["sourceur", "hrbp"], // public job openings + their applications
  "jobs.promote": ["sourceur"], // transfer an applicant and their CV to the Talent Hub
  "candidates.delete": ["operations"],
  "pipeline.dossier.edit": ["sourceur", "hrbp"],
  "interviews.view": ["sourceur", "hrbp", "operations"],
  "interviews.manage": ["sourceur", "hrbp"],
  "chat.sourcing": ["sourceur", "hrbp"],
  "chat.sourcingAll": ["hrbp"],
  "chat.operations": ["hrbp", "operations"],
  "pipeline.qualify": ["hrbp"],
  "pipeline.finalDecision": ["operations"],
  "financials.view": ["operations", "ceo"],
  "financials.edit": ["operations"],
  "tjm.approve": ["operations"],
  // Candidate compensation workflow (Sourcing Manager = HRBP, business assumption)
  "compensation.view": ["sourceur", "hrbp", "operations", "ceo"],
  "compensation.submit": ["sourceur", "hrbp", "operations"],
  "compensation.review": ["hrbp", "operations"],
  "compensation.finalize": ["operations"],
  // Active Resources page: everyone manages the list; pay only Operations/CEO; analytics only CEO.
  "resources.manage": ["sourceur", "hrbp", "operations", "ceo"],
  "resources.financials": ["operations", "ceo"],
  "resources.analytics": ["ceo"],
  "reports.view": ["hrbp", "operations", "ceo"],
  "users.manage": ["admin"],
  // Dashboard workspaces: one per role, never inherited (admin is not a business superuser).
  "workspace.sourceur": ["sourceur"],
  "workspace.hrbp": ["hrbp"],
  "workspace.operations": ["operations"],
  "workspace.ceo": ["ceo"],
  "workspace.admin": ["admin"],
} as const satisfies Record<string, readonly AppRole[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(roles: readonly string[] | undefined | null, cap: Capability): boolean {
  if (!roles) return false;
  const allowed = CAPABILITIES[cap] as readonly string[];
  return roles.some((r) => allowed.includes(r));
}

export function capabilitiesFor(roles: readonly string[]): Capability[] {
  return (Object.keys(CAPABILITIES) as Capability[]).filter((c) => can(roles, c));
}

export type PrimaryRole = AppRole | "none";
// Business dashboards take priority over admin: admin is technical only.
export function pickPrimaryRole(roles: readonly string[]): PrimaryRole {
  for (const r of ["operations", "ceo", "hrbp", "sourceur", "admin"] as const) {
    if (roles.includes(r)) return r;
  }
  return "none";
}

export const WORKSPACES = ["operations", "ceo", "hrbp", "sourceur", "admin"] as const;
export type Workspace = (typeof WORKSPACES)[number];
/** Workspaces the user may open, in priority order (business before admin). */
export function workspacesFor(roles: readonly string[] | undefined | null): Workspace[] {
  return WORKSPACES.filter((w) => can(roles, `workspace.${w}` as Capability));
}
/** Requested workspace if authorized, otherwise the first authorized one (or null). */
export function resolveWorkspace(roles: readonly string[] | undefined | null, requested?: string | null): Workspace | null {
  const ws = workspacesFor(roles);
  return (ws as readonly string[]).includes(requested ?? "") ? (requested as Workspace) : ws[0] ?? null;
}
