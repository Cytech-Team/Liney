/** Carry Liney's local LINEJS patch key and filename to a new upstream version. */
export type PatchedDependencies = Record<string, string>;

const LINEJS_PACKAGE_KEY = "@jsr/evex__linejs";

export function migrateLinejsPatchEntry(
  patchedDependencies: PatchedDependencies | undefined,
  current: string,
  next: string,
): { patchedDependencies: PatchedDependencies; previousPath: string; nextPath: string } | null {
  if (!patchedDependencies) return null;
  const previousKey = `${LINEJS_PACKAGE_KEY}@${current}`;
  const previousPath = patchedDependencies[previousKey];
  if (!previousPath) return null;
  const suffix = `@${current}.patch`;
  if (!previousPath.endsWith(suffix)) {
    throw new Error(`Unexpected LINEJS patch path for ${previousKey}: ${previousPath}`);
  }
  const nextKey = `${LINEJS_PACKAGE_KEY}@${next}`;
  const nextPath = `${previousPath.slice(0, -suffix.length)}@${next}.patch`;
  if (patchedDependencies[nextKey] && patchedDependencies[nextKey] !== previousPath) {
    throw new Error(`LINEJS patch for ${next} is already registered: ${patchedDependencies[nextKey]}`);
  }
  const migrated: PatchedDependencies = {};
  for (const [key, value] of Object.entries(patchedDependencies)) {
    if (key === previousKey) migrated[nextKey] = nextPath;
    else migrated[key] = value;
  }
  return { patchedDependencies: migrated, previousPath, nextPath };
}

/** Bun exits 0 when a patch stops applying, so the updater checks its output. */
export function bunReportedPatchNoLongerApplies(output: string, patchPath: string): boolean {
  return output.split(/\r?\n/).some((line) => line.includes("no longer applies") && line.includes(patchPath));
}
