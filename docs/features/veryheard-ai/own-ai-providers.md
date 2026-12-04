# Your own AI providers (bring your own key)

Decision: D-179 (Phase 1, M11.12–M11.14). Screen: A59 *AI providers* (Settings,
`docs/experiences/company-workspace/configuration.md`). Gateway: `docs/architecture/ai-platform.md` §2a. Data:
`docs/contracts/data/ai-and-vectors.md` → Company AI providers. D-180 confirms the Phase 1 provider list, that
Veryheard picks the model, and that calls on a company's own keys carry no fee.

## 1. The idea

Veryheard AI runs on Veryheard's own providers and is paid for with the AI credits in the company's plan (D-118,
D-158). A company may also add **API keys from its own accounts with AI providers**. When the month's Veryheard
AI credits run out, its AI agents and team AI keep working on those keys, billed by the provider to the company,
instead of stopping and leaving every conversation to people. A company can also choose to use its own keys
first.

It is optional. Nothing changes for a company that adds no key, and nothing changes for its customers: they still
see "Veryheard AI for <company>" (D-153).

```
Every AI call for a company ─► gateway (same prompts, redaction, layer ceiling, checks)
        │
        ├─ mode "When Veryheard AI credits run out" (DEFAULT)
        │     credits left ─► Veryheard's routes ─► (all fail) ─► company's providers
        │     credits out  ─► company's providers in their order ─► (all fail) ─► people
        │
        └─ mode "Always first"
              company's providers in their order ─► (all fail) ─► Veryheard's routes while credits are left
                                                                    (if "Use Veryheard AI credits if your
                                                                    providers fail" is on) ─► people
```

## 2. Providers (Phase 1)

| Provider | What the company adds | Status |
|---|---|---|
| Anthropic (Claude) | An API key from its Claude Console account | Phase 1 |
| OpenAI | An API key (a project key is recommended) | Phase 1 |
| Google Gemini API | An API key from Google AI Studio | Phase 1 |
| Mistral | An API key | Shown as *Coming soon* until its gateway adapter passes Veryheard's evals |

- Only providers that already have a gateway adapter and eval-passed routes appear (D-121, D-135). Each provider
  has a fixed API host in the gateway; Phase 1 accepts **no custom URLs**, so a key can never point Veryheard at
  another server.
- One key per provider per company, up to 3 providers **DEFAULT**; the company sets their order.
- Cloud platforms (Azure OpenAI, Amazon Bedrock, Google Vertex AI) and OpenAI-compatible endpoints at a company's
  own URL are not in Phase 1: cloud platforms come with Enterprise in Phase 2 (D-180).

## 3. Which models

The company picks the **provider**, never the model. For each task Veryheard uses that provider's model that passed
its evals for that task (the same routes Veryheard runs itself, D-135), and A59 shows which model each task uses.
When Veryheard approves a new model, company keys move to it with the same rollout (shadow → 5 % → 100 %).
If the company's key cannot use that model (no access, region, account tier), the check says so ("Your key can't
use <model>") and that task stays on Veryheard's routes. Companies do not choose models (D-180).

## 4. When the company's keys are used

Setting *When to use your providers* (A59):

| Choice | Behaviour |
|---|---|
| **When Veryheard AI credits run out** (**DEFAULT**) | Veryheard's routes while credits are left (the company's providers stand behind them if every Veryheard route fails **DEFAULT**). Once credits are out, the company's providers in their order. At the start of the next billing month the gateway moves back to Veryheard's routes by itself |
| **Always first** | The company's providers first for every task they cover. Veryheard's routes are used only when every company provider fails **and** *Use Veryheard AI credits if your providers fail* is on (**DEFAULT** on) and credits are left |

- **Credits run out** when the month's AI credit use reaches the monthly cap in the company AI policy (A44; the
  plan's included credits unless the company set its own cap, D-157). When one AI agent reaches its own cap, only
  that agent moves to the company's providers **DEFAULT**.
- Without a usable own provider, running out works as today: AI agents stop and conversations go to people
  (`ai-platform.md` §5a).
- **Own keys never lift a limit.** Live customer-facing agents per plan (D-158), the features of the plan and the
  *restricted* state after non-payment (`docs/features/billing-and-plans/README.md` §2) apply whatever key pays
  for the model. Adding keys is open on every plan and during the trial **DEFAULT**; they run only the AI the plan
  already includes.

## 5. What runs on the company's keys

| Task (capability) | On a company key? |
|---|---|
| AI agents answering customers (`company_agent`) | Yes |
| Answer check (`answer_check`) | Yes, on a **different provider from the one that wrote the answer** (D-155): the company's second provider, or Veryheard's routes while credits are left. If neither is available, nothing is sent without a person: the answer becomes a draft |
| Message analysis (`message_analysis`) | Yes |
| Copilot and Case assistant (`staff_assist`), Knowledge curator (`knowledge_curate`), QA reviewer (`qa_review`), summaries (`summarise`) | Yes |
| *Ask AI* in the workspace (`setup_assist`) and turning imports into article drafts | Yes |
| Embeddings (`embedding`) | **No.** One model per index (D-133). Always Veryheard's, and they keep running when credits run out so published articles stay searchable **DEFAULT** |
| Moderation (`moderation`) and the check on an agent's job text | **No.** Always Veryheard's and never stopped by credits (safety) **DEFAULT** |
| Veryheard AI for customers (intake, case companion, photo, voice, web lookup, verification calls) | **No.** Veryheard's own service to customers, never billed to a company |

## 6. Failures and the two-provider rule

- Every company key has its **own circuit breaker** (per organisation and provider). A company's rejected key
  never opens the breaker on Veryheard's own key for other companies, and the reverse.
- Failover follows `ai-platform.md` §2 (errors, timeouts, refusals, invalid output): next company provider, then
  Veryheard's routes where §4 allows, then people. When everything fails the message waits for a person with no
  error shown to the customer, and the inbox says why ("AI unavailable · your OpenAI key was not accepted").
- **Key not accepted** (the provider answers 401 or 403): the key becomes *Not accepted*, is skipped, and owners,
  admins and the AI alert members (A44) get an in-app alert and an email, at most once a day per key **DEFAULT**.
- **Out of quota at the provider** (spend limit or no balance): *Out of quota at <provider>*, retried hourly
  **DEFAULT**. Plain rate limits (429) are retried and counted by the circuit breaker as usual.
- **One provider is allowed** (amends D-074 for company keys only). With one own provider and no credits left,
  the AI keeps working on it; when it fails, people take over; and because the answer check needs a different
  provider, AI agents cannot send on their own and draft for a person instead. A59 says so: "With one provider,
  your AI agents can't send answers on their own when credits run out, and stop if <provider> is down. Add a
  second provider to avoid this."

## 7. Adding, checking, replacing and removing a key

- **Who**: `ai.manage` with two-step sign-in (`aal2`): owners and admins by default. Every change is audited
  (provider, action, who, when; never the key).
- **Add** (dialog in A59): provider; API key (pasted into a hidden field); a name (optional, for example "Fernway
  production"); a link to the provider's page for keys; a required tick: "<Company> has its own agreement with
  <provider> for the data sent to it, and is responsible for that agreement." → *Add and check*.
- **Check**: Django sends the key to the provider's fixed host in a request that carries **no content** (the
  provider's list-models call) and confirms the models Veryheard uses are available to it. Outcomes: *Connected*;
  *Not accepted* (nothing is saved); *Can't use <model>* (saved; those tasks stay on Veryheard's routes);
  *Provider not reachable* (saved as *Not checked yet* and checked again within the hour). A key that can use none
  of the models Veryheard needs counts as not accepted (`AI_KEY_REJECTED`). Keys are re-checked daily **DEFAULT**
  and after any rejection.
- **Stored** in Supabase Vault (extends D-023 and D-130). The row keeps only the provider, the name, the last four
  characters ("••••3f9a"), the status and times. No screen, endpoint, export, log, error report, audit entry or AI
  prompt ever contains the key again. Only the gateway's key loader can read it, for the call it is making.
- **Replace key**: paste a new one; the same check runs; the old secret is deleted in the same step.
  **Turn off**: keep the key, stop using it. **Remove**: the secret is deleted at once and work moves on as §4
  says.
- Veryheard staff can never read a key: support-access grants (D-029) cover conversations and cases, not Vault
  secrets. Platform kill switches: `org_ai_keys_enabled` (every company key) and the existing per-provider switch
  (console S12/S13).
- The company keeps control at the provider: it can revoke the key, set spend limits and see its own usage there;
  A59 links to each provider's usage page.

## 8. Data and privacy

- Calls on a company key get exactly the same treatment as Veryheard's own: the same prompts and tool schemas, D-134
  masking, layer ceilings (no internal or restricted text in anything a customer receives, D-014, D-122), output
  checks and `ai_runs` without content.
- D-134's contract checks (Veryheard's DPA, no training, retention) apply to Veryheard's own provider accounts.
  For a company key the **company's own agreement with the provider** applies instead: the provider is the
  company's processor, chosen by the company, not a Veryheard sub-processor, and the company names it in its own
  privacy notice. Veryheard's terms and DPA for companies say Veryheard sends data to a company-chosen provider on
  the company's instruction (added to the legal list, Q-016). Where the provider processes data follows the
  company's account with that provider.

## 9. Billing and spend

- Calls on a company key use **no Veryheard AI credits** and are not reported to Stripe; `ai_runs.billed_to =
  org_key`. There is no fee for them, and plan prices do not change (D-180).
- *Monthly limit for your providers* (optional, A59; none **DEFAULT**): Veryheard estimates the cost of each call on
  a company key from its own price table for that model; when the estimate reaches the limit, company keys stop for
  the rest of the month and work goes to people. A59 says it is an estimate and that the provider's invoice is what
  the company pays.
- **Alerts** to owners, admins, finance and the AI alert members: credits at 80 % and 100 % (with *Add your own AI
  provider* when there is none); "Veryheard AI credits for <month> are used up. Your AI now uses your <provider>
  key."; the company's monthly limit reached; a key not accepted or out of quota.

## 10. Screens

- **A59 AI providers** (Settings → *AI providers*): `configuration.md`.
- **A44 AI policy**: under *Monthly AI credit cap*, *When credits run out*: "Your providers: OpenAI, Anthropic" or
  "People only" with *Add your own AI provider* (opens A59).
- **A46 AI agents**: while company keys are in use, the header shows "Using your OpenAI key · credits used up".
- **A14 Billing & usage**: the AI credits card adds "Then: your own providers" or "Then: your team only" with a link
  to A59.
- **A49 Why did the AI say this?**: each step shows the provider and whether it ran on "Veryheard AI credits" or
  "Your <provider> key".
- **Inbox**: "AI unavailable" carries the reason when a company key failed.
- **Console S13 AI governance**: per provider, how many companies have a key and their failure rates; never a key
  and never a company's content.

## 11. Metrics

Per company and month: AI calls and estimated cost on company keys and on Veryheard credits (separately); days
on company keys; key failures by kind; answers drafted instead of sent because no second provider was available.

## 12. Out of scope now

Cloud platforms and custom endpoints (Phase 2 with Enterprise, D-180); choosing models (D-180); company keys for embeddings, moderation,
web search, speech or voice; a key per AI agent; customer-side Veryheard AI on a company's key; buying AI credits
from inside A59 (credits stay in A14 and Stripe).
