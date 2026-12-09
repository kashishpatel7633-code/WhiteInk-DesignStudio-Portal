import { api } from '../services/api';

export interface DriveProjectRef {
  id?: string;
  driveUrl?: string | null;
  driveFolderId?: string | null;
}

/**
 * Resolves the Google Drive folder URL for a project, preferring the auto-created
 * project folder ID so it opens the specific Company -> Project folder directly.
 */
export function resolveProjectDriveUrl(project?: DriveProjectRef | null): string | null {
  if (project?.driveFolderId && project.driveFolderId.trim()) {
    return `https://drive.google.com/drive/folders/${project.driveFolderId.trim()}`;
  }
  if (project?.driveUrl && project.driveUrl.trim()) {
    const url = project.driveUrl.trim();
    return url.startsWith('http') ? url : `https://${url}`;
  }
  return null;
}

function navigateTab(popup: Window | null, url: string) {
  if (popup && !popup.closed) {
    popup.opener = null;
    popup.location.href = url;
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/**
 * Opens the project's Google Drive folder in a new browser tab, ensuring the
 * Company -> Project folder exists on the backend when driveFolderId is not yet set.
 */
export async function openProjectDriveFolder(
  project?: DriveProjectRef | null,
  projectId?: string
): Promise<string | null> {
  // If we already have the exact Google Drive folder ID, open it synchronously.
  if (project?.driveFolderId && project.driveFolderId.trim()) {
    const folderUrl = `https://drive.google.com/drive/folders/${project.driveFolderId.trim()}`;
    window.open(folderUrl, '_blank', 'noopener,noreferrer');
    return folderUrl;
  }

  const targetProjectId = projectId || project?.id;
  // Open a tab synchronously on user click so async folder resolution is not popup-blocked.
  const popup = targetProjectId ? window.open('about:blank', '_blank') : null;

  if (targetProjectId) {
    try {
      const resolved = await api.ensureProjectDriveFolder(targetProjectId);
      if (resolved?.driveUrl) {
        navigateTab(popup, resolved.driveUrl);
        return resolved.driveUrl;
      }
    } catch {
      // Fall through to local/company fallbacks
    }
  }

  const fallbackProjectUrl = resolveProjectDriveUrl(project);
  if (fallbackProjectUrl) {
    navigateTab(popup, fallbackProjectUrl);
    return fallbackProjectUrl;
  }

  try {
    const root = await api.getCompanyDrive();
    if (root?.driveUrl) {
      navigateTab(popup, root.driveUrl);
      return root.driveUrl;
    }
  } catch {
    // Ignore fallback failure
  }

  if (popup && !popup.closed) {
    popup.close();
  }
  return null;
}
