import React from 'react';
import { AttendanceStats } from '../../types';
import {
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Users,
  Activity,
} from 'lucide-react';

interface AttendanceOverviewChartProps {
  stats: AttendanceStats | null;
}

export const AttendanceOverviewChart: React.FC<AttendanceOverviewChartProps> = ({ stats }) => {
  if (!stats) return null;

  const total = stats.totalTeamMembers || 1;
  const presentPct = Math.round(((stats.presentToday || 0) / total) * 100);
  const latePct = Math.round(((stats.lateToday || 0) / total) * 100);
  const absentPct = Math.round(((stats.absentToday || 0) / total) * 100);
  const onLeavePct = Math.round(((stats.onLeaveToday || 0) / total) * 100);

  const maxWeeklyAttendance = Math.max(
    ...stats.weeklyTrend.map((w) => w.present + w.onLeave + w.late),
    total,
    1
  );

  return (
    <div className="w-full">
      {/* 30-Day Attendance Trend Chart */}
      <div className="w-full bg-white rounded-2xl border border-[#EDE7DD] p-6 shadow-[0_4px_24px_rgba(0,0,0,0.03)] flex flex-col justify-between space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-base font-bold text-neutral-900 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#BA954F]" />
              30-Day Attendance Trajectory
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Daily turnout distribution across all active studio team members (Past 30 Days)
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-neutral-600 shrink-0">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#BA954F]" /> Present
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" /> Late
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]" /> Leave
            </span>
          </div>
        </div>

        {/* Bar Chart Visualization with horizontal scroll - pt-16 ensures tooltip is never clipped at the top */}
        <div className="pt-16 pb-2 overflow-x-auto custom-scrollbar relative">
          <div className="h-44 flex items-end justify-between gap-1.5 min-w-[720px] px-2">
            {stats.weeklyTrend.map((item, idx) => {
              const presentHeight = Math.round((item.present / maxWeeklyAttendance) * 100);
              const lateHeight = Math.round((item.late / maxWeeklyAttendance) * 100);
              const leaveHeight = Math.round(((item as any).onLeave || 0) / maxWeeklyAttendance * 100);
              const isToday = idx === stats.weeklyTrend.length - 1;
              const dateParts = item.date.split('-');
              const dayNum = dateParts[2] || '';
              const monthNum = dateParts[1] || '';

              // Tooltip horizontal alignment to prevent clipping on edges
              const tooltipAlignClass =
                idx < 3
                  ? 'left-0'
                  : idx >= stats.weeklyTrend.length - 3
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2';

              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 group relative min-w-[18px]">
                  {/* Tooltip on hover - Fully visible with ample headroom and clean formatting */}
                  <div
                    className={`absolute -top-14 ${tooltipAlignClass} bg-neutral-900/95 backdrop-blur-xs text-white text-[10px] font-medium px-3 py-2 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-all duration-150 pointer-events-none whitespace-nowrap z-30 border border-neutral-700/80`}
                  >
                    <div className="font-bold text-[#E2C386] flex items-center gap-1.5 border-b border-neutral-800 pb-1 mb-1">
                      <span>{item.date}</span>
                      <span className="text-neutral-400 font-normal">({item.day})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 font-semibold">✓ {item.present} Present</span>
                      {item.late > 0 && <span className="text-amber-400 font-semibold">· {item.late} Late</span>}
                      {item.absent > 0 && <span className="text-rose-400 font-semibold">· {item.absent} Absent</span>}
                      {(item as any).onLeave > 0 && (
                        <span className="text-sky-300 font-semibold">· {(item as any).onLeave} Leave</span>
                      )}
                    </div>
                  </div>

                  {/* Bars Stack */}
                  <div
                    className={`w-full max-w-[20px] rounded-t-lg overflow-hidden flex flex-col justify-end h-32 border-b border-[#EDE7DD] ${
                      isToday ? 'bg-[#FAF4EC] ring-1 ring-[#BA954F]/50 shadow-xs' : 'bg-[#FAF7F2]'
                    }`}
                  >
                    {leaveHeight > 0 && (
                      <div
                        style={{ height: `${leaveHeight}%` }}
                        className="w-full bg-[#94A3B8]"
                        title={`Leave: ${(item as any).onLeave}`}
                      />
                    )}
                    {lateHeight > 0 && (
                      <div
                        style={{ height: `${lateHeight}%` }}
                        className="w-full bg-[#B45309]"
                        title={`Late: ${item.late}`}
                      />
                    )}
                    <div
                      style={{ height: `${presentHeight}%` }}
                      className={`w-full ${
                        isToday
                          ? 'bg-gradient-to-t from-[#6A471C] via-[#BA954F] to-[#E2C386]'
                          : 'bg-gradient-to-t from-[#845F2F] to-[#BA954F]'
                      } rounded-t-xs`}
                      title={`Present: ${item.present}`}
                    />
                  </div>

                  {/* Label */}
                  <div className="flex flex-col items-center">
                    <span
                      className={`text-[9px] font-bold leading-tight ${
                        isToday ? 'text-[#BA954F] font-extrabold' : 'text-neutral-600 group-hover:text-neutral-900'
                      }`}
                    >
                      {dayNum}
                    </span>
                    <span className="text-[8px] font-medium text-neutral-400 leading-tight">
                      {item.day.slice(0, 1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer meta */}
        <div className="text-[11px] text-neutral-500 border-t border-[#EDE7DD] pt-3 flex items-center justify-between">
          <span>Studio Standard: 90%+ daily presence target</span>
          <span className="text-xs font-semibold text-[#BA954F]">30-Day Rolling Window</span>
        </div>
      </div>
    </div>
  );
};

