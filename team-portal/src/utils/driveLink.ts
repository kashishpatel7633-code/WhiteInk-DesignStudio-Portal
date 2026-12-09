import { api } from '../services/api';

export interface DriveProjectRef {
  id?: string;
  driveUrl?: string | null;
  driveFolderId?: string | null;
}

/**
 * Resolves the Google Drive folder URL for a project from its driveUrl or driveFolderId.
 */
export function resolveProjectDriveUrl(project?: DriveProjectRef | null): string | null {
  if (project?.driveUrl && project.driveUrl.trim()) {
    const url = project.driveUrl.trim();
    return url.startsWith('http') ? url : `https://${url}`;
  }
  if (project?.driveFolderId && project.driveFolderId.trim()) {
    return `https://drive.google.com/drive/folders/${project.driveFolderId.trim()}`;
  }
  return null;
}

/**
 * Opens the project's Google Drive folder in a new browser tab, falling back to
 * fetching the project or company root Drive URL when not already loaded.
 */
export async function openProjectDriveFolder(
  project?: DriveProjectRef | null,
  projectId?: string
): Promise<string | null> {
  let targetUrl = resolveProjectDriveUrl(project);
  if (targetUrl) {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    return targetUrl;
  }

  if (projectId) {
    try {
      const fullProject = await api.getProjectById(projectId);
      targetUrl = resolveProjectDriveUrl(fullProject);
      if (targetUrl) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        return targetUrl;
      }
    } catch {
      // Fall through to company Drive root
    }
  }

  try {
    const root = await api.getCompanyDrive();
    if (root?.driveUrl) {
      window.open(root.driveUrl, '_blank', 'noopener,noreferrer');
      return root.driveUrl;
    }
  } catch {
    // Ignore fallback failure
  }

  return null;
}
