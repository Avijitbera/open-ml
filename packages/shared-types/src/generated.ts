/*
 * AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.
 * Source of truth: schemas/src/openml_schemas/ (Python Pydantic).
 * Regenerate with: cd schemas && uv run openml-export-schemas
 */

/** Role assigned to an Open ML account. */
export type UserRole = "learner" | "educator" | "admin";

/** Difficulty rating for courses and lessons. */
export type DifficultyLevel = "beginner" | "intermediate" | "advanced";

/** Kind of learning unit inside a module. */
export type LessonType = "concept" | "experiment" | "quiz" | "challenge";

/** Public representation of an authenticated user. */
export interface User {
  /** Unique user identifier (UUID). */
  id: string;
  /** Display name. */
  name: string;
  /** Primary email address. */
  email: string;
  /** Account role. */
  role?: UserRole;
  /** Whether the account is active. */
  is_active?: boolean;
  /** Account creation timestamp (UTC). */
  created_at: string;
  /** Last account update timestamp (UTC). */
  updated_at?: string | null;
}

/** Payload for POST /auth/register. */
export interface RegisterRequest {
  /** Full name. */
  name: string;
  /** Email address. */
  email: string;
  /** Plaintext password (min 8 chars). */
  password: string;
}

/** Payload for POST /auth/login. */
export interface LoginRequest {
  /** Registered email address. */
  email: string;
  /** Account password. */
  password: string;
}

/** Payload for POST /auth/refresh. */
export interface RefreshTokenRequest {
  /** Valid refresh token. */
  refresh_token: string;
}

/** Access/refresh token pair returned by auth endpoints. */
export interface TokenResponse {
  /** Short-lived bearer access token. */
  access_token: string;
  /** Refresh token if issued. */
  refresh_token?: string | null;
  /** Token scheme. */
  token_type?: string;
  /** Access token lifetime in seconds. */
  expires_in: number;
}

/** Combined user profile and token response for login/register. */
export interface AuthResponse {
  user: User;
  tokens: TokenResponse;
}

/** Lightweight lesson metadata used in navigation and manifests. */
export interface LessonSummary {
  /** Unique lesson slug/ID. */
  id: string;
  title: string;
  type?: LessonType;
  /** Display order within the module. */
  order: number;
  /** Estimated reading/activity time. */
  estimated_minutes: number;
  /** XP earned on completion. */
  xp_reward?: number;
  /** Optional path relative to curriculum/ pointing to the MDX lesson file. */
  content_path?: string | null;
}

/** Full lesson record including MDX content location and prerequisites. */
export interface Lesson {
  /** Unique lesson slug/ID. */
  id: string;
  title: string;
  type?: LessonType;
  /** Display order within the module. */
  order: number;
  /** Estimated reading/activity time. */
  estimated_minutes: number;
  /** XP earned on completion. */
  xp_reward?: number;
  /** Relative path to the MDX file. */
  content_path: string;
  course_id: string;
  module_id: string;
  summary?: string;
  /** Required lesson IDs. */
  prerequisites?: string[];
  tags?: string[];
}

/** A grouped set of lessons within a course. */
export interface Module {
  /** Unique module slug/ID. */
  id: string;
  title: string;
  description?: string;
  /** Display order within the course. */
  order: number;
  lessons?: LessonSummary[];
}

/** Course card metadata used in the course catalog. */
export interface CourseSummary {
  /** Unique course slug/ID. */
  id: string;
  /** URL-friendly course slug. */
  slug: string;
  title: string;
  description: string;
  difficulty?: DifficultyLevel;
  /** Top-level curriculum category. */
  category: string;
  /** Estimated completion time in hours. */
  estimated_hours: number;
  module_count?: number;
  lesson_count?: number;
  tags?: string[];
}

/** Full course definition including ordered modules. */
export interface Course {
  /** Unique course slug/ID. */
  id: string;
  /** URL-friendly course slug. */
  slug: string;
  title: string;
  description: string;
  difficulty?: DifficultyLevel;
  /** Top-level curriculum category. */
  category: string;
  /** Estimated completion time in hours. */
  estimated_hours: number;
  module_count?: number;
  lesson_count?: number;
  tags?: string[];
  schema_version?: string;
  /** Required course IDs. */
  prerequisites?: string[];
  modules?: Module[];
}

/** Top-level manifest describing available Open ML courses. */
export interface CurriculumManifest {
  schema_version?: string;
  courses?: CourseSummary[];
}

/** Current authenticated learner's progress and gamification summary. */
export interface UserProgressResponse {
  /** Total accumulated XP. */
  total_xp?: number;
  /** Current learner level. */
  current_level?: number;
  /** Current daily streak. */
  current_streak?: number;
  /** Longest achieved daily streak. */
  longest_streak?: number;
  /** Completed lesson keys formatted as '<course_slug>:<lesson_slug>'. */
  completed_lessons?: string[];
}

/** Payload for POST /progress/lessons/complete. */
export interface CompleteLessonRequest {
  /** Course ID or slug. */
  course_id: string;
  /** Lesson ID or slug. */
  lesson_id: string;
  /** Optional time spent on the lesson in seconds. */
  time_spent_seconds?: number;
}

/** Result of completing a lesson (idempotent XP award). */
export interface CompleteLessonResponse {
  /** True if the lesson was already marked completed. */
  already_completed?: boolean;
  /** XP awarded by this request. */
  xp_awarded?: number;
  progress: UserProgressResponse;
}
