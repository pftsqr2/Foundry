import Dexie, { type Table } from 'dexie'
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
import type { DataLayer, Repo } from './repos'

class MathFoundryDB extends Dexie {
  schools!: Table<School, string>
  admins!: Table<Admin, string>
  teachers!: Table<Teacher, string>
  students!: Table<Student, string>
  parents!: Table<Parent, string>
  sections!: Table<ClassSection, string>
  invites!: Table<InviteCode, string>
  progress!: Table<SkillProgress, string>
  attempts!: Table<Attempt, string>
  assignments!: Table<Assignment, string>
  challenges!: Table<Challenge, string>
  audit!: Table<AuditLogEntry, string>
  duplicates!: Table<DuplicateFlag, string>
  kv!: Table<{ key: string; value: string }, string>
  bugBank!: Table<BugBankEntry, string>
  explanations!: Table<Explanation, string>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      schools: 'id',
      admins: 'id, schoolId',
      teachers: 'id, schoolId, schoolEmail',
      students: 'id, schoolId, *sectionIds, ownerTeacherId, schoolEmail, studentId',
      parents: 'id',
      sections: 'id, schoolId, teacherId',
      invites: 'code, studentId',
      progress: 'id, studentId, skillId',
      attempts: 'id, studentId, [studentId+skillId], at',
      assignments: 'id, sectionId',
      challenges: 'id, challengerId, opponentId',
      audit: 'id, at',
      duplicates: 'id, teacherId',
      kv: 'key',
    })
    this.version(2).stores({
      bugBank: 'id, studentId, skillId',
      explanations: 'id, studentId, skillId',
    })
  }
}

function repo<T, K extends string = string>(table: Table<T, K>): Repo<T, K> {
  return {
    get: (id) => table.get(id),
    list: () => table.toArray(),
    put: async (item) => {
      await table.put(item)
    },
    bulkPut: async (items) => {
      await table.bulkPut(items)
    },
    delete: (id) => table.delete(id),
  }
}

export function createDexieDataLayer(name = 'mathfoundry'): DataLayer {
  const db = new MathFoundryDB(name)
  return {
    schools: repo(db.schools),
    admins: repo(db.admins),
    teachers: {
      ...repo(db.teachers),
      byEmail: (email) => db.teachers.where('schoolEmail').equalsIgnoreCase(email.trim()).first(),
      bySchool: (schoolId) => db.teachers.where('schoolId').equals(schoolId).toArray(),
    },
    students: {
      ...repo(db.students),
      bySchool: (schoolId) => db.students.where('schoolId').equals(schoolId).toArray(),
      bySection: (sectionId) => db.students.where('sectionIds').equals(sectionId).toArray(),
      byOwnerTeacher: (teacherId) => db.students.where('ownerTeacherId').equals(teacherId).toArray(),
    },
    parents: repo(db.parents),
    sections: {
      ...repo(db.sections),
      bySchool: (schoolId) => db.sections.where('schoolId').equals(schoolId).toArray(),
      byTeacher: (teacherId) => db.sections.where('teacherId').equals(teacherId).toArray(),
    },
    invites: {
      ...repo(db.invites),
      byStudent: (studentId) => db.invites.where('studentId').equals(studentId).toArray(),
    },
    progress: {
      ...repo(db.progress),
      forStudent: (studentId) => db.progress.where('studentId').equals(studentId).toArray(),
      forStudents: (ids) => db.progress.where('studentId').anyOf(ids).toArray(),
    },
    attempts: {
      ...repo(db.attempts),
      forStudent: (studentId) => db.attempts.where('studentId').equals(studentId).sortBy('at'),
      forStudents: (ids) => db.attempts.where('studentId').anyOf(ids).toArray(),
      forSkill: (studentId, skillId) => db.attempts.where('[studentId+skillId]').equals([studentId, skillId]).sortBy('at'),
    },
    assignments: {
      ...repo(db.assignments),
      bySections: (ids) => db.assignments.where('sectionId').anyOf(ids).toArray(),
    },
    challenges: {
      ...repo(db.challenges),
      forStudent: async (id) => {
        const [a, b] = await Promise.all([
          db.challenges.where('challengerId').equals(id).toArray(),
          db.challenges.where('opponentId').equals(id).toArray(),
        ])
        return [...a, ...b].sort((x, y) => y.createdAt - x.createdAt)
      },
    },
    audit: repo(db.audit),
    duplicates: {
      ...repo(db.duplicates),
      byTeacher: (teacherId) => db.duplicates.where('teacherId').equals(teacherId).toArray(),
    },
    bugBank: {
      ...repo(db.bugBank),
      forStudent: (id) => db.bugBank.where('studentId').equals(id).toArray(),
    },
    explanations: {
      ...repo(db.explanations),
      forStudents: (ids) => db.explanations.where('studentId').anyOf(ids).toArray(),
    },
    kv: {
      getItem: async (key) => (await db.kv.get(key))?.value ?? null,
      setItem: async (key, value) => {
        await db.kv.put({ key, value })
      },
      removeItem: async (key) => {
        await db.kv.delete(key)
      },
    },
    wipe: async () => {
      await Promise.all(db.tables.map((t) => t.clear()))
    },
  }
}
