import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  FolderKanban,
  Columns3,
  CheckSquare,
  Building2,
  Users,
  UserCircle,
  X,
  Clock,
  Flag,
  FileCheck,
  BarChart3,
  CalendarDays,
  BookOpen,
  Award,
  MessageSquare,
  Settings,
  KeyRound,
  ListTodo,
  HardDrive,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

interface SidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

type NavCategory = 'MAIN MENU' | 'OPERATIONS' | 'MANAGEMENT' | 'SYSTEM';

export const Sidebar: React.FC<SidebarProps> = ({
  currentPath,
  onNavigate,
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
}) => {
  const { user, logout } = useAuth();
  const role = user?.role || 'TEAM_MEMBER';

  const isSuperAdminOrAdmin = role === 'SUPER_ADMIN' || role === 'ADMIN';
  const isClient = role === 'CLIENT' || role === 'CLIENT_ADMIN';
  const isInternalStaff = !isClient;

  const [openGroups, setOpenGroups] = useState<Record<NavCategory, boolean>>({
    'MAIN MENU': true,
    OPERATIONS: true,
    MANAGEMENT: true,
    SYSTEM: true,
  });

  // Mouse-resizable sidebar width on desktop (220px - 440px)
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return 260;
    const saved = Number(localStorage.getItem('white_ink_sidebar_width'));
    return saved >= 220 && saved <= 440 ? saved : 260;
  });
  const [isResizing, setIsResizing] = useState(false);

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const nextWidth = Math.min(440, Math.max(220, e.clientX));
      setSidebarWidth(nextWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  useEffect(() => {
    if (!isResizing) {
      localStorage.setItem('white_ink_sidebar_width', String(sidebarWidth));
    }
  }, [sidebarWidth, isResizing]);

  const toggleGroup = (group: NavCategory) => {
    setOpenGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  interface NavItem {
    name: string;
    path: string;
    icon: React.ElementType;
    badge?: string;
    show: boolean;
    category: NavCategory;
  }

  const navigation: NavItem[] = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      icon: LayoutDashboard,
      show: true,
      category: 'MAIN MENU',
    },
    {
      name: 'Projects',
      path: '/projects',
      icon: FolderKanban,
      show: true,
      category: 'MAIN MENU',
    },
    {
      name: 'Tasks',
      path: '/tasks',
      icon: CheckSquare,
      show: true,
      category: 'MAIN MENU',
    },
    {
      name: 'Todo List',
      path: '/todos',
      icon: ListTodo,
      show: isInternalStaff,
      category: 'MAIN MENU',
    },
    {
      name: 'Kanban Board',
      path: '/kanban',
      icon: Columns3,
      show: isInternalStaff,
      category: 'MAIN MENU',
    },
    {
      name: 'Team Chat',
      path: '/chat',
      icon: MessageSquare,
      show: true,
      category: 'OPERATIONS',
    },
    {
      name: 'Milestones',
      path: '/milestones',
      icon: Flag,
      show: !isClient,
      category: 'OPERATIONS',
    },
    {
      name: isClient ? 'Deliverables & Approvals' : 'Client Approvals',
      path: '/approvals',
      icon: FileCheck,
      show: true,
      category: 'OPERATIONS',
    },
    {
      name: 'Attendance',
      path: '/attendance',
      icon: Clock,
      show: isInternalStaff,
      category: 'OPERATIONS',
    },
    {
      name: 'Leaves & Time Off',
      path: '/leaves',
      icon: CalendarDays,
      show: isInternalStaff,
      category: 'OPERATIONS',
    },
    {
      name: isClient ? 'Brand Book' : 'SOP Documentation',
      path: '/sops',
      icon: BookOpen,
      show: true,
      category: 'OPERATIONS',
    },
    {
      name: 'Company Drive',
      path: '/drive',
      icon: HardDrive,
      show: true,
      category: 'OPERATIONS',
    },
    {
      name: 'Performance Reviews',
      path: '/performance',
      icon: Award,
      show: isInternalStaff,
      category: 'OPERATIONS',
    },
    {
      name: 'Reports & Analytics',
      path: '/reports',
      icon: BarChart3,
      show: isInternalStaff,
      category: 'OPERATIONS',
    },
    {
      name: 'Clients',
      path: '/clients',
      icon: Building2,
      show: role === 'SUPER_ADMIN',
      category: 'MANAGEMENT',
    },
    {
      name: 'Team Management',
      path: '/team',
      icon: Users,
      badge: isSuperAdminOrAdmin ? 'Admin' : undefined,
      show: isSuperAdminOrAdmin,
      category: 'MANAGEMENT',
    },
    {
      name: 'User Accounts',
      path: '/users',
      icon: Users,
      badge: 'Admin',
      show: isSuperAdminOrAdmin,
      category: 'MANAGEMENT',
    },
    {
      name: 'Credentials Vault',
      path: '/credentials',
      icon: KeyRound,
      badge: 'Super Admin',
      show: role === 'SUPER_ADMIN',
      category: 'MANAGEMENT',
    },
    {
      name: 'System Settings',
      path: '/settings',
      icon: Settings,
      badge: 'Admin',
      show: isSuperAdminOrAdmin,
      category: 'MANAGEMENT',
    },
    {
      name: 'My Profile',
      path: '/profile',
      icon: UserCircle,
      show: true,
      category: 'SYSTEM',
    },
  ];

  const categories: NavCategory[] = ['MAIN MENU', 'OPERATIONS', 'MANAGEMENT', 'SYSTEM'];

  const renderNavGroup = (category: NavCategory) => {
    const items = navigation.filter((item) => item.show && item.category === category);
    if (items.length === 0) return null;
    const isGroupOpen = openGroups[category];

    return (
      <div key={category} className="mb-3">
        {!isCollapsed ? (
          <button
            type="button"
            onClick={() => toggleGroup(category)}
            className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <span>{category}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                isGroupOpen ? 'rotate-0' : '-rotate-90'
              }`}
            />
          </button>
        ) : (
          <div className="my-2 mx-2 border-t border-[var(--border)]" />
        )}

        <div
          className={`overflow-hidden transition-all duration-200 ${
            isCollapsed || isGroupOpen ? 'max-h-[700px] opacity-100 mt-1 space-y-1' : 'max-h-0 opacity-0'
          }`}
        >
          {items.map((item) => {
            const isActive =
              currentPath === item.path ||
              (item.path !== '/dashboard' && currentPath.startsWith(item.path));
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                type="button"
                title={isCollapsed ? item.name : undefined}
                onClick={() => {
                  onNavigate(item.path);
                  onClose();
                }}
                className={`w-full flex items-center ${
                  isCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                } py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'text-white font-semibold shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--accent-gold-soft)] hover:text-[var(--text-primary)]'
                }`}
                style={
                  isActive
                    ? {
                        background: 'var(--accent-gradient)',
                      }
                    : undefined
                }
              >
                <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3 min-w-0'}`}>
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive ? 'text-white stroke-[2]' : 'text-[var(--text-muted)] stroke-[1.75]'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{item.name}</span>}
                </div>
                {!isCollapsed && item.badge && (
                  <span
                    className={`text-[10px] uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--accent-gold-soft)] text-[var(--accent-gold-text)] border border-[var(--border)]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const userInitials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'WI';

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden animate-fadeIn"
        />
      )}

      {/* Sidebar Container: resizable (220px-440px, default 260px) / 76px collapsed on desktop, 280px drawer on mobile */}
      <aside
        style={{ '--sidebar-w': `${isCollapsed ? 76 : sidebarWidth}px` } as React.CSSProperties}
        className={`fixed lg:sticky top-0 z-50 lg:z-30 h-screen bg-[var(--bg-card)] text-[var(--text-primary)] flex flex-col justify-between border-r border-[var(--border)] shrink-0 ${
          isResizing ? 'transition-none' : 'transition-all duration-200 ease-in-out'
        } w-[280px] lg:w-[var(--sidebar-w)] ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Sticky Brand Logo Header */}
        <div className="h-16 px-3.5 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--bg-card)]">
          <div
            onClick={() => {
              onNavigate('/dashboard');
              onClose();
            }}
            className={`flex items-center justify-center bg-white rounded-full border border-[var(--border)] cursor-pointer transition-all ${
              isCollapsed ? 'px-2 py-1.5 mx-auto' : 'px-3.5 py-1.5'
            }`}
            style={{ boxShadow: 'var(--logo-pill-shadow)' }}
          >
            <BrandLogo
              className={isCollapsed ? 'h-6 w-6 object-contain' : 'h-7 w-auto max-w-[8.5rem] object-contain'}
            />
          </div>

          {/* Desktop Collapse Button */}
          {!isCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:inline-flex p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-lg transition-colors cursor-pointer"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-xl transition-colors cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Expand button when collapsed */}
        {isCollapsed && (
          <div className="hidden lg:flex justify-center pt-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--accent-gold-soft)] rounded-lg transition-colors cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation list */}
        <div className="flex-1 py-4 px-3 overflow-y-auto">
          {categories.map((cat) => renderNavGroup(cat))}
        </div>

        {/* Sticky Bottom Footer: Workspace/User Status + Logout */}
        <div className="p-3 border-t border-[var(--border)] bg-[var(--bg-card)] shrink-0">
          <div
            className={`flex items-center ${
              isCollapsed ? 'justify-center flex-col gap-2' : 'justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onNavigate('/profile');
                onClose();
              }}
              title={isCollapsed ? `${user?.name || 'Profile'} (${user?.role?.replace('_', ' ')})` : undefined}
              className={`flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[var(--accent-gold-soft)] transition-all duration-150 cursor-pointer min-w-0 ${
                isCollapsed ? 'justify-center' : 'flex-1 text-left'
              }`}
            >
              <div className="relative shrink-0">
                {user?.profileImage ? (
                  <img
                    src={user.profileImage}
                    alt={user.name}
                    className="w-8 h-8 rounded-full object-cover border border-[var(--border)]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[var(--accent-gold-soft)] border border-[var(--border)] flex items-center justify-center text-[var(--accent-gold-text)] font-bold text-xs">
                    {userInitials}
                  </div>
                )}
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#16A34A] border-2 border-[var(--bg-card)]"
                  title="Online"
                />
              </div>
              {!isCollapsed && (
                <div className="truncate flex-1 min-w-0">
                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">{user?.name}</p>
                  <p className="text-[10px] text-[var(--text-muted)] font-medium truncate">
                    {user?.role?.replace(/_/g, ' ')}
                  </p>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              className="p-2 text-[var(--text-muted)] hover:text-[#B93232] hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4 stroke-[1.75]" />
            </button>
          </div>
        </div>

        {/* Desktop Mouse Resize Handle */}
        {!isCollapsed && (
          <div
            onMouseDown={startResizing}
            onDoubleClick={() => setSidebarWidth(260)}
            title="Drag to resize sidebar (Double-click to reset)"
            className={`hidden lg:block absolute top-0 right-0 w-1.5 h-full cursor-col-resize z-40 transition-colors ${
              isResizing
                ? 'bg-[var(--accent-gold)]'
                : 'bg-transparent hover:bg-[var(--accent-gold)]/50'
            }`}
          />
        )}
      </aside>
    </>
  );
};
