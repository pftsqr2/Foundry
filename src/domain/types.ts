// Core domain model. Every learning-content and class entity is tagged with a
// subject so ELA can be added without schema changes.

export type Subject = 'math' | 'ela'
export type Role = 'admin' | 'teacher' | 'student' | 'parent'
export type Tier = 'basic' | 'standard' | 'advanced' | 'conceptual'
export type MasteryStage = 'not_started' | 'attempted' | 'familiar' | 'proficient' | 'mastered' | 'locked'
export type RankingScope = 'individual' | 'class' | 'school' | 'global'
export type AccountTier = 'free' | 'teacher_pro' | 'school_license'
export type AnswerFormat = 'math_expression' | 'numeric' | 'multiple_choice' | 'segment_select' | 'short_text'
export type Outcome = 'correct' | 'almost_retry_correct' | 'almost_retry_incorrect' | 'incorrect'
export type AlmostReason = 'not_simplified' | 'wrong_variable' | 'sign_error' | 'wrong_form'
export type AttemptContext = 'practice' | 'diagnostic' | 'assignment' | 'game' | 'challenge' | 'retention'

export interface FeatureFlags {
  games: boolean
  rankings: boolean
  friendChallenges: boolean
  parentPortal: boolean
  diagnostics: boolean
  elaSubject: boolean
}

export interface SchoolSettings {
  defaultRankingScope: RankingScope
  allowGlobalRankings: boolean
}

export interface School {
  id: string
  name: string
  accountTier: AccountTier
  featureFlags: FeatureFlags
  settings: SchoolSettings
}

/** Auth is simulated. `authProvider` leaves room for "Sign in with Google" later. */
export interface AuthIdentity {
  email: string
  authProvider: 'demo' | 'google'
}

export interface Admin {
  id: string
  schoolId: string
  displayName: string
  auth: AuthIdentity
}

export interface Teacher {
  id: string
  /** null for independent teachers who are not attached to a school. */
  schoolId: string | null
  /** External id from the school directory CSV (teacher_id). */
  directoryId: string | null
  firstName: string
  lastName: string
  schoolEmail: string
  displayName: string | null
  claimed: boolean
  accountTier: AccountTier
}

export interface ConsentRecord {
  /** For students under 13 the school consents on the parent's behalf (COPPA school exception). */
  grantedBy: 'school' | 'parent' | 'self'
  grantedAt: number
  scope: string[]
}

export type VisibilityLevel = 'private' | 'teachers' | 'class' | 'school'

export interface StudentVisibility {
  /** Who can see the nickname in rankings/challenges. Real names are never shown there. */
  nickname: VisibilityLevel
  progress: VisibilityLevel
}

export interface Student {
  id: string
  schoolId: string | null
  /** External id from the CSV (student_id). */
  studentId: string
  firstName: string
  lastName: string
  grade: number
  schoolEmail: string
  sectionIds: string[]
  /** Owner teacher for students created by an independent roster upload. */
  ownerTeacherId: string | null
  guardianName: string | null
  guardianEmail: string | null
  birthYear: number
  under13: boolean
  consent: ConsentRecord
  visibility: StudentVisibility
  nickname: string
  nicknameStatus: 'generated' | 'pending' | 'approved'
  pendingNickname: string | null
  rankingOptIn: boolean
  challengeOptIn: boolean
  /** Skills whose reference card has been read. */
  cardsSeen: string[]
  diagnosticDone: boolean
}

export interface Parent {
  id: string
  displayName: string
  auth: AuthIdentity
  linkedStudentIds: string[]
}

export interface ClassSection {
  id: string
  schoolId: string | null
  sectionId: string
  courseName: string
  subject: Subject
  period: string
  /** Directory teacher_id from the sections CSV. */
  directoryTeacherId: string | null
  /** App teacher id once claimed (or owner for independent rosters). */
  teacherId: string | null
  defaultRankingScope: RankingScope
}

export interface InviteCode {
  code: string
  studentId: string
  createdBy: string
  createdAt: number
  expiresAt: number
  usedBy: string | null
  usedAt: number | null
}

export interface Topic {
  id: string
  subject: Subject
  name: string
  order: number
}

export interface Skill {
  id: string
  topicId: string
  subject: Subject
  name: string
  description: string
  order: number
  /** Skills to draw easier "warm-up" items from in the recovery loop. */
  prerequisites: string[]
  /** Hint ladder step 1: where to start. */
  hintStart: string
  /** Hint ladder step 2: the concept or sign to watch. */
  hintConcept: string
}

export interface WorkedExample {
  problem: string
  steps: string[]
  answer: string
}

export interface ReferenceCard {
  id: string
  skillId: string
  subject: Subject
  /** One line linking the skill to high-school algebra or real life (teacher-editable). */
  whyItMatters: string
  /** One-sentence rule for the 15-second concept cut. */
  coreRule: string
  /** Short watch-out shown with a warning mark. */
  watchOut: string
  /** Correct work next to the common mistake. */
  compare: { correct: string; mistake: string; note: string }
  vocabulary: { term: string; meaning: string }[]
  examples: [WorkedExample, WorkedExample]
  pitfall: string
}

export interface Stimulus {
  id: string
  title: string
  body: string
  mediaType: 'text' | 'image' | 'audio'
}

export type AnswerSpec =
  | { kind: 'math'; latex: string; form: MathForm }
  | { kind: 'choice'; correctIndex: number }
  | { kind: 'segment'; correctIndex: number }
  | { kind: 'text'; accepted: string[] }

/**
 * `any`: any equivalent form is fine. `simplified`: must be fully simplified.
 * `factored`: must be written as a product. `fraction` / `decimal`: number form required.
 */
export type MathForm = 'any' | 'simplified' | 'factored' | 'fraction' | 'decimal'

export interface Question {
  id: string
  skillId: string
  subject: Subject
  tier: Tier
  format: AnswerFormat
  /** Text with inline math between $...$ */
  prompt: string
  answer: AnswerSpec
  choices?: string[]
  /** Text segments for segment_select (e.g. steps or sentences). */
  segments?: string[]
  /** Worked solution, each step is LaTeX. */
  solution: string[]
  hint?: string
  /** Optional per-question hint ladder; otherwise built from the skill. */
  hints?: [string, string, string]
  /** Predicted wrong answers tagged with the misconception they reveal. */
  mistakes?: { latex: string; tag: MisconceptionTag }[]
  /** 'explain': an "explain it to a 5-year-old" item. */
  itemKind?: 'explain'
  stimulus?: Stimulus
}

export type MisconceptionTag =
  | 'sign_error'
  | 'sign_distribution'
  | 'partial_distribution'
  | 'sign_rule_product'
  | 'subtract_negative'
  | 'unsimplified_fraction'
  | 'add_denominators'
  | 'reciprocal_wrong'
  | 'like_terms'
  | 'combine_unlike'
  | 'gcf_not_pulled'
  | 'not_factored'
  | 'factor_signs'
  | 'decimal_place'
  | 'partial_product'
  | 'inverse_operation'
  | 'wrong_variable'
  | 'order_less_than'
  | 'other'

/** A missed or "almost" problem kept for later review. */
export interface BugBankEntry {
  id: string
  studentId: string
  skillId: string
  subject: Subject
  tag: MisconceptionTag
  question: Question
  studentAnswer: string
  at: number
  resolved: boolean
  reviewCount: number
}

/** Free-text "explain it to a 5-year-old" answer for teacher review (AI grading hook later). */
export interface Explanation {
  id: string
  studentId: string
  skillId: string
  subject: Subject
  prompt: string
  text: string
  at: number
  status: 'new' | 'reviewed'
  teacherRating: 'clear' | 'needs_work' | null
  teacherNote: string | null
  /** Filled by an automatic grader once one is connected. */
  autoScore: number | null
  autoFeedback: string | null
}

export interface Attempt {
  id: string
  studentId: string
  skillId: string
  subject: Subject
  questionId: string
  tier: Tier
  outcome: Outcome
  almostReason: AlmostReason | null
  xp: number
  context: AttemptContext
  at: number
  /** Hint-ladder steps opened before answering (0-3). */
  hintsUsed?: number
  /** Extra XP on top of the base (solo solve, recovery warm-up). */
  bonusXp?: number
  misconception?: MisconceptionTag | null
  itemKind?: 'explain'
  recovery?: boolean
}

export interface RetentionRecord {
  at: number
  passed: boolean
}

export interface SkillProgress {
  id: string // `${studentId}:${skillId}`
  studentId: string
  skillId: string
  subject: Subject
  xp: number
  stage: MasteryStage
  /** Stage floor set by the diagnostic. */
  placedStage: MasteryStage | null
  masteredAt: number | null
  lockedAt: number | null
  retentionDueAt: number | null
  retention: RetentionRecord[]
  reviewRecommended: boolean
  updatedAt: number
}

export interface Assignment {
  id: string
  sectionId: string
  subject: Subject
  title: string
  skillIds: string[]
  dueAt: number
  createdBy: string
  createdAt: number
  /** Correct answers needed per skill to count as complete. */
  targetCorrect: number
}

export interface Challenge {
  id: string
  subject: Subject
  mode: 'live' | 'beat'
  skillId: string
  challengerId: string
  opponentId: string
  challengerScore: number | null
  opponentScore: number | null
  status: 'pending' | 'complete' | 'declined'
  createdAt: number
}

/** Derived for display. */
export interface LeaderboardEntry {
  subject: Subject
  studentId: string
  nickname: string
  schoolId: string | null
  value: number
  rank: number
  isViewer: boolean
}

export interface AuditLogEntry {
  id: string
  actorId: string
  actorRole: Role
  action: 'view_student' | 'view_section' | 'export' | 'link_parent' | 'import_csv' | 'merge_student'
  targetType: 'student' | 'section' | 'school'
  targetId: string
  at: number
}

export interface DuplicateFlag {
  id: string
  teacherId: string
  /** Student created by the independent roster upload. */
  rosterStudentId: string
  /** Matching school-directory student. */
  existingStudentId: string
  matchedBy: 'school_email' | 'student_id'
  status: 'open' | 'merged' | 'kept_separate'
}
