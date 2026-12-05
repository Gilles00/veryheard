# Enums

Adding a value is a contract change (clients treat unknown values neutrally); removing or renaming is breaking.

## Enums

```
org_kind:            company, bpo
org_status:          onboarding, active, quarantined, suspended, closed
org_claim_status:    claimed, unclaimed, claim_pending            (M8–M9, D-069; claim_pending = frozen for review, D-100)
org_origin:          invited, customer_report, self_signup        (self_signup: D-170, M1.10; listed as self_serve before
                                                                   anything was built)
membership_status:   invited, active, suspended, removed
seat_type:           full, collaborator, bpo_pooled
channel_kind:        native, widget, whatsapp, email, api
conversation_status: open, snoozed, closed
message_kind:        text, attachment, case_update, case_milestone, info_request, system, ai_card
message_sender:      customer, staff, system, bot
delivery_state:      queued, sent, delivered, read, failed, unknown
note_visibility:     internal, restricted
case_state:          pending_company, new, triage, assigned, in_progress, waiting_customer, waiting_partner, resolved, closed, reopened
case_close_reason:   confirmed, auto_closed, duplicate, spam, withdrawn, merged, no_response, company_not_joined
task_status:         open, done, cancelled
sla_clock:           first_response, next_update, resolution
timer_status:        running, paused, met, breached, cancelled
escalation_trigger:  unattended, first_response_at_risk, first_response_breached, update_overdue,
                     resolution_at_risk, resolution_breached, resolution_disputed, security_flag
verification_status: draft, submitted, in_review, changes_requested, approved, rejected, revoked, expired
grant_status:        pending, active, suspended, revoked, expired
contact_point_kind:  phone, email, whatsapp, website                (M8–M9)
contact_verification: unverified, verified_by_call, wrong_number, unreachable
call_purpose:        verify, reminder, callback
call_outcome:        confirmed, wrong_business, no_answer, voicemail, busy, callback_requested, declined, opted_out, failed
contact_point_source: customer, public_web, company
org_claim_state:     started, code_sent, code_verified, claimed, frozen, reversed, withdrawn  (D-100)
intake_status:       collecting, ready, submitted, abandoned
platform_role:       platform_support, trust_reviewer, platform_finance, security_privacy, product_ops, root
```

## Added values

```
invitation_status:   pending, accepted, revoked                       (M1.5; expired = pending past expires_at)
step_up_method:      email_code, backup_code                          (D-164)
step_up_purpose:     step_up, recovery_setup                          (D-164: recovery_setup never counts as aal2)
recovery_kind:       email, sole_owner_email                          (D-173)
security_event_kind: sign_in, sign_in_failed, new_device, method_added, method_removed, backup_codes_generated,
                     backup_code_used, two_step_reset, password_changed, password_reset_requested,
                     recovery_requested, recovery_completed, recovery_cancelled, not_me_reported, sessions_revoked
two_step_scope:      required_roles, everyone, roles                  (org_security_policies.two_step_required_for)
message_kind:        + resolution_prompt
task_status:         + declined                                       (Q-031)
attachment_owner:    message, note, case_info, evidence, avatar, intake_photo
scan_status:         pending, not_scanned, clean, blocked
data_layer:          l0_public, l1_internal, l2_restricted, l3_derived, l4_system   (D-122)
subscription_status: trialing, active, past_due, restricted, cancelled           (D-118)
billing_interval:    month, year
usage_meter:         ai_credits, external_messages, storage_gb
ai_capability:       intake_chat, case_companion, photo_read, speech_to_text, web_lookup, voice_agent,
                     setup_assist, staff_assist, moderation, summarise, translate, embedding   (D-121)
                     + company_agent, message_analysis                                     (D-146, D-149)
                     + answer_check                                                        (D-155)
                     + knowledge_curate, qa_review                                         (D-160)
ai_agent_mode:       off, approve_first, answer_then_review                                (D-147)
ai_reply_status:     drafted, sent, sent_by_agent, discarded, superseded, expired          (D-147)
ai_handoff_reason:   not_in_knowledge, custom_request, customer_asked, always_person_topic, low_confidence,
                     upset_customer, safety, window_closed                                  (D-148)
                     + pass_limit, agent_paused                                            (D-156, D-157)
ai_agent_role:       front_desk, specialist, after_hours, copilot,                          (D-153)
                     case_assistant, knowledge_curator, qa_reviewer                         (D-160)
ai_agent_status:     draft, live, paused, auto_paused, archived                            (D-153, D-157)
ai_agent_decision:   send, draft, ask, transfer, handoff                                   (D-155)
ai_assignment_target: entrance, queue                                                     (D-156)
ai_assignment_hours: any, outside_business_hours, queue_offline                           (D-156)
ai_agent_tool:       search_knowledge, get_contact_history, get_case_status, get_business_hours,
                     find_branch,                                                          (D-155)
                     get_conversation, find_similar_cases, get_knowledge_gaps,
                     get_qa_checklist                                                      (D-160)
ai_suggestion_kind:  case_fields, duplicate, related_case, task_briefing, article_draft,
                     article_stale                                                         (D-160)
qa_score:            met, partly, not_met, not_applicable                                  (D-160)
ai_provider:         anthropic, openai, google, mistral                                    (D-179)
org_ai_key_status:   unchecked, connected, rejected, model_unavailable, out_of_quota       (D-179)
ai_own_providers_mode: when_credits_run_out, always_first                                 (D-179)
ai_billed_to:        veryheard, org_key                                                    (D-179)
ai_test_expectation: answers, asks, passes_to, hands_off                                  (D-157)
kb_collection_audience: public, internal                                                  (D-154)
kb_audience:         public, internal, bpo
kb_ai_answer_mode:   draft_only, may_answer                                                 (D-147)
ai_run_outcome:      ok, failover_ok, refused, invalid_output, timeout, error, budget_denied, killed
route_state:         closed, open, half_open
privacy_request_type: access, rectify, export, delete, object
data_region:         eu                                               (D-125; more with Q-034)
outreach_channel:    email, sms, call                                 (D-127)
```
