import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../services/api';
import { DailyActivitySummary, EodTaskReportItem } from '../../types';
import {
  FileText,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  Send,
  Loader2,
} from 'lucide-react';

interface EodReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void | Promise<void>;
  prefillSummary?: DailyActivitySummary | null;
  isMandatory?: boolean;
}

export const EodReportModal: React.FC<EodReportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  prefillSummary,
  isMandatory = false,
}) => {
  const [summary, setSummary] = useState<DailyActivitySummary | null>(prefillSummary || null);
  const [summaryNote, setSummaryNote] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && !prefillSummary) {
      loadDraftSummary();
    } else if (prefillSummary) {
      setSummary(prefillSummary);
    }
  }, [isOpen, prefillSummary]);

  const loadDraftSummary = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getDailyActivitySummary();
      setSummary(data);
    } catch (err: any) {
      setError(err.message || 'Failed to generate EOD summary preview.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const completedTasks: EodTaskReportItem[] = summary
    ? summary.tasks.filter((t) => t.isCompleted).map((t) => ({
        id: t.id,
        title: t.title,
        projectName: t.projectName,
        timeSpentMinutes: t.totalLoggedMinutes,
        status: t.status,
        type: t.type,
      }))
    : [];

  const inProgressTasks: EodTaskReportItem[] = summary
    ? summary.tasks.filter((t) => !t.isCompleted).map((t) => ({
        id: t.id,
        title: t.title,
        projectName: t.projectName,
        timeSpentMinutes: t.totalLoggedMinutes,
        status: t.status,
        type: t.type,
      }))
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedSummary = summaryNote.trim();
    if (!trimmedSummary) {
      setError('End of the Day summary is mandatory before submitting.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await api.submitEodReport({
        summaryNote: trimmedSummary,
        completedTasks,
        inProgressTasks,
      });
      await onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit End of Day report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[6px] transition-all animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl border border-[#EDE7DD] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-gold-fade-in">
        
        {/* Header */}
        <div className="p-5 bg-[#FAF7F2] border-b border-[#EDE7DD] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FAF4EC] text-[#BA954F] border border-[#EDE3D4]">
              <FileText className="h-5 w-5 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">
                End of Day (EOD) Report
              </h2>
              <p className="text-xs text-[#78716C]">
                Daily summary submitted automatically to Admin on shift completion
              </p>
            </div>
          </div>
          {!isMandatory && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#78716C] hover:text-[#1C1917] hover:bg-white rounded-xl transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#F5D5D0] text-[#B91C1C] text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-12 text-center text-xs text-[#78716C] space-y-2">
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#BA954F]" />
              <p>Compiling your daily task activity...</p>
            </div>
          ) : (
            <>
              {/* Completed Tasks List */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#1C1917] uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#2D6A4F]" />
                  Completed Deliverables & Tasks ({completedTasks.length})
                </h3>
                <div className="divide-y divide-[#F5EFE6] border border-[#EDE7DD] rounded-2xl overflow-hidden bg-white">
                  {completedTasks.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#78716C]">
                      No tasks completed today.
                    </div>
                  ) : (
                    completedTasks.map((item) => (
                      <div key={item.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-[#1C1917] truncate">{item.title}</p>
                          <p className="text-[11px] text-[#78716C]">{item.projectName || 'Task'}</p>
                        </div>
                        {item.timeSpentMinutes ? (
                          <span className="shrink-0 text-[11px] font-semibold text-[#BA954F] bg-[#FAF4EC] px-2 py-0.5 rounded-full border border-[#EDE3D4]">
                            {item.timeSpentMinutes}m spent
                          </span>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* In Progress Tasks */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#1C1917] uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#BA954F]" />
                  Pending & In Progress for Tomorrow ({inProgressTasks.length})
                </h3>
                <div className="divide-y divide-[#F5EFE6] border border-[#EDE7DD] rounded-2xl overflow-hidden bg-white">
                  {inProgressTasks.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#78716C]">
                      No pending tasks remaining.
                    </div>
                  ) : (
                    inProgressTasks.map((item) => (
                      <div key={item.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-[#1C1917] truncate">{item.title}</p>
                          <p className="text-[11px] text-[#78716C]">{item.projectName || 'Task'}</p>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF7F2] text-[#78716C] border border-[#EDE7DD]">
                          In Progress
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* End of the Day Summary (Mandatory) */}
              <div className="space-y-2">
                <label htmlFor="eod-summary-input" className="text-xs font-bold text-[#443B30] block">
                  End of the Day <span className="text-[#9E2A2B] font-bold">*</span>
                </label>
                <textarea
                  id="eod-summary-input"
                  rows={3}
                  required
                  value={summaryNote}
                  onChange={(e) => setSummaryNote(e.target.value)}
                  placeholder="Write your end of the day summary, key progress made today..."
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#DFD5C6] rounded-xl text-[#1C1917] placeholder-[#A8A29E] focus:outline-none focus:ring-1 focus:ring-[#BA954F]"
                />
              </div>
            </>
          )}

          {/* Footer Submit */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EDE7DD]">
            {!isMandatory && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-[#78716C] hover:text-[#1C1917] hover:bg-[#FAF7F2] rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting || isLoading || !summaryNote.trim()}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#BA954F] hover:bg-[#A17B2F] rounded-xl shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer btn-hover-lift disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {isMandatory ? 'Submit EOD & Clock Out' : 'Submit EOD Report'}
            </button>
          </div>
        </form>

      </div>
    </div>,
    document.body
  );
};
