export type ClientOptions = {
    baseUrl: 'https://api.veryheard.com' | 'https://api.staging.veryheard.com' | (string & {});
};
/**
 * Stable error codes; the same codes are raised by SQL commands (P0001). Copy per code lives in the clients' catalogues.
 */
export type ErrorCode = 'NOT_AUTHENTICATED' | 'AUTH_REQUIRED' | 'ACCOUNT_INACTIVE' | 'ORG_INACTIVE' | 'NOT_MEMBER' | 'FORBIDDEN' | 'MFA_REQUIRED' | 'GRANT_REQUIRED' | 'BLOCKED' | 'TURNSTILE_FAILED' | 'PLAN_LIMIT' | 'PAYMENT_REQUIRED' | 'NOT_FOUND' | 'LINK_EXPIRED' | 'INVALID_STATE' | 'CONFLICT' | 'IN_USE' | 'ALREADY_CLAIMED' | 'NOT_REACHABLE' | 'WINDOW_CLOSED' | 'CHANNEL_WINDOW_CLOSED' | 'VALIDATION_FAILED' | 'CODE_INVALID' | 'IDEMPOTENCY_MISMATCH' | 'RATE_LIMITED' | 'AI_UNAVAILABLE' | 'AI_KEY_REJECTED' | 'EMAIL_MISMATCH' | 'EMAIL_NOT_VERIFIED' | 'LAST_OWNER' | 'LAST_REQUIRED_METHOD' | 'RECOVERY_LOCKED' | 'UPSTREAM_UNAVAILABLE' | 'INTERNAL' | 'BAD_REQUEST' | 'METHOD_NOT_ALLOWED';
/**
 * RFC 9457 problem details with a stable `code`.
 */
export type Problem = {
    type: string;
    title: string;
    status: number;
    code: ErrorCode;
    /**
     * Safe for logs; clients show their own copy for `code`.
     */
    detail?: string;
    /**
     * Field-level validation reasons keyed by field name. Each value is a stable UPPER_SNAKE reason key (for example `NAME_RESERVED`) listed on the operation; clients map keys to copy and show unknown keys with the generic message.
     */
    fields?: {
        [key: string]: Array<string>;
    };
    request_id: string;
};
export type AppConfig = {
    min_app_version_android?: string;
    min_app_version_ios?: string;
    maintenance_message?: string | null;
    flags?: {
        [key: string]: boolean;
    };
};
export type Uuid = string;
export type CompanyCard = {
    org_id: Uuid;
    handle?: string | null;
    name: string;
    logo_url?: string | null;
    initials?: string;
    industry?: string | null;
    area?: string | null;
    is_verified?: boolean;
    claim_status: 'claimed' | 'unclaimed' | 'claim_pending';
    /**
     * Only when the request carried a location; never stored (D-095).
     */
    distance_m?: number | null;
};
export type CompanyPublic = CompanyCard & {
    description?: string | null;
    verification_scope?: string | null;
    accepts_conversations?: boolean;
    reply_time_label?: string | null;
    open_now?: boolean | null;
    help_topics?: Array<string>;
    website?: string | null;
    /**
     * Google place id for the map (D-119).
     */
    place_id?: string | null;
};
export type Industry = {
    key: string;
    name: string;
};
export type IndustryList = {
    items: Array<Industry>;
};
export type TokenBody = {
    /**
     * The opaque token from an emailed link. Never logged; compared by its SHA-256 hash.
     */
    token: string;
};
export type Timestamp = string;
/**
 * A58 before sign-in. Holds no member list, no customer data and not the full email.
 */
export type InvitationPreview = {
    status: 'pending' | 'expired' | 'accepted' | 'revoked';
    org_name: string;
    inviter_name?: string | null;
    role_name: string;
    /**
     * Masked invited email, for example `g•••@fernway.test`.
     */
    email_hint: string;
    /**
     * Whether a Veryheard account with the invited email exists; A58 offers *Sign in with a passkey* only then (D-175).
     */
    has_account?: boolean;
    two_step_required?: boolean;
    expires_at: Timestamp;
};
export type PermissionKey = 'conversations.view' | 'conversations.reply' | 'conversations.note' | 'conversations.assign' | 'cases.view' | 'cases.create' | 'cases.own' | 'cases.assign' | 'cases.update' | 'cases.resolve' | 'cases.close_unresolved' | 'cases.merge' | 'notes.restricted' | 'tasks.work' | 'tasks.assign' | 'contacts.view' | 'contacts.manage' | 'contacts.export' | 'knowledge.view' | 'knowledge.manage' | 'analytics.view' | 'reports.export' | 'queues.manage' | 'routing.manage' | 'workflows.manage' | 'sla.manage' | 'profile.manage' | 'channels.manage' | 'team.manage' | 'roles.manage' | 'partners.manage' | 'billing.view' | 'billing.manage' | 'billing.portal' | 'privacy.manage' | 'settings.manage' | 'audit.view' | 'ai.use' | 'ai.manage' | 'setup.ai' | 'search.semantic';
export type Membership = {
    org_id: Uuid;
    org_slug: string;
    org_name: string;
    kind: 'company' | 'bpo';
    role_key: string;
    permissions: Array<PermissionKey>;
    scopes?: Array<{
        kind?: 'branch' | 'team' | 'queue';
        id?: Uuid;
    }>;
    status: 'active' | 'suspended';
    requires_mfa?: boolean;
};
export type InvitationAcceptResult = {
    membership: Membership;
    /**
     * The role requires two-step and the person has no method yet; the client opens A54 before the workspace.
     */
    two_step_setup_required: boolean;
};
export type Address = {
    line1: string;
    line2?: string | null;
    city: string;
    region?: string | null;
    postal_code?: string | null;
    country_code: string;
    /**
     * Google `place_id` when chosen from autocomplete (M2.2); null when typed (D-119).
     */
    place_id?: string | null;
};
/**
 * A24 (D-170, D-174). Reasons in `fields`: `business_name` → `NAME_RESERVED`, `NAME_IMITATES_VERIFIED`, `NAME_TOO_SHORT`; `country_code` → `MARKET_NOT_OPEN`; `address` → `ADDRESS_COUNTRY_MISMATCH`; `business_phone` → `PHONE_INVALID`; `industry_key` → `UNKNOWN_INDUSTRY`; `website` → `URL_INVALID`; `timezone` → `TIMEZONE_INVALID`.
 */
export type OrgSignUp = {
    business_name: string;
    country_code: string;
    address: Address;
    /**
     * E.164 (D-026); shown on the profile only if the company chooses (D-174).
     */
    business_phone: string;
    industry_key: string;
    /**
     * The person's role at the business; becomes the owner membership's title.
     */
    role_title: string;
    website?: string | null;
    /**
     * IANA time zone, prefilled from the browser and the address (D-025).
     */
    timezone: string;
};
export type OrgSignUpResult = {
    org_id: Uuid;
    org_slug: string;
    org_name: string;
    status: 'onboarding';
    membership: Membership;
    /**
     * `two_step_setup` → A54, then A00; `setup` → A00 (the owner already has a passkey or authenticator app).
     */
    next_step: 'two_step_setup' | 'setup';
};
export type Profile = {
    id: Uuid;
    display_name: string | null;
    preferred_name?: string | null;
    email?: string | null;
    avatar_url?: string | null;
    language: string;
    status: 'active' | 'deactivated' | 'pending_deletion';
    is_anonymous: boolean;
    age_confirmed?: boolean;
};
export type TwoStepState = {
    /**
     * A membership role, an organisation policy or a platform role requires two-step sign-in (D-164).
     */
    required: boolean;
    required_by?: Array<{
        org_id?: string | null;
        org_name?: string | null;
        reason: 'role' | 'org_policy' | 'platform';
    }>;
    /**
     * The person has at least one passkey or authenticator app (the methods that count, D-164).
     */
    enrolled: boolean;
    /**
     * This session passes `private.aal2()` (Supabase `aal2`, or an email-code step-up where allowed).
     */
    satisfied: boolean;
    /**
     * True when two-step is required and not enrolled, or after a backup code or email recovery; the client opens A54 / C74a–b and every other call that needs `aal2` answers `MFA_REQUIRED`.
     */
    must_set_up_method: boolean;
    method_last_used?: 'passkey' | 'totp' | 'email_code' | 'backup_code' | null;
};
export type Me = {
    profile: Profile;
    memberships: Array<Membership>;
    platform_roles: Array<string>;
    app_config: AppConfig;
    /**
     * Added in M1.4. Tells the client whether to show the two-step check (A53, C09), the forced setup (A54) or nothing.
     */
    two_step?: TwoStepState;
};
export type ProfileUpdate = {
    display_name?: string;
    preferred_name?: string;
    language?: string;
    avatar_attachment_id?: Uuid;
    /**
     * "I'm 16 or older" (Q-029); can only be set to true.
     */
    age_confirmed?: boolean;
};
export type NeedsYouCard = {
    kind: 'action_needed' | 'update' | 'nudge' | 'continue_draft' | 'company_joined';
    /**
     * Deep link path.
     */
    target: string;
    title: string;
    subtitle?: string;
    action?: 'add_photo' | 'reply' | 'send_reminder' | 'continue' | 'view';
    company?: CompanyCard;
    at?: Timestamp;
};
export type DeviceCreate = {
    platform: 'web' | 'android' | 'ios';
    /**
     * FCM token or Web Push subscription JSON.
     */
    token: string;
    app_version: string;
};
export type Device = {
    id?: Uuid;
    platform?: string;
    app_version?: string;
    last_seen_at?: Timestamp;
};
export type NotificationPreferences = {
    categories?: {
        [key: string]: {
            push?: boolean;
            email?: boolean;
        };
    };
    quiet_hours?: {
        start?: string;
        end?: string;
        timezone?: string;
    } | null;
};
export type PrivacyRequest = {
    id?: Uuid;
    type?: 'export' | 'delete';
    status?: 'pending' | 'in_progress' | 'done' | 'cancelled';
    due_at?: Timestamp;
    result_url?: string | null;
};
export type ReasonBody = {
    reason?: string;
};
export type SecurityFactor = {
    id: Uuid;
    kind: 'passkey' | 'totp';
    name: string;
    created_at: Timestamp;
    last_used_at?: string | null;
};
export type RecoveryRequest = {
    id: Uuid;
    kind: 'email' | 'sole_owner_email';
    /**
     * `waiting` = a sole owner's 24-hour wait (D-173); any two-step sign-in or *Cancel* ends it.
     */
    status: 'code_sent' | 'waiting' | 'completed' | 'cancelled';
    /**
     * Masked email the code went to.
     */
    sent_to?: string | null;
    requested_at: Timestamp;
    eligible_at?: string | null;
    completed_at?: string | null;
};
/**
 * A55 and C74 (D-166). Never contains a secret, a code or a hash.
 */
export type SecurityOverview = {
    sign_in_methods: {
        email?: string | null;
        password_set?: boolean;
        password_changed_at?: string | null;
        google?: boolean;
        apple?: boolean;
    };
    factors: Array<SecurityFactor>;
    backup_codes_left: number;
    email_codes: {
        /**
         * True only for staff who signed in with a password, in an organisation that allows email codes, and whose roles do not require two-step (D-164).
         */
        allowed: boolean;
    };
    two_step: TwoStepState;
    recovery?: {
        pending?: RecoveryRequest | null;
        locked_until?: string | null;
    };
};
/**
 * Shown once. The API keeps only argon2id hashes, so this response is never stored for idempotent replay.
 */
export type BackupCodeSet = {
    codes: [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string
    ];
    created_at: Timestamp;
};
export type CodeBody = {
    /**
     * A 6-digit email code, or a backup code (`xxxxx-xxxxx`, case and hyphen ignored).
     */
    code: string;
};
export type StepUpResult = {
    /**
     * `step_up` counts as `aal2` for this session. `recovery_setup` lets the session only add a new passkey or authenticator app (and see its backup codes); it never satisfies `aal2` (D-164).
     */
    purpose: 'step_up' | 'recovery_setup';
    expires_at: Timestamp;
    must_set_up_method: boolean;
    backup_codes_left?: number;
};
export type EmailStepUpChallenge = {
    challenge_id: Uuid;
    /**
     * Masked email, for example `g•••@fernway.test`.
     */
    sent_to: string;
    expires_at: Timestamp;
};
export type EmailStepUpVerify = {
    challenge_id: Uuid;
    code: string;
};
export type PasswordChange = {
    /**
     * At least 12 characters (D-165 DEFAULT); at most 72 (the Auth hash limit). Refused reasons in `fields.password`: `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`, `PASSWORD_LEAKED`.
     */
    password: string;
};
export type AuthSession = {
    id: Uuid;
    current: boolean;
    /**
     * Browser or app and platform from the user agent, for example `Safari on iPhone`.
     */
    device_label?: string | null;
    /**
     * First three IPv4 octets or the IPv6 /48 only.
     */
    ip_prefix?: string | null;
    created_at: Timestamp;
    last_active_at?: string | null;
};
export type AuthSessionList = {
    items: Array<AuthSession>;
};
export type SecurityEvent = {
    id: Uuid;
    kind: 'sign_in' | 'sign_in_failed' | 'new_device' | 'method_added' | 'method_removed' | 'backup_codes_generated' | 'backup_code_used' | 'two_step_reset' | 'password_changed' | 'password_reset_requested' | 'recovery_requested' | 'recovery_completed' | 'recovery_cancelled' | 'not_me_reported' | 'sessions_revoked';
    at: Timestamp;
    device_label?: string | null;
    ip_prefix?: string | null;
    country?: string | null;
    current_session?: boolean;
};
export type SecurityEventPage = {
    items?: Array<SecurityEvent>;
    next_cursor?: string | null;
};
export type RecoveryVerify = {
    recovery_request_id: Uuid;
    code: string;
};
export type NotMeReport = {
    recovery_request_id?: string | null;
    security_event_id?: string | null;
};
export type ConversationSummary = {
    id: Uuid;
    company: CompanyCard;
    last_message_preview?: string | null;
    last_message_at: Timestamp;
    unread_count: number;
    open_case_count?: number;
    is_muted?: boolean;
    is_archived?: boolean;
};
export type CaseState = 'pending_company' | 'new' | 'triage' | 'assigned' | 'in_progress' | 'waiting_customer' | 'waiting_partner' | 'resolved' | 'closed' | 'reopened';
export type CaseSummary = {
    id: Uuid;
    case_no: string;
    title: string;
    company: CompanyCard;
    state: CaseState;
    /**
     * Exact copy to show (D-104); never computed by clients.
     */
    customer_label: string;
    milestone_label?: string | null;
    next_step?: string | null;
    /**
     * "Summary by Veryheard AI" from the public timeline only (D-085).
     */
    ai_summary?: string | null;
    eta_at?: string | null;
    eta_basis?: 'sla_promise' | 'agent' | null;
    eta_basis_label?: string | null;
    needs_action?: boolean;
    last_public_update_at?: string | null;
};
export type SearchResults = {
    /**
     * True for sentences of four or more words or no strong match (D-082).
     */
    ask_ai_first?: boolean;
    companies?: Array<CompanyCard>;
    conversations?: Array<ConversationSummary>;
    cases?: Array<CaseSummary>;
};
export type ReportCreate = {
    category: 'fraud' | 'impersonation' | 'harassment' | 'spam' | 'unsafe' | 'not_real_business' | 'other';
    details: string;
    org_id?: Uuid;
    message_id?: Uuid;
    attachment_ids?: Array<Uuid>;
};
export type ReportResult = {
    reference_no?: string;
};
export type ConversationSummaryPage = {
    items: Array<ConversationSummary>;
    next_cursor: string | null;
};
export type ConversationStart = {
    org_id: Uuid;
    /**
     * D-008 sharing choice, stored as a consent record.
     */
    share_email: boolean;
    source_tag?: string | null;
    client_id: Uuid;
};
export type Conversation = ConversationSummary & {
    channel?: 'native' | 'widget' | 'whatsapp' | 'email' | 'api';
    last_seq?: number;
    customer_last_read_seq?: number;
    unverified_warning?: boolean;
};
export type ConversationPrefs = {
    muted?: boolean;
    archived?: boolean;
};
export type Attachment = {
    id: Uuid;
    mime: string;
    size_bytes: number;
    file_name?: string;
    width?: number | null;
    height?: number | null;
    scan_status: 'pending' | 'not_scanned' | 'clean' | 'blocked';
};
export type Message = {
    id: Uuid;
    conversation_id: Uuid;
    seq: number;
    client_id?: string | null;
    kind: 'text' | 'attachment' | 'case_update' | 'case_milestone' | 'info_request' | 'resolution_prompt' | 'system' | 'ai_card';
    sender: 'customer' | 'staff' | 'system' | 'bot';
    /**
     * "Grace · Support team", the team name, or the company name (company setting).
     */
    sender_display?: string | null;
    body?: string | null;
    /**
     * Structured content for cards; clients render unknown `payload.type` as text.
     */
    payload?: {
        [key: string]: unknown;
    } | null;
    attachments?: Array<Attachment>;
    reply_to_id?: string | null;
    case_id?: string | null;
    reactions?: Array<{
        emoji?: string;
        count?: number;
        mine?: boolean;
    }>;
    delivery_state: 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'unknown';
    edited_at?: string | null;
    removed?: boolean;
    link_preview?: {
        url?: string;
        title?: string;
        site_name?: string;
        description?: string;
    } | null;
    created_at: Timestamp;
};
export type MessagePage = {
    items: Array<Message>;
    has_more?: boolean;
};
export type MessageCreate = {
    client_id: Uuid;
    body?: string;
    attachment_ids?: Array<Uuid>;
    reply_to_id?: Uuid;
    case_id?: Uuid;
};
export type ReadUpTo = {
    up_to_seq: number;
};
export type MessageEdit = {
    body: string;
};
export type ReactionSet = {
    /**
     * Null clears my reaction.
     */
    emoji?: string | null;
};
export type UploadCreate = {
    owner_kind: 'message' | 'note' | 'case_info' | 'evidence' | 'avatar' | 'intake_photo';
    conversation_id?: Uuid;
    case_id?: Uuid;
    mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' | 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    size_bytes: number;
    file_name: string;
    client_id: Uuid;
};
export type UploadTicket = {
    attachment_id: Uuid;
    /**
     * Supabase Storage signed upload URL (5 minutes).
     */
    upload_url: string;
    upload_token?: string;
    path?: string;
    expires_at: Timestamp;
};
export type DownloadUrl = {
    url: string;
    expires_at: Timestamp;
};
export type CaseSummaryPage = {
    items: Array<CaseSummary>;
    next_cursor: string | null;
};
/**
 * report_issue.
 */
export type CaseCreate = {
    conversation_id: Uuid;
    case_type_id?: Uuid;
    title: string;
    description: string;
    message_ids?: Array<Uuid>;
    attachment_ids?: Array<Uuid>;
    client_id: Uuid;
};
export type Case = CaseSummary & {
    description?: string;
    conversation_id?: string | null;
    owner_display?: string | null;
    progress_step?: number;
    open_info_request_id?: string | null;
    can_reopen_until?: string | null;
    can_rate?: boolean;
    can_send_reminder?: boolean;
    /**
     * Steps for `pending_company` cases.
     */
    join_tracker?: Array<{
        step?: string;
        done?: boolean;
        at?: string | null;
    }> | null;
};
export type TimelineItem = {
    id: Uuid;
    kind: 'milestone' | 'public_update' | 'message' | 'info_request' | 'info_answer' | 'resolution' | 'reopened' | 'eta_changed' | 'reminder' | 'notice';
    label?: string;
    body?: string | null;
    actor_display?: string | null;
    at: Timestamp;
};
export type TimelinePage = {
    items?: Array<TimelineItem>;
    next_cursor?: string | null;
};
export type InfoAnswer = {
    answer: {
        [key: string]: unknown;
    };
    attachment_ids?: Array<Uuid>;
};
export type ResolutionResponse = {
    resolved: boolean;
    reason?: string;
};
export type RatingCreate = {
    rating: number;
    comment?: string;
};
export type ClientIdBody = {
    client_id: Uuid;
};
export type CompanionQuestion = {
    question: string;
};
export type CompanionAnswer = {
    answer?: string;
    sources?: Array<string>;
};
export type Notification = {
    id: Uuid;
    kind: 'message' | 'case_update' | 'nudge' | 'work' | 'account_security' | 'company_joined';
    title: string;
    body?: string | null;
    target: string;
    read_at?: string | null;
    created_at: Timestamp;
};
export type NotificationPage = {
    items?: Array<Notification>;
    next_cursor?: string | null;
};
export type IdsBody = {
    /**
     * Null marks all as read.
     */
    ids?: Array<Uuid> | null;
};
export type AiSession = {
    id: Uuid;
    conversation_id: Uuid;
    draft_id?: string | null;
    title?: string | null;
    created_at: Timestamp;
};
export type AiSessionPage = {
    items?: Array<AiSession>;
    next_cursor?: string | null;
};
export type AiSessionCreate = {
    client_id: Uuid;
    /**
     * `/ai?company=<handle>` (D-078).
     */
    company_handle?: string | null;
};
export type AiTurnCreate = {
    client_id: Uuid;
    text?: string;
    photo_attachment_id?: Uuid;
    input_mode?: 'typed' | 'voice_transcript' | 'quick_reply' | 'photo';
};
export type AiDraft = {
    id: Uuid;
    status: 'collecting' | 'ready' | 'submitted' | 'abandoned';
    intent?: 'report_problem' | 'find_company' | 'question' | null;
    /**
     * Proposed company with the source of every detail.
     */
    company?: {
        [key: string]: unknown;
    } | null;
    summary?: {
        title?: string;
        what_happened?: string;
        occurred_on?: string | null;
        references?: Array<string>;
        desired_outcome?: string;
    } | null;
    attachment_ids?: Array<Uuid>;
    share_email?: boolean;
};
export type AiDraftPatch = {
    summary?: {
        [key: string]: unknown;
    };
    share_email?: boolean;
    attachment_ids?: Array<Uuid>;
};
export type SubmitIntake = {
    client_id: Uuid;
    share_email: boolean;
};
export type SubmitIntakeResult = {
    conversation_id: Uuid;
    case_id?: string | null;
    org_id: Uuid;
    path: 'handover' | 'unclaimed';
};
/**
 * Safe summary only, no customer data (D-070).
 */
export type ClaimLinkSummary = {
    company_name?: string;
    initials?: string;
    waiting_cases?: number;
    case_types?: Array<string>;
    first_case_at?: Timestamp;
    claim_methods?: Array<'phone' | 'work_email'>;
    masked_phone?: string | null;
};
export type ClaimStart = {
    token: string;
};
export type Claim = {
    id?: Uuid;
    state?: 'started' | 'code_sent' | 'code_verified' | 'claimed' | 'frozen' | 'reversed' | 'withdrawn';
    org_id?: Uuid;
};
export type ClaimCodeRequest = {
    method: 'phone' | 'work_email';
    /**
     * Must be at the listing's website domain and not a free-mail domain (D-100).
     */
    email?: string;
};
export type ClaimCodeVerify = {
    code: string;
};
export type ClaimSubmit = {
    role_title: string;
};
export type InboxItem = {
    conversation_id?: Uuid;
    contact_display?: string;
    channel?: string;
    preview?: string | null;
    unanswered_since?: string | null;
    assignee_membership_id?: string | null;
    queue_id?: Uuid;
    sla_badge?: 'on_track' | 'at_risk' | 'breached' | 'paused' | 'met' | null;
};
export type InboxPage = {
    items?: Array<InboxItem>;
    next_cursor?: string | null;
};
export type StaffReply = {
    client_id: Uuid;
    body: string;
    attachment_ids?: Array<Uuid>;
    /**
     * WhatsApp template outside the customer-service window.
     */
    template_id?: string | null;
    ai_draft_id?: string | null;
};
export type Note = {
    id?: Uuid;
    body?: string;
    visibility?: 'internal' | 'restricted';
    author_display?: string;
    created_at?: Timestamp;
};
export type NoteCreate = {
    client_id: Uuid;
    body: string;
    visibility?: 'internal' | 'restricted';
    mentions?: Array<Uuid>;
    restricted_to?: Array<Uuid>;
};
export type AssignmentChange = {
    action: 'claim' | 'transfer' | 'close' | 'snooze';
    to_membership_id?: Uuid;
    to_queue_id?: Uuid;
    reason?: string;
    snooze_until?: Timestamp;
};
export type OrgCase = CaseSummary & {
    severity?: number;
    stage_id?: string | null;
    owner_membership_id?: string | null;
    queue_id?: Uuid;
    sla?: {
        [key: string]: {
            status?: string;
            due_at?: Timestamp;
        };
    };
};
export type OrgCasePage = {
    items?: Array<OrgCase>;
    next_cursor?: string | null;
};
export type OrgCaseCreate = {
    client_id: Uuid;
    conversation_id: Uuid;
    case_type_id: Uuid;
    title: string;
    description?: string;
    message_ids?: Array<Uuid>;
    severity?: number;
};
export type CaseTransition = {
    action: 'assign' | 'change_state' | 'move_stage' | 'request_info' | 'set_eta' | 'resolve' | 'close' | 'reopen';
    to_membership_id?: Uuid;
    to_state?: CaseState;
    to_stage_id?: Uuid;
    eta_at?: Timestamp;
    reason?: string;
    resolution_code_id?: Uuid;
    root_cause_code_id?: Uuid;
    public_message?: string;
    close_reason?: 'duplicate' | 'spam' | 'withdrawn' | 'merged' | 'no_response';
    info_fields?: Array<{
        [key: string]: unknown;
    }>;
};
export type CaseUpdateCreate = {
    client_id: Uuid;
    body: string;
    milestone_key?: string | null;
};
export type Task = {
    id?: Uuid;
    case_id?: Uuid;
    case_no?: string;
    title?: string;
    instructions?: string | null;
    checklist?: Array<{
        label?: string;
        done?: boolean;
    }>;
    due_at?: string | null;
    status?: 'open' | 'done' | 'cancelled' | 'declined';
};
export type TaskPage = {
    items?: Array<Task>;
    next_cursor?: string | null;
};
export type OrgSearchResults = {
    items?: Array<{
        kind?: 'conversation' | 'case' | 'contact' | 'note';
        id?: Uuid;
        title?: string;
        snippet?: string;
        score?: number;
    }>;
};
export type MembershipScope = {
    kind: 'branch' | 'team' | 'queue';
    id: Uuid;
};
export type Member = {
    membership_id?: Uuid;
    display_name?: string;
    email?: string;
    role_key?: string;
    seat_type?: 'full' | 'collaborator' | 'bpo_pooled';
    status?: string;
    mfa_enabled?: boolean;
    last_active_at?: string | null;
    title?: string | null;
    scopes?: Array<MembershipScope>;
    joined_at?: string | null;
    /**
     * `on` = at least one passkey or authenticator app; `required_not_set_up` = the role or the organisation policy requires two-step and the member has no method yet.
     */
    two_step?: 'on' | 'off' | 'required_not_set_up';
    two_step_methods?: Array<'passkey' | 'totp' | 'email_code'>;
};
export type MemberPage = {
    items?: Array<Member>;
    next_cursor?: string | null;
};
export type MemberUpdate = {
    /**
     * Giving or taking the owner role is an ownership change; only an owner may do it.
     */
    role_key?: string;
    title?: string | null;
    scopes?: Array<MembershipScope>;
};
export type ResetReason = {
    /**
     * Kept in the organisation's audit log.
     */
    reason: string;
};
export type Invitation = {
    id: Uuid;
    email: string;
    role_key: string;
    title?: string | null;
    scopes?: Array<MembershipScope>;
    /**
     * `expired` is reported for a pending invitation past `expires_at`; it is not stored.
     */
    status: 'pending' | 'expired' | 'accepted' | 'revoked';
    invited_by_name?: string | null;
    created_at?: Timestamp;
    last_sent_at?: Timestamp;
    expires_at: Timestamp;
    /**
     * Only on the create and resend responses. `failed` = the invitation exists but the email provider refused it; offer *Resend*.
     */
    delivery?: 'sent' | 'failed';
};
export type InvitationPage = {
    items?: Array<Invitation>;
    next_cursor?: string | null;
};
export type InvitationCreate = {
    email: string;
    /**
     * An active role of the organisation. Only an owner may invite an owner.
     */
    role_key: string;
    title?: string;
    scopes?: Array<MembershipScope>;
};
/**
 * A15 *Team & security* (D-164, D-166).
 */
export type SecurityPolicy = {
    two_step_required_for: 'required_roles' | 'everyone' | 'roles';
    /**
     * Extra roles that must use two-step when `two_step_required_for = roles`.
     */
    role_keys?: Array<string>;
    allowed_methods: Array<'passkey' | 'totp' | 'email_code'>;
    passkeys_required_for_admins: boolean;
    session_idle_hours: number;
    /**
     * The minimum no organisation can lower.
     */
    fixed: {
        required_roles?: Array<string>;
        always_allowed_methods?: Array<string>;
    };
    updated_at?: string | null;
};
export type SecurityPolicyUpdate = {
    two_step_required_for: 'required_roles' | 'everyone' | 'roles';
    role_keys?: Array<string>;
    /**
     * Must contain `passkey` and `totp` (otherwise `fields.allowed_methods` = `METHOD_REQUIRED`).
     */
    allowed_methods: Array<'passkey' | 'totp' | 'email_code'>;
    passkeys_required_for_admins: boolean;
    session_idle_hours: number;
};
export type SecurityPolicyPreview = {
    /**
     * Active members who would have to set up two-step at their next sign-in.
     */
    members_needing_setup: number;
};
export type SetupProposalRequest = {
    prompt: string;
    page: string;
    proposal_id?: string | null;
};
export type SetupProposal = {
    id?: Uuid;
    status?: 'proposed' | 'applied' | 'partly_applied' | 'discarded' | 'expired';
    items?: Array<{
        id?: string;
        kind?: string;
        target?: string;
        before?: {
            [key: string]: unknown;
        } | string | null;
        after?: {
            [key: string]: unknown;
        } | string | null;
        requires_mfa?: boolean;
    }>;
    expires_at?: Timestamp;
};
export type ApplyProposal = {
    item_ids: Array<string>;
};
/**
 * Company AI policy, the ceiling for every AI agent (D-157). Replaces the single agent's settings.
 */
export type AiPolicy = {
    enabled: boolean;
    max_mode: 'approve_first' | 'answer_then_review';
    confidence_floor?: number;
    always_person_topics?: Array<string>;
    always_person_case_type_ids?: Array<Uuid>;
    analysis_enabled?: boolean;
    alert_emails?: Array<string>;
    alert_membership_ids?: Array<Uuid>;
    review_target_minutes?: number;
    handoff_message_enabled?: boolean;
    auto_pause_pct?: number;
    monthly_credit_cap_micro_usd?: number | null;
    /**
     * From the plan (D-158).
     */
    readonly live_agent_limit?: number;
};
export type AiProviderUsage = {
    mode: 'when_credits_run_out' | 'always_first';
    /**
     * With always_first, use Veryheard AI credits while any are left if every company provider fails.
     */
    fallback_to_credits: boolean;
    /**
     * Optional limit on the estimated cost of calls on the company's own keys this month.
     */
    monthly_cap_micro_usd?: number | null;
    /**
     * Estimated from Veryheard's price table; the provider's invoice is what the company pays.
     */
    readonly spent_this_month_micro_usd?: number;
};
/**
 * Providers a company can bring its own key for (D-179). Clients treat unknown values as "Other provider".
 */
export type AiProviderName = 'anthropic' | 'openai' | 'google' | 'mistral';
/**
 * One of the company's own provider keys. The key itself is never returned; `key_hint` is its last four characters.
 */
export type OrgAiProvider = {
    id: Uuid;
    provider: AiProviderName;
    label?: string | null;
    key_hint: string;
    status: 'unchecked' | 'connected' | 'rejected' | 'model_unavailable' | 'out_of_quota';
    /**
     * Tasks whose model this key cannot use; they stay on Veryheard's routes.
     */
    unavailable_capabilities?: Array<string>;
    is_enabled: boolean;
    position: number;
    last_checked_at?: Timestamp | null;
    last_used_at?: Timestamp | null;
    /**
     * Veryheard's error class (for example `key_rejected`, `out_of_quota`); never the provider's message.
     */
    last_error_code?: string | null;
    created_at?: Timestamp;
};
export type AiProviderOption = {
    provider: AiProviderName;
    name: string;
    availability: 'available' | 'coming_soon';
    /**
     * The provider's page where a company creates an API key.
     */
    keys_url?: string;
    /**
     * The provider's page where a company sees its own usage and spend limits.
     */
    usage_url?: string;
};
export type AiProviderUse = {
    /**
     * draft_only = the answer check has no different provider, so AI answers wait for a person.
     */
    uses: 'veryheard' | 'org_key' | 'people_only' | 'draft_only';
    org_ai_provider_id?: Uuid | null;
    model?: string | null;
};
export type AiProviderCoverage = {
    capability: string;
    now: AiProviderUse;
    when_credits_run_out: AiProviderUse;
};
export type AiCreditState = {
    used_pct: number;
    cap_micro_usd?: number | null;
    resets_at?: Timestamp;
    exhausted: boolean;
    own_keys_in_use: boolean;
};
/**
 * Settings → AI providers (A59, D-179). Never contains a key.
 */
export type AiProviderSettings = {
    usage: AiProviderUsage;
    providers: Array<OrgAiProvider>;
    catalogue: Array<AiProviderOption>;
    /**
     * Which provider each task uses now, and what it would use once credits run out.
     */
    coverage: Array<AiProviderCoverage>;
    credits: AiCreditState;
};
export type AiProviderCreate = {
    provider: AiProviderName;
    label?: string | null;
    /**
     * The company confirms it has its own agreement with the provider and is responsible for it.
     */
    terms_confirmed: true;
};
export type AiProviderUpdate = {
    label?: string | null;
    is_enabled?: boolean;
    position?: number;
};
export type AiProviderKeyReplace = {
    api_key: string;
};
/**
 * The agent's job in plain words; 2,000 characters in all (D-153).
 */
export type AiAgentJob = {
    helps_with?: string;
    tone?: 'friendly' | 'brief' | 'formal';
    tone_note?: string;
    never?: Array<string>;
    handoff_when?: Array<string>;
};
export type AiAgentVersionInput = {
    /**
     * Job words; first names are refused (D-153).
     */
    name?: string;
    job?: AiAgentJob;
    /**
     * Customer-facing agents may use public collections only (D-154).
     */
    collection_ids?: Array<Uuid>;
    standard_sources?: Array<'profile' | 'hours' | 'branches' | 'contact_history' | 'case_status'>;
    tools?: Array<'search_knowledge' | 'get_contact_history' | 'get_case_status' | 'get_business_hours' | 'find_branch' | 'get_conversation' | 'find_similar_cases' | 'get_knowledge_gaps' | 'get_qa_checklist'>;
    mode?: 'approve_first' | 'answer_then_review';
    mode_overrides?: Array<{
        channel?: string | null;
        case_type_id?: Uuid | null;
        mode?: 'approve_first' | 'answer_then_review';
    }>;
    confidence_threshold?: number;
    extra_always_person_topics?: Array<string>;
    reviewer_membership_ids?: Array<Uuid>;
    handoff_queue_id?: Uuid | null;
    can_pass_to?: Array<Uuid>;
    monthly_credit_cap_micro_usd?: number | null;
    client_id: Uuid;
};
export type AiAgentTestRun = {
    id?: Uuid;
    agent_version?: number;
    passed?: number;
    failed?: number;
    can_publish?: boolean;
    results?: Array<{
        test_id?: Uuid;
        passed?: boolean;
        decision?: string;
        answer_excerpt?: string | null;
        reason?: string | null;
    }>;
    finished_at?: Timestamp;
};
export type AiAgentVersion = AiAgentVersionInput & {
    id?: Uuid;
    version?: number;
    status?: 'draft' | 'published' | 'superseded';
    published_at?: Timestamp | null;
    last_test_run?: AiAgentTestRun | null;
};
export type AiAgentAssignments = {
    items?: Array<{
        target: 'entrance' | 'queue';
        queue_id?: Uuid | null;
        channels: Array<'native' | 'widget' | 'whatsapp' | 'email'>;
        hours: 'any' | 'outside_business_hours' | 'queue_offline';
    }>;
};
export type AiAgent = {
    id?: Uuid;
    name?: string;
    role?: 'front_desk' | 'specialist' | 'after_hours' | 'copilot' | 'case_assistant' | 'knowledge_curator' | 'qa_reviewer';
    audience?: 'customer' | 'team';
    status?: 'draft' | 'live' | 'paused' | 'auto_paused' | 'archived';
    paused_reason?: string | null;
    live_version?: AiAgentVersion | null;
    draft_version?: AiAgentVersion | null;
    assignments?: AiAgentAssignments;
    last_7_days?: {
        conversations?: number;
        sent_on_its_own?: number;
        drafts_sent?: number;
        handoffs?: number;
        corrected_or_flagged_pct?: number;
        credits_micro_usd?: number;
    };
};
export type AiAgentPage = {
    items?: Array<AiAgent>;
    live_count?: number;
    live_limit?: number;
    next_cursor?: string | null;
};
export type AiAgentCreate = {
    role: 'front_desk' | 'specialist' | 'after_hours' | 'copilot' | 'case_assistant' | 'knowledge_curator' | 'qa_reviewer';
    name: string;
    /**
     * Optional plain-words description; Veryheard AI proposes the first draft from it (D-106 pattern).
     */
    description?: string;
    client_id: Uuid;
};
export type AiAgentStatusChange = {
    status: 'live' | 'paused' | 'archived';
    reason?: string;
};
export type AiAgentTest = {
    id?: Uuid;
    question: string;
    channel?: 'native' | 'widget' | 'whatsapp';
    expect: 'answers' | 'asks' | 'passes_to' | 'hands_off';
    must_mention?: Array<string>;
    must_not_mention?: Array<string>;
    passes_to_agent_id?: Uuid | null;
    /**
     * Suggested by Veryheard AI and not kept yet.
     */
    readonly suggested?: boolean;
};
export type AiAgentTestPage = {
    items?: Array<AiAgentTest>;
};
export type AiAgentTryRequest = {
    question: string;
    channel?: 'native' | 'widget' | 'whatsapp';
    version?: 'draft' | 'live';
};
export type AiClaimSource = {
    source_kind?: 'kb_article_version' | 'profile' | 'settings' | 'message' | 'case_event' | 'info_request';
    source_id?: string;
    title?: string;
    collection_id?: Uuid | null;
    score?: number | null;
};
export type AiAgentStep = {
    step_no?: number;
    kind?: 'search' | 'tool' | 'check' | 'decision';
    /**
     * For a search, the query; for a tool, its name; for a check, its result and reason.
     */
    summary?: string;
    sources?: Array<AiClaimSource>;
};
export type AiAgentTryResult = {
    decision?: 'send' | 'draft' | 'ask' | 'transfer' | 'handoff';
    answer?: string | null;
    sources?: Array<AiClaimSource>;
    confidence?: number;
    transfer_to_agent_id?: Uuid | null;
    handoff_reason?: string | null;
    steps?: Array<AiAgentStep>;
};
/**
 * An AI draft or an AI answer sent for a company (D-147). Staff only.
 */
export type AiReply = {
    id?: Uuid;
    conversation_id?: Uuid;
    ai_agent_id?: Uuid;
    agent_name?: string;
    agent_version?: number;
    status?: 'drafted' | 'sent' | 'sent_by_agent' | 'discarded' | 'superseded' | 'expired';
    body?: string;
    sources?: Array<AiClaimSource>;
    confidence?: number;
    topic?: string | null;
    message_id?: Uuid | null;
    review_outcome?: 'approved' | 'corrected' | 'flagged' | null;
    review_due_at?: Timestamp | null;
    /**
     * WhatsApp customer service window end, when relevant.
     */
    window_closes_at?: Timestamp | null;
    created_at?: Timestamp;
};
export type AiReplyPage = {
    items?: Array<AiReply>;
    next_cursor?: string | null;
};
export type AiDraftSend = {
    /**
     * Edited text; omit to send the draft unchanged.
     */
    body?: string;
    client_id: Uuid;
};
export type AiReview = {
    outcome: 'approved' | 'corrected' | 'flagged';
    /**
     * Required for flagged (wrong, out_of_date, tone, should_have_handed_off, other).
     */
    reason?: string;
    /**
     * Required for corrected; sent as a new public reply.
     */
    correction?: {
        body?: string;
        client_id?: Uuid;
    };
};
export type AiAgentTrace = {
    ai_agent_id?: Uuid;
    agent_name?: string;
    agent_version?: number;
    analysis?: {
        [key: string]: unknown;
    };
    steps?: Array<AiAgentStep>;
    decision?: string;
    decision_reason?: string;
};
/**
 * A Case assistant or Knowledge curator suggestion (D-160). Staff only; applied only through the normal commands.
 */
export type AiSuggestion = {
    id?: Uuid;
    ai_agent_id?: Uuid;
    kind?: 'case_fields' | 'duplicate' | 'related_case' | 'task_briefing' | 'article_draft' | 'article_stale';
    target_kind?: 'conversation' | 'case' | 'task' | 'kb_article';
    target_id?: Uuid;
    payload?: {
        [key: string]: unknown;
    };
    sources?: Array<AiClaimSource>;
    status?: 'proposed' | 'applied' | 'dismissed' | 'expired';
    created_at?: Timestamp;
};
export type AiSuggestionPage = {
    items?: Array<AiSuggestion>;
    next_cursor?: string | null;
};
export type AiSuggestionDecision = {
    decision: 'apply' | 'dismiss';
    /**
     * Edited values to apply instead of the suggested ones.
     */
    values?: {
        [key: string]: unknown;
    };
};
export type QaChecklist = {
    id?: Uuid;
    name: string;
    criteria: Array<{
        id?: string;
        text: string;
        weight?: number;
    }>;
    queue_ids?: Array<Uuid>;
    case_type_ids?: Array<Uuid>;
    sample_pct?: number;
    min_per_week?: number;
    is_active?: boolean;
};
export type QaChecklistPage = {
    items?: Array<QaChecklist>;
};
/**
 * One conversation reviewed by the QA reviewer (D-160). Never names or ranks a staff member.
 */
export type QaReview = {
    id?: Uuid;
    conversation_id?: Uuid;
    checklist_id?: Uuid;
    answered_by_ai?: boolean;
    scores?: Array<{
        criterion_id?: string;
        score?: 'met' | 'partly' | 'not_met' | 'not_applicable';
        evidence_message_ids?: Array<Uuid>;
    }>;
    status?: 'proposed' | 'confirmed' | 'disputed';
    created_at?: Timestamp;
};
export type QaReviewPage = {
    items?: Array<QaReview>;
    /**
     * Share meeting each criterion, grouped only by queue, channel, case type or AI agent.
     */
    summary?: {
        [key: string]: unknown;
    };
    next_cursor?: string | null;
};
export type QaReviewDecision = {
    status: 'confirmed' | 'disputed';
    note?: string;
};
/**
 * Staff-only analysis of an inbound message (D-149).
 */
export type AiMessageAnalysis = {
    message_id?: Uuid;
    intent?: string;
    topic?: string | null;
    case_type_id?: Uuid | null;
    urgency?: 'low' | 'normal' | 'high' | 'urgent';
    sentiment?: 'calm' | 'frustrated' | 'angry';
    related_case_ids?: Array<Uuid>;
    missing_details?: Array<string>;
    needs_person?: boolean;
    needs_person_reason?: string | null;
    suggested_queue_id?: Uuid | null;
};
export type AiMessageAnalysisList = {
    items?: Array<AiMessageAnalysis>;
};
export type KbArticle = {
    id?: Uuid;
    title?: string;
    audience?: 'public' | 'internal' | 'bpo';
    ai_answer_mode?: 'draft_only' | 'may_answer';
    status?: 'draft' | 'published' | 'archived';
    case_type_ids?: Array<Uuid>;
    collection_ids?: Array<Uuid>;
    current_version?: number | null;
    review_by?: string | null;
    body?: string;
    updated_at?: Timestamp;
};
export type KbArticlePage = {
    items?: Array<KbArticle>;
    next_cursor?: string | null;
};
export type KbArticleUpsert = {
    title: string;
    audience: 'public' | 'internal' | 'bpo';
    /**
     * may_answer needs ai.manage at aal2 and audience public.
     */
    ai_answer_mode?: 'draft_only' | 'may_answer';
    /**
     * At least one; a public collection accepts public articles only (D-154).
     */
    collection_ids?: Array<Uuid>;
    case_type_ids?: Array<Uuid>;
    review_by?: string | null;
    body: string;
    client_id: Uuid;
};
export type KbSourceCreate = {
    kind: 'url' | 'file';
    /**
     * Must be on a verified domain of the organisation.
     */
    url?: string;
    upload_id?: Uuid;
    collection_id?: Uuid;
};
export type KbSource = {
    id?: Uuid;
    kind?: 'url' | 'file';
    status?: 'pending' | 'extracted' | 'failed';
    draft_article_ids?: Array<Uuid>;
    last_checked_at?: Timestamp | null;
};
export type KbCollection = {
    id?: Uuid;
    name?: string;
    description?: string;
    audience?: 'public' | 'internal';
    article_count?: number;
    used_by_agent_ids?: Array<Uuid>;
};
export type KbCollectionPage = {
    items?: Array<KbCollection>;
};
export type KbCollectionUpsert = {
    id?: Uuid;
    name: string;
    description?: string;
    audience: 'public' | 'internal';
    client_id: Uuid;
};
export type Money = {
    /**
     * Amount in the currency's minor unit (D-024).
     */
    amount_minor: number;
    currency: string;
};
export type BillingSummary = {
    plan_key?: string;
    status?: 'trialing' | 'active' | 'past_due' | 'restricted' | 'cancelled';
    trial_ends_at?: string | null;
    current_period_end?: string | null;
    currency?: string;
    seats?: {
        full_in_use?: number;
        full_included?: number;
        full_paid_extra?: number;
        collaborators_in_use?: number;
        collaborators_free?: number;
    };
    usage?: Array<{
        meter?: string;
        used?: number;
        included?: number;
    }>;
    projected_charge?: Money;
};
export type CheckoutRequest = {
    plan_key: string;
    currency: string;
    interval: 'month' | 'year';
};
export type RedirectUrl = {
    url: string;
};
export type WidgetConfig = {
    company?: CompanyCard;
    greeting?: string;
    open_now?: boolean | null;
    turnstile_site_key?: string;
};
export type WidgetSessionCreate = {
    widget_key: string;
    client_id: Uuid;
    display_name?: string;
    email?: string;
};
export type WidgetSession = {
    conversation_id?: Uuid;
};
export type PlatformOrganisation = {
    id?: Uuid;
    display_name?: string;
    kind?: string;
    status?: string;
    claim_status?: string;
    plan_key?: string | null;
    market?: string;
    verification_status?: string;
};
export type PlatformOrganisationPage = {
    items?: Array<PlatformOrganisation>;
    next_cursor?: string | null;
};
export type OrgCreate = {
    display_name: string;
    country_code: string;
    timezone?: string;
    owner_email: string;
    plan_key?: string;
};
export type PlatformStaffAdd = {
    email: string;
    /**
     * `root` cannot be granted through the API in M1 (granting `root` needs a second root, M13).
     */
    roles: Array<'platform_support' | 'trust_reviewer' | 'platform_finance' | 'security_privacy' | 'product_ops'>;
};
export type PlatformStaff = {
    user_id: Uuid;
    display_name?: string | null;
    email?: string | null;
    roles: Array<string>;
    is_active: boolean;
    two_step_enrolled?: boolean;
    added_at?: Timestamp;
};
export type SupportAccessRequest = {
    org_id: Uuid;
    object_kind: 'org' | 'case' | 'conversation';
    object_id?: Uuid;
    reason: string;
    ticket_ref?: string;
    duration_minutes: number;
};
export type SupportAccessGrant = {
    id?: Uuid;
    status?: 'pending' | 'active' | 'expired' | 'revoked';
    expires_at?: Timestamp;
};
export type FlagUpdate = {
    default_on: boolean;
    rules?: Array<{
        [key: string]: unknown;
    }>;
    reason: string;
};
/**
 * Company AI policy, the ceiling for every AI agent (D-157). Replaces the single agent's settings.
 */
export type AiPolicyWritable = {
    enabled: boolean;
    max_mode: 'approve_first' | 'answer_then_review';
    confidence_floor?: number;
    always_person_topics?: Array<string>;
    always_person_case_type_ids?: Array<Uuid>;
    analysis_enabled?: boolean;
    alert_emails?: Array<string>;
    alert_membership_ids?: Array<Uuid>;
    review_target_minutes?: number;
    handoff_message_enabled?: boolean;
    auto_pause_pct?: number;
    monthly_credit_cap_micro_usd?: number | null;
};
export type AiProviderUsageWritable = {
    mode: 'when_credits_run_out' | 'always_first';
    /**
     * With always_first, use Veryheard AI credits while any are left if every company provider fails.
     */
    fallback_to_credits: boolean;
    /**
     * Optional limit on the estimated cost of calls on the company's own keys this month.
     */
    monthly_cap_micro_usd?: number | null;
};
/**
 * Settings → AI providers (A59, D-179). Never contains a key.
 */
export type AiProviderSettingsWritable = {
    usage: AiProviderUsageWritable;
    providers: Array<OrgAiProvider>;
    catalogue: Array<AiProviderOption>;
    /**
     * Which provider each task uses now, and what it would use once credits run out.
     */
    coverage: Array<AiProviderCoverage>;
    credits: AiCreditState;
};
export type AiProviderCreateWritable = {
    provider: AiProviderName;
    /**
     * Sent once over HTTPS, checked, stored in Vault, never returned or logged.
     */
    api_key: string;
    label?: string | null;
    /**
     * The company confirms it has its own agreement with the provider and is responsible for it.
     */
    terms_confirmed: true;
};
export type AiAgentTestWritable = {
    id?: Uuid;
    question: string;
    channel?: 'native' | 'widget' | 'whatsapp';
    expect: 'answers' | 'asks' | 'passes_to' | 'hands_off';
    must_mention?: Array<string>;
    must_not_mention?: Array<string>;
    passes_to_agent_id?: Uuid | null;
};
export type AiAgentTestPageWritable = {
    items?: Array<AiAgentTestWritable>;
};
export type Handle = string;
/**
 * Cloudflare Turnstile token, verified server-side and single use (D-120).
 */
export type TurnstileToken = string;
/**
 * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
 */
export type IdempotencyKey = string;
export type DeviceId = string;
/**
 * A passkey or authenticator factor id as Supabase Auth reports it in `GET /v1/me/security`.
 */
export type FactorId = string;
/**
 * A Supabase Auth session id (the JWT's `session_id`), as listed by `GET /v1/me/sessions`.
 */
export type AuthSessionId = string;
/**
 * Opaque cursor from `next_cursor`.
 */
export type Cursor = string;
export type Limit = number;
export type RecoveryRequestId = string;
export type OrgId = string;
export type ConversationId = string;
export type MessageId = string;
export type AttachmentId = string;
export type CaseId = string;
export type RequestId = string;
export type SessionId = string;
export type DraftId = string;
/**
 * Case-link token (32 random bytes, base64url); stored hashed.
 */
export type ClaimToken = string;
export type ClaimId = string;
export type MembershipId = string;
export type InvitationId = string;
export type ProposalId = string;
export type AiProviderId = string;
export type AgentId = string;
export type AiReplyId = string;
export type SuggestionId = string;
export type QaReviewId = string;
export type ArticleId = string;
export type WidgetKey = string;
export type FlagKey = string;
export type GetHealthData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/health';
};
export type GetHealthErrors = {
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type GetHealthError = GetHealthErrors[keyof GetHealthErrors];
export type GetHealthResponses = {
    /**
     * Healthy.
     */
    200: {
        status?: string;
        db?: string;
        queues?: string;
        jwks?: string;
        version?: string;
    };
};
export type GetHealthResponse = GetHealthResponses[keyof GetHealthResponses];
export type GetAppConfigData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/public/app-config';
};
export type GetAppConfigErrors = {
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type GetAppConfigError = GetAppConfigErrors[keyof GetAppConfigErrors];
export type GetAppConfigResponses = {
    /**
     * Config.
     */
    200: AppConfig;
};
export type GetAppConfigResponse = GetAppConfigResponses[keyof GetAppConfigResponses];
export type GetPublicCompanyData = {
    body?: never;
    path: {
        handle: string;
    };
    query?: never;
    url: '/v1/public/companies/{handle}';
};
export type GetPublicCompanyErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type GetPublicCompanyError = GetPublicCompanyErrors[keyof GetPublicCompanyErrors];
export type GetPublicCompanyResponses = {
    /**
     * Public profile; unclaimed companies only when listed (D-078).
     */
    200: CompanyPublic;
};
export type GetPublicCompanyResponse = GetPublicCompanyResponses[keyof GetPublicCompanyResponses];
export type ListIndustriesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/public/industries';
};
export type ListIndustriesErrors = {
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type ListIndustriesError = ListIndustriesErrors[keyof ListIndustriesErrors];
export type ListIndustriesResponses = {
    /**
     * Industries in display order.
     */
    200: IndustryList;
};
export type ListIndustriesResponse = ListIndustriesResponses[keyof ListIndustriesResponses];
export type ReportNotMeFromEmailData = {
    body: TokenBody;
    headers: {
        /**
         * Cloudflare Turnstile token, verified server-side and single use (D-120).
         */
        'CF-Turnstile-Token': string;
    };
    path?: never;
    query?: never;
    url: '/v1/public/security/not-me';
};
export type ReportNotMeFromEmailErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The link has expired (`LINK_EXPIRED`).
     */
    410: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type ReportNotMeFromEmailError = ReportNotMeFromEmailErrors[keyof ReportNotMeFromEmailErrors];
export type ReportNotMeFromEmailResponses = {
    /**
     * Recorded; the account's sessions are signed out and recovery is locked for 24 hours.
     */
    204: void;
};
export type ReportNotMeFromEmailResponse = ReportNotMeFromEmailResponses[keyof ReportNotMeFromEmailResponses];
export type PreviewInvitationData = {
    body: TokenBody;
    path?: never;
    query?: never;
    url: '/v1/public/invitations/preview';
};
export type PreviewInvitationErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type PreviewInvitationError = PreviewInvitationErrors[keyof PreviewInvitationErrors];
export type PreviewInvitationResponses = {
    /**
     * Preview.
     */
    200: InvitationPreview;
};
export type PreviewInvitationResponse = PreviewInvitationResponses[keyof PreviewInvitationResponses];
export type AcceptInvitationData = {
    body: TokenBody;
    path?: never;
    query?: never;
    url: '/v1/invitations/accept';
};
export type AcceptInvitationErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * The link has expired (`LINK_EXPIRED`).
     */
    410: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type AcceptInvitationError = AcceptInvitationErrors[keyof AcceptInvitationErrors];
export type AcceptInvitationResponses = {
    /**
     * Joined.
     */
    200: InvitationAcceptResult;
};
export type AcceptInvitationResponse = AcceptInvitationResponses[keyof AcceptInvitationResponses];
export type SignUpOrganisationData = {
    body: OrgSignUp;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
        /**
         * Cloudflare Turnstile token, verified server-side and single use (D-120).
         */
        'CF-Turnstile-Token': string;
    };
    path?: never;
    query?: never;
    url: '/v1/sign-up/organisations';
};
export type SignUpOrganisationErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type SignUpOrganisationError = SignUpOrganisationErrors[keyof SignUpOrganisationErrors];
export type SignUpOrganisationResponses = {
    /**
     * Created; the caller is its owner.
     */
    201: OrgSignUpResult;
};
export type SignUpOrganisationResponse = SignUpOrganisationResponses[keyof SignUpOrganisationResponses];
export type GetMeData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me';
};
export type GetMeErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type GetMeError = GetMeErrors[keyof GetMeErrors];
export type GetMeResponses = {
    /**
     * Current identity.
     */
    200: Me;
};
export type GetMeResponse = GetMeResponses[keyof GetMeResponses];
export type UpdateMeData = {
    body: ProfileUpdate;
    path?: never;
    query?: never;
    url: '/v1/me';
};
export type UpdateMeErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type UpdateMeError = UpdateMeErrors[keyof UpdateMeErrors];
export type UpdateMeResponses = {
    /**
     * Updated profile.
     */
    200: Profile;
};
export type UpdateMeResponse = UpdateMeResponses[keyof UpdateMeResponses];
export type GetNeedsYouData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/needs-you';
};
export type GetNeedsYouErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type GetNeedsYouError = GetNeedsYouErrors[keyof GetNeedsYouErrors];
export type GetNeedsYouResponses = {
    /**
     * Cards.
     */
    200: {
        items?: Array<NeedsYouCard>;
    };
};
export type GetNeedsYouResponse = GetNeedsYouResponses[keyof GetNeedsYouResponses];
export type RegisterDeviceData = {
    body: DeviceCreate;
    path?: never;
    query?: never;
    url: '/v1/me/devices';
};
export type RegisterDeviceErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type RegisterDeviceError = RegisterDeviceErrors[keyof RegisterDeviceErrors];
export type RegisterDeviceResponses = {
    /**
     * Registered (idempotent on token).
     */
    200: Device;
};
export type RegisterDeviceResponse = RegisterDeviceResponses[keyof RegisterDeviceResponses];
export type UnregisterDeviceData = {
    body?: never;
    path: {
        device_id: string;
    };
    query?: never;
    url: '/v1/me/devices/{device_id}';
};
export type UnregisterDeviceErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type UnregisterDeviceError = UnregisterDeviceErrors[keyof UnregisterDeviceErrors];
export type UnregisterDeviceResponses = {
    /**
     * Removed.
     */
    204: void;
};
export type UnregisterDeviceResponse = UnregisterDeviceResponses[keyof UnregisterDeviceResponses];
export type GetNotificationPreferencesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/notification-preferences';
};
export type GetNotificationPreferencesResponses = {
    /**
     * Preferences.
     */
    200: NotificationPreferences;
};
export type GetNotificationPreferencesResponse = GetNotificationPreferencesResponses[keyof GetNotificationPreferencesResponses];
export type SetNotificationPreferencesData = {
    body: NotificationPreferences;
    path?: never;
    query?: never;
    url: '/v1/me/notification-preferences';
};
export type SetNotificationPreferencesErrors = {
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SetNotificationPreferencesError = SetNotificationPreferencesErrors[keyof SetNotificationPreferencesErrors];
export type SetNotificationPreferencesResponses = {
    /**
     * Saved.
     */
    200: NotificationPreferences;
};
export type SetNotificationPreferencesResponse = SetNotificationPreferencesResponses[keyof SetNotificationPreferencesResponses];
export type RequestDataExportData = {
    body?: never;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path?: never;
    query?: never;
    url: '/v1/me/data-export';
};
export type RequestDataExportErrors = {
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type RequestDataExportError = RequestDataExportErrors[keyof RequestDataExportErrors];
export type RequestDataExportResponses = {
    /**
     * Accepted.
     */
    202: PrivacyRequest;
};
export type RequestDataExportResponse = RequestDataExportResponses[keyof RequestDataExportResponses];
export type CancelAccountDeletionData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/deletion';
};
export type CancelAccountDeletionErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type CancelAccountDeletionError = CancelAccountDeletionErrors[keyof CancelAccountDeletionErrors];
export type CancelAccountDeletionResponses = {
    /**
     * Cancelled.
     */
    204: void;
};
export type CancelAccountDeletionResponse = CancelAccountDeletionResponses[keyof CancelAccountDeletionResponses];
export type RequestAccountDeletionData = {
    body?: ReasonBody;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path?: never;
    query?: never;
    url: '/v1/me/deletion';
};
export type RequestAccountDeletionResponses = {
    /**
     * Scheduled.
     */
    202: PrivacyRequest;
};
export type RequestAccountDeletionResponse = RequestAccountDeletionResponses[keyof RequestAccountDeletionResponses];
export type GetMySecurityData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/security';
};
export type GetMySecurityErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type GetMySecurityError = GetMySecurityErrors[keyof GetMySecurityErrors];
export type GetMySecurityResponses = {
    /**
     * Security overview.
     */
    200: SecurityOverview;
};
export type GetMySecurityResponse = GetMySecurityResponses[keyof GetMySecurityResponses];
export type CreateBackupCodesData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/security/backup-codes';
};
export type CreateBackupCodesErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type CreateBackupCodesError = CreateBackupCodesErrors[keyof CreateBackupCodesErrors];
export type CreateBackupCodesResponses = {
    /**
     * The new set, shown once.
     */
    201: BackupCodeSet;
};
export type CreateBackupCodesResponse = CreateBackupCodesResponses[keyof CreateBackupCodesResponses];
export type VerifyBackupCodeData = {
    body: CodeBody;
    path?: never;
    query?: never;
    url: '/v1/me/security/backup-codes/verify';
};
export type VerifyBackupCodeErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type VerifyBackupCodeError = VerifyBackupCodeErrors[keyof VerifyBackupCodeErrors];
export type VerifyBackupCodeResponses = {
    /**
     * Accepted for this session.
     */
    200: StepUpResult;
};
export type VerifyBackupCodeResponse = VerifyBackupCodeResponses[keyof VerifyBackupCodeResponses];
export type SendEmailStepUpCodeData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/security/email-code';
};
export type SendEmailStepUpCodeErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type SendEmailStepUpCodeError = SendEmailStepUpCodeErrors[keyof SendEmailStepUpCodeErrors];
export type SendEmailStepUpCodeResponses = {
    /**
     * Sent.
     */
    201: EmailStepUpChallenge;
};
export type SendEmailStepUpCodeResponse = SendEmailStepUpCodeResponses[keyof SendEmailStepUpCodeResponses];
export type VerifyEmailStepUpCodeData = {
    body: EmailStepUpVerify;
    path?: never;
    query?: never;
    url: '/v1/me/security/email-code/verify';
};
export type VerifyEmailStepUpCodeErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * The link has expired (`LINK_EXPIRED`).
     */
    410: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type VerifyEmailStepUpCodeError = VerifyEmailStepUpCodeErrors[keyof VerifyEmailStepUpCodeErrors];
export type VerifyEmailStepUpCodeResponses = {
    /**
     * Passed.
     */
    200: StepUpResult;
};
export type VerifyEmailStepUpCodeResponse = VerifyEmailStepUpCodeResponses[keyof VerifyEmailStepUpCodeResponses];
export type RemoveMyTwoStepMethodData = {
    body?: never;
    path: {
        /**
         * A passkey or authenticator factor id as Supabase Auth reports it in `GET /v1/me/security`.
         */
        factor_id: string;
    };
    query?: never;
    url: '/v1/me/security/factors/{factor_id}';
};
export type RemoveMyTwoStepMethodErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type RemoveMyTwoStepMethodError = RemoveMyTwoStepMethodErrors[keyof RemoveMyTwoStepMethodErrors];
export type RemoveMyTwoStepMethodResponses = {
    /**
     * Removed.
     */
    204: void;
};
export type RemoveMyTwoStepMethodResponse = RemoveMyTwoStepMethodResponses[keyof RemoveMyTwoStepMethodResponses];
export type SetMyPasswordData = {
    body: PasswordChange;
    path?: never;
    query?: never;
    url: '/v1/me/password';
};
export type SetMyPasswordErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type SetMyPasswordError = SetMyPasswordErrors[keyof SetMyPasswordErrors];
export type SetMyPasswordResponses = {
    /**
     * Changed; every other session is signed out.
     */
    204: void;
};
export type SetMyPasswordResponse = SetMyPasswordResponses[keyof SetMyPasswordResponses];
export type ListMySessionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/sessions';
};
export type ListMySessionsErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type ListMySessionsError = ListMySessionsErrors[keyof ListMySessionsErrors];
export type ListMySessionsResponses = {
    /**
     * Sessions, current first.
     */
    200: AuthSessionList;
};
export type ListMySessionsResponse = ListMySessionsResponses[keyof ListMySessionsResponses];
export type SignOutMySessionData = {
    body?: never;
    path: {
        /**
         * A Supabase Auth session id (the JWT's `session_id`), as listed by `GET /v1/me/sessions`.
         */
        auth_session_id: string;
    };
    query?: never;
    url: '/v1/me/sessions/{auth_session_id}';
};
export type SignOutMySessionErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type SignOutMySessionError = SignOutMySessionErrors[keyof SignOutMySessionErrors];
export type SignOutMySessionResponses = {
    /**
     * Signed out.
     */
    204: void;
};
export type SignOutMySessionResponse = SignOutMySessionResponses[keyof SignOutMySessionResponses];
export type SignOutMyOtherSessionsData = {
    body?: never;
    path?: never;
    query?: never;
    url: '/v1/me/sessions/sign-out-others';
};
export type SignOutMyOtherSessionsErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type SignOutMyOtherSessionsError = SignOutMyOtherSessionsErrors[keyof SignOutMyOtherSessionsErrors];
export type SignOutMyOtherSessionsResponses = {
    /**
     * Every other session ended.
     */
    204: void;
};
export type SignOutMyOtherSessionsResponse = SignOutMyOtherSessionsResponses[keyof SignOutMyOtherSessionsResponses];
export type ListMySecurityEventsData = {
    body?: never;
    path?: never;
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/me/security-events';
};
export type ListMySecurityEventsErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type ListMySecurityEventsError = ListMySecurityEventsErrors[keyof ListMySecurityEventsErrors];
export type ListMySecurityEventsResponses = {
    /**
     * Events. Only the caller's own.
     */
    200: SecurityEventPage;
};
export type ListMySecurityEventsResponse = ListMySecurityEventsResponses[keyof ListMySecurityEventsResponses];
export type StartRecoveryData = {
    body?: never;
    headers: {
        /**
         * Cloudflare Turnstile token, verified server-side and single use (D-120).
         */
        'CF-Turnstile-Token': string;
    };
    path?: never;
    query?: never;
    url: '/v1/me/recovery';
};
export type StartRecoveryErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type StartRecoveryError = StartRecoveryErrors[keyof StartRecoveryErrors];
export type StartRecoveryResponses = {
    /**
     * Code sent.
     */
    201: RecoveryRequest;
};
export type StartRecoveryResponse = StartRecoveryResponses[keyof StartRecoveryResponses];
export type VerifyRecoveryData = {
    body: RecoveryVerify;
    path?: never;
    query?: never;
    url: '/v1/me/recovery/verify';
};
export type VerifyRecoveryErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * The link has expired (`LINK_EXPIRED`).
     */
    410: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type VerifyRecoveryError = VerifyRecoveryErrors[keyof VerifyRecoveryErrors];
export type VerifyRecoveryResponses = {
    /**
     * Completed or waiting.
     */
    200: RecoveryRequest;
};
export type VerifyRecoveryResponse = VerifyRecoveryResponses[keyof VerifyRecoveryResponses];
export type ReportNotMeData = {
    body?: NotMeReport;
    path?: never;
    query?: never;
    url: '/v1/me/recovery/not-me';
};
export type ReportNotMeErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type ReportNotMeError = ReportNotMeErrors[keyof ReportNotMeErrors];
export type ReportNotMeResponses = {
    /**
     * Recorded.
     */
    204: void;
};
export type ReportNotMeResponse = ReportNotMeResponses[keyof ReportNotMeResponses];
export type CancelRecoveryData = {
    body?: never;
    path: {
        recovery_request_id: string;
    };
    query?: never;
    url: '/v1/me/recovery/{recovery_request_id}';
};
export type CancelRecoveryErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type CancelRecoveryError = CancelRecoveryErrors[keyof CancelRecoveryErrors];
export type CancelRecoveryResponses = {
    /**
     * Cancelled; writes a `recovery_cancelled` security event.
     */
    204: void;
};
export type CancelRecoveryResponse = CancelRecoveryResponses[keyof CancelRecoveryResponses];
export type SearchData = {
    body?: never;
    path?: never;
    query: {
        q: string;
        scope?: 'all' | 'companies' | 'chats' | 'cases';
        /**
         * Rounded device latitude, sent only with this request; never stored (D-095, D-119).
         */
        lat?: number;
        lng?: number;
        limit?: number;
    };
    url: '/v1/search';
};
export type SearchErrors = {
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type SearchError = SearchErrors[keyof SearchErrors];
export type SearchResponses = {
    /**
     * Grouped results; unclaimed listed companies after claimed ones (D-078).
     */
    200: SearchResults;
};
export type SearchResponse = SearchResponses[keyof SearchResponses];
export type GetCompanyData = {
    body?: never;
    path: {
        handle: string;
    };
    query?: never;
    url: '/v1/companies/{handle}';
};
export type GetCompanyErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetCompanyError = GetCompanyErrors[keyof GetCompanyErrors];
export type GetCompanyResponses = {
    /**
     * Profile.
     */
    200: CompanyPublic;
};
export type GetCompanyResponse = GetCompanyResponses[keyof GetCompanyResponses];
export type UnblockCompanyData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/companies/{org_id}/block';
};
export type UnblockCompanyResponses = {
    /**
     * Unblocked.
     */
    204: void;
};
export type UnblockCompanyResponse = UnblockCompanyResponses[keyof UnblockCompanyResponses];
export type BlockCompanyData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/companies/{org_id}/block';
};
export type BlockCompanyErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type BlockCompanyError = BlockCompanyErrors[keyof BlockCompanyErrors];
export type BlockCompanyResponses = {
    /**
     * Blocked.
     */
    204: void;
};
export type BlockCompanyResponse = BlockCompanyResponses[keyof BlockCompanyResponses];
export type SubmitReportData = {
    body: ReportCreate;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path?: never;
    query?: never;
    url: '/v1/reports';
};
export type SubmitReportErrors = {
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type SubmitReportError = SubmitReportErrors[keyof SubmitReportErrors];
export type SubmitReportResponses = {
    /**
     * Reference number.
     */
    201: ReportResult;
};
export type SubmitReportResponse = SubmitReportResponses[keyof SubmitReportResponses];
export type ListMyConversationsData = {
    body?: never;
    path?: never;
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
        archived?: boolean;
    };
    url: '/v1/conversations';
};
export type ListMyConversationsErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
};
export type ListMyConversationsError = ListMyConversationsErrors[keyof ListMyConversationsErrors];
export type ListMyConversationsResponses = {
    /**
     * Page of conversations.
     */
    200: ConversationSummaryPage;
};
export type ListMyConversationsResponse = ListMyConversationsResponses[keyof ListMyConversationsResponses];
export type StartConversationData = {
    body: ConversationStart;
    path?: never;
    query?: never;
    url: '/v1/conversations';
};
export type StartConversationErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type StartConversationError = StartConversationErrors[keyof StartConversationErrors];
export type StartConversationResponses = {
    /**
     * Existing conversation.
     */
    200: Conversation;
    /**
     * New conversation.
     */
    201: Conversation;
};
export type StartConversationResponse = StartConversationResponses[keyof StartConversationResponses];
export type GetConversationData = {
    body?: never;
    path: {
        conversation_id: string;
    };
    query?: never;
    url: '/v1/conversations/{conversation_id}';
};
export type GetConversationErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetConversationError = GetConversationErrors[keyof GetConversationErrors];
export type GetConversationResponses = {
    /**
     * Conversation.
     */
    200: Conversation;
};
export type GetConversationResponse = GetConversationResponses[keyof GetConversationResponses];
export type SetConversationPrefsData = {
    body: ConversationPrefs;
    path: {
        conversation_id: string;
    };
    query?: never;
    url: '/v1/conversations/{conversation_id}';
};
export type SetConversationPrefsErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type SetConversationPrefsError = SetConversationPrefsErrors[keyof SetConversationPrefsErrors];
export type SetConversationPrefsResponses = {
    /**
     * Updated.
     */
    200: Conversation;
};
export type SetConversationPrefsResponse = SetConversationPrefsResponses[keyof SetConversationPrefsResponses];
export type ListMessagesData = {
    body?: never;
    path: {
        conversation_id: string;
    };
    query?: {
        after_seq?: number;
        before_seq?: number;
        limit?: number;
    };
    url: '/v1/conversations/{conversation_id}/messages';
};
export type ListMessagesErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type ListMessagesError = ListMessagesErrors[keyof ListMessagesErrors];
export type ListMessagesResponses = {
    /**
     * Messages ordered by `seq`.
     */
    200: MessagePage;
};
export type ListMessagesResponse = ListMessagesResponses[keyof ListMessagesResponses];
export type SendMessageData = {
    body: MessageCreate;
    path: {
        conversation_id: string;
    };
    query?: never;
    url: '/v1/conversations/{conversation_id}/messages';
};
export type SendMessageErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type SendMessageError = SendMessageErrors[keyof SendMessageErrors];
export type SendMessageResponses = {
    /**
     * Replay of an earlier send.
     */
    200: Message;
    /**
     * Sent.
     */
    201: Message;
};
export type SendMessageResponse = SendMessageResponses[keyof SendMessageResponses];
export type MarkReadData = {
    body: ReadUpTo;
    path: {
        conversation_id: string;
    };
    query?: never;
    url: '/v1/conversations/{conversation_id}/read';
};
export type MarkReadErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type MarkReadError = MarkReadErrors[keyof MarkReadErrors];
export type MarkReadResponses = {
    /**
     * Saved.
     */
    204: void;
};
export type MarkReadResponse = MarkReadResponses[keyof MarkReadResponses];
export type UnsendMessageData = {
    body?: never;
    path: {
        message_id: string;
    };
    query?: never;
    url: '/v1/messages/{message_id}';
};
export type UnsendMessageErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type UnsendMessageError = UnsendMessageErrors[keyof UnsendMessageErrors];
export type UnsendMessageResponses = {
    /**
     * Removed.
     */
    204: void;
};
export type UnsendMessageResponse = UnsendMessageResponses[keyof UnsendMessageResponses];
export type EditMessageData = {
    body: MessageEdit;
    path: {
        message_id: string;
    };
    query?: never;
    url: '/v1/messages/{message_id}';
};
export type EditMessageErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type EditMessageError = EditMessageErrors[keyof EditMessageErrors];
export type EditMessageResponses = {
    /**
     * Edited.
     */
    200: Message;
};
export type EditMessageResponse = EditMessageResponses[keyof EditMessageResponses];
export type SetReactionData = {
    body: ReactionSet;
    path: {
        message_id: string;
    };
    query?: never;
    url: '/v1/messages/{message_id}/reaction';
};
export type SetReactionErrors = {
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SetReactionError = SetReactionErrors[keyof SetReactionErrors];
export type SetReactionResponses = {
    /**
     * Saved.
     */
    204: void;
};
export type SetReactionResponse = SetReactionResponses[keyof SetReactionResponses];
export type CreateUploadData = {
    body: UploadCreate;
    path?: never;
    query?: never;
    url: '/v1/uploads';
};
export type CreateUploadErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type CreateUploadError = CreateUploadErrors[keyof CreateUploadErrors];
export type CreateUploadResponses = {
    /**
     * Upload ticket.
     */
    201: UploadTicket;
};
export type CreateUploadResponse = CreateUploadResponses[keyof CreateUploadResponses];
export type ConfirmUploadData = {
    body?: never;
    path: {
        attachment_id: string;
    };
    query?: never;
    url: '/v1/uploads/{attachment_id}/confirm';
};
export type ConfirmUploadErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type ConfirmUploadError = ConfirmUploadErrors[keyof ConfirmUploadErrors];
export type ConfirmUploadResponses = {
    /**
     * Attachment.
     */
    200: Attachment;
};
export type ConfirmUploadResponse = ConfirmUploadResponses[keyof ConfirmUploadResponses];
export type GetAttachmentUrlData = {
    body?: never;
    path: {
        attachment_id: string;
    };
    query?: never;
    url: '/v1/attachments/{attachment_id}/url';
};
export type GetAttachmentUrlErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type GetAttachmentUrlError = GetAttachmentUrlErrors[keyof GetAttachmentUrlErrors];
export type GetAttachmentUrlResponses = {
    /**
     * URL.
     */
    200: DownloadUrl;
};
export type GetAttachmentUrlResponse = GetAttachmentUrlResponses[keyof GetAttachmentUrlResponses];
export type ListMyCasesData = {
    body?: never;
    path?: never;
    query?: {
        filter?: 'open' | 'action_needed' | 'resolved' | 'closed';
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/cases';
};
export type ListMyCasesResponses = {
    /**
     * Page of cases.
     */
    200: CaseSummaryPage;
};
export type ListMyCasesResponse = ListMyCasesResponses[keyof ListMyCasesResponses];
export type ReportIssueData = {
    body: CaseCreate;
    path?: never;
    query?: never;
    url: '/v1/cases';
};
export type ReportIssueErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type ReportIssueError = ReportIssueErrors[keyof ReportIssueErrors];
export type ReportIssueResponses = {
    /**
     * Replay.
     */
    200: Case;
    /**
     * Created.
     */
    201: Case;
};
export type ReportIssueResponse = ReportIssueResponses[keyof ReportIssueResponses];
export type GetMyCaseData = {
    body?: never;
    path: {
        case_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}';
};
export type GetMyCaseErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetMyCaseError = GetMyCaseErrors[keyof GetMyCaseErrors];
export type GetMyCaseResponses = {
    /**
     * Case (customer view).
     */
    200: Case;
};
export type GetMyCaseResponse = GetMyCaseResponses[keyof GetMyCaseResponses];
export type GetCaseTimelineData = {
    body?: never;
    path: {
        case_id: string;
    };
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/cases/{case_id}/timeline';
};
export type GetCaseTimelineErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetCaseTimelineError = GetCaseTimelineErrors[keyof GetCaseTimelineErrors];
export type GetCaseTimelineResponses = {
    /**
     * Timeline page.
     */
    200: TimelinePage;
};
export type GetCaseTimelineResponse = GetCaseTimelineResponses[keyof GetCaseTimelineResponses];
export type AnswerInfoRequestData = {
    body: InfoAnswer;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        case_id: string;
        request_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}/info-requests/{request_id}/answer';
};
export type AnswerInfoRequestErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type AnswerInfoRequestError = AnswerInfoRequestErrors[keyof AnswerInfoRequestErrors];
export type AnswerInfoRequestResponses = {
    /**
     * Answered; the case returns to in progress when the company's setting allows (DEFAULT on).
     */
    200: Case;
};
export type AnswerInfoRequestResponse = AnswerInfoRequestResponses[keyof AnswerInfoRequestResponses];
export type RespondToResolutionData = {
    body: ResolutionResponse;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        case_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}/resolution-response';
};
export type RespondToResolutionErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type RespondToResolutionError = RespondToResolutionErrors[keyof RespondToResolutionErrors];
export type RespondToResolutionResponses = {
    /**
     * Closed (confirmed) or reopened (disputed).
     */
    200: Case;
};
export type RespondToResolutionResponse = RespondToResolutionResponses[keyof RespondToResolutionResponses];
export type ReopenCaseData = {
    body: ReasonBody;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        case_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}/reopen';
};
export type ReopenCaseErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type ReopenCaseError = ReopenCaseErrors[keyof ReopenCaseErrors];
export type ReopenCaseResponses = {
    /**
     * Reopened.
     */
    200: Case;
};
export type ReopenCaseResponse = ReopenCaseResponses[keyof ReopenCaseResponses];
export type WithdrawCaseData = {
    body?: ReasonBody;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        case_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}/withdraw';
};
export type WithdrawCaseErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type WithdrawCaseError = WithdrawCaseErrors[keyof WithdrawCaseErrors];
export type WithdrawCaseResponses = {
    /**
     * Closed as withdrawn.
     */
    200: Case;
};
export type WithdrawCaseResponse = WithdrawCaseResponses[keyof WithdrawCaseResponses];
export type RateCaseData = {
    body: RatingCreate;
    path: {
        case_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}/rating';
};
export type RateCaseErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type RateCaseError = RateCaseErrors[keyof RateCaseErrors];
export type RateCaseResponses = {
    /**
     * Saved (once per resolution cycle).
     */
    201: unknown;
};
export type SendCaseReminderData = {
    body: ClientIdBody;
    path: {
        case_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}/reminders';
};
export type SendCaseReminderErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type SendCaseReminderError = SendCaseReminderErrors[keyof SendCaseReminderErrors];
export type SendCaseReminderResponses = {
    /**
     * Reminder sent.
     */
    201: unknown;
};
export type AskCaseCompanionData = {
    body: CompanionQuestion;
    path: {
        case_id: string;
    };
    query?: never;
    url: '/v1/cases/{case_id}/companion/questions';
};
export type AskCaseCompanionErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type AskCaseCompanionError = AskCaseCompanionErrors[keyof AskCaseCompanionErrors];
export type AskCaseCompanionResponses = {
    /**
     * Answer.
     */
    200: CompanionAnswer;
};
export type AskCaseCompanionResponse = AskCaseCompanionResponses[keyof AskCaseCompanionResponses];
export type ListNotificationsData = {
    body?: never;
    path?: never;
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/notifications';
};
export type ListNotificationsResponses = {
    /**
     * Page of notifications.
     */
    200: NotificationPage;
};
export type ListNotificationsResponse = ListNotificationsResponses[keyof ListNotificationsResponses];
export type MarkNotificationsReadData = {
    body: IdsBody;
    path?: never;
    query?: never;
    url: '/v1/notifications/read';
};
export type MarkNotificationsReadResponses = {
    /**
     * Marked.
     */
    204: void;
};
export type MarkNotificationsReadResponse = MarkNotificationsReadResponses[keyof MarkNotificationsReadResponses];
export type ListAiSessionsData = {
    body?: never;
    path?: never;
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/ai/sessions';
};
export type ListAiSessionsResponses = {
    /**
     * Sessions.
     */
    200: AiSessionPage;
};
export type ListAiSessionsResponse = ListAiSessionsResponses[keyof ListAiSessionsResponses];
export type CreateAiSessionData = {
    body: AiSessionCreate;
    path?: never;
    query?: never;
    url: '/v1/ai/sessions';
};
export type CreateAiSessionErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type CreateAiSessionError = CreateAiSessionErrors[keyof CreateAiSessionErrors];
export type CreateAiSessionResponses = {
    /**
     * Session.
     */
    201: AiSession;
};
export type CreateAiSessionResponse = CreateAiSessionResponses[keyof CreateAiSessionResponses];
export type PostAiTurnData = {
    body: AiTurnCreate;
    path: {
        session_id: string;
    };
    query?: never;
    url: '/v1/ai/sessions/{session_id}/turns';
};
export type PostAiTurnErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type PostAiTurnError = PostAiTurnErrors[keyof PostAiTurnErrors];
export type PostAiTurnResponses = {
    /**
     * Event stream.
     */
    200: string;
};
export type PostAiTurnResponse = PostAiTurnResponses[keyof PostAiTurnResponses];
export type GetAiDraftData = {
    body?: never;
    path: {
        draft_id: string;
    };
    query?: never;
    url: '/v1/ai/drafts/{draft_id}';
};
export type GetAiDraftErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetAiDraftError = GetAiDraftErrors[keyof GetAiDraftErrors];
export type GetAiDraftResponses = {
    /**
     * Draft.
     */
    200: AiDraft;
};
export type GetAiDraftResponse = GetAiDraftResponses[keyof GetAiDraftResponses];
export type EditAiDraftData = {
    body: AiDraftPatch;
    path: {
        draft_id: string;
    };
    query?: never;
    url: '/v1/ai/drafts/{draft_id}';
};
export type EditAiDraftErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type EditAiDraftError = EditAiDraftErrors[keyof EditAiDraftErrors];
export type EditAiDraftResponses = {
    /**
     * Updated draft.
     */
    200: AiDraft;
};
export type EditAiDraftResponse = EditAiDraftResponses[keyof EditAiDraftResponses];
export type SubmitIntakeData = {
    body: SubmitIntake;
    path: {
        draft_id: string;
    };
    query?: never;
    url: '/v1/ai/drafts/{draft_id}/submit';
};
export type SubmitIntakeErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type SubmitIntakeError = SubmitIntakeErrors[keyof SubmitIntakeErrors];
export type SubmitIntakeResponses = {
    /**
     * Replay.
     */
    200: SubmitIntakeResult;
    /**
     * Submitted.
     */
    201: SubmitIntakeResult;
};
export type SubmitIntakeResponse = SubmitIntakeResponses[keyof SubmitIntakeResponses];
export type OpenClaimLinkData = {
    body?: never;
    path: {
        /**
         * Case-link token (32 random bytes, base64url); stored hashed.
         */
        token: string;
    };
    query?: never;
    url: '/v1/public/claims/{token}';
};
export type OpenClaimLinkErrors = {
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The link has expired (`LINK_EXPIRED`).
     */
    410: Problem;
};
export type OpenClaimLinkError = OpenClaimLinkErrors[keyof OpenClaimLinkErrors];
export type OpenClaimLinkResponses = {
    /**
     * Summary.
     */
    200: ClaimLinkSummary;
};
export type OpenClaimLinkResponse = OpenClaimLinkResponses[keyof OpenClaimLinkResponses];
export type ReportWrongBusinessData = {
    body?: never;
    headers: {
        /**
         * Cloudflare Turnstile token, verified server-side and single use (D-120).
         */
        'CF-Turnstile-Token': string;
    };
    path: {
        /**
         * Case-link token (32 random bytes, base64url); stored hashed.
         */
        token: string;
    };
    query?: never;
    url: '/v1/public/claims/{token}/not-my-business';
};
export type ReportWrongBusinessErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The link has expired (`LINK_EXPIRED`).
     */
    410: Problem;
};
export type ReportWrongBusinessError = ReportWrongBusinessErrors[keyof ReportWrongBusinessErrors];
export type ReportWrongBusinessResponses = {
    /**
     * Recorded.
     */
    204: void;
};
export type ReportWrongBusinessResponse = ReportWrongBusinessResponses[keyof ReportWrongBusinessResponses];
export type StartClaimData = {
    body: ClaimStart;
    headers: {
        /**
         * Cloudflare Turnstile token, verified server-side and single use (D-120).
         */
        'CF-Turnstile-Token': string;
    };
    path?: never;
    query?: never;
    url: '/v1/claims';
};
export type StartClaimErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * The link has expired (`LINK_EXPIRED`).
     */
    410: Problem;
};
export type StartClaimError = StartClaimErrors[keyof StartClaimErrors];
export type StartClaimResponses = {
    /**
     * Claim started.
     */
    201: Claim;
};
export type StartClaimResponse = StartClaimResponses[keyof StartClaimResponses];
export type SendClaimCodeData = {
    body: ClaimCodeRequest;
    path: {
        claim_id: string;
    };
    query?: never;
    url: '/v1/claims/{claim_id}/code';
};
export type SendClaimCodeErrors = {
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type SendClaimCodeError = SendClaimCodeErrors[keyof SendClaimCodeErrors];
export type SendClaimCodeResponses = {
    /**
     * Code sent.
     */
    202: unknown;
};
export type VerifyClaimCodeData = {
    body: ClaimCodeVerify;
    path: {
        claim_id: string;
    };
    query?: never;
    url: '/v1/claims/{claim_id}/verify';
};
export type VerifyClaimCodeErrors = {
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type VerifyClaimCodeError = VerifyClaimCodeErrors[keyof VerifyClaimCodeErrors];
export type VerifyClaimCodeResponses = {
    /**
     * Verified.
     */
    200: Claim;
};
export type VerifyClaimCodeResponse = VerifyClaimCodeResponses[keyof VerifyClaimCodeResponses];
export type SubmitClaimData = {
    body: ClaimSubmit;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        claim_id: string;
    };
    query?: never;
    url: '/v1/claims/{claim_id}/submit';
};
export type SubmitClaimErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type SubmitClaimError = SubmitClaimErrors[keyof SubmitClaimErrors];
export type SubmitClaimResponses = {
    /**
     * Claimed (or frozen for review).
     */
    200: Claim;
};
export type SubmitClaimResponse = SubmitClaimResponses[keyof SubmitClaimResponses];
export type ListInboxData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        folder?: 'mine' | 'unassigned' | 'mentions' | 'all_open' | 'queue' | 'closed';
        queue_id?: string;
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/inbox';
};
export type ListInboxErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListInboxError = ListInboxErrors[keyof ListInboxErrors];
export type ListInboxResponses = {
    /**
     * Inbox page.
     */
    200: InboxPage;
};
export type ListInboxResponse = ListInboxResponses[keyof ListInboxResponses];
export type AgentReplyData = {
    body: StaffReply;
    path: {
        org_id: string;
        conversation_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/conversations/{conversation_id}/replies';
};
export type AgentReplyErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type AgentReplyError = AgentReplyErrors[keyof AgentReplyErrors];
export type AgentReplyResponses = {
    /**
     * Sent or queued.
     */
    201: Message;
};
export type AgentReplyResponse = AgentReplyResponses[keyof AgentReplyResponses];
export type ListNotesData = {
    body?: never;
    path: {
        org_id: string;
        conversation_id: string;
    };
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/conversations/{conversation_id}/notes';
};
export type ListNotesResponses = {
    /**
     * Notes.
     */
    200: {
        items?: Array<Note>;
        next_cursor?: string | null;
    };
};
export type ListNotesResponse = ListNotesResponses[keyof ListNotesResponses];
export type AddInternalNoteData = {
    body: NoteCreate;
    path: {
        org_id: string;
        conversation_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/conversations/{conversation_id}/notes';
};
export type AddInternalNoteErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type AddInternalNoteError = AddInternalNoteErrors[keyof AddInternalNoteErrors];
export type AddInternalNoteResponses = {
    /**
     * Note added.
     */
    201: Note;
};
export type AddInternalNoteResponse = AddInternalNoteResponses[keyof AddInternalNoteResponses];
export type ChangeConversationAssignmentData = {
    body: AssignmentChange;
    path: {
        org_id: string;
        conversation_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/conversations/{conversation_id}/assignment';
};
export type ChangeConversationAssignmentErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type ChangeConversationAssignmentError = ChangeConversationAssignmentErrors[keyof ChangeConversationAssignmentErrors];
export type ChangeConversationAssignmentResponses = {
    /**
     * Done.
     */
    204: void;
};
export type ChangeConversationAssignmentResponse = ChangeConversationAssignmentResponses[keyof ChangeConversationAssignmentResponses];
export type ListOrgCasesData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        /**
         * Saved view id or a built-in filter.
         */
        view?: string;
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/cases';
};
export type ListOrgCasesResponses = {
    /**
     * Cases in scope.
     */
    200: OrgCasePage;
};
export type ListOrgCasesResponse = ListOrgCasesResponses[keyof ListOrgCasesResponses];
export type CreateCaseData = {
    body: OrgCaseCreate;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/cases';
};
export type CreateCaseErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type CreateCaseError = CreateCaseErrors[keyof CreateCaseErrors];
export type CreateCaseResponses = {
    /**
     * Created.
     */
    201: OrgCase;
};
export type CreateCaseResponse = CreateCaseResponses[keyof CreateCaseResponses];
export type TransitionCaseData = {
    body: CaseTransition;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        case_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/cases/{case_id}/transitions';
};
export type TransitionCaseErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type TransitionCaseError = TransitionCaseErrors[keyof TransitionCaseErrors];
export type TransitionCaseResponses = {
    /**
     * Updated case.
     */
    200: OrgCase;
};
export type TransitionCaseResponse = TransitionCaseResponses[keyof TransitionCaseResponses];
export type PublishCaseUpdateData = {
    body: CaseUpdateCreate;
    path: {
        org_id: string;
        case_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/cases/{case_id}/updates';
};
export type PublishCaseUpdateErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type PublishCaseUpdateError = PublishCaseUpdateErrors[keyof PublishCaseUpdateErrors];
export type PublishCaseUpdateResponses = {
    /**
     * Published.
     */
    201: unknown;
};
export type ListMyTasksData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/tasks';
};
export type ListMyTasksResponses = {
    /**
     * Tasks.
     */
    200: TaskPage;
};
export type ListMyTasksResponse = ListMyTasksResponses[keyof ListMyTasksResponses];
export type SearchOrgData = {
    body?: never;
    path: {
        org_id: string;
    };
    query: {
        q: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/search';
};
export type SearchOrgResponses = {
    /**
     * Results.
     */
    200: OrgSearchResults;
};
export type SearchOrgResponse = SearchOrgResponses[keyof SearchOrgResponses];
export type ListMembersData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        status?: 'active' | 'suspended' | 'removed';
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/members';
};
export type ListMembersErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type ListMembersError = ListMembersErrors[keyof ListMembersErrors];
export type ListMembersResponses = {
    /**
     * Members.
     */
    200: MemberPage;
};
export type ListMembersResponse = ListMembersResponses[keyof ListMembersResponses];
export type RemoveMemberData = {
    body?: ReasonBody;
    path: {
        org_id: string;
        membership_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/members/{membership_id}';
};
export type RemoveMemberErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type RemoveMemberError = RemoveMemberErrors[keyof RemoveMemberErrors];
export type RemoveMemberResponses = {
    /**
     * Removed.
     */
    204: void;
};
export type RemoveMemberResponse = RemoveMemberResponses[keyof RemoveMemberResponses];
export type UpdateMemberData = {
    body: MemberUpdate;
    path: {
        org_id: string;
        membership_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/members/{membership_id}';
};
export type UpdateMemberErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type UpdateMemberError = UpdateMemberErrors[keyof UpdateMemberErrors];
export type UpdateMemberResponses = {
    /**
     * Updated.
     */
    200: Member;
};
export type UpdateMemberResponse = UpdateMemberResponses[keyof UpdateMemberResponses];
export type SuspendMemberData = {
    body?: ReasonBody;
    path: {
        org_id: string;
        membership_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/members/{membership_id}/suspend';
};
export type SuspendMemberErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type SuspendMemberError = SuspendMemberErrors[keyof SuspendMemberErrors];
export type SuspendMemberResponses = {
    /**
     * Suspended.
     */
    200: Member;
};
export type SuspendMemberResponse = SuspendMemberResponses[keyof SuspendMemberResponses];
export type ReactivateMemberData = {
    body?: never;
    path: {
        org_id: string;
        membership_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/members/{membership_id}/reactivate';
};
export type ReactivateMemberErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type ReactivateMemberError = ReactivateMemberErrors[keyof ReactivateMemberErrors];
export type ReactivateMemberResponses = {
    /**
     * Active again.
     */
    200: Member;
};
export type ReactivateMemberResponse = ReactivateMemberResponses[keyof ReactivateMemberResponses];
export type ResetMemberTwoStepData = {
    body: ResetReason;
    path: {
        org_id: string;
        membership_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/members/{membership_id}/two-step-reset';
};
export type ResetMemberTwoStepErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type ResetMemberTwoStepError = ResetMemberTwoStepErrors[keyof ResetMemberTwoStepErrors];
export type ResetMemberTwoStepResponses = {
    /**
     * Reset.
     */
    204: void;
};
export type ResetMemberTwoStepResponse = ResetMemberTwoStepResponses[keyof ResetMemberTwoStepResponses];
export type ListInvitationsData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        status?: 'pending' | 'expired' | 'accepted' | 'revoked';
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/invitations';
};
export type ListInvitationsErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type ListInvitationsError = ListInvitationsErrors[keyof ListInvitationsErrors];
export type ListInvitationsResponses = {
    /**
     * Invitations. Never a token or its hash.
     */
    200: InvitationPage;
};
export type ListInvitationsResponse = ListInvitationsResponses[keyof ListInvitationsResponses];
export type InviteMemberData = {
    body: InvitationCreate;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/invitations';
};
export type InviteMemberErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type InviteMemberError = InviteMemberErrors[keyof InviteMemberErrors];
export type InviteMemberResponses = {
    /**
     * Invitation created (and sent unless `delivery` is `failed`).
     */
    201: Invitation;
};
export type InviteMemberResponse = InviteMemberResponses[keyof InviteMemberResponses];
export type RevokeInvitationData = {
    body?: never;
    path: {
        org_id: string;
        invitation_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/invitations/{invitation_id}';
};
export type RevokeInvitationErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type RevokeInvitationError = RevokeInvitationErrors[keyof RevokeInvitationErrors];
export type RevokeInvitationResponses = {
    /**
     * Revoked.
     */
    204: void;
};
export type RevokeInvitationResponse = RevokeInvitationResponses[keyof RevokeInvitationResponses];
export type ResendInvitationData = {
    body?: never;
    path: {
        org_id: string;
        invitation_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/invitations/{invitation_id}/resend';
};
export type ResendInvitationErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type ResendInvitationError = ResendInvitationErrors[keyof ResendInvitationErrors];
export type ResendInvitationResponses = {
    /**
     * Sent again.
     */
    200: Invitation;
};
export type ResendInvitationResponse = ResendInvitationResponses[keyof ResendInvitationResponses];
export type GetSecurityPolicyData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/security-policy';
};
export type GetSecurityPolicyErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetSecurityPolicyError = GetSecurityPolicyErrors[keyof GetSecurityPolicyErrors];
export type GetSecurityPolicyResponses = {
    /**
     * Policy.
     */
    200: SecurityPolicy;
};
export type GetSecurityPolicyResponse = GetSecurityPolicyResponses[keyof GetSecurityPolicyResponses];
export type UpdateSecurityPolicyData = {
    body: SecurityPolicyUpdate;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/security-policy';
};
export type UpdateSecurityPolicyErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type UpdateSecurityPolicyError = UpdateSecurityPolicyErrors[keyof UpdateSecurityPolicyErrors];
export type UpdateSecurityPolicyResponses = {
    /**
     * Saved.
     */
    200: SecurityPolicy;
};
export type UpdateSecurityPolicyResponse = UpdateSecurityPolicyResponses[keyof UpdateSecurityPolicyResponses];
export type PreviewSecurityPolicyData = {
    body: SecurityPolicyUpdate;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/security-policy/preview';
};
export type PreviewSecurityPolicyErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type PreviewSecurityPolicyError = PreviewSecurityPolicyErrors[keyof PreviewSecurityPolicyErrors];
export type PreviewSecurityPolicyResponses = {
    /**
     * Count.
     */
    200: SecurityPolicyPreview;
};
export type PreviewSecurityPolicyResponse = PreviewSecurityPolicyResponses[keyof PreviewSecurityPolicyResponses];
export type ProposeSetupChangesData = {
    body: SetupProposalRequest;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/setup-assist/proposals';
};
export type ProposeSetupChangesErrors = {
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type ProposeSetupChangesError = ProposeSetupChangesErrors[keyof ProposeSetupChangesErrors];
export type ProposeSetupChangesResponses = {
    /**
     * Proposal.
     */
    201: SetupProposal;
};
export type ProposeSetupChangesResponse = ProposeSetupChangesResponses[keyof ProposeSetupChangesResponses];
export type ApplySetupProposalData = {
    body: ApplyProposal;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        proposal_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/setup-assist/proposals/{proposal_id}/apply';
};
export type ApplySetupProposalErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type ApplySetupProposalError = ApplySetupProposalErrors[keyof ApplySetupProposalErrors];
export type ApplySetupProposalResponses = {
    /**
     * Result.
     */
    200: SetupProposal;
};
export type ApplySetupProposalResponse = ApplySetupProposalResponses[keyof ApplySetupProposalResponses];
export type GetAiPolicyData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/policy';
};
export type GetAiPolicyErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type GetAiPolicyError = GetAiPolicyErrors[keyof GetAiPolicyErrors];
export type GetAiPolicyResponses = {
    /**
     * Policy.
     */
    200: AiPolicy;
};
export type GetAiPolicyResponse = GetAiPolicyResponses[keyof GetAiPolicyResponses];
export type SetAiPolicyData = {
    body: AiPolicyWritable;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/policy';
};
export type SetAiPolicyErrors = {
    /**
     * The organisation is restricted for non-payment (`PAYMENT_REQUIRED`).
     */
    402: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SetAiPolicyError = SetAiPolicyErrors[keyof SetAiPolicyErrors];
export type SetAiPolicyResponses = {
    /**
     * Saved policy.
     */
    200: AiPolicy;
};
export type SetAiPolicyResponse = SetAiPolicyResponses[keyof SetAiPolicyResponses];
export type GetAiProvidersData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/providers';
};
export type GetAiProvidersErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type GetAiProvidersError = GetAiProvidersErrors[keyof GetAiProvidersErrors];
export type GetAiProvidersResponses = {
    /**
     * Providers and usage.
     */
    200: AiProviderSettings;
};
export type GetAiProvidersResponse = GetAiProvidersResponses[keyof GetAiProvidersResponses];
export type AddAiProviderData = {
    body: AiProviderCreateWritable;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/providers';
};
export type AddAiProviderErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type AddAiProviderError = AddAiProviderErrors[keyof AddAiProviderErrors];
export type AddAiProviderResponses = {
    /**
     * Added. `status` is `connected`, `model_unavailable` or `unchecked` (provider not reachable; checked again within the hour).
     */
    200: OrgAiProvider;
};
export type AddAiProviderResponse = AddAiProviderResponses[keyof AddAiProviderResponses];
export type RemoveAiProviderData = {
    body?: never;
    path: {
        org_id: string;
        ai_provider_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/providers/{ai_provider_id}';
};
export type RemoveAiProviderErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type RemoveAiProviderError = RemoveAiProviderErrors[keyof RemoveAiProviderErrors];
export type RemoveAiProviderResponses = {
    /**
     * Removed.
     */
    204: void;
};
export type RemoveAiProviderResponse = RemoveAiProviderResponses[keyof RemoveAiProviderResponses];
export type UpdateAiProviderData = {
    body: AiProviderUpdate;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        ai_provider_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/providers/{ai_provider_id}';
};
export type UpdateAiProviderErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type UpdateAiProviderError = UpdateAiProviderErrors[keyof UpdateAiProviderErrors];
export type UpdateAiProviderResponses = {
    /**
     * Updated.
     */
    200: OrgAiProvider;
};
export type UpdateAiProviderResponse = UpdateAiProviderResponses[keyof UpdateAiProviderResponses];
export type ReplaceAiProviderKeyData = {
    body: AiProviderKeyReplace;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        ai_provider_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/providers/{ai_provider_id}/key';
};
export type ReplaceAiProviderKeyErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type ReplaceAiProviderKeyError = ReplaceAiProviderKeyErrors[keyof ReplaceAiProviderKeyErrors];
export type ReplaceAiProviderKeyResponses = {
    /**
     * Replaced.
     */
    200: OrgAiProvider;
};
export type ReplaceAiProviderKeyResponse = ReplaceAiProviderKeyResponses[keyof ReplaceAiProviderKeyResponses];
export type CheckAiProviderData = {
    body?: never;
    path: {
        org_id: string;
        ai_provider_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/providers/{ai_provider_id}/check';
};
export type CheckAiProviderErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type CheckAiProviderError = CheckAiProviderErrors[keyof CheckAiProviderErrors];
export type CheckAiProviderResponses = {
    /**
     * Checked; the current status.
     */
    200: OrgAiProvider;
};
export type CheckAiProviderResponse = CheckAiProviderResponses[keyof CheckAiProviderResponses];
export type SetAiProviderUsageData = {
    body: AiProviderUsageWritable;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/provider-usage';
};
export type SetAiProviderUsageErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SetAiProviderUsageError = SetAiProviderUsageErrors[keyof SetAiProviderUsageErrors];
export type SetAiProviderUsageResponses = {
    /**
     * Saved.
     */
    200: AiProviderUsage;
};
export type SetAiProviderUsageResponse = SetAiProviderUsageResponses[keyof SetAiProviderUsageResponses];
export type ListAiAgentsData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/ai/agents';
};
export type ListAiAgentsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListAiAgentsError = ListAiAgentsErrors[keyof ListAiAgentsErrors];
export type ListAiAgentsResponses = {
    /**
     * Page of AI agents.
     */
    200: AiAgentPage;
};
export type ListAiAgentsResponse = ListAiAgentsResponses[keyof ListAiAgentsResponses];
export type CreateAiAgentData = {
    body: AiAgentCreate;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents';
};
export type CreateAiAgentErrors = {
    /**
     * The organisation is restricted for non-payment (`PAYMENT_REQUIRED`).
     */
    402: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type CreateAiAgentError = CreateAiAgentErrors[keyof CreateAiAgentErrors];
export type CreateAiAgentResponses = {
    /**
     * Created agent.
     */
    200: AiAgent;
};
export type CreateAiAgentResponse = CreateAiAgentResponses[keyof CreateAiAgentResponses];
export type GetAiAgentData = {
    body?: never;
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}';
};
export type GetAiAgentErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetAiAgentError = GetAiAgentErrors[keyof GetAiAgentErrors];
export type GetAiAgentResponses = {
    /**
     * Agent.
     */
    200: AiAgent;
};
export type GetAiAgentResponse = GetAiAgentResponses[keyof GetAiAgentResponses];
export type SaveAiAgentDraftData = {
    body: AiAgentVersionInput;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}';
};
export type SaveAiAgentDraftErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SaveAiAgentDraftError = SaveAiAgentDraftErrors[keyof SaveAiAgentDraftErrors];
export type SaveAiAgentDraftResponses = {
    /**
     * Draft saved.
     */
    200: AiAgent;
};
export type SaveAiAgentDraftResponse = SaveAiAgentDraftResponses[keyof SaveAiAgentDraftResponses];
export type PublishAiAgentData = {
    body?: never;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}/publish';
};
export type PublishAiAgentErrors = {
    /**
     * The organisation is restricted for non-payment (`PAYMENT_REQUIRED`).
     */
    402: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type PublishAiAgentError = PublishAiAgentErrors[keyof PublishAiAgentErrors];
export type PublishAiAgentResponses = {
    /**
     * Published.
     */
    200: AiAgent;
};
export type PublishAiAgentResponse = PublishAiAgentResponses[keyof PublishAiAgentResponses];
export type SetAiAgentStatusData = {
    body: AiAgentStatusChange;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}/status';
};
export type SetAiAgentStatusErrors = {
    /**
     * The organisation is restricted for non-payment (`PAYMENT_REQUIRED`).
     */
    402: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type SetAiAgentStatusError = SetAiAgentStatusErrors[keyof SetAiAgentStatusErrors];
export type SetAiAgentStatusResponses = {
    /**
     * Status changed.
     */
    200: AiAgent;
};
export type SetAiAgentStatusResponse = SetAiAgentStatusResponses[keyof SetAiAgentStatusResponses];
export type SetAiAgentAssignmentsData = {
    body: AiAgentAssignments;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}/assignments';
};
export type SetAiAgentAssignmentsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SetAiAgentAssignmentsError = SetAiAgentAssignmentsErrors[keyof SetAiAgentAssignmentsErrors];
export type SetAiAgentAssignmentsResponses = {
    /**
     * Saved.
     */
    200: AiAgentAssignments;
};
export type SetAiAgentAssignmentsResponse = SetAiAgentAssignmentsResponses[keyof SetAiAgentAssignmentsResponses];
export type ListAiAgentTestsData = {
    body?: never;
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}/tests';
};
export type ListAiAgentTestsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type ListAiAgentTestsError = ListAiAgentTestsErrors[keyof ListAiAgentTestsErrors];
export type ListAiAgentTestsResponses = {
    /**
     * Tests.
     */
    200: AiAgentTestPage;
};
export type ListAiAgentTestsResponse = ListAiAgentTestsResponses[keyof ListAiAgentTestsResponses];
export type UpsertAiAgentTestData = {
    body: AiAgentTestWritable;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}/tests';
};
export type UpsertAiAgentTestErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type UpsertAiAgentTestError = UpsertAiAgentTestErrors[keyof UpsertAiAgentTestErrors];
export type UpsertAiAgentTestResponses = {
    /**
     * Saved.
     */
    200: AiAgentTest;
};
export type UpsertAiAgentTestResponse = UpsertAiAgentTestResponses[keyof UpsertAiAgentTestResponses];
export type RunAiAgentTestsData = {
    body?: never;
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}/test-runs';
};
export type RunAiAgentTestsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type RunAiAgentTestsError = RunAiAgentTestsErrors[keyof RunAiAgentTestsErrors];
export type RunAiAgentTestsResponses = {
    /**
     * Results.
     */
    200: AiAgentTestRun;
};
export type RunAiAgentTestsResponse = RunAiAgentTestsResponses[keyof RunAiAgentTestsResponses];
export type TryAiAgentData = {
    body: AiAgentTryRequest;
    path: {
        org_id: string;
        agent_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/agents/{agent_id}/try';
};
export type TryAiAgentErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type TryAiAgentError = TryAiAgentErrors[keyof TryAiAgentErrors];
export type TryAiAgentResponses = {
    /**
     * What the agent would do.
     */
    200: AiAgentTryResult;
};
export type TryAiAgentResponse = TryAiAgentResponses[keyof TryAiAgentResponses];
export type ListAiRepliesData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        status?: 'needs_review' | 'drafted' | 'window_closing' | 'all';
        ai_agent_id?: string;
        conversation_id?: string;
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/ai/replies';
};
export type ListAiRepliesErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListAiRepliesError = ListAiRepliesErrors[keyof ListAiRepliesErrors];
export type ListAiRepliesResponses = {
    /**
     * Page of AI replies within the member's scope.
     */
    200: AiReplyPage;
};
export type ListAiRepliesResponse = ListAiRepliesResponses[keyof ListAiRepliesResponses];
export type SendAiDraftData = {
    body: AiDraftSend;
    path: {
        org_id: string;
        ai_reply_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/replies/{ai_reply_id}/send';
};
export type SendAiDraftErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SendAiDraftError = SendAiDraftErrors[keyof SendAiDraftErrors];
export type SendAiDraftResponses = {
    /**
     * Sent; the reply now references the message.
     */
    200: AiReply;
};
export type SendAiDraftResponse = SendAiDraftResponses[keyof SendAiDraftResponses];
export type DiscardAiDraftData = {
    body?: never;
    path: {
        org_id: string;
        ai_reply_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/replies/{ai_reply_id}/discard';
};
export type DiscardAiDraftErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type DiscardAiDraftError = DiscardAiDraftErrors[keyof DiscardAiDraftErrors];
export type DiscardAiDraftResponses = {
    /**
     * Discarded.
     */
    200: AiReply;
};
export type DiscardAiDraftResponse = DiscardAiDraftResponses[keyof DiscardAiDraftResponses];
export type ReviewAiReplyData = {
    body: AiReview;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        ai_reply_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/replies/{ai_reply_id}/review';
};
export type ReviewAiReplyErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type ReviewAiReplyError = ReviewAiReplyErrors[keyof ReviewAiReplyErrors];
export type ReviewAiReplyResponses = {
    /**
     * Reviewed.
     */
    200: AiReply;
};
export type ReviewAiReplyResponse = ReviewAiReplyResponses[keyof ReviewAiReplyResponses];
export type GetAiReplyTraceData = {
    body?: never;
    path: {
        org_id: string;
        ai_reply_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/replies/{ai_reply_id}/trace';
};
export type GetAiReplyTraceErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetAiReplyTraceError = GetAiReplyTraceErrors[keyof GetAiReplyTraceErrors];
export type GetAiReplyTraceResponses = {
    /**
     * Trace.
     */
    200: AiAgentTrace;
};
export type GetAiReplyTraceResponse = GetAiReplyTraceResponses[keyof GetAiReplyTraceResponses];
export type ListAiSuggestionsData = {
    body?: never;
    path: {
        org_id: string;
    };
    query: {
        target_kind: 'conversation' | 'case' | 'task' | 'kb_article';
        target_id: string;
    };
    url: '/v1/orgs/{org_id}/ai/suggestions';
};
export type ListAiSuggestionsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListAiSuggestionsError = ListAiSuggestionsErrors[keyof ListAiSuggestionsErrors];
export type ListAiSuggestionsResponses = {
    /**
     * Suggestions.
     */
    200: AiSuggestionPage;
};
export type ListAiSuggestionsResponse = ListAiSuggestionsResponses[keyof ListAiSuggestionsResponses];
export type DecideAiSuggestionData = {
    body: AiSuggestionDecision;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        suggestion_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/ai/suggestions/{suggestion_id}/decision';
};
export type DecideAiSuggestionErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type DecideAiSuggestionError = DecideAiSuggestionErrors[keyof DecideAiSuggestionErrors];
export type DecideAiSuggestionResponses = {
    /**
     * Decided.
     */
    200: AiSuggestion;
};
export type DecideAiSuggestionResponse = DecideAiSuggestionResponses[keyof DecideAiSuggestionResponses];
export type ListQaChecklistsData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/qa/checklists';
};
export type ListQaChecklistsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListQaChecklistsError = ListQaChecklistsErrors[keyof ListQaChecklistsErrors];
export type ListQaChecklistsResponses = {
    /**
     * Checklists.
     */
    200: QaChecklistPage;
};
export type ListQaChecklistsResponse = ListQaChecklistsResponses[keyof ListQaChecklistsResponses];
export type UpsertQaChecklistData = {
    body: QaChecklist;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/qa/checklists';
};
export type UpsertQaChecklistErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type UpsertQaChecklistError = UpsertQaChecklistErrors[keyof UpsertQaChecklistErrors];
export type UpsertQaChecklistResponses = {
    /**
     * Saved.
     */
    200: QaChecklist;
};
export type UpsertQaChecklistResponse = UpsertQaChecklistResponses[keyof UpsertQaChecklistResponses];
export type ListQaReviewsData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/qa/reviews';
};
export type ListQaReviewsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListQaReviewsError = ListQaReviewsErrors[keyof ListQaReviewsErrors];
export type ListQaReviewsResponses = {
    /**
     * Reviews and summary.
     */
    200: QaReviewPage;
};
export type ListQaReviewsResponse = ListQaReviewsResponses[keyof ListQaReviewsResponses];
export type DecideQaReviewData = {
    body: QaReviewDecision;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        qa_review_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/qa/reviews/{qa_review_id}/decision';
};
export type DecideQaReviewErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type DecideQaReviewError = DecideQaReviewErrors[keyof DecideQaReviewErrors];
export type DecideQaReviewResponses = {
    /**
     * Decided.
     */
    200: QaReview;
};
export type DecideQaReviewResponse = DecideQaReviewResponses[keyof DecideQaReviewResponses];
export type ListConversationAiAnalysisData = {
    body?: never;
    path: {
        org_id: string;
        conversation_id: string;
    };
    query?: {
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/conversations/{conversation_id}/ai-analysis';
};
export type ListConversationAiAnalysisErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListConversationAiAnalysisError = ListConversationAiAnalysisErrors[keyof ListConversationAiAnalysisErrors];
export type ListConversationAiAnalysisResponses = {
    /**
     * Analyses.
     */
    200: AiMessageAnalysisList;
};
export type ListConversationAiAnalysisResponse = ListConversationAiAnalysisResponses[keyof ListConversationAiAnalysisResponses];
export type ListKbArticlesData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: {
        audience?: 'public' | 'internal' | 'bpo';
        status?: 'draft' | 'published' | 'archived';
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/orgs/{org_id}/knowledge/articles';
};
export type ListKbArticlesErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListKbArticlesError = ListKbArticlesErrors[keyof ListKbArticlesErrors];
export type ListKbArticlesResponses = {
    /**
     * Page of articles.
     */
    200: KbArticlePage;
};
export type ListKbArticlesResponse = ListKbArticlesResponses[keyof ListKbArticlesResponses];
export type CreateKbArticleData = {
    body: KbArticleUpsert;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/knowledge/articles';
};
export type CreateKbArticleErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type CreateKbArticleError = CreateKbArticleErrors[keyof CreateKbArticleErrors];
export type CreateKbArticleResponses = {
    /**
     * Draft created.
     */
    201: KbArticle;
};
export type CreateKbArticleResponse = CreateKbArticleResponses[keyof CreateKbArticleResponses];
export type UpdateKbArticleData = {
    body: KbArticleUpsert;
    path: {
        org_id: string;
        article_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/knowledge/articles/{article_id}';
};
export type UpdateKbArticleErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type UpdateKbArticleError = UpdateKbArticleErrors[keyof UpdateKbArticleErrors];
export type UpdateKbArticleResponses = {
    /**
     * Draft saved.
     */
    200: KbArticle;
};
export type UpdateKbArticleResponse = UpdateKbArticleResponses[keyof UpdateKbArticleResponses];
export type PublishKbArticleData = {
    body?: never;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
        article_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/knowledge/articles/{article_id}/publish';
};
export type PublishKbArticleErrors = {
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type PublishKbArticleError = PublishKbArticleErrors[keyof PublishKbArticleErrors];
export type PublishKbArticleResponses = {
    /**
     * Published.
     */
    200: KbArticle;
};
export type PublishKbArticleResponse = PublishKbArticleResponses[keyof PublishKbArticleResponses];
export type AddKbSourceData = {
    body: KbSourceCreate;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/knowledge/sources';
};
export type AddKbSourceErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type AddKbSourceError = AddKbSourceErrors[keyof AddKbSourceErrors];
export type AddKbSourceResponses = {
    /**
     * Import queued.
     */
    202: KbSource;
};
export type AddKbSourceResponse = AddKbSourceResponses[keyof AddKbSourceResponses];
export type ListKbCollectionsData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/knowledge/collections';
};
export type ListKbCollectionsErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListKbCollectionsError = ListKbCollectionsErrors[keyof ListKbCollectionsErrors];
export type ListKbCollectionsResponses = {
    /**
     * Collections.
     */
    200: KbCollectionPage;
};
export type ListKbCollectionsResponse = ListKbCollectionsResponses[keyof ListKbCollectionsResponses];
export type UpsertKbCollectionData = {
    body: KbCollectionUpsert;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/knowledge/collections';
};
export type UpsertKbCollectionErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type UpsertKbCollectionError = UpsertKbCollectionErrors[keyof UpsertKbCollectionErrors];
export type UpsertKbCollectionResponses = {
    /**
     * Saved.
     */
    200: KbCollection;
};
export type UpsertKbCollectionResponse = UpsertKbCollectionResponses[keyof UpsertKbCollectionResponses];
export type GetBillingSummaryData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/billing';
};
export type GetBillingSummaryErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type GetBillingSummaryError = GetBillingSummaryErrors[keyof GetBillingSummaryErrors];
export type GetBillingSummaryResponses = {
    /**
     * Summary.
     */
    200: BillingSummary;
};
export type GetBillingSummaryResponse = GetBillingSummaryResponses[keyof GetBillingSummaryResponses];
export type CreateCheckoutSessionData = {
    body: CheckoutRequest;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/billing/checkout';
};
export type CreateCheckoutSessionErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * AI or an upstream provider is unavailable (`AI_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`).
     */
    503: Problem;
};
export type CreateCheckoutSessionError = CreateCheckoutSessionErrors[keyof CreateCheckoutSessionErrors];
export type CreateCheckoutSessionResponses = {
    /**
     * Redirect to Stripe.
     */
    201: RedirectUrl;
};
export type CreateCheckoutSessionResponse = CreateCheckoutSessionResponses[keyof CreateCheckoutSessionResponses];
export type CreatePortalSessionData = {
    body?: never;
    path: {
        org_id: string;
    };
    query?: never;
    url: '/v1/orgs/{org_id}/billing/portal';
};
export type CreatePortalSessionErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type CreatePortalSessionError = CreatePortalSessionErrors[keyof CreatePortalSessionErrors];
export type CreatePortalSessionResponses = {
    /**
     * Redirect to Stripe.
     */
    201: RedirectUrl;
};
export type CreatePortalSessionResponse = CreatePortalSessionResponses[keyof CreatePortalSessionResponses];
export type GetWidgetConfigData = {
    body?: never;
    path: {
        widget_key: string;
    };
    query?: never;
    url: '/v1/widget/config/{widget_key}';
};
export type GetWidgetConfigErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
};
export type GetWidgetConfigError = GetWidgetConfigErrors[keyof GetWidgetConfigErrors];
export type GetWidgetConfigResponses = {
    /**
     * Config.
     */
    200: WidgetConfig;
};
export type GetWidgetConfigResponse = GetWidgetConfigResponses[keyof GetWidgetConfigResponses];
export type StartWidgetSessionData = {
    body: WidgetSessionCreate;
    headers: {
        /**
         * Cloudflare Turnstile token, verified server-side and single use (D-120).
         */
        'CF-Turnstile-Token': string;
    };
    path?: never;
    query?: never;
    url: '/v1/widget/sessions';
};
export type StartWidgetSessionErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Rate limited (`RATE_LIMITED`); see `Retry-After`.
     */
    429: Problem;
};
export type StartWidgetSessionError = StartWidgetSessionErrors[keyof StartWidgetSessionErrors];
export type StartWidgetSessionResponses = {
    /**
     * Conversation for this guest.
     */
    201: WidgetSession;
};
export type StartWidgetSessionResponse = StartWidgetSessionResponses[keyof StartWidgetSessionResponses];
export type ListPlatformOrganisationsData = {
    body?: never;
    path?: never;
    query?: {
        q?: string;
        /**
         * Opaque cursor from `next_cursor`.
         */
        cursor?: string;
        limit?: number;
    };
    url: '/v1/platform/organisations';
};
export type ListPlatformOrganisationsErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type ListPlatformOrganisationsError = ListPlatformOrganisationsErrors[keyof ListPlatformOrganisationsErrors];
export type ListPlatformOrganisationsResponses = {
    /**
     * Organisations.
     */
    200: PlatformOrganisationPage;
};
export type ListPlatformOrganisationsResponse = ListPlatformOrganisationsResponses[keyof ListPlatformOrganisationsResponses];
export type CreateOrganisationData = {
    body: OrgCreate;
    headers: {
        /**
         * Client-generated UUID; a replay returns the original response for 24 hours (D-020, D-115).
         */
        'Idempotency-Key': string;
    };
    path?: never;
    query?: never;
    url: '/v1/platform/organisations';
};
export type CreateOrganisationErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type CreateOrganisationError = CreateOrganisationErrors[keyof CreateOrganisationErrors];
export type CreateOrganisationResponses = {
    /**
     * Created.
     */
    201: PlatformOrganisation;
};
export type CreateOrganisationResponse = CreateOrganisationResponses[keyof CreateOrganisationResponses];
export type AddPlatformStaffData = {
    body: PlatformStaffAdd;
    path?: never;
    query?: never;
    url: '/v1/platform/staff';
};
export type AddPlatformStaffErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * The object is not in a state that allows this (`INVALID_STATE`, `CONFLICT`, `WINDOW_CLOSED`, `ALREADY_CLAIMED`, `LAST_OWNER`, `LAST_REQUIRED_METHOD`, `RECOVERY_LOCKED`, …).
     */
    409: Problem;
};
export type AddPlatformStaffError = AddPlatformStaffErrors[keyof AddPlatformStaffErrors];
export type AddPlatformStaffResponses = {
    /**
     * Added.
     */
    201: PlatformStaff;
};
export type AddPlatformStaffResponse = AddPlatformStaffResponses[keyof AddPlatformStaffResponses];
export type RequestBreakGlassData = {
    body: SupportAccessRequest;
    path?: never;
    query?: never;
    url: '/v1/platform/support-access';
};
export type RequestBreakGlassErrors = {
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
};
export type RequestBreakGlassError = RequestBreakGlassErrors[keyof RequestBreakGlassErrors];
export type RequestBreakGlassResponses = {
    /**
     * Pending approval.
     */
    201: SupportAccessGrant;
};
export type RequestBreakGlassResponse = RequestBreakGlassResponses[keyof RequestBreakGlassResponses];
export type SetFlagData = {
    body: FlagUpdate;
    path: {
        flag_key: string;
    };
    query?: never;
    url: '/v1/platform/flags/{flag_key}';
};
export type SetFlagErrors = {
    /**
     * Missing, invalid or expired token (`NOT_AUTHENTICATED`), or an anonymous user on an account-only endpoint (`AUTH_REQUIRED`).
     */
    401: Problem;
    /**
     * Not allowed (`FORBIDDEN`, `MFA_REQUIRED`, `BLOCKED`, `TURNSTILE_FAILED`, `PLAN_LIMIT`, `EMAIL_MISMATCH`, `EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`, `ORG_INACTIVE`, …).
     */
    403: Problem;
    /**
     * Does not exist or the caller may not see it (`NOT_FOUND`).
     */
    404: Problem;
    /**
     * Validation failed (`VALIDATION_FAILED`, `CODE_INVALID`, `IDEMPOTENCY_MISMATCH`).
     */
    422: Problem;
};
export type SetFlagError = SetFlagErrors[keyof SetFlagErrors];
export type SetFlagResponses = {
    /**
     * Saved.
     */
    204: void;
};
export type SetFlagResponse = SetFlagResponses[keyof SetFlagResponses];
