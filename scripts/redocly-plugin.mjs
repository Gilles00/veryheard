// Redocly plugin for the HTTP contract (M0.5a), loaded by redocly.yaml. Visitor API of @redocly/cli 2.83
// (lib/skills/redocly-lint-rules/SKILL.md › Custom plugin rules).
//
// One rule a configurable rule cannot express: "every operation with a non-empty `security` lists `401`" needs the
// operation's milestone and its own or inherited `security` together, and a `where` gate holds one Operation entry.

/** Milestones whose operations must pass now; later milestones fix their own operations, contract first. */
export const CURRENT_MILESTONES = new Set(['M0', 'M1']);

/** True when the operation is secured: its own `security`, or the document's when it declares none. */
export function isSecured(operation, documentSecurity) {
  const security = operation.security ?? documentSecurity ?? [];
  return security.length > 0;
}

/** Rule factory: `current` checks M0/M1 operations, otherwise every later (or unknown) milestone. */
export function authLists401(current) {
  return function AuthLists401() {
    let documentSecurity = [];
    return {
      Root: {
        enter(root) {
          documentSecurity = root.security ?? [];
        },
      },
      Operation: {
        enter(operation, ctx) {
          if (CURRENT_MILESTONES.has(operation['x-milestone']) !== current) return;
          if (!isSecured(operation, documentSecurity) || operation.responses?.['401']) return;
          ctx.report({
            message: 'An operation with `security` lists a `401` response.',
            location: ctx.location.child(['responses']),
          });
        },
      },
    };
  };
}

export default function veryheardPlugin() {
  return {
    id: 'veryheard',
    rules: {
      oas3: {
        'auth-401-current': authLists401(true),
        'auth-401-later': authLists401(false),
      },
    },
  };
}
