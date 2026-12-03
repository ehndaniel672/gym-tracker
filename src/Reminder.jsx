import { useLiveQuery } from 'dexie-react-hooks'
import { db, setSetting } from './db'
import { exportBackup } from './backup'

const DAY = 86400000
export const BACKUP_EVERY_DAYS = 14

// Backup reminder (F19): after 14 days without a backup, once real (not sample) workouts exist.
export function BackupReminder() {
  const state = useLiveQuery(async () => {
    const [last, snooze, real] = await Promise.all([
      db.settings.get('lastBackupAt'), db.settings.get('backupReminderSnoozedUntil'),
      db.workouts.filter((w) => !!w.ended && !w.sample).count(),
    ])
    return { last: last?.value || null, snooze: snooze?.value || 0, real }
  }, [], null)
  if (!state || !state.real) return null
  const age = state.last ? Math.floor((Date.now() - new Date(state.last)) / DAY) : null
  if (age != null && age <= BACKUP_EVERY_DAYS) return null
  if (state.snooze > Date.now()) return null
  return (
    <div className="reminder" role="status">
      <strong>{age == null ? 'No backup yet' : `Last backup ${age} days ago`}</strong>
      <span className="small muted">Your workouts only live on this phone. Save a backup to Files or iCloud Drive.</span>
      <span className="row-gap">
        <button type="button" className="btn accent" onClick={exportBackup}>Export backup</button>
        <button type="button" className="btn ghost" onClick={() => setSetting('backupReminderSnoozedUntil', Date.now() + 3 * DAY)}>Later</button>
      </span>
    </div>
  )
}
