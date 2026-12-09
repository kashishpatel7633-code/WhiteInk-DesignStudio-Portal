import React, { useState } from 'react';
import { ExternalLink, Upload } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Task } from '../../types';
import { api } from '../../services/api';
import { openProjectDriveFolder } from '../../utils/driveLink';

interface SubmitTaskModalProps {
  task: Task;
  onClose: () => void;
  onSubmitted: () => void;
}

export const SubmitTaskModal: React.FC<SubmitTaskModalProps> = ({ task, onClose, onSubmitted }) => {
  const [submissionDescription, setSubmissionDescription] = useState('');
  const [deliverableUrl, setDeliverableUrl] = useState('');
  const [isOpeningDrive, setIsOpeningDrive] = useState(false);
  const [sendDirectlyToClient, setSendDirectlyToClient] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleOpenDrive = async () => {
    setError('');
    setIsOpeningDrive(true);
    try {
      const openedUrl = await openProjectDriveFolder(task.project, task.projectId);
      if (!openedUrl) {
        setError('Project Google Drive folder link is not configured yet.');
        return;
      }
      if (!deliverableUrl.trim()) {
        setDeliverableUrl(openedUrl);
      }
    } finally {
      setIsOpeningDrive(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!submissionDescription.trim()) {
      setError('Completion description is required.');
      return;
    }
    if (!deliverableUrl.trim()) {
      setError('Please provide a Deliverable URL or upload proof to the Project Drive folder.');
      return;
    }
    setIsSubmitting(true);
    setError('');
    try {
      await api.submitTask(task.id, {
        submissionDescription: submissionDescription.trim(),
        deliverableUrl: deliverableUrl.trim(),
        sendDirectlyToClient,
      });
      onSubmitted();
    } catch (err: any) {
      setError(err.message || 'Unable to submit task.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Submit for Internal Review" subtitle="Submit this completed task for admin review and verification." maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3 rounded-lg bg-gold-50 border border-gold-200 text-xs font-semibold text-black/75">
          Submitting deliverable for &quot;{task.title}&quot;. Once submitted, the Admin will review the deliverable before sending to the client.
        </div>
        {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-700">{error}</div>}
        <label className="block text-xs font-bold uppercase tracking-wider text-black">
          Completion Description <span className="text-gold-700">*</span>
          <textarea required rows={4} value={submissionDescription} onChange={(e) => setSubmissionDescription(e.target.value)} placeholder="Describe what was completed and how it meets the task requirements." className="mt-1.5 w-full px-3.5 py-2 text-sm font-medium normal-case tracking-normal border border-gold-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gold-500" />
        </label>
        <label className="block text-xs font-bold uppercase tracking-wider text-black">
          Deliverable URL
          <input type="url" value={deliverableUrl} onChange={(e) => setDeliverableUrl(e.target.value)} placeholder="https://..." className="mt-1.5 w-full px-3.5 py-2 text-sm font-medium normal-case tracking-normal border border-gold-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-gold-500" />
        </label>
        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-black mb-1.5">
            OR Upload Proof to Project Drive <span className="text-black/50 font-medium normal-case tracking-normal">(Opens project folder in new tab)</span>
          </span>
          <div className="flex items-center justify-between gap-2.5 px-3 py-2 bg-gold-50/60 border border-gold-300 rounded-lg">
            <button
              type="button"
              onClick={handleOpenDrive}
              disabled={isOpeningDrive}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-gold-50 text-black border border-gold-300 text-xs font-semibold rounded-lg cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5 text-gold-600" />
              {isOpeningDrive ? 'Opening Drive...' : 'Upload in Project Drive'}
              <ExternalLink className="h-3 w-3 text-gold-600" />
            </button>
            <span className="text-xs text-black/60 truncate">
              {task.project?.name ? `${task.project.name} Drive Folder` : 'Project Drive Folder'}
            </span>
          </div>
          <p className="text-[11px] text-black/55 mt-1">
            * Either paste a Deliverable URL OR click &quot;Upload in Project Drive&quot; to open the project&apos;s Drive folder in a new tab.
          </p>
        </div>
        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-gold-50/70 border border-gold-200 cursor-pointer">
          <input
            type="checkbox"
            checked={sendDirectlyToClient}
            onChange={(e) => setSendDirectlyToClient(e.target.checked)}
            className="h-4 w-4 accent-gold-600 rounded cursor-pointer"
          />
          <span className="text-xs font-semibold text-black">
            Send directly to Client (if Admin / Super Admin is unavailable)
          </span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-bold border border-gold-300 rounded-xl hover:bg-gold-50 cursor-pointer">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-xs font-bold bg-gold-500 border border-gold-600 rounded-xl hover:bg-gold-600 disabled:opacity-50 cursor-pointer">
            {isSubmitting ? 'Submitting...' : sendDirectlyToClient ? 'Submit Directly to Client' : 'Submit for Internal Review'}
          </button>
        </div>
      </form>
    </Modal>
  );
};