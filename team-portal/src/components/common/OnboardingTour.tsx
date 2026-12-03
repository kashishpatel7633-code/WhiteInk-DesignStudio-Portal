import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, ArrowRight, ArrowLeft, X, Check } from 'lucide-react';

interface TourStep {
  id: string;
  target?: string; // CSS selector; omitted for centered welcome card
  title: string;
  description: string;
  roles?: string[]; // If omitted, shown to all roles
}

interface OnboardingTourProps {
  userId: string;
  userRole: string;
  currentPath: string;
  onNavigate: (path: string) => void;
}

const STORAGE_KEY_PREFIX = 'whiteink_onboarding_completed_';

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  userId,
  userRole,
  currentPath,
  onNavigate,
}) => {
  const storageKey = `${STORAGE_KEY_PREFIX}${userId}`;
  const isClient = userRole === 'CLIENT' || userRole === 'CLIENT_ADMIN';
  const isAdminOrSuper = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';

  const allSteps: TourStep[] = useMemo(
    () => [
      {
        id: 'welcome',
        title: 'Welcome to White Ink Studio Portal!',
        description:
          'Let us give you a quick 30-second guided tour so you know where every tab and button is located and how it helps your daily workflow.',
      },
      {
        id: 'dashboard',
        target: '[data-tour="nav-/dashboard"]',
        title: 'Dashboard',
        description:
          'Your main command center. View active projects, tasks in progress, pending approvals, and your daily studio overview at a glance.',
      },
      {
        id: 'attendance',
        target: '[data-tour="dashboard-attendance"]',
        title: 'Attendance & Work Timer',
        description:
          'Clock In when you start your workday, use Start Studio Break for breaks, and Clock Out when wrapping up your shift.',
        roles: ['SUPER_ADMIN', 'ADMIN', 'TEAM_MEMBER'],
      },
      {
        id: 'today-tasks',
        target: '[data-tour="dashboard-tasks"]',
        title: "Today's Tasks",
        description:
          'Quickly see your active and upcoming tasks right on the dashboard without switching pages.',
        roles: ['SUPER_ADMIN', 'ADMIN', 'TEAM_MEMBER'],
      },
      {
        id: 'projects',
        target: '[data-tour="nav-/projects"]',
        title: 'Projects',
        description:
          'Browse all studio projects, check overall progress bars, assigned team members, and project deadlines.',
      },
      {
        id: 'tasks',
        target: '[data-tour="nav-/tasks"]',
        title: 'Task Management',
        description:
          'Track all deliverables, priorities, due dates, and click any task to inspect details or update progress.',
      },
      {
        id: 'todos',
        target: '[data-tour="nav-/todos"]',
        title: 'Personal Todo List',
        description:
          'Keep your own personal daily checklist and reminders organized alongside studio work.',
        roles: ['SUPER_ADMIN', 'ADMIN', 'TEAM_MEMBER'],
      },
      {
        id: 'sops',
        target: '[data-tour="nav-/sops"]',
        title: isClient ? 'Brand Book' : 'SOP Documentation & Brand Books',
        description: isClient
          ? 'Access your official brand guidelines, logos, color palettes, and PDFs.'
          : 'Open studio SOP PDFs (synced directly with Google Drive) and client brand guidelines in one click.',
      },
      {
        id: 'drive',
        target: '[data-tour="nav-/drive"]',
        title: 'Company Drive',
        description:
          'Open the connected Google Drive workspace to access shared studio folders and files.',
      },
      {
        id: 'quick-add',
        target: '[data-tour="navbar-quick-add"]',
        title: 'Quick Create (+)',
        description:
          'Use this + button from anywhere in the portal to instantly create a new Task, Project, or jump to Milestones and Team Management.',
        roles: ['SUPER_ADMIN', 'ADMIN'],
      },
      {
        id: 'search',
        target: '[data-tour="navbar-search"]',
        title: 'Global Search',
        description:
          'Type any page or project name here to jump to it immediately.',
      },
      {
        id: 'profile',
        target: '[data-tour="navbar-profile"]',
        title: 'Profile & Account',
        description:
          'Access your profile settings, update your details, or log out from the top-right corner.',
      },
    ],
    [isClient]
  );

  const steps = useMemo(
    () =>
      allSteps.filter(
        (step) => !step.roles || step.roles.includes(userRole)
      ),
    [allSteps, userRole]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // Trigger automatically ONLY once for a first-time user
  useEffect(() => {
    if (!userId) return;
    try {
      const done = localStorage.getItem(storageKey);
      if (!done) {
        const timer = setTimeout(() => {
          if (currentPath !== '/dashboard') {
            onNavigate('/dashboard');
          }
          setStepIndex(0);
          setIsOpen(true);
        }, 650);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore storage errors
    }
  }, [userId, storageKey]);

  // Allow replaying the guide from Navbar "?" button
  useEffect(() => {
    const handleReplay = () => {
      if (currentPath !== '/dashboard') {
        onNavigate('/dashboard');
      }
      setStepIndex(0);
      setIsOpen(true);
    };
    window.addEventListener('portal:start-tour', handleReplay);
    return () => window.removeEventListener('portal:start-tour', handleReplay);
  }, [currentPath, onNavigate]);

  const finishTour = useCallback(() => {
    setIsOpen(false);
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  const currentStep = steps[stepIndex];

  const updateTargetRect = useCallback(() => {
    if (!isOpen || !currentStep) return;
    if (!currentStep.target) {
      setRect(null);
      return;
    }

    const el = document.querySelector(currentStep.target) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    // If hidden (e.g. mobile collapsed), fall back to centered
    if (r.width === 0 && r.height === 0) {
      setRect(null);
      return;
    }

    el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    setRect(el.getBoundingClientRect());
  }, [isOpen, currentStep]);

  useEffect(() => {
    updateTargetRect();
    if (!isOpen) return;
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true);
    return () => {
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [isOpen, stepIndex, updateTargetRect]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishTour();
      if (e.key === 'ArrowRight') {
        if (stepIndex < steps.length - 1) setStepIndex((i) => i + 1);
        else finishTour();
      }
      if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIndex, steps.length, finishTour]);

  if (!isOpen || !currentStep || typeof document === 'undefined') return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  // Compute tooltip position safely inside viewport
  const tooltipWidth = 340;
  const tooltipApproxHeight = 200;
  const pad = 14;
  let tooltipStyle: React.CSSProperties = {
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
  };

  if (rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Prefer right of sidebar items, below navbar items, or above/below dashboard cards
    if (rect.right + pad + tooltipWidth < vw && rect.left < 320) {
      tooltipStyle = {
        top: Math.max(16, Math.min(rect.top, vh - tooltipApproxHeight - 16)),
        left: rect.right + pad,
      };
    } else if (rect.bottom + pad + tooltipApproxHeight < vh) {
      tooltipStyle = {
        top: rect.bottom + pad,
        left: Math.max(16, Math.min(rect.left, vw - tooltipWidth - 16)),
      };
    } else if (rect.top - pad - tooltipApproxHeight > 16) {
      tooltipStyle = {
        top: rect.top - pad - tooltipApproxHeight,
        left: Math.max(16, Math.min(rect.left, vw - tooltipWidth - 16)),
      };
    } else {
      tooltipStyle = {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[99999]" role="dialog" aria-modal="true" aria-label="Portal Guide">
      {/* Backdrop: dark overlay when centered, or spotlight cutout when target is highlighted */}
      {!rect ? (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-[2px] transition-opacity" />
      ) : (
        <div
          className="fixed rounded-xl pointer-events-none transition-all duration-200 ease-out ring-2 ring-[#C89B3C]"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            boxShadow: '0 0 0 9999px rgba(15, 15, 20, 0.65)',
          }}
        />
      )}

      {/* Click-blocker overlay */}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />

      {/* Guide Tooltip Card */}
      <div
        className="fixed z-10 w-[calc(100vw-2rem)] sm:w-[340px] bg-white rounded-2xl border border-[#EDE7DD] shadow-2xl p-5 space-y-3.5 animate-gold-fade-in"
        style={tooltipStyle}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FAF4EC] border border-[#EDE3D4] text-[11px] font-bold text-[#BA954F]">
            <Sparkles className="h-3 w-3" />
            <span>
              Step {stepIndex + 1} of {steps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={finishTour}
            className="p-1 text-[#78716C] hover:text-[#1C1917] hover:bg-[#FAF7F2] rounded-lg transition-colors cursor-pointer"
            title="Skip Guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base font-bold text-[#1C1917] leading-snug">
            {currentStep.title}
          </h3>
          <p className="text-xs text-[#57534E] leading-relaxed">
            {currentStep.description}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#F5EFE6]">
          <button
            type="button"
            onClick={finishTour}
            className="text-[11px] font-semibold text-[#78716C] hover:text-[#1C1917] cursor-pointer"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#443B30] bg-white hover:bg-[#FAF7F2] border border-[#DFD5C6] rounded-xl transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) finishTour();
                else setStepIndex((i) => i + 1);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#BA954F] hover:bg-[#A17B2F] rounded-xl shadow-xs transition-all cursor-pointer"
            >
              {isLast ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Got it!
                </>
              ) : (
                <>
                  {isFirst ? 'Start Tour' : 'Next'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
