// Backup: everything the app has saved, as one file, and the check made before a
// backup is put back. No DOM access. Nothing is sent anywhere: the file goes wherever
// the user saves it.

export const BACKUP_APP = 'near-vision-trainer';
export const BACKUP_FORMAT = 1;

const pad = (n) => String(n).padStart(2, '0');

// data: { settings: { key: value }, evaluations: [...], sessions: [...] }
export function buildBackup(data, { appVersion, now = new Date() }) {
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: now.toISOString(),
    appVersion,
    settings: data.settings || {},
    evaluations: data.evaluations || [],
    sessions: data.sessions || [],
  };
}

export function backupFileName(now = new Date()) {
  return `near-vision-trainer-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

const isRecordList = (list) => Array.isArray(list)
  && list.every((r) => r && typeof r === 'object' && !Array.isArray(r) && typeof r.startedAt === 'string');

// Is this a backup this version can put back?
//   { ok: true, counts: { evaluations, sessions, settings }, exportedAt, appVersion }
//   { ok: false, error }   error is a plain sentence
export function checkBackup(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'This file is not a backup of this app.' };
  if (data.app !== BACKUP_APP) return { ok: false, error: 'This file is not a backup of this app.' };
  if (data.format !== BACKUP_FORMAT) return { ok: false, error: 'This backup was made by a newer version of the app. Update the app first.' };
  if (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) return { ok: false, error: 'The backup is damaged: its settings are missing.' };
  if (!isRecordList(data.evaluations)) return { ok: false, error: 'The backup is damaged: its evaluations cannot be read.' };
  if (!isRecordList(data.sessions)) return { ok: false, error: 'The backup is damaged: its sessions cannot be read.' };
  return {
    ok: true,
    counts: { evaluations: data.evaluations.length, sessions: data.sessions.length, settings: Object.keys(data.settings).length },
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : null,
    appVersion: typeof data.appVersion === 'string' ? data.appVersion : null,
  };
}

// Read the text of a file as a backup.
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file cannot be read as a backup.' };
  }
  const check = checkBackup(data);
  return check.ok ? { ...check, data } : check;
}
