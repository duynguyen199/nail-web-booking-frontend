import { useEffect, useState } from 'react'
import { authErrorMessage } from '../auth/api'
import { dismissReport, listReports, removeReportedDesign } from './api'
import { reportLabel, whenEt } from './format'
import { Alert, Notice, Panel, QuietButton, fieldClass } from './ui'
import type { DesignReport } from './types'

export function ReportsPage() {
  const [status, setStatus] = useState('')
  const [reports, setReports] = useState<DesignReport[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    listReports(status || undefined)
      .then((result) => {
        if (active) setReports(result.data)
      })
      .catch((reason: unknown) => {
        if (active) setError(authErrorMessage(reason, 'Reports could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [status])

  async function onDismiss(report: DesignReport) {
    setBusyId(report.id)
    setError(null)
    try {
      const updated = await dismissReport(report.id)
      setReports((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      setNotice('Report dismissed. The design stays.')
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The report could not be dismissed.'))
    } finally {
      setBusyId(null)
    }
  }

  async function onRemove(report: DesignReport) {
    setBusyId(report.id)
    setError(null)
    try {
      await removeReportedDesign(report.id)
      setNotice('That design was removed. The API does not mark the report resolved, so it can stay open.')
      const result = await listReports(status || undefined)
      setReports(result.data)
    } catch (reason: unknown) {
      setError(authErrorMessage(reason, 'The design could not be removed.'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Panel title="Reports" lede="Review reported portfolio photos. Dismissing keeps the design. Removing deletes that design only.">
      <Alert message={error} />
      {notice ? (
        <div className="mb-3">
          <Notice>{notice}</Notice>
        </div>
      ) : null}
      <label className="block text-sm font-semibold" htmlFor="report-status">
        Status
        <select id="report-status" value={status} onChange={(event) => setStatus(event.target.value)} className={fieldClass}>
          <option value="">All</option>
          <option value="OPEN">Open</option>
          <option value="DISMISSED">Dismissed</option>
          <option value="REMOVED">Removed</option>
        </select>
      </label>
      <p className="mt-3 text-sm leading-5 text-[#6d5b55]">
        There is no list of every photo. Only designs someone reported appear here.
      </p>
      {loading ? <p className="mt-4 text-[#6d5b55]">Loading reports…</p> : null}
      {!loading && reports.length === 0 ? <p className="mt-4 text-sm text-[#6d5b55]">No reports.</p> : null}
      <ul className="mt-4 space-y-3">
        {reports.map((report) => (
          <li key={report.id} className="overflow-hidden rounded-3xl bg-[#fffaf7]">
            {report.designUrl ? <img src={report.designUrl} alt="" className="aspect-square w-full object-cover" /> : null}
            <div className="px-4 py-4">
              <p className="text-sm font-semibold text-[#6e2c3a]">{reportLabel(report.status)}</p>
              <p className="mt-2 text-sm leading-5">{report.reason}</p>
              <p className="mt-2 text-sm text-[#6d5b55]">
                Reported by {report.reporterUsername} · {whenEt(report.createdAt)}
              </p>
              {report.status === 'OPEN' ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <QuietButton disabled={busyId === report.id} onClick={() => void onDismiss(report)}>
                    Dismiss
                  </QuietButton>
                  <QuietButton disabled={busyId === report.id} onClick={() => void onRemove(report)}>
                    Remove design
                  </QuietButton>
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
