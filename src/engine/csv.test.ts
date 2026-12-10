import { describe, expect, it } from 'vitest'
import { autoMap, parseRoster } from './csv'

const STUDENTS = `student_id,first_name,last_name,grade,school_email,section_id,guardian_name,guardian_email
S1,Ana,Lopez,9,ana@school.example.edu,ALG1-P1,Rosa Lopez,rosa@example.com
S2,Ben,Ng,10,ben@school.example.edu,ALG1-P1,Kim Ng,
`

describe('CSV parser', () => {
  it('parses a valid students file', () => {
    const r = parseRoster('students', STUDENTS)
    expect(r.missingColumns).toEqual([])
    expect(r.ignoredColumns).toEqual([])
    expect(r.rows.every((x) => x.errors.length === 0)).toBe(true)
    expect(r.validRows).toHaveLength(2)
    expect(r.validRows[0]).toMatchObject({ student_id: 'S1', first_name: 'Ana', grade: '9', section_id: 'ALG1-P1' })
    expect(r.validRows[1].guardian_email).toBe('')
  })

  it('parses valid teachers and sections files', () => {
    const t = parseRoster('teachers', 'teacher_id,first_name,last_name,school_email\nT1,Lee,Park,lpark@school.example.edu\n')
    expect(t.validRows).toHaveLength(1)
    const s = parseRoster('sections', 'section_id,course_name,subject,period,teacher_id\nALG1-P1,Algebra 1,math,1,T1\n')
    expect(s.validRows).toHaveLength(1)
  })

  it('reports missing required columns and imports nothing', () => {
    const r = parseRoster('students', 'student_id,first_name,grade\nS1,Ana,9\n')
    expect(r.missingColumns).toEqual(expect.arrayContaining(['last_name', 'school_email', 'section_id', 'guardian_name']))
    expect(r.missingColumns).not.toContain('guardian_email')
    expect(r.validRows).toEqual([])
  })

  it('flags bad rows with field-level errors and keeps the good ones', () => {
    const csv = `student_id,first_name,last_name,grade,school_email,section_id,guardian_name
S1,Ana,Lopez,9,ana@school.example.edu,ALG1-P1,Rosa Lopez
S2,,Ng,14,not-an-email,ALG1-P1,Kim Ng
S3,Cy,Doe,10,cy@school.example.edu
`
    const r = parseRoster('students', csv)
    expect(r.validRows.map((v) => v.student_id)).toEqual(['S1'])
    const bad = r.rows[1]
    expect(bad.line).toBe(3)
    expect(bad.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['first_name', 'grade', 'school_email']))
    const short = r.rows[2]
    expect(short.errors.some((e) => e.message.includes('fewer columns') || e.field === 'section_id')).toBe(true)
  })

  it('flags duplicate IDs and duplicate emails within the file', () => {
    const csv = `teacher_id,first_name,last_name,school_email
T1,Lee,Park,lpark@s.edu
T1,Lee,Parker,lparker@s.edu
T2,Mo,Diaz,lpark@s.edu
`
    const r = parseRoster('teachers', csv)
    expect(r.rows[0].errors).toEqual([])
    expect(r.rows[1].errors[0].message).toMatch(/Duplicate teacher id.*line 2/)
    expect(r.rows[2].errors[0].message).toMatch(/Duplicate school email/)
    expect(r.validRows).toHaveLength(1)
  })

  it('ignores extra columns and never returns their data', () => {
    const csv = `student_id,first_name,last_name,grade,school_email,section_id,guardian_name,home_address,phone
S1,Ana,Lopez,9,ana@school.example.edu,ALG1-P1,Rosa Lopez,12 Elm St,555-0100
`
    const r = parseRoster('students', csv)
    expect(r.ignoredColumns).toEqual(['home_address', 'phone'])
    expect(r.validRows).toHaveLength(1)
    expect(JSON.stringify(r.validRows)).not.toContain('Elm')
    expect(JSON.stringify(r.rows)).not.toContain('555-0100')
  })

  it('maps differently named headers automatically and via an override', () => {
    const csv = `Student Number,First,Last,Grade Level,Email,Class ID,Parent Name
S1,Ana,Lopez,9,ana@s.edu,ALG1-P1,Rosa Lopez
`
    expect(autoMap('students', ['Student Number', 'First', 'Last', 'Grade Level', 'Email', 'Class ID', 'Parent Name'])).toMatchObject({
      student_id: 'Student Number',
      first_name: 'First',
      school_email: 'Email',
      section_id: 'Class ID',
    })
    expect(parseRoster('students', csv).validRows).toHaveLength(1)
    const custom = `Pupil,First,Last,Year,Mail,Group,Carer\nS1,Ana,Lopez,9,ana@s.edu,ALG1-P1,Rosa Lopez\n`
    const r = parseRoster('students', custom, {
      student_id: 'Pupil',
      grade: 'Year',
      school_email: 'Mail',
      section_id: 'Group',
      guardian_name: 'Carer',
    })
    expect(r.missingColumns).toEqual([])
    expect(r.validRows[0]).toMatchObject({ student_id: 'S1', grade: '9', section_id: 'ALG1-P1' })
  })

  it('handles a BOM and quoted fields with commas', () => {
    const csv = `﻿section_id,course_name,subject,period,teacher_id\nA1,"Algebra 1, Honors",math,2,T1\n`
    const r = parseRoster('sections', csv)
    expect(r.validRows[0].course_name).toBe('Algebra 1, Honors')
  })

  it('reports an empty file', () => {
    const r = parseRoster('teachers', '')
    expect(r.fileErrors.length).toBeGreaterThan(0)
    expect(r.validRows).toEqual([])
  })
})
