/**
 * Client-side route policy.
 *
 * This is a usability boundary, not the security boundary. Server endpoints
 * enforce roles independently. The policy exists so a signed-in patient is not
 * shown clinician-only workflows and so navigation reflects the account's
 * permissions instead of the old cosmetic doctor/patient lens.
 *
 * Local mode bypasses the policy entirely: the offline research build has no
 * accounts and must keep every existing route reachable.
 */

import { roleHasAny } from '../context/AuthContext.jsx';

export const ROLE_SETS = Object.freeze({
  CLINICAL: Object.freeze(['clinician']),
  RESEARCH: Object.freeze(['researcher', 'clinician']),
});

/**
 * Longest prefix wins. Prefixes are matched on a path segment boundary, so
 * `/lab` does not match `/lab-research`.
 */
export const ROUTE_RULES = Object.freeze([
  // Clinical workflows that produce or present patient-care recommendations.
  Object.freeze({ prefix: '/patients', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/readmission', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/timeline', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/pharmacy', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/notes', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/clinical-report', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/tele-icu', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/surgical-risk', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/pediatric-dosing', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/ambient-soap', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/clinical-data-explorer', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/consent-records', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/risk-assessments', roles: ROLE_SETS.CLINICAL }),
  Object.freeze({ prefix: '/celine-os/omni', roles: ROLE_SETS.CLINICAL }),

  // Research workspaces. Read-only transparency pages such as /models,
  // /validation-reports and /uci-readmission-evidence intentionally stay open
  // to every signed-in account (including anonymous guests).
  Object.freeze({ prefix: '/research-hub', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/research-lab', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/research-reports', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/research-analytics', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/research-methodology', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/research-compare', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/research-projects', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/research-cases', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/dataset-builder', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/federated', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/fairness', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/lab-research', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/lab', roles: ROLE_SETS.RESEARCH }),
  Object.freeze({ prefix: '/audit', roles: ROLE_SETS.RESEARCH }),
  // `/file-intelligence` and `/validation-center` are intentionally NOT gated:
  // file intelligence is scoped to the current user's own uploaded analyses and
  // the validation centre renders only published, non-patient evidence. Both
  // must remain usable by an isolated anonymous guest.
]);

const RULES_BY_SPECIFICITY = [...ROUTE_RULES].sort(
  (a, b) => b.prefix.length - a.prefix.length,
);

function matchesPrefix(pathname, prefix) {
  if (!prefix) return false;
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function requiredRolesForPath(pathname) {
  const path = String(pathname || '/');
  const rule = RULES_BY_SPECIFICITY.find((candidate) =>
    matchesPrefix(path, candidate.prefix),
  );
  return rule ? rule.roles : [];
}

export function canAccessRoute(role, pathname, { authEnabled = true } = {}) {
  if (!authEnabled) return true;
  const required = requiredRolesForPath(pathname);
  if (required.length === 0) return true;
  return roleHasAny(role, required);
}

export function routeAccess(role, pathname, options = {}) {
  const required = requiredRolesForPath(pathname);
  const allowed = canAccessRoute(role, pathname, options);
  return {
    allowed,
    requiredRoles: required,
    reason: allowed
      ? null
      : `This workflow requires ${required.join(' or ')} access. Your account role is ${role || 'unknown'}.`,
  };
}
