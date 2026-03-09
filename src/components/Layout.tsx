import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  PenTool, 
  Table, 
  BarChart3, 
  Settings, 
  CheckCircle2,
  Lightbulb,
  Menu,
  X,
  WifiOff,
  AlertCircle
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { motion, AnimatePresence } from 'framer-motion';
import { TeacherProfile } from '../types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const navItems = [
  { name: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { name: 'Mark Scripts', icon: PenTool, path: '/mark' },
  { name: 'Rubrics', icon: Table, path: '/rubrics' },
  { name: 'Model Answers', icon: Lightbulb, path: '/model-answers' },
  { name: 'Reports', icon: BarChart3, path: '/reports' },
  { name: 'Settings', icon: Settings, path: '/settings' },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [profile, setProfile] = React.useState<TeacherProfile | null>(null);
  const [isOnline, setIsOnline] = React.useState(navigator.onLine);
  const [showOfflineBanner, setShowOfflineBanner] = React.useState(!navigator.onLine);
  const [syncing, setSyncing] = React.useState(false);
  const [showSyncToast, setShowSyncToast] = React.useState(false);

  React.useEffect(() => {
    const syncPendingSessions = async () => {
      const pending = localStorage.getItem('pending_sync_sessions');
      if (!pending) return;

      const sessions = JSON.parse(pending);
      if (sessions.length === 0) return;

      setSyncing(true);
      try {
        for (const sessionData of sessions) {
          await fetch('/api/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sessionData)
          });
        }
        localStorage.removeItem('pending_sync_sessions');
        setShowSyncToast(true);
        setTimeout(() => setShowSyncToast(false), 5000);
      } catch (err) {
        console.error('Sync failed:', err);
      } finally {
        setSyncing(false);
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      syncPendingSessions();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowOfflineBanner(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check on mount if we came back online while app was closed
    if (navigator.onLine) {
      syncPendingSessions();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  React.useEffect(() => {
    fetch('/api/profile')
      .then(res => res.json())
      .then(data => {
        if (data) setProfile(data);
      })
      .catch(err => console.error('Failed to fetch profile:', err));
  }, [location.pathname]); // Refresh when navigating (e.g., after saving settings)

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-stone-50">
      <AnimatePresence>
        {!isOnline && showOfflineBanner && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="fixed top-0 left-0 right-0 z-[100] bg-amber-500 text-white px-4 py-2 flex items-center justify-between shadow-lg"
          >
            <div className="flex items-center gap-3 max-w-6xl mx-auto w-full">
              <WifiOff className="w-5 h-5 flex-shrink-0" />
              <p className="text-sm font-medium font-sans">
                You're offline — answers you enter will be saved locally and synced when you reconnect
              </p>
              <button 
                onClick={() => setShowOfflineBanner(false)}
                className="ml-auto p-1 hover:bg-white/20 rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSyncToast && (
          <motion.div 
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-24 md:bottom-10 right-6 z-[100] bg-forest text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 border border-white/20"
          >
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-sans font-bold text-sm">Your work has been synced ✓</p>
              <p className="text-[10px] font-sans text-white/60 uppercase tracking-widest">All offline results are now safe</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-white border-r border-forest/10 p-6 sticky top-0 h-screen">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-10 h-10 bg-forest rounded-full flex items-center justify-center">
            <CheckCircle2 className="text-white w-6 h-6" />
          </div>
          <span className="text-2xl font-bold text-forest font-sans">MarkMate</span>
        </div>

        <div className="mb-8 p-4 bg-forest/5 rounded-xl border border-forest/10 flex items-center gap-3">
          {profile?.photoUrl ? (
            <img src={profile.photoUrl} alt="Profile" className="w-10 h-10 rounded-full object-cover border border-forest/20" />
          ) : (
            <div className="w-10 h-10 bg-forest/10 rounded-full flex items-center justify-center text-forest">
              <Settings className="w-5 h-5" />
            </div>
          )}
          <div>
            <p className="text-xs font-sans uppercase tracking-wider text-forest/60 font-semibold mb-0.5">Teacher</p>
            <p className="text-forest font-bold font-sans text-sm line-clamp-1">{profile?.fullName || 'Teacher'}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-sans font-medium",
                  isActive 
                    ? "bg-forest text-white shadow-lg shadow-forest/20" 
                    : "text-forest/70 hover:bg-forest/5"
                )}
              >
                <item.icon className={cn("w-5 h-5", isActive ? "text-white" : "text-forest/60")} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-6 border-t border-forest/10">
          <p className="text-xs text-forest/40 font-sans text-center mb-2">
            © 2024 MarkMate AI
          </p>
          <p className="text-[10px] text-forest/30 font-sans text-center uppercase tracking-widest font-bold">
            Made for Nigerian Teachers 🇳🇬
          </p>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden bg-white border-b border-forest/10 p-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="text-forest w-6 h-6" />
          <span className="text-xl font-bold text-forest font-sans">MarkMate</span>
        </div>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-forest"
        >
          {isMobileMenuOpen ? <X /> : <Menu />}
        </button>
      </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-white pt-20 px-6">
          <nav className="space-y-4">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-4 px-6 py-4 rounded-2xl text-lg font-sans font-semibold",
                    isActive ? "bg-forest text-white" : "text-forest/70"
                  )}
                >
                  <item.icon className="w-6 h-6" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-forest/10 px-6 py-3 flex justify-between items-center z-50">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center gap-1 transition-all duration-200",
                isActive ? "text-forest" : "text-forest/40"
              )}
            >
              <item.icon className="w-6 h-6" />
              <span className="text-[10px] font-sans font-bold uppercase tracking-tighter">{item.name.split(' ')[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
