import Papa from 'papaparse'

export type RosterKind = 'students' | 'teachers' | 'sections'

export interface FieldSpec {
  key: string
  label: string
  required: boolean
  /** Header names recognised automatically (compared after normalising). */
  aliases: string[]
  validate?: (value: string) => string | null
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const email = (v: string) => (EMAIL.test(v) ? null : 'Not a valid email address')
const grade = (v: string) => (/^(K|\d{1,2})$/i.test(v) && (v.toUpperCase() === 'K' || (+v >= 1 && +v <= 12)) ? null : 'Grade must be K or 1–12')
const subject = (v: string) => (['math', 'ela'].includes(v.toLowerCase()) ? null : 'Subject must be math or ela')
const id = (v: string) => (/^[\w.-]+$/.test(v) ? null : 'IDs may use letters, numbers, - _ . only')

/** Expected columns. Mappings are configurable, so real exports with other header names still work. */
export const SCHEMAS: Record<RosterKind, FieldSpec[]> = {
  students: [
    { key: 'student_id', label: 'Student ID', required: true, aliases: ['studentid', 'id', 'student_number', 'sis_id'], validate: id },
    { key: 'first_name', label: 'First name', required: true, aliases: ['first', 'firstname', 'given_name'] },
    { key: 'last_name', label: 'Last name', required: true, aliases: ['last', 'lastname', 'surname', 'family_name'] },
    { key: 'grade', label: 'Grade', required: true, aliases: ['grade_level', 'gr'], validate: grade },
    { key: 'school_email', label: 'School email', required: true, aliases: ['email', 'student_email'], validate: email },
    { key: 'section_id', label: 'Section ID', required: true, aliases: ['section', 'class_id', 'course_section'], validate: id },
    { key: 'guardian_name', label: 'Guardian name', required: true, aliases: ['parent_name', 'guardian'] },
    { key: 'guardian_email', label: 'Guardian email', required: false, aliases: ['parent_email'], validate: email },
  ],
  teachers: [
    { key: 'teacher_id', label: 'Teacher ID', required: true, aliases: ['teacherid', 'id', 'staff_id'], validate: id },
    { key: 'first_name', label: 'First name', required: true, aliases: ['first', 'firstname'] },
    { key: 'last_name', label: 'Last name', required: true, aliases: ['last', 'lastname', 'surname'] },
    { key: 'school_email', label: 'School email', required: true, aliases: ['email', 'staff_email'], validate: email },
  ],
  sections: [
    { key: 'section_id', label: 'Section ID', required: true, aliases: ['section', 'id', 'class_id'], validate: id },
    { key: 'course_name', label: 'Course name', required: true, aliases: ['course', 'course_title', 'class_name'] },
    { key: 'subject', label: 'Subject', required: true, aliases: ['subject_area'], validate: subject },
    { key: 'period', label: 'Period', required: true, aliases: ['block', 'class_period'] },
    { key: 'teacher_id', label: 'Teacher ID', required: true, aliases: ['teacher', 'staff_id'], validate: id },
  ],
}

/** Field that must be unique within a file. */
export const PRIMARY_KEY: Record<RosterKind, string> = { students: 'student_id', teachers: 'teacher_id', sections: 'section_id' }
const UNIQUE_EXTRA: Record<RosterKind, string[]> = { students: ['school_email'], teachers: ['school_email'], sections: [] }

/** field key -> CSV header (or null when not mapped) */
export type ColumnMapping = Record<string, string | null>

export interface RowError {
  field: string | null
  message: string
}

export interface ParsedRow {
  /** 1-based line number in the file (header is line 1). */
  line: number
  values: Record<string, string>
  errors: RowError[]
}

export interface ParseResult {
  kind: RosterKind
  headers: string[]
  mapping: ColumnMapping
  /** Required fields with no mapped column. When non-empty nothing can be imported. */
  missingColumns: string[]
  /** CSV columns the app does not use. They are dropped and never stored. */
  ignoredColumns: string[]
  rows: ParsedRow[]
  validRows: Record<string, string>[]
  fileErrors: string[]
}

export function normaliseHeader(h: string): string {
  return h
    .replace(/^﻿/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
}

export function autoMap(kind: RosterKind, headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {}
  const used = new Set<string>()
  for (const f of SCHEMAS[kind]) {
    const candidates = [f.key, ...f.aliases]
    const match = headers.find((h) => !used.has(h) && candidates.includes(normaliseHeader(h)))
    mapping[f.key] = match ?? null
    if (match) used.add(match)
  }
  return mapping
}

export function parseRoster(kind: RosterKind, text: string, mappingOverride?: ColumnMapping): ParseResult {
  const parsed = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.replace(/^﻿/, '').trim(),
  })
  const headers = (parsed.meta.fields ?? []).filter((h) => h !== '')
  const fileErrors: string[] = []
  if (headers.length === 0) fileErrors.push('The file has no header row.')
  const mapping = { ...autoMap(kind, headers), ...(mappingOverride ?? {}) }
  const schema = SCHEMAS[kind]
  const missingColumns = schema.filter((f) => f.required && !mapping[f.key]).map((f) => f.key)
  const mappedHeaders = new Set(Object.values(mapping).filter(Boolean) as string[])
  const ignoredColumns = headers.filter((h) => !mappedHeaders.has(h))

  const rows: ParsedRow[] = parsed.data.map((raw, i) => {
    const values: Record<string, string> = {}
    const errors: RowError[] = []
    for (const f of schema) {
      const header = mapping[f.key]
      // Only mapped fields are copied: unused columns (addresses, phones…) never leave the parser.
      const v = header ? (raw[header] ?? '').trim() : ''
      values[f.key] = v
      if (!header) continue
      if (!v) {
        if (f.required) errors.push({ field: f.key, message: `${f.label} is required` })
        continue
      }
      const problem = f.validate?.(v)
      if (problem) errors.push({ field: f.key, message: problem })
    }
    return { line: i + 2, values, errors }
  })

  for (const e of parsed.errors) {
    const row = typeof e.row === 'number' ? rows[e.row] : undefined
    if (row && e.code === 'TooFewFields') row.errors.push({ field: null, message: 'Row has fewer columns than the header' })
    else if (row && e.code === 'TooManyFields') row.errors.push({ field: null, message: 'Row has more columns than the header' })
    else if (!row) fileErrors.push(e.message)
  }

  // Duplicate IDs (and emails) inside the file: the first occurrence wins, later ones are errors.
  for (const key of [PRIMARY_KEY[kind], ...UNIQUE_EXTRA[kind]]) {
    if (!mapping[key]) continue
    const seen = new Map<string, number>()
    for (const r of rows) {
      const v = r.values[key]?.toLowerCase()
      if (!v) continue
      const first = seen.get(v)
      if (first !== undefined) r.errors.push({ field: key, message: `Duplicate ${key.replace('_', ' ')} (same as line ${first})` })
      else seen.set(v, r.line)
    }
  }

  const blocked = missingColumns.length > 0 || fileErrors.length > 0
  const validRows = blocked ? [] : rows.filter((r) => r.errors.length === 0).map((r) => r.values)
  return { kind, headers, mapping, missingColumns, ignoredColumns, rows, validRows, fileErrors }
}

export function templateCsv(kind: RosterKind): string {
  return SCHEMAS[kind].map((f) => f.key).join(',') + '\n'
}
