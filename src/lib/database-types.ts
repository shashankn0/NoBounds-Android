// database row types (to-do types live in src/lib/todos.ts)

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  time_zone: string | null;
  created_at: string;
  updated_at: string;
  last_opened_at: string | null;
};

export type UserAppSettings = {
  user_id: string;
  palette_id: string;
  appearance_mode: 'system' | 'light' | 'dark';
  quiet_hours_start: number | null;
  quiet_hours_end: number | null;
  created_at: string;
  updated_at: string;
};

export type CoupleInviteStatus = 'pending' | 'accepted' | 'expired' | 'revoked' | 'superseded';

export type Couple = {
  id: string;
  reunion_start_date: string | null;
  reunion_end_date: string | null;
  created_at: string;
  updated_at: string;
};

export type CoupleMember = {
  id: string;
  couple_id: string;
  user_id: string;
  role: string;
  joined_at: string;
};

export type CoupleInvite = {
  id: string;
  code: string;
  inviter_user_id: string;
  couple_id: string | null;
  status: CoupleInviteStatus;
  expires_at: string;
  accepted_at: string | null;
  accepted_by_user_id: string | null;
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
};

export type HabitOwnerScope = 'mine' | 'yours' | 'ours';
export type HabitCompletionPolicy = 'either' | 'both';
export type HabitKind = 'standard' | 'weeks_bound' | 'bound_streak';

export type Habit = {
  id: string;
  couple_id: string | null;
  owner_user_id: string;
  title: string;
  owner_scope: HabitOwnerScope;
  completion_policy: HabitCompletionPolicy;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  merged_at: string | null;
  habit_kind: HabitKind;
  reminder_hour: number | null;
};

export type HabitCompletion = {
  id: string;
  habit_id: string;
  user_id: string;
  completion_date: string;
  completed: boolean;
  updated_at: string;
  linked_memory_id: string | null;
};

export type TimelineMemory = {
  id: string;
  couple_id: string | null;
  owner_user_id: string;
  title: string;
  body: string | null;
  occurred_on: string;
  created_at: string;
  merged_at: string | null;
};

export type TimelineMemoryPhoto = {
  id: string;
  memory_id: string;
  storage_path: string;
  sort_order: number;
  created_at: string;
};

export type SoloPromptEntry = {
  id: string;
  couple_id: string | null;
  owner_user_id: string;
  entry_date: string;
  body: string;
  created_at: string;
  merged_at: string | null;
};

export type TimelineFavorite = {
  id: string;
  user_id: string;
  entity_type: 'memory' | 'gratitude' | 'photo' | 'prompt' | 'milestone';
  entity_id: string;
  created_at: string;
};

export type TimelineMilestone = {
  id: string;
  couple_id: string;
  milestone_key: string;
  title: string;
  body: string | null;
  occurred_at: string;
  metadata: Record<string, unknown>;
  created_by_user_id: string | null;
  created_at: string;
};

export type TimelineFeedRow = {
  item_type: 'memory' | 'gratitude' | 'photo' | 'prompt' | 'milestone';
  item_id: string;
  occurred_at: string;
  title: string | null;
  subtitle: string | null;
  entity_type: string;
  entity_id: string;
  is_favorite: boolean;
  metadata: Record<string, unknown>;
  cursor_occurred_at: string;
  cursor_item_id: string;
};

export type PromptTemplate = {
  id: string;
  body: string;
  category: string | null;
  active: boolean;
  created_at: string;
};

export type PromptMessageKind = 'text' | 'prompt' | 'photo_reply';

export type PromptMessage = {
  id: string;
  couple_id: string;
  user_id: string;
  body: string;
  kind: PromptMessageKind;
  photo_id: string | null;
  created_at: string;
};

export type CoupleWeeklyPrompt = {
  id: string;
  couple_id: string;
  week_start: string;
  template_id: string | null;
  timezone: string;
  created_at: string;
};

export type PresenceCaptureSource = 'camera' | 'library';

export type PresencePhoto = {
  id: string;
  couple_id: string;
  user_id: string;
  storage_path: string;
  caption: string | null;
  mood_tag: string | null;
  location_label: string | null;
  created_at: string;
  client_idempotency_key: string | null;
  capture_source: PresenceCaptureSource;
};

// trigger-maintained cache table, select-only for clients
export type CouplePresenceLatest = {
  couple_id: string;
  user_id: string;
  photo_id: string;
  updated_at: string;
};

export type PresenceReaction = {
  id: string;
  photo_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
};

export type NotificationType =
  | 'prompt_unanswered'
  | 'presence_new_photo'
  | 'reaction_photo'
  | 'reaction_prompt'
  | 'habit_reminder'
  | 'milestone'
  | 'reunion_countdown'
  | 'habit_missed_digest'
  | 'cycle_heads_up'
  | 'cycle_symptom_sos'
  | 'pet_activity';

export type NotificationPreference = {
  id: string;
  user_id: string;
  notification_type: string;
  enabled: boolean;
  updated_at: string;
};

export type AppNotification = {
  id: string;
  user_id: string;
  couple_id: string | null;
  notification_type: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  read_at: string | null;
  idempotency_key: string;
  created_at: string;
};

// iOS APNs token table; Android uses android_push_tokens
export type PushDeviceToken = {
  id: string;
  user_id: string;
  device_id: string;
  apns_token: string;
  platform: string;
  updated_at: string;
};

export type UserPet = {
  id: string;
  user_id: string;
  couple_id: string;
  species_key: string;
  name: string;
  bio: string | null;
  last_fed_at: string | null;
  last_played_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PetMessage = {
  id: string;
  couple_id: string;
  sender_user_id: string;
  text: string;
  created_at: string;
};

// values match the database check constraints
export type CycleFlowLevel = 'none' | 'light' | 'medium' | 'heavy';
export type CycleMood = 'happy' | 'calm' | 'anxious' | 'irritable' | 'sad' | 'energetic' | 'tired';
export type CycleSymptomType =
  | 'cramps'
  | 'headache'
  | 'migraine'
  | 'bloating'
  | 'nausea'
  | 'back_pain'
  | 'breast_tenderness'
  | 'fatigue';
export type CycleSymptomSeverity = 'mild' | 'moderate' | 'severe';
export type CycleSymptom = { type: CycleSymptomType; severity: CycleSymptomSeverity };

export type CycleTrackingProfile = {
  user_id: string;
  couple_id: string;
  opted_in_at: string;
  sharing_enabled: boolean;
  unlinked_at: string | null;
  avg_cycle_length_days: number;
  avg_period_length_days: number;
  created_at: string;
  updated_at: string;
};

export type CycleSharingPermissions = {
  user_id: string;
  share_period_dates: boolean;
  share_flow_details: boolean;
  share_moods: boolean;
  share_symptoms: boolean;
  share_phase: boolean;
  updated_at: string;
};

export type CyclePeriodLog = {
  id: string;
  user_id: string;
  couple_id: string;
  period_start_date: string;
  period_length_days: number | null;
};

export type CycleDailyEntry = {
  id: string;
  user_id: string;
  couple_id: string;
  entry_date: string;
  mood: CycleMood | null;
  flow_level: CycleFlowLevel | null;
  symptoms: CycleSymptom[];
  created_at: string;
  updated_at: string;
};

// masked partner rpc shape where unshared fields come back null
export type CyclePartnerDailyEntry = CycleDailyEntry;

export type UserFeedback = {
  id: string;
  user_id: string;
  couple_id: string | null;
  kind: 'feedback' | 'bug_report';
  message: string;
  app_version: string | null;
  os_version: string | null;
  device_model: string | null;
  created_at: string;
};

export type FunnelEventName =
  | 'sign_up'
  | 'sign_in'
  | 'pair_success'
  | 'prompt_answer'
  | 'presence_upload'
  | 'habit_toggle';

export type FunnelEvent = {
  id: string;
  user_id: string;
  event_name: FunnelEventName;
  properties: Record<string, unknown>;
  app_version: string | null;
  os_version: string | null;
  device_model: string | null;
  environment: string;
  created_at: string;
};

export type FlashcardLanguage = 'spanish' | 'japanese';
export type FlashcardMastery = 'new' | 'practice' | 'solid';

export type FlashcardDeck = {
  id: string;
  language_key: FlashcardLanguage;
  title: string;
  subtitle: string | null;
  active: boolean;
  sort_order: number;
  created_at: string;
};

export type FlashcardCard = {
  id: string;
  deck_id: string;
  front_text: string;
  back_text: string;
  reading_text: string | null;
  sort_order: number;
  active: boolean;
  created_at: string;
};

export type FlashcardProgress = {
  user_id: string;
  card_id: string;
  mastery: FlashcardMastery;
  is_starred: boolean;
  review_count: number;
  last_reviewed_at: string | null;
  updated_at: string;
};

export type DateIdeaCategory = 'food' | 'adventure' | 'cozy' | 'creative' | 'games';
export type DateIdeaMode = 'virtual' | 'in_person';
export type CostLevel = 'free' | 'low' | 'medium' | 'high';
export type DateIdeaSetting = 'indoor' | 'outdoor' | 'either';
export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'any';

export type DateIdeaTemplate = {
  id: string;
  title: string;
  summary: string | null;
  category: DateIdeaCategory;
  mode: DateIdeaMode;
  cost_level: CostLevel;
  duration_minutes: number;
  setting: DateIdeaSetting;
  time_of_day: TimeOfDay;
  active: boolean;
  sort_order: number;
  created_at: string;
};

export type CoupleDateIdea = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  summary: string | null;
  category: DateIdeaCategory;
  mode: DateIdeaMode;
  cost_level: CostLevel;
  duration_minutes: number | null;
  setting: DateIdeaSetting | null;
  time_of_day: TimeOfDay | null;
  created_at: string;
  updated_at: string;
};

// exactly one of template_id or couple_idea_id is non-null
export type DateIdeaStar = {
  id: string;
  couple_id: string;
  user_id: string;
  template_id: string | null;
  couple_idea_id: string | null;
};

export type ImportantDate = {
  id: string;
  couple_id: string | null;
  owner_user_id: string;
  title: string;
  description: string | null;
  event_date: string;
  repeats_yearly: boolean;
  created_at: string;
  updated_at: string;
  merged_at: string | null;
};

export type GiftKind = 'gift' | 'act_of_service';
export type GiftRecipient = 'boy' | 'girl' | 'other';

export type GiftIdeaTemplate = {
  id: string;
  title: string;
  summary: string | null;
  kind: GiftKind;
  recipient: GiftRecipient;
  cost_level: CostLevel;
  active: boolean;
  sort_order: number;
  created_at: string;
};

export type CoupleGiftIdea = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  summary: string | null;
  kind: GiftKind;
  recipient: GiftRecipient;
  cost_level: CostLevel;
  created_at: string;
  updated_at: string;
};

export type WeeklyShareKind = 'message' | 'quote' | 'link';

export type WeeklyShareQuote = {
  id: string;
  body: string;
  author: string | null;
  active: boolean;
  sort_order: number;
  created_at: string;
};

export type CoupleWeeklyShare = {
  id: string;
  couple_id: string;
  created_by: string;
  week_start: string;
  kind: WeeklyShareKind;
  body: string;
  url: string | null;
  created_at: string;
  updated_at: string;
};
