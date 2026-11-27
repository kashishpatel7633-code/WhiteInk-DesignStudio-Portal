import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  DashboardStats,
  RecentProject,
  RecentTask,
  TaskStatus,
  Attendance,
} from '../types';
import { api } from '../services/api';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { DashboardAttendanceCard } from '../components/dashboard/DashboardAttendanceCard';
import { DashboardTodayTasksCard } from '../components/dashboard/DashboardTodayTasksCard';
import {
  Folder,
  CheckCircle2,
  Clock,
  Timer,
  AlertCircle,
  Plus,
  Calendar,
  Zap,
  Sparkles,
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (path: string) => void;
  onOpenNewProject: () => void;
  onOpenClientProject: () => void;
  onOpenNewTask: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenNewProject,
  onOpenClientProject,
  onOpenNewTask,
}) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [recentTasks, setRecentTasks] = useState<RecentTask[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  const isSuperAdminOrAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const isClient = user?.role === 'CLIENT' || user?.role === 'CLIENT_ADMIN';
  const isInternalStaff = !isClient;

  const alarmShownRef = useRef(false);

  // Keep a live clock for header date/time
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const promises: Promise<any>[] = [
        api.getDashboardStats(),
        api.getRecentProjects(),
        api.getRecentTasks(),
      ];
      if (isInternalStaff) {
        promises.push(api.getTodayAttendance().then((r) => r.attendance).catch(() => null));
      }
      const results = await Promise.all(promises);
      setStats(results[0]);
      setRecentProjects(results[1]);
      setRecentTasks(results[2]);
      if (isInternalStaff) {
        setTodayAttendance(results[3] || null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  }, [isInternalStaff]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Client approvals notification reminder
  useEffect(() => {
    if (!isClient || !stats?.reviewTasks) return;
    const fireAlarm = () => {
      if (stats.reviewTasks > 0) {
        new Notification('⏰ Pending Approvals Reminder', {
          body: `You have ${stats.reviewTasks} deliverable(s) waiting for your approval.`,
          icon: '/white-ink-logo.png',
        });
      }
    };
    if (Notification.permission === 'granted') {
      if (!alarmShownRef.current) {
        fireAlarm();
        alarmShownRef.current = true;
      }
      const id = setInterval(fireAlarm, 12 * 60 * 60 * 1000);
      return () => clearInterval(id);
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then((p) => {
        if (p === 'granted') fireAlarm();
      });
    }
  }, [isClient, stats?.reviewTasks]);

  if (isLoading && !stats) {
    return <LoadingSpinner message="Loading workspace..." size="lg" />;
  }

  const fullName = user?.name?.trim() || 'Team Member';
  const namePrefix = isClient
    ? user?.name?.trim().toLowerCase().endsWith('a') ||
      user?.name?.trim().toLowerCase().endsWith('i')
      ? 'Ms.'
      : 'Mr.'
    : '';

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const formattedDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const formattedTime = currentTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <div className="space-y-5 pb-3 crm-page-fade">
      {/* 1. WELCOME SECTION */}
      {isClient ? (
        <div className="rounded-2xl border border-[#EDE7DD] shadow-xs">
          <div
            className="h-28 sm:h-36 w-full relative rounded-t-2xl"
            style={{
              background: user?.bannerImage
                ? `url(${user.bannerImage}) center/cover no-repeat`
                : 'linear-gradient(135deg, #BA954F 0%, #8C6A2F 50%, #C9A84C 100%)',
            }}
          >
            <div className="absolute -bottom-8 left-5">
              {user?.profileImage ? (
                <img
                  src={user.profileImage}
                  alt={user.name}
                  className="h-16 w-16 rounded-full border-4 border-white object-cover shadow-md"
                />
              ) : (
                <div className="h-16 w-16 rounded-full border-4 border-white bg-[#FAF4EC] flex items-center justify-center text-[#BA954F] font-bold text-xl shadow-md">
                  {user?.name
                    ?.split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)}
                </div>
              )}
            </div>
          </div>
          <div className="bg-white px-5 pb-4 pt-10 rounded-b-2xl">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h1 className="text-lg font-bold text-[#1C1917]">
                  {namePrefix} {fullName}
                </h1>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-[#FAF4EC] text-[#BA954F] border border-[#EAE0D0]">
                  {user?.role?.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onOpenClientProject}
                  className="px-3.5 py-2 text-xs font-semibold text-[#443B30] bg-white hover:bg-[#FAF7F2] border border-[#DFD5C6] rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2]" />
                  New Requirement
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/approvals')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-xl shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer btn-hover-lift"
                >
                  <Zap className="h-3.5 w-3.5 stroke-[2]" />
                  Need Urgent Services
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917] leading-tight">
              {getGreeting()}, {fullName}
            </h1>
            <p className="text-xs sm:text-sm text-[#6C6D78] mt-1 flex items-center gap-1.5">
              <span>Let's make today productive</span>
              <Sparkles className="h-3.5 w-3.5 text-[#C89B3C] fill-[#C89B3C]/20" />
            </p>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex flex-col sm:items-end text-xs text-[#5A5B66] space-y-0.5">
              <div className="flex items-center gap-1.5 font-medium">
                <Calendar className="h-3.5 w-3.5 text-[#C89B3C]" />
                <span>{formattedDate}</span>
              </div>
              <div className="flex items-center gap-1.5 font-medium">
                <Clock className="h-3.5 w-3.5 text-[#C89B3C]" />
                <span>{formattedTime}</span>
              </div>
            </div>

            {isSuperAdminOrAdmin && (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenNewTask}
                  className="px-3.5 py-2 text-xs font-semibold text-[#2B2B33] bg-white hover:bg-[#FAF8F4] border border-[#D8C6AD] rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2]" /> Add Task
                </button>
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#BA954F] hover:bg-[#A17B2F] rounded-xl shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer btn-hover-lift"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2]" /> New Project
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#F5D5D0] text-[#B91C1C] text-xs flex items-center gap-2 font-medium">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. UNIFIED 3-COLUMN SUMMARY STRIP */}
      {stats && (
        <div className="bg-white rounded-2xl border border-[#EAE4D7] shadow-2xs grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#EAE4D7] overflow-hidden">
          {/* Active Projects */}
          <div
            onClick={() => onNavigate('/projects')}
            className="px-5 py-4 flex items-center gap-3.5 hover:bg-[#FAF8F4]/70 transition-colors cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-full bg-[#FAF2E6] text-[#BA954F] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Folder className="h-5 w-5 stroke-[1.75]" />
            </div>
            <div>
              <div className="text-xs font-medium text-[#6C6D78]">Active Projects</div>
              <div className="text-2xl font-bold text-[#1C1917] tracking-tight leading-snug">
                {stats.activeProjects}
              </div>
            </div>
          </div>

          {/* In Progress */}
          <div
            onClick={() => onNavigate('/tasks')}
            className="px-5 py-4 flex items-center gap-3.5 hover:bg-[#FAF8F4]/70 transition-colors cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-full bg-[#EAF6EE] text-[#16A34A] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <CheckCircle2 className="h-5 w-5 stroke-[1.75]" />
            </div>
            <div>
              <div className="text-xs font-medium text-[#6C6D78]">In Progress</div>
              <div className="text-2xl font-bold text-[#1C1917] tracking-tight leading-snug">
                {stats.inProgressTasks}
              </div>
            </div>
          </div>

          {/* Pending Approvals */}
          <div
            onClick={() => onNavigate('/approvals')}
            className="px-5 py-4 flex items-center gap-3.5 hover:bg-[#FAF8F4]/70 transition-colors cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-full bg-[#FAF2E6] text-[#BA954F] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Timer className="h-5 w-5 stroke-[1.75]" />
            </div>
            <div>
              <div className="text-xs font-medium text-[#6C6D78]">Pending Approvals</div>
              <div className="text-2xl font-bold text-[#1C1917] tracking-tight leading-snug">
                {stats.reviewTasks}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. MAIN SECTION: ATTENDANCE (LEFT) + TODAY'S TASK (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Attendance Section */}
        <DashboardAttendanceCard
          attendance={todayAttendance}
          onAttendanceChange={loadDashboardData}
        />

        {/* Today's Tasks Section */}
        <DashboardTodayTasksCard
          onNavigate={onNavigate}
          onRefreshParent={loadDashboardData}
        />
      </div>
    </div>
  );
};
