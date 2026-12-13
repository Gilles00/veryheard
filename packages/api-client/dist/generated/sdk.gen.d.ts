import type { Client, ClientMeta, Options as Options2, RequestResult, ServerSentEventsResult, TDataShape } from './client/index.ts';
import type { AcceptInvitationData, AcceptInvitationErrors, AcceptInvitationResponses, AddAiProviderData, AddAiProviderErrors, AddAiProviderResponses, AddInternalNoteData, AddInternalNoteErrors, AddInternalNoteResponses, AddKbSourceData, AddKbSourceErrors, AddKbSourceResponses, AddPlatformStaffData, AddPlatformStaffErrors, AddPlatformStaffResponses, AgentReplyData, AgentReplyErrors, AgentReplyResponses, AnswerInfoRequestData, AnswerInfoRequestErrors, AnswerInfoRequestResponses, ApplySetupProposalData, ApplySetupProposalErrors, ApplySetupProposalResponses, AskCaseCompanionData, AskCaseCompanionErrors, AskCaseCompanionResponses, BlockCompanyData, BlockCompanyErrors, BlockCompanyResponses, CancelAccountDeletionData, CancelAccountDeletionErrors, CancelAccountDeletionResponses, CancelRecoveryData, CancelRecoveryErrors, CancelRecoveryResponses, ChangeConversationAssignmentData, ChangeConversationAssignmentErrors, ChangeConversationAssignmentResponses, CheckAiProviderData, CheckAiProviderErrors, CheckAiProviderResponses, ConfirmUploadData, ConfirmUploadErrors, ConfirmUploadResponses, CreateAiAgentData, CreateAiAgentErrors, CreateAiAgentResponses, CreateAiSessionData, CreateAiSessionErrors, CreateAiSessionResponses, CreateBackupCodesData, CreateBackupCodesErrors, CreateBackupCodesResponses, CreateCaseData, CreateCaseErrors, CreateCaseResponses, CreateCheckoutSessionData, CreateCheckoutSessionErrors, CreateCheckoutSessionResponses, CreateKbArticleData, CreateKbArticleErrors, CreateKbArticleResponses, CreateOrganisationData, CreateOrganisationErrors, CreateOrganisationResponses, CreatePortalSessionData, CreatePortalSessionErrors, CreatePortalSessionResponses, CreateUploadData, CreateUploadErrors, CreateUploadResponses, DecideAiSuggestionData, DecideAiSuggestionErrors, DecideAiSuggestionResponses, DecideQaReviewData, DecideQaReviewErrors, DecideQaReviewResponses, DiscardAiDraftData, DiscardAiDraftErrors, DiscardAiDraftResponses, EditAiDraftData, EditAiDraftErrors, EditAiDraftResponses, EditMessageData, EditMessageErrors, EditMessageResponses, GetAiAgentData, GetAiAgentErrors, GetAiAgentResponses, GetAiDraftData, GetAiDraftErrors, GetAiDraftResponses, GetAiPolicyData, GetAiPolicyErrors, GetAiPolicyResponses, GetAiProvidersData, GetAiProvidersErrors, GetAiProvidersResponses, GetAiReplyTraceData, GetAiReplyTraceErrors, GetAiReplyTraceResponses, GetAppConfigData, GetAppConfigErrors, GetAppConfigResponses, GetAttachmentUrlData, GetAttachmentUrlErrors, GetAttachmentUrlResponses, GetBillingSummaryData, GetBillingSummaryErrors, GetBillingSummaryResponses, GetCaseTimelineData, GetCaseTimelineErrors, GetCaseTimelineResponses, GetCompanyData, GetCompanyErrors, GetCompanyResponses, GetConversationData, GetConversationErrors, GetConversationResponses, GetHealthData, GetHealthErrors, GetHealthResponses, GetMeData, GetMeErrors, GetMeResponses, GetMyCaseData, GetMyCaseErrors, GetMyCaseResponses, GetMySecurityData, GetMySecurityErrors, GetMySecurityResponses, GetNeedsYouData, GetNeedsYouErrors, GetNeedsYouResponses, GetNotificationPreferencesData, GetNotificationPreferencesResponses, GetPublicCompanyData, GetPublicCompanyErrors, GetPublicCompanyResponses, GetSecurityPolicyData, GetSecurityPolicyErrors, GetSecurityPolicyResponses, GetWidgetConfigData, GetWidgetConfigErrors, GetWidgetConfigResponses, InviteMemberData, InviteMemberErrors, InviteMemberResponses, ListAiAgentsData, ListAiAgentsErrors, ListAiAgentsResponses, ListAiAgentTestsData, ListAiAgentTestsErrors, ListAiAgentTestsResponses, ListAiRepliesData, ListAiRepliesErrors, ListAiRepliesResponses, ListAiSessionsData, ListAiSessionsResponses, ListAiSuggestionsData, ListAiSuggestionsErrors, ListAiSuggestionsResponses, ListConversationAiAnalysisData, ListConversationAiAnalysisErrors, ListConversationAiAnalysisResponses, ListInboxData, ListInboxErrors, ListInboxResponses, ListIndustriesData, ListIndustriesErrors, ListIndustriesResponses, ListInvitationsData, ListInvitationsErrors, ListInvitationsResponses, ListKbArticlesData, ListKbArticlesErrors, ListKbArticlesResponses, ListKbCollectionsData, ListKbCollectionsErrors, ListKbCollectionsResponses, ListMembersData, ListMembersErrors, ListMembersResponses, ListMessagesData, ListMessagesErrors, ListMessagesResponses, ListMyCasesData, ListMyCasesResponses, ListMyConversationsData, ListMyConversationsErrors, ListMyConversationsResponses, ListMySecurityEventsData, ListMySecurityEventsErrors, ListMySecurityEventsResponses, ListMySessionsData, ListMySessionsErrors, ListMySessionsResponses, ListMyTasksData, ListMyTasksResponses, ListNotesData, ListNotesResponses, ListNotificationsData, ListNotificationsResponses, ListOrgCasesData, ListOrgCasesResponses, ListPlatformOrganisationsData, ListPlatformOrganisationsErrors, ListPlatformOrganisationsResponses, ListQaChecklistsData, ListQaChecklistsErrors, ListQaChecklistsResponses, ListQaReviewsData, ListQaReviewsErrors, ListQaReviewsResponses, MarkNotificationsReadData, MarkNotificationsReadResponses, MarkReadData, MarkReadErrors, MarkReadResponses, OpenClaimLinkData, OpenClaimLinkErrors, OpenClaimLinkResponses, PostAiTurnData, PostAiTurnResponse, PostAiTurnResponses, PreviewInvitationData, PreviewInvitationErrors, PreviewInvitationResponses, PreviewSecurityPolicyData, PreviewSecurityPolicyErrors, PreviewSecurityPolicyResponses, ProposeSetupChangesData, ProposeSetupChangesErrors, ProposeSetupChangesResponses, PublishAiAgentData, PublishAiAgentErrors, PublishAiAgentResponses, PublishCaseUpdateData, PublishCaseUpdateErrors, PublishCaseUpdateResponses, PublishKbArticleData, PublishKbArticleErrors, PublishKbArticleResponses, RateCaseData, RateCaseErrors, RateCaseResponses, ReactivateMemberData, ReactivateMemberErrors, ReactivateMemberResponses, RegisterDeviceData, RegisterDeviceErrors, RegisterDeviceResponses, RemoveAiProviderData, RemoveAiProviderErrors, RemoveAiProviderResponses, RemoveMemberData, RemoveMemberErrors, RemoveMemberResponses, RemoveMyTwoStepMethodData, RemoveMyTwoStepMethodErrors, RemoveMyTwoStepMethodResponses, ReopenCaseData, ReopenCaseErrors, ReopenCaseResponses, ReplaceAiProviderKeyData, ReplaceAiProviderKeyErrors, ReplaceAiProviderKeyResponses, ReportIssueData, ReportIssueErrors, ReportIssueResponses, ReportNotMeData, ReportNotMeErrors, ReportNotMeFromEmailData, ReportNotMeFromEmailErrors, ReportNotMeFromEmailResponses, ReportNotMeResponses, ReportWrongBusinessData, ReportWrongBusinessErrors, ReportWrongBusinessResponses, RequestAccountDeletionData, RequestAccountDeletionResponses, RequestBreakGlassData, RequestBreakGlassErrors, RequestBreakGlassResponses, RequestDataExportData, RequestDataExportErrors, RequestDataExportResponses, ResendInvitationData, ResendInvitationErrors, ResendInvitationResponses, ResetMemberTwoStepData, ResetMemberTwoStepErrors, ResetMemberTwoStepResponses, RespondToResolutionData, RespondToResolutionErrors, RespondToResolutionResponses, ReviewAiReplyData, ReviewAiReplyErrors, ReviewAiReplyResponses, RevokeInvitationData, RevokeInvitationErrors, RevokeInvitationResponses, RunAiAgentTestsData, RunAiAgentTestsErrors, RunAiAgentTestsResponses, SaveAiAgentDraftData, SaveAiAgentDraftErrors, SaveAiAgentDraftResponses, SearchData, SearchErrors, SearchOrgData, SearchOrgResponses, SearchResponses, SendAiDraftData, SendAiDraftErrors, SendAiDraftResponses, SendCaseReminderData, SendCaseReminderErrors, SendCaseReminderResponses, SendClaimCodeData, SendClaimCodeErrors, SendClaimCodeResponses, SendEmailStepUpCodeData, SendEmailStepUpCodeErrors, SendEmailStepUpCodeResponses, SendMessageData, SendMessageErrors, SendMessageResponses, SetAiAgentAssignmentsData, SetAiAgentAssignmentsErrors, SetAiAgentAssignmentsResponses, SetAiAgentStatusData, SetAiAgentStatusErrors, SetAiAgentStatusResponses, SetAiPolicyData, SetAiPolicyErrors, SetAiPolicyResponses, SetAiProviderUsageData, SetAiProviderUsageErrors, SetAiProviderUsageResponses, SetConversationPrefsData, SetConversationPrefsErrors, SetConversationPrefsResponses, SetFlagData, SetFlagErrors, SetFlagResponses, SetMyPasswordData, SetMyPasswordErrors, SetMyPasswordResponses, SetNotificationPreferencesData, SetNotificationPreferencesErrors, SetNotificationPreferencesResponses, SetReactionData, SetReactionErrors, SetReactionResponses, SignOutMyOtherSessionsData, SignOutMyOtherSessionsErrors, SignOutMyOtherSessionsResponses, SignOutMySessionData, SignOutMySessionErrors, SignOutMySessionResponses, SignUpOrganisationData, SignUpOrganisationErrors, SignUpOrganisationResponses, StartClaimData, StartClaimErrors, StartClaimResponses, StartConversationData, StartConversationErrors, StartConversationResponses, StartRecoveryData, StartRecoveryErrors, StartRecoveryResponses, StartWidgetSessionData, StartWidgetSessionErrors, StartWidgetSessionResponses, SubmitClaimData, SubmitClaimErrors, SubmitClaimResponses, SubmitIntakeData, SubmitIntakeErrors, SubmitIntakeResponses, SubmitReportData, SubmitReportErrors, SubmitReportResponses, SuspendMemberData, SuspendMemberErrors, SuspendMemberResponses, TransitionCaseData, TransitionCaseErrors, TransitionCaseResponses, TryAiAgentData, TryAiAgentErrors, TryAiAgentResponses, UnblockCompanyData, UnblockCompanyResponses, UnregisterDeviceData, UnregisterDeviceErrors, UnregisterDeviceResponses, UnsendMessageData, UnsendMessageErrors, UnsendMessageResponses, UpdateAiProviderData, UpdateAiProviderErrors, UpdateAiProviderResponses, UpdateKbArticleData, UpdateKbArticleErrors, UpdateKbArticleResponses, UpdateMeData, UpdateMeErrors, UpdateMemberData, UpdateMemberErrors, UpdateMemberResponses, UpdateMeResponses, UpdateSecurityPolicyData, UpdateSecurityPolicyErrors, UpdateSecurityPolicyResponses, UpsertAiAgentTestData, UpsertAiAgentTestErrors, UpsertAiAgentTestResponses, UpsertKbCollectionData, UpsertKbCollectionErrors, UpsertKbCollectionResponses, UpsertQaChecklistData, UpsertQaChecklistErrors, UpsertQaChecklistResponses, VerifyBackupCodeData, VerifyBackupCodeErrors, VerifyBackupCodeResponses, VerifyClaimCodeData, VerifyClaimCodeErrors, VerifyClaimCodeResponses, VerifyEmailStepUpCodeData, VerifyEmailStepUpCodeErrors, VerifyEmailStepUpCodeResponses, VerifyRecoveryData, VerifyRecoveryErrors, VerifyRecoveryResponses, WithdrawCaseData, WithdrawCaseErrors, WithdrawCaseResponses } from './types.gen.ts';
export type Options<TData extends TDataShape = TDataShape, ThrowOnError extends boolean = boolean, TResponse = unknown> = Options2<TData, ThrowOnError, TResponse> & {
    /**
     * You can provide a client instance returned by `createClient()` instead of
     * individual options. This might be also useful if you want to implement a
     * custom client.
     */
    client?: Client;
    /**
     * You can pass arbitrary values through the `meta` object. This can be
     * used to access values that aren't defined as part of the SDK function.
     */
    meta?: keyof ClientMeta extends never ? Record<string, unknown> : ClientMeta;
};
/**
 * Liveness and dependency check for uptime monitors.
 */
export declare const getHealth: <ThrowOnError extends boolean = false>(options?: Options<GetHealthData, ThrowOnError>) => RequestResult<GetHealthResponses, GetHealthErrors, ThrowOnError>;
/**
 * Minimum app versions, maintenance message and public flags (works signed out).
 */
export declare const getAppConfig: <ThrowOnError extends boolean = false>(options?: Options<GetAppConfigData, ThrowOnError>) => RequestResult<GetAppConfigResponses, GetAppConfigErrors, ThrowOnError>;
/**
 * Public company page data and share previews for `veryheard.com/c/<handle>` (signed out).
 */
export declare const getPublicCompany: <ThrowOnError extends boolean = false>(options: Options<GetPublicCompanyData, ThrowOnError>) => RequestResult<GetPublicCompanyResponses, GetPublicCompanyErrors, ThrowOnError>;
/**
 * Industries for A24 (seeded lookup, moved from M2.1 to M1.10 because company sign-up asks for it, D-174).
 */
export declare const listIndustries: <ThrowOnError extends boolean = false>(options?: Options<ListIndustriesData, ThrowOnError>) => RequestResult<ListIndustriesResponses, ListIndustriesErrors, ThrowOnError>;
/**
 * "This wasn't me" from a security notice email, for someone who may not be signed in (D-173).
 *
 * M1.9. The token is the one in that notice email (`private.security_notice_tokens`, single use, 7 days).
 * Effects as `POST /v1/me/recovery/not-me` for the account the notice was about: cancel any open recovery, lock
 * recovery for 24 hours, sign out every session of that account (a session revocation at once, then Auth, D-185), `security_events`
 * (`not_me_reported`), `org_audit_log` for staff and a `security.notice` to the account. An owner or admin who got
 * a notice about a member can use their own link the same way. Unknown token → `404`; used or expired → `410`.
 *
 */
export declare const reportNotMeFromEmail: <ThrowOnError extends boolean = false>(options: Options<ReportNotMeFromEmailData, ThrowOnError>) => RequestResult<ReportNotMeFromEmailResponses, ReportNotMeFromEmailErrors, ThrowOnError>;
/**
 * What A58 shows before sign-in ("Grace Kim invited you to Fernway Market as Agent").
 *
 * M1.5. The token goes in the body, never in a URL the API logs. Unknown token → `404 NOT_FOUND`. Expired,
 * accepted and revoked invitations answer `200` with that `status` so A58 can show the right state. Returns no
 * full email, no member list and nothing about customers. Runs as `anon` through a `security definer` function
 * that looks the invitation up by `sha256(token)`.
 *
 */
export declare const previewInvitation: <ThrowOnError extends boolean = false>(options: Options<PreviewInvitationData, ThrowOnError>) => RequestResult<PreviewInvitationResponses, PreviewInvitationErrors, ThrowOnError>;
/**
 * Join the organisation with the invited email (A58).
 *
 * M1.5. Signed in, not anonymous (`401 AUTH_REQUIRED`). The command finds the invitation by `sha256(token)`
 * (`404` if unknown), refuses `revoked` (`409 INVALID_STATE`) and past `expires_at` (`410 LINK_EXPIRED`), needs a
 * verified email (`403 EMAIL_NOT_VERIFIED`) equal, case-insensitively, to the invited one (`403
 * EMAIL_MISMATCH`; a Hide My Email relay never matches, D-102), and an organisation that is `active` or
 * `onboarding` (`403 ORG_INACTIVE`). **Database effects, one transaction**: an `org_memberships` row (role,
 * title and scopes from the invitation, `status = active`, `seat_type = full`, `invited_by`, `joined_at`), or
 * the existing `removed` membership of the same person set back to `active` with the invited role; the
 * invitation `status = accepted`, `accepted_at`, `accepted_by`; `org_audit_log`; `membership.changed`
 * (`joined`). A new owner or admin raises the D-167 alert. Calling it again after success with the same token
 * returns `200` with the same membership (idempotent by token); an active membership created another way →
 * `409 CONFLICT`.
 *
 */
export declare const acceptInvitation: <ThrowOnError extends boolean = false>(options: Options<AcceptInvitationData, ThrowOnError>) => RequestResult<AcceptInvitationResponses, AcceptInvitationErrors, ThrowOnError>;
/**
 * Create a company account for the signed-in owner (A24 → A54 → A00; D-170, D-174).
 *
 * M1.10. The caller signed up or in at A23 (Google, Apple, or email with a password or code; never a passkey,
 * D-175) and is not anonymous. Order of checks: Turnstile → throttle (3 sign-ups a day per email hash, device id
 * and IP prefix, DEFAULT; the command adds 3 a day per user) → the command: active profile, verified email
 * (`auth.users.email_confirmed_at`, `403 EMAIL_NOT_VERIFIED`), name rules (`private.check_org_name`: reserved
 * words and lookalikes of verified companies), open market for the country (`app.market_settings.is_active`),
 * address country equals `country_code`, known industry, valid IANA time zone; then the M1 duplicate stop: an
 * `active` or `onboarding` organisation with the same normalised business phone, or the same website domain
 * when it is not a free-mail domain, refuses with `409 ALREADY_CLAIMED` (copy: "This business is already on
 * Veryheard. Ask its owner or an admin to invite you."; no organisation is named). M9.5 replaces this stop with
 * the full A25 matching and takeover.
 * **Database effects, one transaction**: `organisations` (kind `company`, `status = onboarding`, `claim_status
 * = claimed`, `origin = self_signup`, `display_name` and `legal_name` = business name, `country_code`,
 * `market_code`, `timezone`, `currency` = the market's first currency, `data_region = eu`, unique `slug` and
 * `case_prefix`, `created_by`); the role templates and their permissions (`private.seed_org_roles`); the
 * `org_security_policies` row with the DEFAULT values; the owner membership (role `owner`, `status = active`,
 * `seat_type = full`, `title` = `role_title`, `joined_at`); the first branch (name = business name, typed
 * address); `private.org_signup_answers` (phone, website, industry, address as entered); `org_audit_log`
 * (`org.signed_up`); events `org.created` and `membership.changed` (`joined`, role `owner`). The D-167 new-owner
 * alert fires. Starter case types, workflow and SLA come with M4 and M5; the 7-day trial with M12 (both from
 * `organisations.created_at`).
 *
 */
export declare const signUpOrganisation: <ThrowOnError extends boolean = false>(options: Options<SignUpOrganisationData, ThrowOnError>) => RequestResult<SignUpOrganisationResponses, SignUpOrganisationErrors, ThrowOnError>;
/**
 * Profile, memberships with permissions and scopes, platform roles, app config.
 *
 * Called after every sign-in and on app start. Creates nothing except: the caller's `profiles` row if the
 * sign-up trigger did not (M1.1), and, at `aal2`, it cancels the caller's waiting recovery request (D-173).
 * Memberships list `active` and `suspended` ones (a suspended membership gives no access; it explains A50's
 * "Your access to this workspace was removed"). `two_step` is added in M1.4. Not cached (`no-store`).
 *
 */
export declare const getMe: <ThrowOnError extends boolean = false>(options?: Options<GetMeData, ThrowOnError>) => RequestResult<GetMeResponses, GetMeErrors, ThrowOnError>;
/**
 * Profile setup and edits (C04, C71).
 *
 * C04 (first sign-up: `display_name` and `age_confirmed`, D-174) and C71. `age_confirmed` can only become true
 * and stores `profiles.age_confirmed_at` (no date of birth, Q-029). `fields` reasons: `display_name` →
 * `REQUIRED`, `TOO_LONG`; `age_confirmed` → `CANNOT_UNSET`; `language` → `UNSUPPORTED`; `avatar_attachment_id` →
 * `NOT_AVAILABLE` until uploads exist (M3). Anonymous users get
 * `AUTH_REQUIRED`; a deactivated profile gets `ACCOUNT_INACTIVE`.
 *
 */
export declare const updateMe: <ThrowOnError extends boolean = false>(options: Options<UpdateMeData, ThrowOnError>) => RequestResult<UpdateMeResponses, UpdateMeErrors, ThrowOnError>;
/**
 * Live cards for Home (D-091), most urgent first, at most 5.
 */
export declare const getNeedsYou: <ThrowOnError extends boolean = false>(options?: Options<GetNeedsYouData, ThrowOnError>) => RequestResult<GetNeedsYouResponses, GetNeedsYouErrors, ThrowOnError>;
/**
 * Register a push token or Web Push subscription.
 */
export declare const registerDevice: <ThrowOnError extends boolean = false>(options: Options<RegisterDeviceData, ThrowOnError>) => RequestResult<RegisterDeviceResponses, RegisterDeviceErrors, ThrowOnError>;
export declare const unregisterDevice: <ThrowOnError extends boolean = false>(options: Options<UnregisterDeviceData, ThrowOnError>) => RequestResult<UnregisterDeviceResponses, UnregisterDeviceErrors, ThrowOnError>;
export declare const getNotificationPreferences: <ThrowOnError extends boolean = false>(options?: Options<GetNotificationPreferencesData, ThrowOnError>) => RequestResult<GetNotificationPreferencesResponses, unknown, ThrowOnError>;
export declare const setNotificationPreferences: <ThrowOnError extends boolean = false>(options: Options<SetNotificationPreferencesData, ThrowOnError>) => RequestResult<SetNotificationPreferencesResponses, SetNotificationPreferencesErrors, ThrowOnError>;
/**
 * Download my data (C73); built by the exports job within 24 hours.
 */
export declare const requestDataExport: <ThrowOnError extends boolean = false>(options: Options<RequestDataExportData, ThrowOnError>) => RequestResult<RequestDataExportResponses, RequestDataExportErrors, ThrowOnError>;
export declare const cancelAccountDeletion: <ThrowOnError extends boolean = false>(options?: Options<CancelAccountDeletionData, ThrowOnError>) => RequestResult<CancelAccountDeletionResponses, CancelAccountDeletionErrors, ThrowOnError>;
/**
 * Delete my account after a 30-day grace period (C77).
 */
export declare const requestAccountDeletion: <ThrowOnError extends boolean = false>(options: Options<RequestAccountDeletionData, ThrowOnError>) => RequestResult<RequestAccountDeletionResponses, unknown, ThrowOnError>;
/**
 * Sign-in methods, passkeys, authenticator apps, backup codes left, two-step state and recovery state (A55, C74).
 *
 * M1.4 returns authenticator apps, backup codes, password and two-step state; M1.9 adds passkeys, email codes and
 * recovery. Reads `auth.mfa_factors` and `auth.identities` through the `security definer` function; returns no
 * secret, code, hash or factor secret.
 *
 */
export declare const getMySecurity: <ThrowOnError extends boolean = false>(options?: Options<GetMySecurityData, ThrowOnError>) => RequestResult<GetMySecurityResponses, GetMySecurityErrors, ThrowOnError>;
/**
 * Create 10 backup codes, replacing any earlier set (A54 step 2, A55, C74c).
 *
 * Needs `aal2` (`MFA_REQUIRED` otherwise), except a `recovery_setup` session that has just added its new method.
 * Django generates the codes, stores argon2id hashes through the command, returns the plain codes once, never
 * logs them and never stores this response (no idempotent replay). Writes `security_events`
 * (`backup_codes_generated`), `org_audit_log` for staff, and a `security.notice` event (email).
 *
 */
export declare const createBackupCodes: <ThrowOnError extends boolean = false>(options?: Options<CreateBackupCodesData, ThrowOnError>) => RequestResult<CreateBackupCodesResponses, CreateBackupCodesErrors, ThrowOnError>;
/**
 * Use a backup code for this session (A53, C09 *Use a backup code*).
 *
 * Django reads the caller's unused hashes (`app.my_backup_code_hashes()`), verifies argon2id, then
 * `app.consume_backup_code(p_code_id)` marks it used in the same transaction (a second use fails) and writes a
 * `private.session_step_ups` row for this session. Purpose: `recovery_setup` when two-step is required for the
 * person (D-164: a backup code never satisfies a required role, it only lets them add a new method), otherwise
 * `step_up`. Writes `security_events` (`backup_code_used`), `org_audit_log` for staff, and a `security.notice`
 * event. Wrong code → `422 CODE_INVALID`; 5 wrong codes in 15 minutes → `429` for 15 minutes.
 *
 */
export declare const verifyBackupCode: <ThrowOnError extends boolean = false>(options: Options<VerifyBackupCodeData, ThrowOnError>) => RequestResult<VerifyBackupCodeResponses, VerifyBackupCodeErrors, ThrowOnError>;
/**
 * Send a 6-digit two-step code to the sign-in email (A53, where the organisation allows email codes).
 *
 * M1.9. Allowed only when `GET /v1/me/security` says `email_codes.allowed` (staff who signed in with a password,
 * an organisation that allows email codes, and no role that requires two-step); otherwise `403 FORBIDDEN`.
 * Django generates the code, the command stores its HMAC (`private.mfa_email_challenges`, 10 minutes) and
 * replaces any open challenge; Django sends the email after the commit. Provider failure → `503
 * UPSTREAM_UNAVAILABLE` (the unused challenge expires). Sent through Brevo (D-183).
 *
 */
export declare const sendEmailStepUpCode: <ThrowOnError extends boolean = false>(options?: Options<SendEmailStepUpCodeData, ThrowOnError>) => RequestResult<SendEmailStepUpCodeResponses, SendEmailStepUpCodeErrors, ThrowOnError>;
/**
 * Check the email code and mark this session as having passed two-step.
 *
 * M1.9. The challenge must belong to this user and this session, be unexpired, unconsumed and have fewer than 5
 * attempts. Success writes a `private.session_step_ups` row (`email_code`, purpose `step_up`) and
 * `security_events`. Wrong code → `422 CODE_INVALID` (attempts + 1); expired or used → `410 LINK_EXPIRED`.
 *
 */
export declare const verifyEmailStepUpCode: <ThrowOnError extends boolean = false>(options: Options<VerifyEmailStepUpCodeData, ThrowOnError>) => RequestResult<VerifyEmailStepUpCodeResponses, VerifyEmailStepUpCodeErrors, ThrowOnError>;
/**
 * Remove one of my passkeys or authenticator apps (A55, C74).
 *
 * Needs `aal2`. The command checks the factor belongs to the caller and refuses removing the last passkey or
 * authenticator app while two-step is required for them (`409 LAST_REQUIRED_METHOD`), then records
 * `security_events` (`method_removed`), `org_audit_log` for staff and a `security.notice` event once Auth has removed
 * the factor (D-181, D-185: intent, Auth call, completion). A removal already pending → `409 CONFLICT`. An Auth
 * timeout or failure → `503 UPSTREAM_UNAVAILABLE` with the intent left for `jobs.security` to finish or fail; re-read
 * `GET /v1/me/security`.
 *
 */
export declare const removeMyTwoStepMethod: <ThrowOnError extends boolean = false>(options: Options<RemoveMyTwoStepMethodData, ThrowOnError>) => RequestResult<RemoveMyTwoStepMethodResponses, RemoveMyTwoStepMethodErrors, ThrowOnError>;
/**
 * Set a new password after *Forgot password?* (A52, S00b) or change it (A55). Staff only.
 *
 * D-165. Allowed when (1) the session came from a reset link (`amr` contains `recovery`, less than 15 minutes old)
 * and, if the person has a passkey or authenticator app, `private.aal2()` is true (the two-step check comes
 * before the new password); or (2) the session passes `aal2`; or (3) the person has no two-step method and
 * signed in with their password less than 10 minutes ago (A55 asks them to enter it again). Otherwise `403
 * MFA_REQUIRED` (two-step needed) or `403 FORBIDDEN` (sign in again). Customers (no membership, no platform role)
 * get `403 FORBIDDEN` (D-094: customers have no password). Django checks length and the leaked-password list
 * (`fields.password`: `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `PASSWORD_LEAKED`), the command records
 * `security_events` (`password_changed`), `org_audit_log` per organisation and a `security.notice` event once Auth has
 * set the password (D-181, D-185). The intent commits a session revocation keeping only this session, so every
 * other session is refused from then on. A change already pending → `409 CONFLICT`; an Auth timeout → `503
 * UPSTREAM_UNAVAILABLE` and `jobs.security` decides from the stored-hash fingerprint whether the change happened.
 *
 */
export declare const setMyPassword: <ThrowOnError extends boolean = false>(options: Options<SetMyPasswordData, ThrowOnError>) => RequestResult<SetMyPasswordResponses, SetMyPasswordErrors, ThrowOnError>;
/**
 * Signed-in devices (A55 *Devices*, C74).
 */
export declare const listMySessions: <ThrowOnError extends boolean = false>(options?: Options<ListMySessionsData, ThrowOnError>) => RequestResult<ListMySessionsResponses, ListMySessionsErrors, ThrowOnError>;
/**
 * Sign out one other device.
 *
 * M1.9. The session must belong to the caller and not be the current one (use the client's sign-out for that,
 * `409 INVALID_STATE`). A `private.session_revocations` row ends the session for the API at once; Auth's own copy is
 * removed by deleting the `auth.sessions` row from SQL or by the Auth admin API, per the M1.4a check (D-181, D-185). Writes `security_events`
 * (`sessions_revoked`).
 *
 */
export declare const signOutMySession: <ThrowOnError extends boolean = false>(options: Options<SignOutMySessionData, ThrowOnError>) => RequestResult<SignOutMySessionResponses, SignOutMySessionErrors, ThrowOnError>;
/**
 * Sign out every other device (A55, C74 *Sign out other devices*).
 */
export declare const signOutMyOtherSessions: <ThrowOnError extends boolean = false>(options?: Options<SignOutMyOtherSessionsData, ThrowOnError>) => RequestResult<SignOutMyOtherSessionsResponses, SignOutMyOtherSessionsErrors, ThrowOnError>;
/**
 * Login activity, newest first (A55, C74; the last 30 by default, kept 1 year).
 */
export declare const listMySecurityEvents: <ThrowOnError extends boolean = false>(options?: Options<ListMySecurityEventsData, ThrowOnError>) => RequestResult<ListMySecurityEventsResponses, ListMySecurityEventsErrors, ThrowOnError>;
/**
 * Lost every two-step method: send a 6-digit code to the verified sign-in email (A56, C06; D-173).
 *
 * M1.9. Signed in at `aal1` with at least one two-step method. Refused while recovery is locked after *This
 * wasn't me* (`409 RECOVERY_LOCKED`; `GET /v1/me/security` gives `recovery.locked_until`). Kind
 * `sole_owner_email` when the person is the only active owner of an organisation with no active admin, else
 * `email`. Writes `private.account_recovery_requests`, `security_events` (`recovery_requested`) and a
 * `security.notice` event (the account's email and, for staff, every owner and admin of their organisations,
 * each with its own *This wasn't me* link). Django sends the code after commit through
 * Brevo (D-183).
 *
 */
export declare const startRecovery: <ThrowOnError extends boolean = false>(options: Options<StartRecoveryData, ThrowOnError>) => RequestResult<StartRecoveryResponses, StartRecoveryErrors, ThrowOnError>;
/**
 * Check the recovery code; recover at once, or start a sole owner's 24-hour wait.
 *
 * M1.9. Same session that started the request; 5 tries; 10 minutes. Kind `email`: completes at once: every
 * passkey and authenticator factor and every backup code of the person is removed (factors by the Auth admin API
 * under D-185; other sessions revoked in the database at once), this session gets a `recovery_setup` step-up, and
 * `security_events` (`recovery_completed`) and a `security.notice` are written; the person must add a new method
 * before anything else (`must_set_up_method` in `GET /v1/me`). Kind `sole_owner_email`: status `waiting`,
 * `eligible_at` = now + 24 hours; `private.complete_eligible_recoveries(p_now)` completes it then.
 *
 */
export declare const verifyRecovery: <ThrowOnError extends boolean = false>(options: Options<VerifyRecoveryData, ThrowOnError>) => RequestResult<VerifyRecoveryResponses, VerifyRecoveryErrors, ThrowOnError>;
/**
 * "This wasn't me" from Login activity while signed in (A55, C74).
 *
 * M1.9. Cancels any open recovery request, locks recovery for 24 hours, signs out every other session (a
 * session revocation at once, then Auth, D-185) and writes `security_events` (`not_me_reported`), `org_audit_log` for staff and a `security.notice`.
 * The email link version for people who are not signed in is `POST /v1/public/security/not-me`.
 *
 */
export declare const reportNotMe: <ThrowOnError extends boolean = false>(options?: Options<ReportNotMeData, ThrowOnError>) => RequestResult<ReportNotMeResponses, ReportNotMeErrors, ThrowOnError>;
/**
 * Cancel my waiting recovery request (A56, any signed-in session).
 */
export declare const cancelRecovery: <ThrowOnError extends boolean = false>(options: Options<CancelRecoveryData, ThrowOnError>) => RequestResult<CancelRecoveryResponses, CancelRecoveryErrors, ThrowOnError>;
/**
 * One search for companies, my chats and my cases (the Dock, D-090, D-097).
 */
export declare const search: <ThrowOnError extends boolean = false>(options: Options<SearchData, ThrowOnError>) => RequestResult<SearchResponses, SearchErrors, ThrowOnError>;
/**
 * Company profile (C23) for a signed-in or anonymous customer.
 */
export declare const getCompany: <ThrowOnError extends boolean = false>(options: Options<GetCompanyData, ThrowOnError>) => RequestResult<GetCompanyResponses, GetCompanyErrors, ThrowOnError>;
export declare const unblockCompany: <ThrowOnError extends boolean = false>(options: Options<UnblockCompanyData, ThrowOnError>) => RequestResult<UnblockCompanyResponses, unknown, ThrowOnError>;
export declare const blockCompany: <ThrowOnError extends boolean = false>(options: Options<BlockCompanyData, ThrowOnError>) => RequestResult<BlockCompanyResponses, BlockCompanyErrors, ThrowOnError>;
/**
 * Report a company or a message (C25, C61).
 */
export declare const submitReport: <ThrowOnError extends boolean = false>(options: Options<SubmitReportData, ThrowOnError>) => RequestResult<SubmitReportResponses, SubmitReportErrors, ThrowOnError>;
/**
 * Customer chats list (C16 Chats).
 */
export declare const listMyConversations: <ThrowOnError extends boolean = false>(options?: Options<ListMyConversationsData, ThrowOnError>) => RequestResult<ListMyConversationsResponses, ListMyConversationsErrors, ThrowOnError>;
/**
 * First contact with a company; records the D-008 sharing choice; returns the existing one if any.
 */
export declare const startConversation: <ThrowOnError extends boolean = false>(options: Options<StartConversationData, ThrowOnError>) => RequestResult<StartConversationResponses, StartConversationErrors, ThrowOnError>;
export declare const getConversation: <ThrowOnError extends boolean = false>(options: Options<GetConversationData, ThrowOnError>) => RequestResult<GetConversationResponses, GetConversationErrors, ThrowOnError>;
/**
 * Mute or archive.
 */
export declare const setConversationPrefs: <ThrowOnError extends boolean = false>(options: Options<SetConversationPrefsData, ThrowOnError>) => RequestResult<SetConversationPrefsResponses, SetConversationPrefsErrors, ThrowOnError>;
/**
 * Public messages by server sequence (L0 only for customers; staff use the workspace stream for notes).
 */
export declare const listMessages: <ThrowOnError extends boolean = false>(options: Options<ListMessagesData, ThrowOnError>) => RequestResult<ListMessagesResponses, ListMessagesErrors, ThrowOnError>;
/**
 * Send text and/or attachments; the same client_id returns the original message (D-020).
 */
export declare const sendMessage: <ThrowOnError extends boolean = false>(options: Options<SendMessageData, ThrowOnError>) => RequestResult<SendMessageResponses, SendMessageErrors, ThrowOnError>;
export declare const markRead: <ThrowOnError extends boolean = false>(options: Options<MarkReadData, ThrowOnError>) => RequestResult<MarkReadResponses, MarkReadErrors, ThrowOnError>;
/**
 * Unsend within the window; leaves a "Message removed" stub (D-136).
 */
export declare const unsendMessage: <ThrowOnError extends boolean = false>(options: Options<UnsendMessageData, ThrowOnError>) => RequestResult<UnsendMessageResponses, UnsendMessageErrors, ThrowOnError>;
/**
 * Edit within the window (15 minutes DEFAULT).
 */
export declare const editMessage: <ThrowOnError extends boolean = false>(options: Options<EditMessageData, ThrowOnError>) => RequestResult<EditMessageResponses, EditMessageErrors, ThrowOnError>;
export declare const setReaction: <ThrowOnError extends boolean = false>(options: Options<SetReactionData, ThrowOnError>) => RequestResult<SetReactionResponses, SetReactionErrors, ThrowOnError>;
/**
 * Reserve an attachment and get a 5-minute signed upload URL.
 */
export declare const createUpload: <ThrowOnError extends boolean = false>(options: Options<CreateUploadData, ThrowOnError>) => RequestResult<CreateUploadResponses, CreateUploadErrors, ThrowOnError>;
/**
 * Confirm the bytes are uploaded; queues the scan; the attachment is usable once `scan_status` allows it.
 */
export declare const confirmUpload: <ThrowOnError extends boolean = false>(options: Options<ConfirmUploadData, ThrowOnError>) => RequestResult<ConfirmUploadResponses, ConfirmUploadErrors, ThrowOnError>;
/**
 * 5-minute signed download URL after an RLS-checked read.
 */
export declare const getAttachmentUrl: <ThrowOnError extends boolean = false>(options: Options<GetAttachmentUrlData, ThrowOnError>) => RequestResult<GetAttachmentUrlResponses, GetAttachmentUrlErrors, ThrowOnError>;
/**
 * Customer cases list (C16 Cases; Open, Action needed, Resolved, Closed).
 */
export declare const listMyCases: <ThrowOnError extends boolean = false>(options?: Options<ListMyCasesData, ThrowOnError>) => RequestResult<ListMyCasesResponses, unknown, ThrowOnError>;
/**
 * Customer creates a case from a company chat (report_issue).
 */
export declare const reportIssue: <ThrowOnError extends boolean = false>(options: Options<ReportIssueData, ThrowOnError>) => RequestResult<ReportIssueResponses, ReportIssueErrors, ThrowOnError>;
export declare const getMyCase: <ThrowOnError extends boolean = false>(options: Options<GetMyCaseData, ThrowOnError>) => RequestResult<GetMyCaseResponses, GetMyCaseErrors, ThrowOnError>;
/**
 * Public timeline (case_public_timeline view; L0 only).
 */
export declare const getCaseTimeline: <ThrowOnError extends boolean = false>(options: Options<GetCaseTimelineData, ThrowOnError>) => RequestResult<GetCaseTimelineResponses, GetCaseTimelineErrors, ThrowOnError>;
export declare const answerInfoRequest: <ThrowOnError extends boolean = false>(options: Options<AnswerInfoRequestData, ThrowOnError>) => RequestResult<AnswerInfoRequestResponses, AnswerInfoRequestErrors, ThrowOnError>;
export declare const respondToResolution: <ThrowOnError extends boolean = false>(options: Options<RespondToResolutionData, ThrowOnError>) => RequestResult<RespondToResolutionResponses, RespondToResolutionErrors, ThrowOnError>;
export declare const reopenCase: <ThrowOnError extends boolean = false>(options: Options<ReopenCaseData, ThrowOnError>) => RequestResult<ReopenCaseResponses, ReopenCaseErrors, ThrowOnError>;
export declare const withdrawCase: <ThrowOnError extends boolean = false>(options: Options<WithdrawCaseData, ThrowOnError>) => RequestResult<WithdrawCaseResponses, WithdrawCaseErrors, ThrowOnError>;
export declare const rateCase: <ThrowOnError extends boolean = false>(options: Options<RateCaseData, ThrowOnError>) => RequestResult<RateCaseResponses, RateCaseErrors, ThrowOnError>;
/**
 * Nudge the company when a customer-visible target passed (D-088).
 */
export declare const sendCaseReminder: <ThrowOnError extends boolean = false>(options: Options<SendCaseReminderData, ThrowOnError>) => RequestResult<SendCaseReminderResponses, SendCaseReminderErrors, ThrowOnError>;
/**
 * Ask about this case (C47); answers only from the public timeline (D-085).
 */
export declare const askCaseCompanion: <ThrowOnError extends boolean = false>(options: Options<AskCaseCompanionData, ThrowOnError>) => RequestResult<AskCaseCompanionResponses, AskCaseCompanionErrors, ThrowOnError>;
export declare const listNotifications: <ThrowOnError extends boolean = false>(options?: Options<ListNotificationsData, ThrowOnError>) => RequestResult<ListNotificationsResponses, unknown, ThrowOnError>;
export declare const markNotificationsRead: <ThrowOnError extends boolean = false>(options: Options<MarkNotificationsReadData, ThrowOnError>) => RequestResult<MarkNotificationsReadResponses, unknown, ThrowOnError>;
/**
 * Past AI chats (history button on Home).
 */
export declare const listAiSessions: <ThrowOnError extends boolean = false>(options?: Options<ListAiSessionsData, ThrowOnError>) => RequestResult<ListAiSessionsResponses, unknown, ThrowOnError>;
/**
 * Start a Veryheard AI session; anonymous users need a Turnstile token (D-087).
 */
export declare const createAiSession: <ThrowOnError extends boolean = false>(options: Options<CreateAiSessionData, ThrowOnError>) => RequestResult<CreateAiSessionResponses, CreateAiSessionErrors, ThrowOnError>;
/**
 * Send a customer turn and stream the reply as Server-Sent Events.
 *
 * Events: `status` {text}, `delta` {text}, `card` {message}, `done` {message_ids, draft},
 * `error` {code, kind: interrupted|unavailable}. If streaming is not available, the same events are sent on the
 * private Realtime topic `ai_session:<id>` and this call returns `done` as JSON.
 *
 */
export declare const postAiTurn: <ThrowOnError extends boolean = false>(options: Options<PostAiTurnData, ThrowOnError, PostAiTurnResponse>) => Promise<ServerSentEventsResult<PostAiTurnResponses>>;
export declare const getAiDraft: <ThrowOnError extends boolean = false>(options: Options<GetAiDraftData, ThrowOnError>) => RequestResult<GetAiDraftResponses, GetAiDraftErrors, ThrowOnError>;
/**
 * The customer's edits on the case draft (Edit).
 */
export declare const editAiDraft: <ThrowOnError extends boolean = false>(options: Options<EditAiDraftData, ThrowOnError>) => RequestResult<EditAiDraftResponses, EditAiDraftErrors, ThrowOnError>;
/**
 * Send case — handover to a company on Veryheard or a pending_company case (D-069, D-072).
 */
export declare const submitIntake: <ThrowOnError extends boolean = false>(options: Options<SubmitIntakeData, ThrowOnError>) => RequestResult<SubmitIntakeResponses, SubmitIntakeErrors, ThrowOnError>;
/**
 * A20 landing data; safe summary only, no customer data.
 */
export declare const openClaimLink: <ThrowOnError extends boolean = false>(options: Options<OpenClaimLinkData, ThrowOnError>) => RequestResult<OpenClaimLinkResponses, OpenClaimLinkErrors, ThrowOnError>;
/**
 * "This isn't my business": marks the contact wrong and stops notices to it.
 */
export declare const reportWrongBusiness: <ThrowOnError extends boolean = false>(options: Options<ReportWrongBusinessData, ThrowOnError>) => RequestResult<ReportWrongBusinessResponses, ReportWrongBusinessErrors, ThrowOnError>;
export declare const startClaim: <ThrowOnError extends boolean = false>(options: Options<StartClaimData, ThrowOnError>) => RequestResult<StartClaimResponses, StartClaimErrors, ThrowOnError>;
/**
 * Send a 6-digit code by text (where the market allows, D-127) or to a work email at the listing's domain.
 */
export declare const sendClaimCode: <ThrowOnError extends boolean = false>(options: Options<SendClaimCodeData, ThrowOnError>) => RequestResult<SendClaimCodeResponses, SendClaimCodeErrors, ThrowOnError>;
export declare const verifyClaimCode: <ThrowOnError extends boolean = false>(options: Options<VerifyClaimCodeData, ThrowOnError>) => RequestResult<VerifyClaimCodeResponses, VerifyClaimCodeErrors, ThrowOnError>;
/**
 * Completes the claim immediately (D-100); starts the 7-day trial.
 */
export declare const submitClaim: <ThrowOnError extends boolean = false>(options: Options<SubmitClaimData, ThrowOnError>) => RequestResult<SubmitClaimResponses, SubmitClaimErrors, ThrowOnError>;
/**
 * Inbox folders (Mine, Unassigned, Mentions, All open, a queue, Closed).
 */
export declare const listInbox: <ThrowOnError extends boolean = false>(options: Options<ListInboxData, ThrowOnError>) => RequestResult<ListInboxResponses, ListInboxErrors, ThrowOnError>;
/**
 * Public reply through the conversation's channel (window and template rules per channel).
 */
export declare const agentReply: <ThrowOnError extends boolean = false>(options: Options<AgentReplyData, ThrowOnError>) => RequestResult<AgentReplyResponses, AgentReplyErrors, ThrowOnError>;
/**
 * Internal and restricted notes the member may see (L1/L2). Never available to customers.
 */
export declare const listNotes: <ThrowOnError extends boolean = false>(options: Options<ListNotesData, ThrowOnError>) => RequestResult<ListNotesResponses, unknown, ThrowOnError>;
export declare const addInternalNote: <ThrowOnError extends boolean = false>(options: Options<AddInternalNoteData, ThrowOnError>) => RequestResult<AddInternalNoteResponses, AddInternalNoteErrors, ThrowOnError>;
/**
 * Claim, transfer, close or snooze a conversation.
 */
export declare const changeConversationAssignment: <ThrowOnError extends boolean = false>(options: Options<ChangeConversationAssignmentData, ThrowOnError>) => RequestResult<ChangeConversationAssignmentResponses, ChangeConversationAssignmentErrors, ThrowOnError>;
export declare const listOrgCases: <ThrowOnError extends boolean = false>(options: Options<ListOrgCasesData, ThrowOnError>) => RequestResult<ListOrgCasesResponses, unknown, ThrowOnError>;
export declare const createCase: <ThrowOnError extends boolean = false>(options: Options<CreateCaseData, ThrowOnError>) => RequestResult<CreateCaseResponses, CreateCaseErrors, ThrowOnError>;
/**
 * Assign, change state, move stage, request info, set ETA, resolve, close, reopen (one command each).
 */
export declare const transitionCase: <ThrowOnError extends boolean = false>(options: Options<TransitionCaseData, ThrowOnError>) => RequestResult<TransitionCaseResponses, TransitionCaseErrors, ThrowOnError>;
export declare const publishCaseUpdate: <ThrowOnError extends boolean = false>(options: Options<PublishCaseUpdateData, ThrowOnError>) => RequestResult<PublishCaseUpdateResponses, PublishCaseUpdateErrors, ThrowOnError>;
/**
 * A16 My tasks, grouped by the client (Overdue, Today, Later).
 */
export declare const listMyTasks: <ThrowOnError extends boolean = false>(options: Options<ListMyTasksData, ThrowOnError>) => RequestResult<ListMyTasksResponses, unknown, ThrowOnError>;
/**
 * Keyword + semantic search over conversations, cases, contacts and notes in scope (D-133, D-122).
 */
export declare const searchOrg: <ThrowOnError extends boolean = false>(options: Options<SearchOrgData, ThrowOnError>) => RequestResult<SearchOrgResponses, unknown, ThrowOnError>;
/**
 * A09 Team & access, members tab.
 *
 * Reads `org_memberships` with profiles and two-step status for the organisation in the path (RLS: members with
 * `team.manage`). Removed members are left out unless `status=removed` is asked for. Another organisation's id,
 * or no `team.manage`, gives `404` / `403` without revealing members.
 *
 */
export declare const listMembers: <ThrowOnError extends boolean = false>(options: Options<ListMembersData, ThrowOnError>) => RequestResult<ListMembersResponses, ListMembersErrors, ThrowOnError>;
/**
 * Remove a member (A09). Their records stay; access ends at their next request.
 *
 * Sets `status = removed` (no row is deleted; cases and messages keep their author). Refused on yourself (`403
 * FORBIDDEN`; leaving a workspace is not in M1), on an owner unless the caller is an owner, and on the last active
 * owner (`409 LAST_OWNER`). Ends the member's step-ups for this organisation's work; their next request to any
 * workspace endpoint of this organisation answers `404`. Writes `org_audit_log` and `membership.changed`.
 *
 */
export declare const removeMember: <ThrowOnError extends boolean = false>(options: Options<RemoveMemberData, ThrowOnError>) => RequestResult<RemoveMemberResponses, RemoveMemberErrors, ThrowOnError>;
/**
 * Change a member's role, title or scopes (A09).
 *
 * The command loads the membership, takes `org_id` from it, checks `team.manage` and `aal2`. Giving or removing
 * the owner role needs the caller to be an owner (`403 FORBIDDEN` otherwise). Demoting the last active owner →
 * `409 LAST_OWNER`. Changing your own role → `403 FORBIDDEN`. Scopes must point at rows of the same
 * organisation (`fields.scopes`: `UNKNOWN_SCOPE`); `fields.role_key`: `UNKNOWN_ROLE`, `ROLE_INACTIVE`. Writes
 * `org_audit_log` (before and after), `membership.changed`; a new owner or admin raises the D-167 alert.
 * The member's next request uses the new permissions.
 *
 */
export declare const updateMember: <ThrowOnError extends boolean = false>(options: Options<UpdateMemberData, ThrowOnError>) => RequestResult<UpdateMemberResponses, UpdateMemberErrors, ThrowOnError>;
/**
 * Suspend a member (A09); access stops at their next request.
 *
 * Same refusals as removal (yourself, an owner by a non-owner, the last active owner). Already suspended → `409
 * INVALID_STATE`. Writes `org_audit_log` and `membership.changed`.
 *
 */
export declare const suspendMember: <ThrowOnError extends boolean = false>(options: Options<SuspendMemberData, ThrowOnError>) => RequestResult<SuspendMemberResponses, SuspendMemberErrors, ThrowOnError>;
/**
 * Lift a suspension (A09).
 *
 * Only a `suspended` membership (`409 INVALID_STATE` otherwise); an owner's only by an owner. Writes `org_audit_log` and `membership.changed`.
 */
export declare const reactivateMember: <ThrowOnError extends boolean = false>(options: Options<ReactivateMemberData, ThrowOnError>) => RequestResult<ReactivateMemberResponses, ReactivateMemberErrors, ThrowOnError>;
/**
 * Reset a member's two-step sign-in (A09 member detail; D-165).
 *
 * M1.9. Refused on yourself and, unless the caller is an owner, on an owner (`403 FORBIDDEN`). Removes the
 * member's passkeys and authenticator factors (Auth admin API, journalled under D-185), their backup codes
 * and step-ups; a reset already pending for the member → `409 CONFLICT`; writes `security_events` (`two_step_reset`), `org_audit_log` with the reason, and a
 * `security.notice` (the member is emailed and must set up two-step at the next sign-in).
 *
 */
export declare const resetMemberTwoStep: <ThrowOnError extends boolean = false>(options: Options<ResetMemberTwoStepData, ThrowOnError>) => RequestResult<ResetMemberTwoStepResponses, ResetMemberTwoStepErrors, ThrowOnError>;
/**
 * A09 invitations (pending first, then expired, accepted and revoked from the last 90 days).
 */
export declare const listInvitations: <ThrowOnError extends boolean = false>(options: Options<ListInvitationsData, ThrowOnError>) => RequestResult<ListInvitationsResponses, ListInvitationsErrors, ThrowOnError>;
/**
 * Invite someone by email (A09; A58 opens from the email).
 *
 * The command checks `team.manage` and `aal2`, refuses an owner invitation from a non-owner (`403 FORBIDDEN`), an
 * email that already has an active or suspended membership here (`409 CONFLICT`) and a second pending
 * invitation for the same email (`409 CONFLICT`; use *Resend*). It stores the invitation with the SHA-256 of a
 * 32-byte random token and `expires_at` = now + 7 days (DEFAULT), writes `org_audit_log` and
 * `membership.invited` (no email in the payload), and returns the raw token to Django only. Django sends the
 * email with the link `https://work.veryheard.com/invite#<token>` after commit (a URL fragment, so no server
 * or log ever receives it) and never logs or returns the token; a provider failure still answers `201` with `delivery: failed`. Organisation not `active` or
 * `onboarding` → `403 ORG_INACTIVE`. `fields`: `email` → `INVALID`; `role_key` → `UNKNOWN_ROLE`, `ROLE_INACTIVE`;
 * `scopes` → `UNKNOWN_SCOPE`. Sent through Brevo (D-183).
 *
 */
export declare const inviteMember: <ThrowOnError extends boolean = false>(options: Options<InviteMemberData, ThrowOnError>) => RequestResult<InviteMemberResponses, InviteMemberErrors, ThrowOnError>;
/**
 * Withdraw a pending invitation (A09); its link stops working at once.
 *
 * Only `pending` (expired counts as pending) → `status = revoked`; otherwise `409 INVALID_STATE`. Writes `org_audit_log` and `membership.changed` (`invitation_revoked`).
 */
export declare const revokeInvitation: <ThrowOnError extends boolean = false>(options: Options<RevokeInvitationData, ThrowOnError>) => RequestResult<RevokeInvitationResponses, RevokeInvitationErrors, ThrowOnError>;
/**
 * Send a pending or expired invitation again with a new link and a new 7-day expiry.
 *
 * Replaces `token_hash` (the old link stops working), sets `expires_at` = now + 7 days, `last_sent_at`, `send_count
 * + 1` (at most 5 sends per invitation DEFAULT, then `429`). Accepted or revoked → `409 INVALID_STATE`. Email and
 * `delivery` as for the create.
 *
 */
export declare const resendInvitation: <ThrowOnError extends boolean = false>(options: Options<ResendInvitationData, ThrowOnError>) => RequestResult<ResendInvitationResponses, ResendInvitationErrors, ThrowOnError>;
/**
 * A15 Team & security, two-step policy and session length.
 *
 * M1.4 (read, with the fixed minimum); editing comes with M1.9. Every organisation has a row from creation (DEFAULT values).
 */
export declare const getSecurityPolicy: <ThrowOnError extends boolean = false>(options: Options<GetSecurityPolicyData, ThrowOnError>) => RequestResult<GetSecurityPolicyResponses, GetSecurityPolicyErrors, ThrowOnError>;
/**
 * Change the two-step policy and session length (A15).
 *
 * M1.9. The fixed minimum cannot be lowered: owner, admin and finance always require two-step, `passkey` and
 * `totp` are always allowed (`fields.allowed_methods`: `METHOD_REQUIRED`; `fields.role_keys`: `UNKNOWN_ROLE`).
 * Writes `org_audit_log` (before and after). Members who now need two-step get `must_set_up_method` at their next
 * `GET /v1/me`. Email codes switched off end no existing session.
 *
 */
export declare const updateSecurityPolicy: <ThrowOnError extends boolean = false>(options: Options<UpdateSecurityPolicyData, ThrowOnError>) => RequestResult<UpdateSecurityPolicyResponses, UpdateSecurityPolicyErrors, ThrowOnError>;
/**
 * How many members a proposed policy would ask to set up two-step ("4 members will be asked…").
 *
 * M1.9. Read only; changes nothing.
 */
export declare const previewSecurityPolicy: <ThrowOnError extends boolean = false>(options: Options<PreviewSecurityPolicyData, ThrowOnError>) => RequestResult<PreviewSecurityPolicyResponses, PreviewSecurityPolicyErrors, ThrowOnError>;
/**
 * Ask Veryheard AI for a configuration proposal (D-106); nothing is saved.
 */
export declare const proposeSetupChanges: <ThrowOnError extends boolean = false>(options: Options<ProposeSetupChangesData, ThrowOnError>) => RequestResult<ProposeSetupChangesResponses, ProposeSetupChangesErrors, ThrowOnError>;
/**
 * Apply chosen items through the normal commands in one transaction; audited "with Veryheard AI".
 */
export declare const applySetupProposal: <ThrowOnError extends boolean = false>(options: Options<ApplySetupProposalData, ThrowOnError>) => RequestResult<ApplySetupProposalResponses, ApplySetupProposalErrors, ThrowOnError>;
/**
 * Company AI policy, the ceiling for every AI agent (A44, D-157).
 */
export declare const getAiPolicy: <ThrowOnError extends boolean = false>(options: Options<GetAiPolicyData, ThrowOnError>) => RequestResult<GetAiPolicyResponses, GetAiPolicyErrors, ThrowOnError>;
/**
 * Change the company AI policy; allowing answer_then_review needs aal2; audited.
 */
export declare const setAiPolicy: <ThrowOnError extends boolean = false>(options: Options<SetAiPolicyData, ThrowOnError>) => RequestResult<SetAiPolicyResponses, SetAiPolicyErrors, ThrowOnError>;
/**
 * The company's own AI provider keys, when they are used, which task uses what, and the credit state (A59, D-179). Never returns a key.
 */
export declare const getAiProviders: <ThrowOnError extends boolean = false>(options: Options<GetAiProvidersData, ThrowOnError>) => RequestResult<GetAiProvidersResponses, GetAiProvidersErrors, ThrowOnError>;
/**
 * Add a key from the company's own provider account. Django checks it with a no-content request to the provider's fixed host, then stores it in Vault; the key is never returned (D-179).
 */
export declare const addAiProvider: <ThrowOnError extends boolean = false>(options: Options<AddAiProviderData, ThrowOnError>) => RequestResult<AddAiProviderResponses, AddAiProviderErrors, ThrowOnError>;
/**
 * Remove a provider key; its Vault secret is deleted at once and work moves on per the usage setting (D-179).
 */
export declare const removeAiProvider: <ThrowOnError extends boolean = false>(options: Options<RemoveAiProviderData, ThrowOnError>) => RequestResult<RemoveAiProviderResponses, RemoveAiProviderErrors, ThrowOnError>;
/**
 * Rename a provider key, turn it on or off, or change its order (D-179).
 */
export declare const updateAiProvider: <ThrowOnError extends boolean = false>(options: Options<UpdateAiProviderData, ThrowOnError>) => RequestResult<UpdateAiProviderResponses, UpdateAiProviderErrors, ThrowOnError>;
/**
 * Replace the key with a new one; the same check runs and the old secret is deleted in the same step (D-179).
 */
export declare const replaceAiProviderKey: <ThrowOnError extends boolean = false>(options: Options<ReplaceAiProviderKeyData, ThrowOnError>) => RequestResult<ReplaceAiProviderKeyResponses, ReplaceAiProviderKeyErrors, ThrowOnError>;
/**
 * Check the key again now with a no-content request (D-179).
 */
export declare const checkAiProvider: <ThrowOnError extends boolean = false>(options: Options<CheckAiProviderData, ThrowOnError>) => RequestResult<CheckAiProviderResponses, CheckAiProviderErrors, ThrowOnError>;
/**
 * When the company's own providers are used (when credits run out, or always first), the fallback to credits and the optional monthly limit; audited (D-179).
 */
export declare const setAiProviderUsage: <ThrowOnError extends boolean = false>(options: Options<SetAiProviderUsageData, ThrowOnError>) => RequestResult<SetAiProviderUsageResponses, SetAiProviderUsageErrors, ThrowOnError>;
/**
 * AI agents roster (A46) with status, assignments and last-7-day counts (D-153).
 */
export declare const listAiAgents: <ThrowOnError extends boolean = false>(options: Options<ListAiAgentsData, ThrowOnError>) => RequestResult<ListAiAgentsResponses, ListAiAgentsErrors, ThrowOnError>;
/**
 * Create an AI agent from a role template; starts as draft version 1 (A47).
 */
export declare const createAiAgent: <ThrowOnError extends boolean = false>(options: Options<CreateAiAgentData, ThrowOnError>) => RequestResult<CreateAiAgentResponses, CreateAiAgentErrors, ThrowOnError>;
/**
 * One AI agent with its live and draft versions (A48).
 */
export declare const getAiAgent: <ThrowOnError extends boolean = false>(options: Options<GetAiAgentData, ThrowOnError>) => RequestResult<GetAiAgentResponses, GetAiAgentErrors, ThrowOnError>;
/**
 * Save the draft version (job, knowledge, tools, review and autonomy); the live version keeps answering.
 */
export declare const saveAiAgentDraft: <ThrowOnError extends boolean = false>(options: Options<SaveAiAgentDraftData, ThrowOnError>) => RequestResult<SaveAiAgentDraftResponses, SaveAiAgentDraftErrors, ThrowOnError>;
/**
 * Publish the draft version; needs a passing test run (D-157), the plan limit (D-158) and aal2 when the version may send on its own or widens its collections; audited with the diff.
 */
export declare const publishAiAgent: <ThrowOnError extends boolean = false>(options: Options<PublishAiAgentData, ThrowOnError>) => RequestResult<PublishAiAgentResponses, PublishAiAgentErrors, ThrowOnError>;
/**
 * Pause, resume or archive an agent; pausing sends the conversations it holds to people at once. Supervisors may pause agents in their queues.
 */
export declare const setAiAgentStatus: <ThrowOnError extends boolean = false>(options: Options<SetAiAgentStatusData, ThrowOnError>) => RequestResult<SetAiAgentStatusResponses, SetAiAgentStatusErrors, ThrowOnError>;
/**
 * Where the agent works (entrance or queues, channels and hours, D-156); at most one customer-facing agent per queue and at the entrance.
 */
export declare const setAiAgentAssignments: <ThrowOnError extends boolean = false>(options: Options<SetAiAgentAssignmentsData, ThrowOnError>) => RequestResult<SetAiAgentAssignmentsResponses, SetAiAgentAssignmentsErrors, ThrowOnError>;
/**
 * The agent's tests, with Veryheard AI's suggested tests not yet kept.
 */
export declare const listAiAgentTests: <ThrowOnError extends boolean = false>(options: Options<ListAiAgentTestsData, ThrowOnError>) => RequestResult<ListAiAgentTestsResponses, ListAiAgentTestsErrors, ThrowOnError>;
/**
 * Add or change one test.
 */
export declare const upsertAiAgentTest: <ThrowOnError extends boolean = false>(options: Options<UpsertAiAgentTestData, ThrowOnError>) => RequestResult<UpsertAiAgentTestResponses, UpsertAiAgentTestErrors, ThrowOnError>;
/**
 * Run every test against the draft version; nothing is sent to anyone.
 */
export declare const runAiAgentTests: <ThrowOnError extends boolean = false>(options: Options<RunAiAgentTestsData, ThrowOnError>) => RequestResult<RunAiAgentTestsResponses, RunAiAgentTestsErrors, ThrowOnError>;
/**
 * Ask the agent (draft or live version) a question as a customer would; returns the answer, sources with scores, tools, checks and decision; nothing is sent or stored as a message.
 */
export declare const tryAiAgent: <ThrowOnError extends boolean = false>(options: Options<TryAiAgentData, ThrowOnError>) => RequestResult<TryAiAgentResponses, TryAiAgentErrors, ThrowOnError>;
/**
 * AI review (A45) - AI answers waiting for review and drafts waiting for approval, oldest first; or one conversation's.
 */
export declare const listAiReplies: <ThrowOnError extends boolean = false>(options: Options<ListAiRepliesData, ThrowOnError>) => RequestResult<ListAiRepliesResponses, ListAiRepliesErrors, ThrowOnError>;
/**
 * Send an AI draft as the agent, unchanged or edited (channel window and template rules as agentReply).
 */
export declare const sendAiDraft: <ThrowOnError extends boolean = false>(options: Options<SendAiDraftData, ThrowOnError>) => RequestResult<SendAiDraftResponses, SendAiDraftErrors, ThrowOnError>;
/**
 * Discard an AI draft.
 */
export declare const discardAiDraft: <ThrowOnError extends boolean = false>(options: Options<DiscardAiDraftData, ThrowOnError>) => RequestResult<DiscardAiDraftResponses, DiscardAiDraftErrors, ThrowOnError>;
/**
 * Approve, correct (sends a new public reply) or flag an AI answer that was already sent (D-147).
 */
export declare const reviewAiReply: <ThrowOnError extends boolean = false>(options: Options<ReviewAiReplyData, ThrowOnError>) => RequestResult<ReviewAiReplyResponses, ReviewAiReplyErrors, ThrowOnError>;
/**
 * Why did the AI say this? (A49) The steps of the turn (searches, sources and scores, tools, checks and decision); staff who can see the conversation.
 */
export declare const getAiReplyTrace: <ThrowOnError extends boolean = false>(options: Options<GetAiReplyTraceData, ThrowOnError>) => RequestResult<GetAiReplyTraceResponses, GetAiReplyTraceErrors, ThrowOnError>;
/**
 * Case assistant and Knowledge curator suggestions for one target the member can see (D-160).
 */
export declare const listAiSuggestions: <ThrowOnError extends boolean = false>(options: Options<ListAiSuggestionsData, ThrowOnError>) => RequestResult<ListAiSuggestionsResponses, ListAiSuggestionsErrors, ThrowOnError>;
/**
 * Apply or dismiss a suggestion; applying runs the normal command for the target with the suggested values.
 */
export declare const decideAiSuggestion: <ThrowOnError extends boolean = false>(options: Options<DecideAiSuggestionData, ThrowOnError>) => RequestResult<DecideAiSuggestionResponses, DecideAiSuggestionErrors, ThrowOnError>;
/**
 * QA checklists (A12 Quality, D-160).
 */
export declare const listQaChecklists: <ThrowOnError extends boolean = false>(options: Options<ListQaChecklistsData, ThrowOnError>) => RequestResult<ListQaChecklistsResponses, ListQaChecklistsErrors, ThrowOnError>;
/**
 * Create or change a QA checklist.
 */
export declare const upsertQaChecklist: <ThrowOnError extends boolean = false>(options: Options<UpsertQaChecklistData, ThrowOnError>) => RequestResult<UpsertQaChecklistResponses, UpsertQaChecklistErrors, ThrowOnError>;
/**
 * QA reviewer results by queue, channel, case type or AI agent; never by staff member (D-160).
 */
export declare const listQaReviews: <ThrowOnError extends boolean = false>(options: Options<ListQaReviewsData, ThrowOnError>) => RequestResult<ListQaReviewsResponses, ListQaReviewsErrors, ThrowOnError>;
/**
 * Confirm or dispute a QA finding before it is used in coaching.
 */
export declare const decideQaReview: <ThrowOnError extends boolean = false>(options: Options<DecideQaReviewData, ThrowOnError>) => RequestResult<DecideQaReviewResponses, DecideQaReviewErrors, ThrowOnError>;
/**
 * Staff-only analyses of a conversation's inbound messages (D-149), newest first.
 */
export declare const listConversationAiAnalysis: <ThrowOnError extends boolean = false>(options: Options<ListConversationAiAnalysisData, ThrowOnError>) => RequestResult<ListConversationAiAnalysisResponses, ListConversationAiAnalysisErrors, ThrowOnError>;
/**
 * Knowledge articles (A08) visible to the member by audience.
 */
export declare const listKbArticles: <ThrowOnError extends boolean = false>(options: Options<ListKbArticlesData, ThrowOnError>) => RequestResult<ListKbArticlesResponses, ListKbArticlesErrors, ThrowOnError>;
/**
 * Create an article draft.
 */
export declare const createKbArticle: <ThrowOnError extends boolean = false>(options: Options<CreateKbArticleData, ThrowOnError>) => RequestResult<CreateKbArticleResponses, CreateKbArticleErrors, ThrowOnError>;
/**
 * Save a new draft version; setting ai_answer_mode to may_answer needs ai.manage at aal2.
 */
export declare const updateKbArticle: <ThrowOnError extends boolean = false>(options: Options<UpdateKbArticleData, ThrowOnError>) => RequestResult<UpdateKbArticleResponses, UpdateKbArticleErrors, ThrowOnError>;
/**
 * Publish the current draft version; it is embedded and becomes usable by the company AI agent.
 */
export declare const publishKbArticle: <ThrowOnError extends boolean = false>(options: Options<PublishKbArticleData, ThrowOnError>) => RequestResult<PublishKbArticleResponses, PublishKbArticleErrors, ThrowOnError>;
/**
 * Import a page on the company's verified domain or an uploaded file into article drafts.
 */
export declare const addKbSource: <ThrowOnError extends boolean = false>(options: Options<AddKbSourceData, ThrowOnError>) => RequestResult<AddKbSourceResponses, AddKbSourceErrors, ThrowOnError>;
/**
 * Knowledge collections with article counts and the AI agents that use them (D-154).
 */
export declare const listKbCollections: <ThrowOnError extends boolean = false>(options: Options<ListKbCollectionsData, ThrowOnError>) => RequestResult<ListKbCollectionsResponses, ListKbCollectionsErrors, ThrowOnError>;
/**
 * Create or rename a collection; a public collection accepts public articles only.
 */
export declare const upsertKbCollection: <ThrowOnError extends boolean = false>(options: Options<UpsertKbCollectionData, ThrowOnError>) => RequestResult<UpsertKbCollectionResponses, UpsertKbCollectionErrors, ThrowOnError>;
/**
 * Plan, status, seats, usage and projected charge (A14).
 */
export declare const getBillingSummary: <ThrowOnError extends boolean = false>(options: Options<GetBillingSummaryData, ThrowOnError>) => RequestResult<GetBillingSummaryResponses, GetBillingSummaryErrors, ThrowOnError>;
/**
 * Stripe Checkout for a plan (D-118). Web workspace only (D-132).
 */
export declare const createCheckoutSession: <ThrowOnError extends boolean = false>(options: Options<CreateCheckoutSessionData, ThrowOnError>) => RequestResult<CreateCheckoutSessionResponses, CreateCheckoutSessionErrors, ThrowOnError>;
/**
 * Stripe Customer Portal session.
 */
export declare const createPortalSession: <ThrowOnError extends boolean = false>(options: Options<CreatePortalSessionData, ThrowOnError>) => RequestResult<CreatePortalSessionResponses, CreatePortalSessionErrors, ThrowOnError>;
/**
 * Widget panel configuration; only served when the request Origin is an allowed domain.
 */
export declare const getWidgetConfig: <ThrowOnError extends boolean = false>(options: Options<GetWidgetConfigData, ThrowOnError>) => RequestResult<GetWidgetConfigResponses, GetWidgetConfigErrors, ThrowOnError>;
/**
 * Guest starts (or resumes) the single widget conversation (widget_start_session).
 */
export declare const startWidgetSession: <ThrowOnError extends boolean = false>(options: Options<StartWidgetSessionData, ThrowOnError>) => RequestResult<StartWidgetSessionResponses, StartWidgetSessionErrors, ThrowOnError>;
/**
 * S02 registry (metadata only, D-029).
 */
export declare const listPlatformOrganisations: <ThrowOnError extends boolean = false>(options?: Options<ListPlatformOrganisationsData, ThrowOnError>) => RequestResult<ListPlatformOrganisationsResponses, ListPlatformOrganisationsErrors, ThrowOnError>;
/**
 * Create an organisation and invite its owner (pilot, D-007).
 *
 * M1.6 (S02 dialog). **Database effects, one transaction**: `organisations` (`origin = invited`, `status =
 * onboarding`, `claim_status = claimed`, market from `country_code`, unique `slug` and `case_prefix`), role
 * templates (`private.seed_org_roles`), the `org_security_policies` row, and an owner invitation in
 * `org_invitations` (role `owner`, 7 days) sent by Django after commit exactly as `inviteMember`;
 * `platform_audit_log`; event `org.created`. `plan_key` is ignored until M12. Market not open →
 * `422` (`fields.country_code`: `MARKET_NOT_OPEN`); a name refused by `private.check_org_name` → `422`
 * (`fields.display_name`: `NAME_RESERVED`, `NAME_IMITATES_VERIFIED`). Sent through Brevo (D-183).
 *
 */
export declare const createOrganisation: <ThrowOnError extends boolean = false>(options: Options<CreateOrganisationData, ThrowOnError>) => RequestResult<CreateOrganisationResponses, CreateOrganisationErrors, ThrowOnError>;
/**
 * Give platform roles to an existing Veryheard account (D-171; console, M1.6).
 *
 * Platform staff have no sign-up: the person already has a Veryheard account with a verified email (they signed
 * up in the customer app), then `root` adds roles here; unknown email → `404 NOT_FOUND`. `root` cannot be granted
 * through the API in M1 (`403 FORBIDDEN`; a second root is needed, M13); the first root is created once per
 * environment with `private.bootstrap_root(p_email)`, which refuses when a root exists. **Database effects**:
 * `platform_staff` (`roles`, `is_active`, `mfa_enforced = true`, `added_by`, `added_at`); `platform_audit_log`
 * (hash chain); the D-167 alert for `security_privacy`. The new staff member sets a password with S00a and sets
 * up two-step at the first console sign-in (A54 layout).
 *
 */
export declare const addPlatformStaff: <ThrowOnError extends boolean = false>(options: Options<AddPlatformStaffData, ThrowOnError>) => RequestResult<AddPlatformStaffResponses, AddPlatformStaffErrors, ThrowOnError>;
/**
 * Break-glass support access (reason, ticket, ≤ 4 hours; second approver).
 */
export declare const requestBreakGlass: <ThrowOnError extends boolean = false>(options: Options<RequestBreakGlassData, ThrowOnError>) => RequestResult<RequestBreakGlassResponses, RequestBreakGlassErrors, ThrowOnError>;
/**
 * Set a feature flag or kill switch (audited).
 *
 * M1.7. Writes `feature_flags` / `feature_flag_rules`, `platform_audit_log` and `flag.changed`; clients see the result in `GET /v1/me` and `GET /v1/public/app-config`. Unknown flag → `404`.
 */
export declare const setFlag: <ThrowOnError extends boolean = false>(options: Options<SetFlagData, ThrowOnError>) => RequestResult<SetFlagResponses, SetFlagErrors, ThrowOnError>;
