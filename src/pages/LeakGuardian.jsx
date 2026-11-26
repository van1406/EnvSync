import { useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  FileUp,
  Loader2,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { Badge, Button, GlassCard, PageHeader, ProgressBar } from '../components/ui.jsx'
import { scanFiles } from '../lib/leakScanner.js'
import { DEMO_FILES } from '../lib/demo.js'
import { formatDate } from '../lib/format.js'

export default function LeakGuardian() {
  const { logEvent, projects } = useWorkspace()
  const toast = useToast()
  const inputRef = useRef(null)

  const [files, setFiles] = useState([])
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pasteName, setPasteName] = useState('')
  const [pasteBody, setPasteBody] = useState('')
  const [showPaste, setShowPaste] = useState(false)

  async function addFiles(fileList) {
    setError('')
    const next = [...files]
    for (const file of Array.from(fileList)) {
      if (file.size > 512 * 1024) {
        setError(`${file.name} is larger than 512 KB and was skipped.`)
        continue
      }
      if (file.name.toLowerCase().endsWith('.zip')) {
        setError('ZIP archives are a prototype limitation in this build — extract the files and select them individually.')
        continue
      }
      const content = await file.text()
      next.push({ name: file.name, content })
    }
    setFiles(next)
    setReport(null)
  }

  function addPasted() {
    if (!pasteName.trim() || !pasteBody.trim()) {
      setError('Give the pasted snippet a file name and some content.')
      return
    }
    setFiles((prev) => [...prev, { name: pasteName.trim(), content: pasteBody }])
    setPasteName('')
    setPasteBody('')
    setShowPaste(false)
    setReport(null)
    setError('')
  }

  async function runScan() {
    setError('')
    if (!files.length) {
      setError('Add at least one file or the sample project to scan.')
      return
    }
    setBusy(true)
    try {
      const result = scanFiles(files)
      setReport(result)
      await logEvent({
        type: 'leak.scanned',
        message: `Leak scan completed: ${result.findings.length} potential issue(s) across ${result.filesScanned} file(s)`,
        severity: result.findings.length ? 'warning' : 'success',
        projectId: projects[0]?.id,
      })
      toast.success(`Scan complete — ${result.findings.length} potential issue(s) found.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function loadSample() {
    setFiles(DEMO_FILES.map((f) => ({ ...f })))
    setReport(null)
    setError('')
  }

  function clearAll() {
    setFiles([])
    setReport(null)
    setError('')
  }

  const tone = report
    ? report.score >= 80
      ? 'green'
      : report.score >= 55
        ? 'amber'
        : 'red'
    : 'grey'

  return (
    <div>
      <PageHeader
        title="Secret Leak Guardian"
        subtitle="Scan source files for exposed credentials before they reach Git."
        icon={ShieldAlert}
        actions={
          <>
            <Button variant="ghost" onClick={loadSample}>
              <Sparkles size={15} /> Load sample project
            </Button>
            <Button onClick={runScan} disabled={busy || !files.length}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <ScanSearch size={15} />}
              Scan {files.length ? `${files.length} file${files.length === 1 ? '' : 's'}` : 'files'}
            </Button>
          </>
        }
      />

      <div className="grid lg:grid-cols-[1fr_320px] gap-4 items-start">
        <div className="space-y-3">
          {/* dropzone */}
          <GlassCard className="p-4">
            <div
              className="rounded-xl border border-dashed p-6 sm:p-8 text-center transition-colors hover:border-indigo-400/50"
              style={{ borderColor: 'var(--border-strong)' }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                addFiles(e.dataTransfer.files)
              }}
            >
              <span className="mx-auto grid place-items-center h-11 w-11 rounded-xl bg-indigo-500/12 border border-indigo-400/25 text-indigo-300 mb-3">
                <FileUp size={19} />
              </span>
              <p className="text-[13px] font-semibold">Drop project files here</p>
              <p className="text-[11.5px] text-muted mt-1 leading-relaxed">
                Source files, .env files and .gitignore are read locally in your browser.
              </p>
              <div className="flex flex-wrap justify-center gap-2 mt-3.5">
                <Button variant="ghost" className="h-9" onClick={() => inputRef.current?.click()}>
                  Choose files
                </Button>
                <Button variant="ghost" className="h-9" onClick={() => setShowPaste((s) => !s)}>
                  Paste a snippet
                </Button>
              </div>
              <input
                ref={inputRef}
                type="file"
                multiple
                className="hidden"
                accept=".js,.jsx,.ts,.tsx,.json,.env,.yml,.yaml,.txt,.md,.py,.rb,.go,.java,.php,.sh,.toml,.ini,.cfg,.conf,.properties"
                onChange={(e) => addFiles(e.target.files)}
              />
              <p className="text-[10.5px] text-muted mt-3">
                ZIP upload is not implemented in this build — select extracted files instead.
              </p>
            </div>

            {showPaste ? (
              <div className="mt-3 glass-soft p-3 space-y-2">
                <input
                  className="field h-9 text-[12.5px]"
                  placeholder="file name, e.g. config.js"
                  value={pasteName}
                  onChange={(e) => setPasteName(e.target.value)}
                />
                <textarea
                  className="field mono text-[12px]"
                  rows={5}
                  spellCheck={false}
                  placeholder="Paste code or configuration…"
                  value={pasteBody}
                  onChange={(e) => setPasteBody(e.target.value)}
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" className="h-8 text-[12px]" onClick={() => setShowPaste(false)}>Cancel</Button>
                  <Button className="h-8 text-[12px]" onClick={addPasted}>Add snippet</Button>
                </div>
              </div>
            ) : null}

            {error ? (
              <p className="text-[12px] text-rose-400 mt-3 inline-flex items-start gap-1.5">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {error}
              </p>
            ) : null}
          </GlassCard>

          {/* file list */}
          {files.length ? (
            <GlassCard className="p-3.5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] uppercase tracking-wider text-muted font-bold">
                  Files to scan ({files.length})
                </p>
                <button
                  type="button"
                  className="text-[11.5px] text-muted hover:text-rose-300 inline-flex items-center gap-1"
                  onClick={clearAll}
                >
                  <Trash2 size={12} /> Clear all
                </button>
              </div>
              <div className="space-y-1">
                {files.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/5">
                    <FileCode2 size={14} className="text-indigo-300 shrink-0" />
                    <span className="mono text-[11.5px] truncate flex-1">{file.name}</span>
                    <span className="text-[10.5px] text-muted shrink-0">{file.content.split('\n').length} lines</span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      className="text-muted hover:text-rose-300"
                      onClick={() => {
                        setFiles((prev) => prev.filter((_, i) => i !== index))
                        setReport(null)
                      }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </GlassCard>
          ) : null}

          {/* report */}
          {report ? (
            <GlassCard className="p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted font-bold">Security scan results</p>
                  <h3 className="text-base font-bold mt-0.5">
                    {report.findings.length
                      ? `${report.findings.length} potential issue${report.findings.length === 1 ? '' : 's'} detected`
                      : 'No leaked secrets detected'}
                  </h3>
                  <p className="text-[11px] text-muted mt-0.5">
                    {report.filesScanned} files · scanned locally {formatDate(report.scannedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[10.5px] uppercase tracking-wider text-muted font-bold">Security score</p>
                    <p className="text-2xl font-extrabold tabular-nums">{report.score}</p>
                  </div>
                  <div className="w-28"><ProgressBar value={report.score} tone={tone} /></div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {['critical', 'high', 'medium', 'low'].map((sev) => (
                  report.counts[sev] ? (
                    <Badge key={sev} tone={sev === 'critical' || sev === 'high' ? 'red' : sev === 'medium' ? 'amber' : 'grey'}>
                      {report.counts[sev]} {sev}
                    </Badge>
                  ) : null
                ))}
              </div>

              {report.notes.map((note) => (
                <div
                  key={note.id}
                  className={`glass-soft p-3 mb-2 flex items-start gap-2.5 ${note.severity === 'success' ? 'border-emerald-400/25' : ''}`}
                >
                  {note.severity === 'success' ? (
                    <CheckCircle2 size={15} className="text-emerald-300 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle size={15} className="text-amber-300 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <p className="text-[12px] font-semibold">{note.title}</p>
                    <p className="text-[11.5px] text-secondary mt-0.5 leading-snug">{note.detail}</p>
                  </div>
                </div>
              ))}

              {report.findings.length ? (
                <div className="mt-3 space-y-2">
                  {report.findings.map((finding) => (
                    <div key={finding.id} className="glass-soft p-3">
                      <div className="flex flex-wrap items-center gap-2 justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge tone={finding.severity === 'critical' || finding.severity === 'high' ? 'red' : finding.severity === 'medium' ? 'amber' : 'blue'}>
                            {finding.severity.toUpperCase()}
                          </Badge>
                          <span className="text-[12.5px] font-semibold truncate">{finding.category}</span>
                        </div>
                        <span className="mono text-[10.5px] text-muted">
                          {finding.file}:{finding.line}
                        </span>
                      </div>
                      <p className="mono text-[11.5px] text-secondary mt-2 break-all">{finding.masked}</p>
                      <p className="text-[11.5px] text-muted mt-1.5 leading-snug">
                        <span className="font-semibold text-[color:var(--text-secondary)]">Fix:</span> {finding.remediation}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-soft p-4 flex items-start gap-2.5">
                  <ShieldCheck size={16} className="text-emerald-300 mt-0.5 shrink-0" />
                  <p className="text-[12px] text-secondary leading-relaxed">
                    No hardcoded credentials matched the scanner rules. Keep secrets in the vault and
                    ensure <span className="mono">.env</span> stays in <span className="mono">.gitignore</span>.
                  </p>
                </div>
              )}
            </GlassCard>
          ) : null}
        </div>

        {/* sidebar */}
        <GlassCard className="p-4">
          <p className="text-[11px] uppercase tracking-wider text-muted font-bold mb-2.5">How scanning works</p>
          <ul className="space-y-2.5 text-[11.5px] text-secondary leading-snug">
            <li className="flex gap-2">
              <ShieldCheck size={13} className="text-emerald-300 mt-0.5 shrink-0" />
              Files are parsed in this tab. Nothing is uploaded to the server.
            </li>
            <li className="flex gap-2">
              <ShieldCheck size={13} className="text-emerald-300 mt-0.5 shrink-0" />
              Matches are masked before they are displayed or logged.
            </li>
            <li className="flex gap-2">
              <AlertTriangle size={13} className="text-amber-300 mt-0.5 shrink-0" />
              Detection is pattern-based: always verify findings manually.
            </li>
          </ul>
          <div className="mt-3.5 pt-3 border-t hairline">
            <p className="text-[10.5px] text-muted leading-relaxed">
              Detects AWS keys, Stripe/OpenAI/GitHub/Slack tokens, private key blocks, database URLs,
              hardcoded passwords, JWT secrets and unprotected .env files.
            </p>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
