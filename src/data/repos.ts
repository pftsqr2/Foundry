import type {
  Admin,
  Assignment,
  Attempt,
  AuditLogEntry,
  BugBankEntry,
  Challenge,
  ClassSection,
  DuplicateFlag,
  Explanation,
  InviteCode,
  Parent,
  School,
  SkillProgress,
  Student,
  Teacher,
} from '../domain/types'

/**
 * Data-access interfaces. UI and services only depend on these, so the local
 * IndexedDB implementation can be swapped for Firebase/Supabase later.
 */
export interface Repo<T, K = string> {
  get(id: K): Promise<T | undefined>
  list(): Promise<T[]>
  put(item: T): Promise<void>
  bulkPut(items: T[]): Promise<void>
  delete(id: K): Promise<void>
}

export interface SchoolRepo extends Repo<School> {}
export interface AdminRepo extends Repo<Admin> {}

export interface TeacherRepo extends Repo<Teacher> {
  byEmail(email: string): Promise<Teacher | undefined>
  bySchool(schoolId: string): Promise<Teacher[]>
}

export interface StudentRepo extends Repo<Student> {
  bySchool(schoolId: string): Promise<Student[]>
  bySection(sectionId: string): Promise<Student[]>
  byOwnerTeacher(teacherId: string): Promise<Student[]>
}

export interface ParentRepo extends Repo<Parent> {}

export interface SectionRepo extends Repo<ClassSection> {
  bySchool(schoolId: string): Promise<ClassSection[]>
  byTeacher(teacherId: string): Promise<ClassSection[]>
}

export interface InviteRepo extends Repo<InviteCode> {
  byStudent(studentId: string): Promise<InviteCode[]>
}

export interface ProgressRepo extends Repo<SkillProgress> {
  forStudent(studentId: string): Promise<SkillProgress[]>
  forStudents(studentIds: string[]): Promise<SkillProgress[]>
}

export interface AttemptRepo extends Repo<Attempt> {
  forStudent(studentId: string): Promise<Attempt[]>
  forStudents(studentIds: string[]): Promise<Attempt[]>
  forSkill(studentId: string, skillId: string): Promise<Attempt[]>
}

export interface AssignmentRepo extends Repo<Assignment> {
  bySections(sectionIds: string[]): Promise<Assignment[]>
}

export interface ChallengeRepo extends Repo<Challenge> {
  forStudent(studentId: string): Promise<Challenge[]>
}

export interface AuditRepo extends Repo<AuditLogEntry> {}
export interface DuplicateRepo extends Repo<DuplicateFlag> {
  byTeacher(teacherId: string): Promise<DuplicateFlag[]>
}

export interface BugBankRepo extends Repo<BugBankEntry> {
  forStudent(studentId: string): Promise<BugBankEntry[]>
}

export interface ExplanationRepo extends Repo<Explanation> {
  forStudents(studentIds: string[]): Promise<Explanation[]>
}

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

export interface DataLayer {
  schools: SchoolRepo
  admins: AdminRepo
  teachers: TeacherRepo
  students: StudentRepo
  parents: ParentRepo
  sections: SectionRepo
  invites: InviteRepo
  progress: ProgressRepo
  attempts: AttemptRepo
  assignments: AssignmentRepo
  challenges: ChallengeRepo
  audit: AuditRepo
  duplicates: DuplicateRepo
  bugBank: BugBankRepo
  explanations: ExplanationRepo
  kv: KeyValueStore
  /** Wipe everything (used by "Reset demo data"). */
  wipe(): Promise<void>
}
