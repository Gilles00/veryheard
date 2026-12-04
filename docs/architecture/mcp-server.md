# Veryheard MCP server (proposal)

**Status:** Design only. Not required for the Phase 1 pilot. Figma, Supabase and Vercel MCP
connections in the developer runbook are separate; product AI uses the internal Django tool registry.
This proposal is for an external assistant acting on behalf of a Veryheard user.

## Boundary

Build a small adapter using the official [MCP Python SDK](https://github.com/modelcontextprotocol/python-sdk).
Prototype locally against synthetic users and cases. The remote endpoint uses Streamable HTTP and is
an OAuth protected resource. Select the protocol version and verify client compatibility before deployment.
Validate issuer, signature, expiry, audience and scopes; require a delegated identity accepted by Django.
Use separate downstream audience-bound credentials, never forward an MCP token to Django. Resolve tenancy,
membership and per-record authorization in Django on each call, not from model-supplied identifiers.
The adapter has no database, Supabase service key, business writes, admin tools or credentials in responses.

## Initial tools

See [tool contract](../contracts/mcp/tools.yaml). Calls go through the existing REST API only:

- `search_companies`: narrow read of published company summaries.
- `get_case_status`: current status for a case the delegated actor can see.
- `get_case_timeline`: customer-visible case updates only; no staff notes, attachment links, audit data or AI traces.

Project results through explicit output allowlists. Preserve Django's indistinguishable not-found and
not-visible behavior. Return typed, content-free errors and correlation IDs. Set call timeouts, bounded
pagination and per-user request limits. Audit actor, tool, tenant where applicable, outcome, and request ID;
never log tokens, full results or user queries. Add a server kill switch, off by default.

## Build order and release checks

1. Stabilize search (M2) and cases/timeline (M4/M5); wire a local transport to synthetic dev fixtures.
2. Add strict schema validation and compare each response against the corresponding Django API authorization
   outcome. Review that staging contains synthetic data only for the prototype.
3. With an approved identity design, add remote authentication, delegated downstream identity and negative
   authorization tests. Prove wrong scopes, cross-tenant access, revoked access, and internal field exposure
   all fail closed. Verify limits, error redaction, audit events and the kill switch.
4. Validate on two named MCP clients, review request cost, and get approval before enabling remote access.
   No mutation tools, background polling, arbitrary connectors or direct Supabase access in the first release.
