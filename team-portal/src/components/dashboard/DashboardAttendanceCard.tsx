import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../context/AuthContext';
import { Attendance, Break } from '../../types';
import { api } from '../../services/api';
import { soundAlerts } from '../../utils/soundAlerts';
import { EodReportModal } from '../attendance/EodReportModal';
import {
  Calendar,
  Clock,
  Timer,
  Coffee,
  Hourglass,
  Play,
  Square,
  CheckCircle2,
  AlertTriangle,
  Info,
  ChevronDown,
  Moon,
  StopCircle,
  PlusCircle,
  FileText,
} from 'lucide-react';

interface DashboardAttendanceCardProps {
  attendance: Attendance | null;
  onAttendanceChange: () => void;
}

export const DashboardAttendanceCard: React.FC<DashboardAttendanceCardProps> = ({
  attendance,
  onAttendanceChange,
}) => {
  const { user } = useAuth();
  const isSuperAdminOrAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals state
  const [showClockOutModal, setShowClockOutModal] = useState(false);
  const [showEarlyClockOutModal, setShowEarlyClockOutModal] = useState(false);
  const [showClockInReasonModal, setShowClockInReasonModal] = useState(false);
  const [clockInReasonTitle, setClockInReasonTitle] = useState('Late Arrival');
  const [clockInReason, setClockInReason] = useState('');
  const [clockOutReasonTitle, setClockOutReasonTitle] = useState('Early Clock-Out');
  const [earlyReason, setEarlyReason] = useState('');
  const [tomorrowTask, setTomorrowTask] = useState('');
  const [officeStartTime, setOfficeStartTime] = useState<string>('09:00');
  const [officeEndTime, setOfficeEndTime] = useState<string>('18:30');
  const [showEodModalAfterClockOut, setShowEodModalAfterClockOut] = useState(false);

  // Overtime state
  const [showStartOvertimeModal, setShowStartOvertimeModal] = useState(false);
  const [showEndOvertimeModal, setShowEndOvertimeModal] = useState(false);
  const [showManualOvertimeModal, setShowManualOvertimeModal] = useState(false);
  const [overtimeReason, setOvertimeReason] = useState('');
  const [overtimeTaskId, setOvertimeTaskId] = useState('');
  const [manualDuration, setManualDuration] = useState('60');
  const [manualReason, setManualReason] = useState('');
  const [manualTaskId, setManualTaskId] = useState('');
  const [userTasks, setUserTasks] = useState<{ id: string; title: string }[]>([]);

  // Live ticking clock every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch office shift schedule settings and active tasks
  useEffect(() => {
    const loadScheduleInfo = async () => {
      try {
        const [settingsRes, overrideRes] = await Promise.allSettled([
          api.getSettings(),
          api.getMyScheduleOverride(),
        ]);
        let start = '09:00';
        let end = '18:30';
        if (settingsRes.status === 'fulfilled' && settingsRes.value) {
          if (settingsRes.value.officeStartTime) start = settingsRes.value.officeStartTime;
          if (settingsRes.value.officeEndTime) end = settingsRes.value.officeEndTime;
        }
        if (overrideRes.status === 'fulfilled' && overrideRes.value?.override) {
          if (overrideRes.value.override.customStartTime) start = overrideRes.value.override.customStartTime;
          if (overrideRes.value.override.customEndTime) end = overrideRes.value.override.customEndTime;
        }
        setOfficeStartTime(start);
        setOfficeEndTime(end);
      } catch {
        // Fallback defaults
      }
    };
    loadScheduleInfo();

    api.getTasks({ status: 'IN_PROGRESS' })
      .then((res: any) => {
        if (Array.isArray(res)) {
          setUserTasks(res.map((t: any) => ({ id: t.id, title: t.title })));
        }
      })
      .catch(() => {});
  }, []);

  const isClockedIn = !!attendance?.clockIn;
  const isClockedOut = !!attendance?.clockOut;
  const activeBreak = attendance?.breaks?.find((b: Break) => !b.endTime) || null;
  const isOnBreak = !!activeBreak;

  // Calculate live working, break, overtime, and effective seconds
  const calculateLiveTimes = () => {
    if (!attendance || !attendance.clockIn) {
      return {
        totalWorkingSec: 0,
        totalBreakSec: 0,
        effectiveWorkingSec: 0,
        totalOvertimeSec: 0,
        activeOvertimeSec: 0,
        activeOvertime: null,
        isOvertimeActive: false,
      };
    }

    const nowMs = isClockedOut && attendance.clockOut
      ? new Date(attendance.clockOut).getTime()
      : currentTime.getTime();

    const clockInMs = new Date(attendance.clockIn).getTime();
    const totalWorkingSec = Math.max(0, Math.floor((nowMs - clockInMs) / 1000));

    let totalBreakSec = 0;
    if (attendance.breaks && attendance.breaks.length > 0) {
      for (const b of attendance.breaks) {
        const startMs = new Date(b.startTime).getTime();
        const endMs = b.endTime ? new Date(b.endTime).getTime() : nowMs;
        totalBreakSec += Math.max(0, Math.floor((endMs - startMs) / 1000));
      }
    }

    // Calculate overtime seconds
    const activeOvertime = attendance.overtimeSessions?.find((s: any) => !s.endTime) || null;
    const isOvertimeActive = !!activeOvertime;

    let totalOvertimeSec = 0;
    let activeOvertimeSec = 0;
    if (attendance.overtimeSessions && attendance.overtimeSessions.length > 0) {
      for (const s of attendance.overtimeSessions) {
        const startMs = new Date(s.startTime).getTime();
        const endMs = s.endTime ? new Date(s.endTime).getTime() : currentTime.getTime();
        const durSec = Math.max(0, Math.floor((endMs - startMs) / 1000));
        totalOvertimeSec += durSec;
        if (!s.endTime) {
          activeOvertimeSec = durSec;
        }
      }
    }

    const effectiveWorkingSec = Math.max(0, totalWorkingSec - totalBreakSec + totalOvertimeSec);

    return {
      totalWorkingSec,
      totalBreakSec,
      effectiveWorkingSec,
      totalOvertimeSec,
      activeOvertimeSec,
      activeOvertime,
      isOvertimeActive,
    };
  };

  const {
    totalWorkingSec,
    totalBreakSec,
    effectiveWorkingSec,
    totalOvertimeSec,
    activeOvertimeSec,
    activeOvertime,
    isOvertimeActive,
  } = calculateLiveTimes();

  const formatHMS = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const formatShortTime = (isoString?: string | null) => {
    if (!isoString) return '--:--';
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const checkClockInStatus = () => {
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const [startH, startM] = officeStartTime.split(':').map((v) => parseInt(v, 10) || 0);
    const scheduledStartMins = startH * 60 + startM;
    const lateThresholdMins = scheduledStartMins + 15;
    const earlyArrivalThresholdMins = scheduledStartMins - 30;

    if (currentMins > lateThresholdMins) {
      return { isSpecial: true, title: 'Late Arrival Reason' };
    }
    if (currentMins < earlyArrivalThresholdMins) {
      return { isSpecial: true, title: 'Early Arrival Reason' };
    }
    return { isSpecial: false, title: '' };
  };

  const checkClockOutStatus = () => {
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const [endH, endM] = officeEndTime.split(':').map((v) => parseInt(v, 10) || 0);
    const scheduledEndMins = endH * 60 + endM;
    const lateOvertimeMins = scheduledEndMins + 60;

    if (currentMins < scheduledEndMins) {
      return { isSpecial: true, title: 'Early Clock-Out Reason', isEarly: true };
    }
    if (currentMins > lateOvertimeMins) {
      return { isSpecial: true, title: 'Late / Overtime Clock-Out Reason', isEarly: false };
    }
    return { isSpecial: false, title: 'Standard Clock-Out', isEarly: false };
  };

  const handleInitiateClockIn = () => {
    setActionError(null);
    setClockInReason('');
    const status = checkClockInStatus();
    if (status.isSpecial) {
      setClockInReasonTitle(status.title);
      setShowClockInReasonModal(true);
    } else {
      executeClockIn();
    }
  };

  const executeClockIn = async (reason?: string) => {
    setIsProcessing(true);
    setActionError(null);
    try {
      await api.clockIn({ clockInReason: reason });
      setShowClockInReasonModal(false);
      setClockInReason('');
      onAttendanceChange();
    } catch (err: any) {
      setActionError(err.message || 'Failed to clock in.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleInitiateClockOut = () => {
    setActionError(null);
    setEarlyReason('');
    setTomorrowTask('');
    const status = checkClockOutStatus();
    if (status.isSpecial) {
      setClockOutReasonTitle(status.title);
      setShowEarlyClockOutModal(true);
    } else {
      setShowClockOutModal(true);
    }
  };

  const handleClockOut = async () => {
    const trimmedTask = tomorrowTask.trim();
    if (!trimmedTask) {
      setActionError('Please specify your planned task for tomorrow before clocking out.');
      return;
    }
    setShowClockOutModal(false);
    setIsProcessing(true);
    setActionError(null);
    try {
      await api.clockOut({ tomorrowTask: trimmedTask });
      setTomorrowTask('');
      onAttendanceChange();
      setShowEodModalAfterClockOut(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to clock out.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEarlyClockOut = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedReason = earlyReason.trim();
    const trimmedTask = tomorrowTask.trim();
    if (!trimmedReason) {
      setActionError('Please provide a reason before proceeding with clock out.');
      return;
    }
    if (!trimmedTask) {
      setActionError('Please specify your planned task for tomorrow before clocking out.');
      return;
    }
    setIsProcessing(true);
    setActionError(null);
    try {
      await api.clockOut({
        earlyClockOutReason: trimmedReason,
        clockOutReason: trimmedReason,
        tomorrowTask: trimmedTask,
      });
      setShowEarlyClockOutModal(false);
      setEarlyReason('');
      setTomorrowTask('');
      onAttendanceChange();
      setShowEodModalAfterClockOut(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to clock out.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartBreak = async () => {
    setIsProcessing(true);
    setActionError(null);
    try {
      await api.startBreak();
      soundAlerts.playSiren(2.5);
      onAttendanceChange();
    } catch (err: any) {
      setActionError(err.message || 'Failed to start break.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndBreak = async () => {
    setIsProcessing(true);
    setActionError(null);
    try {
      await api.endBreak();
      soundAlerts.playSiren(2.5);
      onAttendanceChange();
    } catch (err: any) {
      setActionError(err.message || 'Failed to end break.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartOvertime = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedReason = overtimeReason.trim();
    if (!trimmedReason) {
      setActionError('Please enter a note / reason for your overtime work.');
      return;
    }
    setIsProcessing(true);
    setActionError(null);
    try {
      const selectedTask = userTasks.find((t) => t.id === overtimeTaskId);
      await api.startOvertime({
        reason: trimmedReason,
        taskId: overtimeTaskId || undefined,
        taskTitle: selectedTask?.title || undefined,
      });
      setShowStartOvertimeModal(false);
      setOvertimeReason('');
      setOvertimeTaskId('');
      onAttendanceChange();
    } catch (err: any) {
      setActionError(err.message || 'Failed to start overtime session.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndOvertime = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedReason = overtimeReason.trim();
    if (!trimmedReason) {
      setActionError('Please enter a note / work summary before finishing overtime.');
      return;
    }
    setIsProcessing(true);
    setActionError(null);
    try {
      await api.endOvertime({
        reason: trimmedReason,
      });
      setShowEndOvertimeModal(false);
      setOvertimeReason('');
      onAttendanceChange();
    } catch (err: any) {
      setActionError(err.message || 'Failed to end overtime session.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManualOvertime = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const duration = parseInt(manualDuration, 10);
    if (!duration || duration <= 0) {
      setActionError('Please enter a valid duration in minutes.');
      return;
    }
    if (!manualReason.trim()) {
      setActionError('Please enter a reason or task note for this overtime work.');
      return;
    }
    setIsProcessing(true);
    setActionError(null);
    try {
      const selectedTask = userTasks.find((t) => t.id === manualTaskId);
      await api.logManualOvertime({
        durationMinutes: duration,
        reason: manualReason.trim(),
        taskId: manualTaskId || undefined,
        taskTitle: selectedTask?.title || undefined,
      });
      setShowManualOvertimeModal(false);
      setManualDuration('60');
      setManualReason('');
      setManualTaskId('');
      onAttendanceChange();
    } catch (err: any) {
      setActionError(err.message || 'Failed to log manual overtime.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EDE7DD] shadow-xs p-3.5 sm:p-4 space-y-3 flex flex-col justify-between">
      {/* Attendance Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#FAF4EC] text-[#BA954F] border border-[#EDE3D4]">
            <Calendar className="h-4 w-4 stroke-[1.75]" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#1C1917] tracking-tight">Attendance</h2>
            <p className="text-[11px] text-[#78716C]">Your work hours at a glance</p>
          </div>
        </div>
      </div>

      {/* Error alert if any */}
      {actionError && (
        <div className="p-2.5 rounded-xl bg-[#FDF2F0] border border-[#F5D5D0] text-[#B91C1C] text-xs flex items-center justify-between gap-2 font-medium">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-[11px] underline font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Current Time Banner Box */}
      <div className="bg-[#FAF7F2] rounded-xl border border-[#EDE7DD] p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white border border-[#EDE7DD] flex items-center justify-center text-[#BA954F] shrink-0 shadow-2xs">
            <Clock className="h-4 w-4 stroke-[1.75]" />
          </div>
          <div>
            <div className="text-[10px] font-medium text-[#78716C]">Current Time</div>
            <div className="text-xl sm:text-2xl font-bold text-[#1C1917] tracking-tight font-mono">
              {currentTime.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
              })}
            </div>
            <div className="text-[11px] text-[#78716C]">
              Scheduled Shift: End Time {officeEndTime}
            </div>
          </div>
        </div>

        {/* Status Pill on Right */}
        <div className="self-start sm:self-center">
          {!isClockedIn ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white text-[#78716C] border border-[#EDE7DD] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#BA954F]" />
              Not Clocked In
            </span>
          ) : isOvertimeActive ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs animate-pulse">
              <Moon className="h-3.5 w-3.5 text-amber-600" />
              Overtime Active
            </span>
          ) : isClockedOut ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F0F7F2] text-[#2D6A4F] border border-[#D1E7DD] shadow-2xs">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#2D6A4F]" />
              Shift Completed
            </span>
          ) : isOnBreak ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FDF6E9] text-[#B45309] border border-[#F9E2AF] shadow-2xs animate-pulse">
              <Coffee className="h-3.5 w-3.5 text-[#B45309]" />
              On Break
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FAF4EC] text-[#BA954F] border border-[#EDE3D4] shadow-2xs animate-pulse">
              <Play className="h-3.5 w-3.5 text-[#BA954F] fill-current" />
              Actively Working
            </span>
          )}
        </div>
      </div>

      {/* Metrics Cards Grid */}
      <div className={`grid grid-cols-1 ${totalOvertimeSec > 0 || isOvertimeActive ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5`}>
        {/* Total Working Duration */}
        <div className="p-2.5 rounded-xl border border-[#EDE7DD] bg-white flex flex-col justify-between shadow-2xs">
          <div className="flex items-center gap-1.5 mb-1">
            <div className="p-1 rounded-lg bg-[#FAF4EC] text-[#BA954F] border border-[#EDE3D4]">
              <Timer className="h-3 w-3 stroke-[2]" />
            </div>
            <span className="text-[10px] font-semibold text-[#78716C] truncate">
              Working Duration
            </span>
          </div>
          <div>
            <div className="text-lg font-bold font-mono tracking-tight text-[#1C1917]">
              {isClockedIn ? formatHMS(totalWorkingSec) : '00:00:00'}
            </div>
            <div className="text-[9px] text-[#78716C] mt-0.5 flex items-center justify-between font-medium">
              <span>In: {formatShortTime(attendance?.clockIn)}</span>
              <span>Out: {formatShortTime(attendance?.clockOut)}</span>
            </div>
          </div>
        </div>

        {/* Total Break Duration */}
        <div className="p-2.5 rounded-xl border border-[#EDE7DD] bg-white flex flex-col justify-between shadow-2xs">
          <div className="flex items-center gap-1.5 mb-1">
            <div className="p-1 rounded-lg bg-[#F0FDF4] text-[#15803D] border border-[#DCFCE7]">
              <Coffee className="h-3 w-3 stroke-[2]" />
            </div>
            <span className="text-[10px] font-semibold text-[#78716C] truncate">
              Break Duration
            </span>
          </div>
          <div>
            <div className="text-lg font-bold font-mono tracking-tight text-[#1C1917]">
              {isClockedIn ? formatHMS(totalBreakSec) : '00:00:00'}
            </div>
            <div className="text-[9px] text-[#78716C] mt-0.5 font-medium">
              {attendance?.breaks?.length || 0} session(s)
            </div>
          </div>
        </div>

        {/* Overtime Metric (if active or logged) */}
        {(totalOvertimeSec > 0 || isOvertimeActive) && (
          <div className={`p-2.5 rounded-xl border ${isOvertimeActive ? 'border-amber-300 bg-amber-50/80 shadow-xs' : 'border-[#EDE7DD] bg-[#FAF7F2]'} flex flex-col justify-between shadow-2xs`}>
            <div className="flex items-center gap-1.5 mb-1">
              <div className={`p-1 rounded-lg ${isOvertimeActive ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-white text-amber-800 border border-[#EDE7DD]'}`}>
                <Moon className="h-3 w-3 stroke-[2]" />
              </div>
              <span className="text-[10px] font-semibold text-amber-900 truncate">
                Overtime / WFH
              </span>
            </div>
            <div>
              <div className="text-lg font-bold font-mono tracking-tight text-amber-950">
                {formatHMS(totalOvertimeSec)}
              </div>
              <div className="text-[9px] text-amber-800 mt-0.5 font-medium">
                {attendance?.overtimeSessions?.length || 0} extra session(s)
              </div>
            </div>
          </div>
        )}

        {/* Effective Working Duration */}
        <div className="p-2.5 rounded-xl border border-[#EDE7DD] bg-white flex flex-col justify-between shadow-2xs">
          <div className="flex items-center gap-1.5 mb-1">
            <div className="p-1 rounded-lg bg-[#FAF5FF] text-[#7E22CE] border border-[#F3E8FF]">
              <Hourglass className="h-3 w-3 stroke-[2]" />
            </div>
            <span className="text-[10px] font-semibold text-[#78716C] truncate">
              Effective Working
            </span>
          </div>
          <div>
            <div className="text-lg font-bold font-mono tracking-tight text-[#1C1917]">
              {isClockedIn ? formatHMS(effectiveWorkingSec) : '00:00:00'}
            </div>
            <div className="text-[9px] text-[#78716C] mt-0.5 font-medium">
              Shift + Overtime minus break
            </div>
          </div>
        </div>
      </div>

      {/* Attendance Action Buttons Strip */}
      <div>
        {!isClockedIn ? (
          <button
            type="button"
            onClick={handleInitiateClockIn}
            disabled={isProcessing}
            className="w-full py-2 px-3 bg-[#BA954F] hover:bg-[#A17B2F] text-white font-semibold text-xs rounded-xl shadow-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer btn-hover-lift disabled:opacity-50"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>{isProcessing ? 'Clocking In...' : 'Clock In Now'}</span>
          </button>
        ) : isClockedOut ? (
          isOvertimeActive ? (
            /* LIVE OVERTIME SESSION IN PROGRESS */
            <div className="bg-gradient-to-br from-[#1E293B] to-[#0F172A] border border-slate-700 rounded-xl p-3 sm:p-3.5 text-white space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-300 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
                  Overtime Session Active
                </div>
                <div className="text-base font-bold font-mono text-amber-300">
                  {formatHMS(activeOvertimeSec)}
                </div>
              </div>
              <div className="text-xs text-slate-300 space-y-0.5">
                <p>Started at <span className="font-semibold text-white">{formatShortTime(activeOvertime?.startTime)}</span></p>
                {activeOvertime?.taskTitle && (
                  <p className="text-amber-300 font-medium truncate text-[11px]">
                    Task: {activeOvertime.taskTitle}
                  </p>
                )}
                {activeOvertime?.reason && (
                  <p className="text-slate-400 italic text-[11px] truncate">
                    "{activeOvertime.reason}"
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOvertimeReason(activeOvertime?.reason || '');
                    setShowEndOvertimeModal(true);
                  }}
                  disabled={isProcessing}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  <span>{isProcessing ? 'Ending Session...' : 'End Overtime'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEodModalAfterClockOut(true)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-all inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="h-3 w-3" />
                  <span>EOD Report</span>
                </button>
              </div>
            </div>
          ) : (
            /* SHIFT COMPLETE + OVERTIME ACTIONS */
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 p-2.5 bg-[#FAF7F2] border border-[#EDE7DD] rounded-xl">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Shift finalized{isSuperAdminOrAdmin ? '' : ' for today'}</span>
                  {totalOvertimeSec > 0 && (
                    <span className="text-amber-800 font-normal"> (+{Math.floor(totalOvertimeSec / 60)}m OT)</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowEodModalAfterClockOut(true)}
                  className="px-2.5 py-1 text-xs font-semibold text-[#BA954F] hover:text-[#A17B2F] bg-white hover:bg-[#FAF4EC] border border-[#EDE3D4] rounded-lg transition-all cursor-pointer shadow-2xs shrink-0"
                >
                  View / Edit EOD Report
                </button>
              </div>

              {/* Overtime / Remote Work Box */}
              <div className="p-3 bg-white border border-[#EDE7DD] rounded-xl shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900">
                    <Moon className="h-3.5 w-3.5 text-[#BA954F]" />
                    <span>Overtime / Work From Home</span>
                  </div>
                  <span className="text-[10px] text-neutral-500 font-medium">Extra hours</span>
                </div>
                <p className="text-[11px] text-neutral-600 leading-normal">
                  Ghar se extra kaam kar rahe hain? Live overtime timer start karein ya completed hours log karein:
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowStartOvertimeModal(true)}
                    className="btn-gold-primary px-3 py-1.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-xs flex-1 justify-center"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Start Overtime Timer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowManualOvertimeModal(true)}
                    className="btn-gold-secondary px-3 py-1.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer flex-1 justify-center"
                  >
                    <PlusCircle className="h-3 w-3" />
                    <span>Log Past Hours</span>
                  </button>
                </div>
              </div>

              {/* Display Today's Overtime Sessions if any */}
              {attendance?.overtimeSessions && attendance.overtimeSessions.length > 0 && (
                <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-2.5 space-y-1.5 text-left">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                    <span className="flex items-center gap-1.5">
                      <Moon className="h-3 w-3 text-amber-600" />
                      Today's Overtime ({attendance.overtimeSessions.length})
                    </span>
                    <span className="text-amber-800 font-mono text-[11px]">
                      +{Math.floor(totalOvertimeSec / 60)} mins
                    </span>
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {attendance.overtimeSessions.map((s: any, idx: number) => (
                      <div key={s.id || idx} className="text-[11px] bg-white p-2 rounded-lg border border-amber-100 flex items-center justify-between text-neutral-700">
                        <div className="min-w-0 pr-2">
                          <span className="font-semibold text-neutral-900">{formatShortTime(s.startTime)} - {s.endTime ? formatShortTime(s.endTime) : 'Running'}</span>
                          {s.taskTitle && <span className="ml-1.5 text-amber-700 font-medium truncate">({s.taskTitle})</span>}
                          {s.reason && <p className="text-neutral-500 italic mt-0.5 truncate">{s.reason}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : isOnBreak ? (
          <button
            type="button"
            onClick={handleEndBreak}
            disabled={isProcessing}
            className="w-full py-2 px-3 bg-[#BA954F] hover:bg-[#A17B2F] text-white font-semibold text-xs rounded-xl shadow-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer btn-hover-lift disabled:opacity-50"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>{isProcessing ? 'Ending Break...' : 'End Break & Resume Work'}</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleStartBreak}
              disabled={isProcessing}
              className="py-2 px-2.5 bg-white hover:bg-[#FAF7F2] text-[#443B30] border border-[#DFD5C6] font-semibold text-xs rounded-xl transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <Coffee className="h-3 w-3 text-[#BA954F]" />
              <span>{isProcessing ? 'Starting...' : 'Start Studio Break'}</span>
            </button>
            <button
              type="button"
              onClick={handleInitiateClockOut}
              disabled={isProcessing}
              className="py-2 px-2.5 bg-[#9E2A2B] hover:bg-[#831F20] text-white font-semibold text-xs rounded-xl shadow-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>{isProcessing ? 'Clocking Out...' : 'Clock Out for Day'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Sync Footer Note */}
      <div className="flex items-center gap-1.5 text-[10px] text-[#78716C] pt-0.5">
        <Info className="h-3 w-3 text-[#78716C] shrink-0" />
        <span>Your attendance will be synced with Google Sheets at the end of the day.</span>
      </div>

      {/* Clock In Reason Modal (Late or Early) */}
      {showClockInReasonModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[6px] transition-all animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#EDE7DD] space-y-4 animate-gold-fade-in">
              <div className="flex items-center gap-3 text-[#BA954F]">
                <div className="p-2.5 bg-[#FAF4EC] rounded-xl border border-[#EDE3D4]">
                  <Clock className="h-6 w-6 text-[#BA954F]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1C1917]">{clockInReasonTitle}</h3>
                  <p className="text-xs text-[#78716C]">Scheduled Start Time: {officeStartTime}</p>
                </div>
              </div>

              <div className="p-3 bg-[#FAF7F2] border border-[#EDE7DD] rounded-xl text-xs text-[#57534E]">
                Please enter a brief remark/reason for your {clockInReasonTitle.toLowerCase()} to submit to Admin.
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#1C1917]">
                  Reason / Remark <span className="text-[#9E2A2B]">*</span>
                </label>
                <textarea
                  rows={3}
                  value={clockInReason}
                  onChange={(e) => setClockInReason(e.target.value)}
                  placeholder="e.g., Heavy traffic delay, Metro delay, early client call..."
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#EDE7DD] bg-[#FAF7F2]/40 text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F] resize-none"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EDE7DD]">
                <button
                  type="button"
                  onClick={() => {
                    setShowClockInReasonModal(false);
                    setClockInReason('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#443B30] bg-white border border-[#DFD5C6] rounded-xl hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => executeClockIn(clockInReason)}
                  disabled={isProcessing || !clockInReason.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#BA954F] hover:bg-[#A17B2F] disabled:opacity-40 rounded-xl transition-colors cursor-pointer shadow-xs btn-hover-lift"
                >
                  {isProcessing ? 'Clocking In...' : 'Submit & Clock In'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Normal Clock Out Confirmation Modal */}
      {showClockOutModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[6px] transition-all animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#EDE7DD] space-y-4 animate-gold-fade-in">
              <div className="flex items-center gap-3 text-[#9E2A2B]">
                <div className="p-2.5 bg-[#FDF2F0] rounded-xl border border-[#F5D5D0]">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-[#1C1917]">Confirm Clock Out</h3>
              </div>
              <p className="text-xs text-[#78716C] leading-relaxed">
                Are you sure you want to clock out for today? This will finalize your shift record with{' '}
                <strong className="font-bold text-[#1C1917]">
                  {Math.floor(effectiveWorkingSec / 3600)}h {Math.floor((effectiveWorkingSec % 3600) / 60)}m
                </strong>{' '}
                of effective working hours.
              </p>

              <div className="space-y-1.5 p-3.5 bg-[#FAF7F2] border border-[#EDE7DD] rounded-xl">
                <label htmlFor="normal-clockout-tomorrow-task" className="block text-xs font-bold text-[#1C1917]">
                  Tomorrow's Planned Task / To-Do <span className="text-[#9E2A2B]">*</span>
                </label>
                <p className="text-[11px] text-[#78716C]">
                  Please write your planned task for tomorrow before completing your exit.
                </p>
                <input
                  id="normal-clockout-tomorrow-task"
                  type="text"
                  required
                  value={tomorrowTask}
                  onChange={(e) => setTomorrowTask(e.target.value)}
                  placeholder="e.g., Finalize floor plan CAD, review client comments..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EDE7DD]">
                <button
                  type="button"
                  onClick={() => {
                    setShowClockOutModal(false);
                    setTomorrowTask('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#443B30] bg-white border border-[#DFD5C6] rounded-xl hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClockOut}
                  disabled={isProcessing || !tomorrowTask.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#9E2A2B] hover:bg-[#831F20] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
                >
                  {isProcessing ? 'Processing...' : 'Yes, Clock Out'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Early / Late Clock Out Reason Modal */}
      {showEarlyClockOutModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[6px] transition-all animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#EDE7DD] space-y-4 animate-gold-fade-in">
              <div className="flex items-center gap-3 text-[#B45309]">
                <div className="p-2.5 bg-[#FDF6E9] rounded-xl border border-[#F9E2AF]">
                  <AlertTriangle className="h-6 w-6 text-[#B45309]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1C1917]">{clockOutReasonTitle}</h3>
                  <p className="text-xs text-[#78716C]">Scheduled Shift End: {officeEndTime}</p>
                </div>
              </div>

              <div className="p-3 bg-[#FDF6E9] border border-[#F9E2AF] rounded-xl text-xs text-[#92400E]">
                You are clocking out outside your regular shift hours. Please provide a reason.
              </div>

              <div className="space-y-1.5">
                <label htmlFor="early-clockout-reason-input" className="block text-xs font-semibold text-[#1C1917]">
                  Reason for Clock Out <span className="text-[#9E2A2B]">*</span>
                </label>
                <textarea
                  id="early-clockout-reason-input"
                  rows={2}
                  value={earlyReason}
                  onChange={(e) => setEarlyReason(e.target.value)}
                  placeholder="e.g., Doctor appointment, emergency personal work, approved early leave..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-[#FAF7F2]/40 text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F] resize-none"
                  required
                />
              </div>

              <div className="space-y-1.5 p-3.5 bg-[#FAF7F2] border border-[#EDE7DD] rounded-xl">
                <label htmlFor="early-clockout-tomorrow-task" className="block text-xs font-bold text-[#1C1917]">
                  Tomorrow's Planned Task / To-Do <span className="text-[#9E2A2B]">*</span>
                </label>
                <p className="text-[11px] text-[#78716C]">
                  Please write your planned task for tomorrow before completing your exit.
                </p>
                <input
                  id="early-clockout-tomorrow-task"
                  type="text"
                  required
                  value={tomorrowTask}
                  onChange={(e) => setTomorrowTask(e.target.value)}
                  placeholder="e.g., Complete material schedule and 3D elevation renders..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EDE7DD]">
                <button
                  type="button"
                  onClick={() => {
                    setShowEarlyClockOutModal(false);
                    setEarlyReason('');
                    setTomorrowTask('');
                    setActionError(null);
                  }}
                  disabled={isProcessing}
                  className="px-4 py-2 text-xs font-semibold text-[#443B30] bg-white border border-[#DFD5C6] rounded-xl hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-confirm-early-clockout"
                  onClick={() => handleEarlyClockOut()}
                  disabled={isProcessing || !earlyReason.trim() || !tomorrowTask.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#9E2A2B] hover:bg-[#831F20] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer shadow-xs"
                >
                  {isProcessing ? 'Processing...' : 'Confirm Clock Out'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* START OVERTIME MODAL */}
      {showStartOvertimeModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[6px] transition-all animate-fadeIn">
            <div className="bg-white rounded-2xl border border-[#EDE7DD] shadow-2xl max-w-md w-full p-6 space-y-4 animate-gold-fade-in">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl">
                  <Moon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-neutral-900">
                    Start Overtime / WFH Session
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Track extra evening or late night work from home
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    What are you working on? <span className="text-[#9E2A2B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={overtimeReason}
                    onChange={(e) => setOvertimeReason(e.target.value)}
                    placeholder="e.g., Client revision, urgent 3D elevation renders..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F]"
                  />
                </div>

                {userTasks.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Link with Active Task <span className="text-neutral-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={overtimeTaskId}
                      onChange={(e) => setOvertimeTaskId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-neutral-900 focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F]"
                    >
                      <option value="">-- No specific task (General Overtime) --</option>
                      {userTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EDE7DD]">
                <button
                  type="button"
                  onClick={() => {
                    setShowStartOvertimeModal(false);
                    setOvertimeReason('');
                    setOvertimeTaskId('');
                  }}
                  disabled={isProcessing}
                  className="btn-gold-secondary px-4 py-2 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleStartOvertime()}
                  disabled={isProcessing || !overtimeReason.trim()}
                  className="btn-gold-primary px-5 py-2 text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{isProcessing ? 'Starting...' : 'Start Session'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* END OVERTIME MODAL */}
      {showEndOvertimeModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[6px] transition-all animate-fadeIn">
            <div className="bg-white rounded-2xl border border-[#EDE7DD] shadow-2xl max-w-md w-full p-6 space-y-4 animate-gold-fade-in">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl">
                  <StopCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-neutral-900">
                    End Overtime Session
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Session duration: {formatHMS(activeOvertimeSec)}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Work Summary / Accomplished <span className="text-[#9E2A2B]">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={overtimeReason}
                  onChange={(e) => setOvertimeReason(e.target.value)}
                  placeholder="e.g., Completed all pending floor plan revisions..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EDE7DD]">
                <button
                  type="button"
                  onClick={() => setShowEndOvertimeModal(false)}
                  disabled={isProcessing}
                  className="btn-gold-secondary px-4 py-2 text-xs font-semibold rounded-xl"
                >
                  Keep Working
                </button>
                <button
                  type="button"
                  onClick={() => handleEndOvertime()}
                  disabled={isProcessing || !overtimeReason.trim()}
                  className="px-5 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isProcessing ? 'Saving...' : 'Finish Overtime'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* LOG PAST / MANUAL OVERTIME MODAL */}
      {showManualOvertimeModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[6px] transition-all animate-fadeIn">
            <div className="bg-white rounded-2xl border border-[#EDE7DD] shadow-2xl max-w-md w-full p-6 space-y-4 animate-gold-fade-in">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl">
                  <PlusCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-neutral-900">
                    Log Past Overtime Hours
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Did you work offline or forget to start the live timer?
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Duration (in Minutes) <span className="text-[#9E2A2B]">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="5"
                      step="5"
                      value={manualDuration}
                      onChange={(e) => setManualDuration(e.target.value)}
                      placeholder="e.g. 60 or 90"
                      className="w-32 px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-neutral-900 focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F]"
                    />
                    <span className="text-xs text-neutral-500">
                      minutes ({Math.floor((Number(manualDuration) || 0) / 60)}h {(Number(manualDuration) || 0) % 60}m)
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Reason / Work Description <span className="text-[#9E2A2B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={manualReason}
                    onChange={(e) => setManualReason(e.target.value)}
                    placeholder="e.g., Client requested urgent revisions at 11 PM"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F]"
                  />
                </div>

                {userTasks.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Related Task <span className="text-neutral-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={manualTaskId}
                      onChange={(e) => setManualTaskId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EDE7DD] bg-white text-neutral-900 focus:outline-none focus:ring-1 focus:ring-[#BA954F] focus:border-[#BA954F]"
                    >
                      <option value="">-- No specific task --</option>
                      {userTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EDE7DD]">
                <button
                  type="button"
                  onClick={() => {
                    setShowManualOvertimeModal(false);
                    setManualReason('');
                    setManualTaskId('');
                  }}
                  disabled={isProcessing}
                  className="btn-gold-secondary px-4 py-2 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleManualOvertime()}
                  disabled={isProcessing || !manualReason.trim() || !Number(manualDuration)}
                  className="btn-gold-primary px-5 py-2 text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isProcessing ? 'Logging...' : 'Save Overtime'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* EOD Report Modal (auto-opens on clock-out or when user clicks View/Edit) */}
      <EodReportModal
        isOpen={showEodModalAfterClockOut}
        onClose={() => setShowEodModalAfterClockOut(false)}
        onSuccess={() => {
          setShowEodModalAfterClockOut(false);
          onAttendanceChange();
        }}
      />
    </div>
  );
};

