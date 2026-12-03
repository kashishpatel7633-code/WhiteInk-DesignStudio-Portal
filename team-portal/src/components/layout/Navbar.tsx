import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTimer } from '../../context/TimerContext';
import { Project } from '@shared';
import {
  LogOut,
  Menu,
  Clock,
  Timer,
  Search,
  Plus,
  ChevronRight,
  FolderKanban,
  CheckSquare,
  LayoutDashboard,
  Users,
  Flag,
  Award,
} from 'lucide-react';
import { NotificationDropdown } from './NotificationDropdown';

interface NavbarProps {
  currentPath: string;
  onToggleSidebar: () => void;
  onNavigate?: (path: string) => void;
  onOpenNewProject?: () => void;
  onOpenNewTask?: () => void;
  projects?: Project[];
}

const ROUTE_LABELS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/projects': 'Projects',
  '/tasks': 'Tasks',
  '/todos': 'Todo List',
  '/kanban': 'Kanban Board',
  '/chat': 'Team Chat',
  '/milestones': 'Milestones',
  '/approvals': 'Client Approvals',
  '/attendance': 'Attendance',
  '/leaves': 'Leaves & Time Off',
  '/sops': 'SOP Documentation',
  '/drive': 'Company Drive',
  '/performance': 'Performance Reviews',
  '/reports': 'Reports & Analytics',
  '/clients': 'Clients',
  '/team': 'Team Management',
  '/users': 'User Accounts',
  '/credentials': 'Credentials Vault',
  '/settings': 'System Settings',
  '/profile': 'My Profile',
  '/activities': 'Activities',
  '/access-requests': 'Access Requests',
};

export const Navbar: React.FC<NavbarProps> = ({
  currentPath,
  onToggleSidebar,
  onNavigate,
  onOpenNewProject,
  onOpenNewTask,
  projects = [],
}) => {
  const { user, logout } = useAuth();
  const {
    periodicSecondsLeft,
    isPeriodicRunning,
    formatMinSec,
    activeFocusTask,
    focusSecondsRemaining,
    isFocusTimerActive,
    isFocusAlarmRinging,
    openFocusModal,
  } = useTimer();

  const isSuperAdminOrAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  // Global Live Search
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Quick Add Popover
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const quickAddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
      if (quickAddRef.current && !quickAddRef.current.contains(e.target as Node)) {
        setIsQuickAddOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentPageLabel = useMemo(() => {
    if (currentPath.startsWith('/projects/')) return 'Project Details';
    if (currentPath.startsWith('/tasks/')) return 'Task Details';
    return ROUTE_LABELS[currentPath] || 'Dashboard';
  }, [currentPath]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: [], projects: [] };
    const pages = Object.entries(ROUTE_LABELS)
      .filter(([, label]) => label.toLowerCase().includes(q))
      .slice(0, 5)
      .map(([path, label]) => ({ path, label }));

    const matchedProjects = projects
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 5);

    return { pages, projects: matchedProjects };
  }, [searchQuery, projects]);

  const userInitials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'WI';

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 sm:px-6 bg-[var(--bg-card)]/95 backdrop-blur-md border-b border-[var(--border)] transition-colors duration-200">
      {/* Left: Mobile toggle + Breadcrumb (BRAND > Current Page) */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer"
          aria-label="Toggle Navigation"
        >
          <Menu className="h-5 w-5 stroke-[1.75]" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
          <button
            type="button"
            onClick={() => onNavigate?.('/dashboard')}
            className="font-bold tracking-wider uppercase text-[11px] text-[var(--accent-gold-text)] hover:underline cursor-pointer shrink-0"
          >
            WHITE INK
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          <span className="font-semibold text-[var(--text-primary)] truncate">
            {currentPageLabel}
          </span>
        </nav>
      </div>

      {/* Right Action Cluster */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Global Live Search */}
        <div ref={searchRef} data-tour="navbar-search" className="relative hidden md:block">
          <div className="relative flex items-center">
            <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setIsSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              placeholder="Search pages, projects..."
              className="w-48 lg:w-64 pl-8 pr-3 py-1.5 text-xs bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border)] focus:border-[var(--accent-gold)] rounded-xl focus:outline-none transition-all"
            />
          </div>

          {isSearchOpen && searchQuery.trim().length > 0 && (
            <div className="wa-switcher-dropdown absolute right-0 mt-2 w-80 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-xl overflow-hidden z-50">
              <div className="p-2 max-h-80 overflow-y-auto space-y-2">
                {searchResults.pages.length === 0 && searchResults.projects.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                    No matching results for "{searchQuery}"
                  </div>
                ) : (
                  <>
                    {searchResults.pages.length > 0 && (
                      <div>
                        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Pages
                        </div>
                        {searchResults.pages.map((p) => (
                          <button
                            key={p.path}
                            type="button"
                            onClick={() => {
                              onNavigate?.(p.path);
                              setIsSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer text-left"
                          >
                            <LayoutDashboard className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                            <span>{p.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.projects.length > 0 && (
                      <div>
                        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Projects
                        </div>
                        {searchResults.projects.map((proj) => (
                          <button
                            key={proj.id}
                            type="button"
                            onClick={() => {
                              onNavigate?.(`/projects/${proj.id}`);
                              setIsSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer text-left"
                          >
                            <FolderKanban className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                            <span className="truncate">{proj.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Active Task Focus Timer Ticker */}
        {activeFocusTask && (
          <button
            type="button"
            onClick={() => openFocusModal(activeFocusTask)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer shadow-2xs transition-all ${
              isFocusAlarmRinging
                ? 'bg-red-500/10 text-[#B93232] border-red-500/30 animate-pulse'
                : isFocusTimerActive
                ? 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold-text)] border-[var(--border)]'
                : 'bg-[var(--bg-primary)] text-[var(--text-muted)] border-[var(--border)]'
            }`}
            title={`Focus Timer for: ${activeFocusTask.title}`}
          >
            <Timer className="h-3.5 w-3.5 stroke-[2]" />
            <span className="hidden xl:inline truncate max-w-[110px]">{activeFocusTask.title}:</span>
            <strong className="font-mono text-[var(--text-primary)]">{formatMinSec(focusSecondsRemaining)}</strong>
          </button>
        )}

        {/* Live 15m Attendance Focus Check Ticker */}
        {isPeriodicRunning && (
          <button
            type="button"
            onClick={() => onNavigate?.('/attendance')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent-gold-soft)] border border-[var(--border)] text-[var(--accent-gold-text)] text-xs font-semibold cursor-pointer transition-all"
            title="15-Minute Focus Check-in"
          >
            <Clock className="h-3.5 w-3.5 stroke-[2]" />
            <span className="hidden xl:inline">15m Focus:</span>
            <strong className="font-mono text-[var(--text-primary)]">{formatMinSec(periodicSecondsLeft)}</strong>
          </button>
        )}

        {/* Quick Add (+) Popover */}
        {isSuperAdminOrAdmin && (
          <div ref={quickAddRef} data-tour="navbar-quick-add" className="relative">
            <button
              type="button"
              onClick={() => setIsQuickAddOpen((v) => !v)}
              className="p-2 rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] hover:bg-[var(--accent-gold-soft)] text-[var(--accent-gold-text)] transition-colors cursor-pointer btn-hover-lift"
              title="Quick Add"
              aria-label="Quick Add"
            >
              <Plus className="h-4 w-4 stroke-[2.25]" />
            </button>

            {isQuickAddOpen && (
              <div className="wa-switcher-dropdown absolute right-0 mt-2 w-56 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-xl p-1.5 z-50">
                <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Quick Actions
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickAddOpen(false);
                    onOpenNewTask?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer text-left"
                >
                  <CheckSquare className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  <span>Create Task</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickAddOpen(false);
                    onOpenNewProject?.();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer text-left"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  <span>New Project</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickAddOpen(false);
                    onNavigate?.('/milestones');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer text-left"
                >
                  <Flag className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  <span>Milestones</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickAddOpen(false);
                    onNavigate?.('/performance');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer text-left"
                >
                  <Award className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  <span>Performance Review</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuickAddOpen(false);
                    onNavigate?.('/team');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer text-left"
                >
                  <Users className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  <span>Team Management</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Notifications Popover */}
        <NotificationDropdown onNavigate={onNavigate} />

        {/* Role Badge & User Profile */}
        {user && (
          <div data-tour="navbar-profile" className="flex items-center gap-2.5 pl-2 border-l border-[var(--border)]">
            <button
              type="button"
              onClick={() => onNavigate?.('/profile')}
              className="flex items-center gap-2.5 cursor-pointer text-left"
            >
              {user.profileImage ? (
                <img
                  src={user.profileImage}
                  alt={user.name}
                  className="h-8 w-8 rounded-full border border-[var(--border)] object-cover"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-[var(--accent-gold-soft)] border border-[var(--border)] flex items-center justify-center text-[var(--accent-gold-text)] font-bold text-xs">
                  {userInitials}
                </div>
              )}
              <div className="hidden sm:block">
                <div className="text-xs font-bold text-[var(--text-primary)] leading-tight truncate max-w-[130px]">
                  {user.name}
                </div>
                <span className="inline-block text-[10px] px-1.5 py-0.2 rounded border border-[var(--border)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold-text)] font-semibold mt-0.5">
                  {user.role.replace(/_/g, ' ')}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={logout}
              className="p-2 text-[var(--text-muted)] hover:text-[#B93232] hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4 stroke-[1.75]" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
