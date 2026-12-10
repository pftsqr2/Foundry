import { useId, useMemo, useState } from 'react'
import { SCHEMAS, parseRoster, templateCsv, type ColumnMapping, type ParseResult, type RosterKind } from '../engine/csv'
import { Button } from './ui'

/**
 * Upload or paste a CSV, adjust column mapping, preview with errors highlighted,
 * then import only the valid rows.
 */
export function CsvImporter({
  kind,
  onImport,
  importLabel = 'Import valid rows',
  sampleHref,
}: {
  kind: RosterKind
  sampleHref?: string
  onImport(rows: Record<string, string>[], result: ParseResult): Promise<void> | void
  importLabel?: string
}) {
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const ids = useId()
  const result = useMemo(() => (text.trim() ? parseRoster(kind, text, mapping) : null), [kind, text, mapping])
  const schema = SCHEMAS[kind]

  async function onFile(file: File | undefined) {
    if (!file) return
    setFileName(file.name)
    setMapping(undefined)
    setText(await file.text())
  }

  const errorRows = result?.rows.filter((r) => r.errors.length > 0).length ?? 0
  const canImport = !!result && result.validRows.length > 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="tap inline-flex cursor-pointer items-center rounded-xl border-2 border-dashed border-slate-400 bg-white px-4 py-2 font-semibold hover:bg-slate-50">
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          📄 Choose CSV file
        </label>
        {fileName && <span className="text-slate-700">{fileName}</span>}
        <a
          className="text-blue-800 underline"
          download={`${kind}-template.csv`}
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(templateCsv(kind))}`}
        >
          Download template
        </a>
        <a className="text-blue-800 underline" href={sampleHref ?? `${import.meta.env.BASE_URL}samples/${kind}.csv`} download>
          Sample file
        </a>
      </div>
      <details>
        <summary className="tap cursor-pointer py-2 font-semibold text-blue-800">…or paste CSV text</summary>
        <label htmlFor={`${ids}-paste`} className="sr-only">
          CSV text
        </label>
        <textarea
          id={`${ids}-paste`}
          className="mt-2 h-32 w-full rounded-xl border-2 border-slate-300 p-2 font-mono text-sm"
          value={text}
          onChange={(e) => {
            setFileName(null)
            setText(e.target.value)
          }}
        />
      </details>

      {result && (
        <>
          <fieldset className="rounded-xl border border-slate-200 p-3">
            <legend className="px-1 font-bold">Column mapping</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {schema.map((f) => {
                const missing = result.missingColumns.includes(f.key)
                return (
                  <label key={f.key} className="flex flex-col text-sm">
                    <span className={missing ? 'font-semibold text-red-800' : ''}>
                      {missing && <span aria-hidden="true">⚠ </span>}
                      {f.label}
                      {f.required ? '' : ' (optional)'}
                      {missing && ' — required, not mapped'}
                    </span>
                    <select
                      className={`tap rounded-lg border-2 bg-white px-2 ${missing ? 'border-red-600' : 'border-slate-300'}`}
                      value={result.mapping[f.key] ?? ''}
                      onChange={(e) => setMapping({ ...result.mapping, [f.key]: e.target.value || null })}
                    >
                      <option value="">— not mapped —</option>
                      {result.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                )
              })}
            </div>
            {result.ignoredColumns.length > 0 && (
              <p className="mt-2 text-sm text-slate-700">
                Ignored and not stored: <strong>{result.ignoredColumns.join(', ')}</strong>
              </p>
            )}
          </fieldset>

          <div role="status" className="rounded-xl bg-slate-50 p-3">
            {result.fileErrors.map((e) => (
              <p key={e} className="font-semibold text-red-800">
                ⚠ {e}
              </p>
            ))}
            {result.missingColumns.length > 0 ? (
              <p className="font-semibold text-red-800">⚠ Map every required column before importing.</p>
            ) : (
              <p>
                <strong>{result.validRows.length}</strong> row(s) ready to import
                {errorRows > 0 && (
                  <>
                    , <strong className="text-red-800">{errorRows}</strong> row(s) with errors will be skipped
                  </>
                )}
                .
              </p>
            )}
          </div>

          <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Preview of rows to import</caption>
              <thead className="sticky top-0 bg-slate-100">
                <tr>
                  <th scope="col" className="p-2">
                    Line
                  </th>
                  <th scope="col" className="p-2">
                    Status
                  </th>
                  {schema.map((f) => (
                    <th key={f.key} scope="col" className="p-2">
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => {
                  const bad = r.errors.length > 0
                  return (
                    <tr key={r.line} className={`border-t border-slate-200 ${bad ? 'bg-red-50' : ''}`}>
                      <td className="p-2">{r.line}</td>
                      <td className="p-2">
                        {bad ? (
                          <span className="font-semibold text-red-800">
                            ✕ {r.errors.map((e) => e.message).join('; ')}
                          </span>
                        ) : (
                          <span className="text-emerald-800">✓ OK</span>
                        )}
                      </td>
                      {schema.map((f) => {
                        const err = r.errors.find((e) => e.field === f.key)
                        return (
                          <td key={f.key} className={`p-2 ${err ? 'font-semibold text-red-900 underline decoration-red-600 decoration-wavy' : ''}`} title={err?.message}>
                            {r.values[f.key] || (err ? '(empty)' : '')}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <Button
            disabled={!canImport || busy}
            onClick={async () => {
              setBusy(true)
              try {
                await onImport(result.validRows, result)
                setText('')
                setFileName(null)
                setMapping(undefined)
              } finally {
                setBusy(false)
              }
            }}
          >
            {importLabel} ({result.validRows.length})
          </Button>
        </>
      )}
    </div>
  )
}
