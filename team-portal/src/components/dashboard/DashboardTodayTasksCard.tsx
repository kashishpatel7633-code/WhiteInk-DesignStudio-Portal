import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { DailyActivitySummary, DailyActivityTaskItem, Task } from '../../types';
import { TaskFocusTimerModal } from '../tasks/TaskFocusTimerModal';
import {
  CheckCircle2,
  Calendar,
  ArrowRight,
  Play,
} from 'lucide-react';

interface DashboardTodayTasksCardProps {
  onNavigate: (path: string) => void;
  onRefreshParent?: () => void;
}

export const DashboardTodayTasksCard: React.FC<DashboardTodayTasksCardProps> = ({
  onNavigate,
  onRefreshParent,
}) => {
  const { user } = useAuth();

  const [summary, setSummary] = useState<DailyActivitySummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTaskForTimer, setSelectedTaskForTimer] = useState<DailyActivityTaskItem | null>(null);
  const [isTimerOpen, setIsTimerOpen] = useState(false);

  const loadSummary = async () => {
    setIsLoading(true);
    try {
      const data = await api.getDailyActivitySummary();
      setSummary(data);
    } catch (err) {
      console.error('Failed to load daily activity summary:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
    const handleDataUpdated = () => {
      loadSummary();
    };
    window.addEventListener('portal:data-updated', handleDataUpdated);
    return () => {
      window.removeEventListener('portal:data-updated', handleDataUpdated);
    };
  }, []);

  const handleOpenTimer = (task: DailyActivityTaskItem) => {
    setSelectedTaskForTimer(task);
    setIsTimerOpen(true);
  };

  const handleTimeLogged = () => {
    loadSummary();
    if (onRefreshParent) onRefreshParent();
  };

  const handleTaskClick = (task: DailyActivityTaskItem) => {
    if (task.type === 'TODO' || task.projectName === 'Personal Todo') {
      onNavigate('/todos');
    } else if (user?.role === 'SUPER_ADMIN') {
      onNavigate('/tasks');
    } else {
      onNavigate(`/tasks/${task.id}`);
    }
  };

  const allTasks = summary?.tasks || [];

  return (
    <div className="bg-white rounded-2xl border border-[#EAE4D7] shadow-2xs p-5 flex flex-col justify-between h-full">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#EAE4D7]">
          <div className="flex items-center gap-2.5">
            <span className="w-[3px] h-5 bg-[#C89B3C] rounded-full" />
            <h2 className="text-base font-bold text-[#1C1917] tracking-tight">Today's Task</h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/tasks')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8F6918] hover:text-[#B08427] transition-colors cursor-pointer"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Clean Task Rows */}
        <div className="divide-y divide-[#EAE4D7] max-h-[260px] overflow-y-auto">
          {isLoading ? (
            <div className="py-10 text-center text-xs text-[#6C6D78]">Loading today's tasks...</div>
          ) : allTasks.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6C6D78] space-y-2">
              <div className="w-9 h-9 rounded-full bg-[#FAF8F4] border border-[#EAE4D7] flex items-center justify-center mx-auto text-[#BA954F]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <p className="font-semibold text-[#1C1917] text-xs">No active tasks assigned yet for today</p>
              <p className="text-[11px] text-[#6C6D78]">Assigned project tasks and personal todos will appear here.</p>
            </div>
          ) : (
            allTasks.slice(0, 6).map((task) => {
              const isTodo = task.type === 'TODO' || task.projectName === 'Personal Todo';
              const isDone = task.isCompleted || task.status === 'COMPLETED';
              const tagLabel = isTodo ? 'Personal' : task.projectName || 'Project';

              return (
                <div
                  key={task.id}
                  className="py-3.5 flex items-center justify-between gap-3 group hover:bg-[#FAF8F4]/60 px-1 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border border-[#D8C6AD] shrink-0 group-hover:border-[#C89B3C] transition-colors" />
                    )}

                    <button
                      type="button"
                      onClick={() => handleTaskClick(task)}
                      className={`text-left text-sm font-medium truncate cursor-pointer transition-colors ${
                        isDone
                          ? 'line-through text-[#6C6D78]'
                          : 'text-[#1C1917] group-hover:text-[#8F6918]'
                      }`}
                      title={`View details for ${task.title}`}
                    >
                      {task.title}
                    </button>

                    <span className="px-2 py-0.5 rounded-md bg-[#F4EFE6] text-[#6C6D78] text-[11px] font-medium shrink-0">
                      {tagLabel}
                    </span>
                  </div>

                  <div className="shrink-0 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenTimer(task)}
                      className="opacity-0 group-hover:opacity-100 px-2 py-1 text-[11px] font-semibold text-[#8F6918] bg-[#FAF4EC] hover:bg-[#F2E5CF] border border-[#D8C6AD] rounded-lg transition-all inline-flex items-center gap-1 cursor-pointer"
                      title="Start Focus Timer"
                    >
                      <Play className="h-2.5 w-2.5 fill-current" />
                      <span>Timer</span>
                    </button>

                    <div className="flex items-center gap-1.5 text-xs text-[#6C6D78] font-medium">
                      <Calendar className="h-3.5 w-3.5 text-[#78716C]" />
                      <span>Today</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Focus Timer Modal */}
      {selectedTaskForTimer && (
        <TaskFocusTimerModal
          isOpen={isTimerOpen}
          onClose={() => {
            setIsTimerOpen(false);
            setSelectedTaskForTimer(null);
          }}
          task={{
            id: selectedTaskForTimer.id,
            title: selectedTaskForTimer.title,
            projectId: selectedTaskForTimer.projectId || '',
          } as Task}
          onTimeLogged={handleTimeLogged}
        />
      )}
    </div>
  );
};
