import React, { useState, useEffect } from 'react';
import { 
  PenTool, 
  Table, 
  TrendingUp, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  ArrowRight,
  Loader2,
  Lightbulb
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { TeacherProfile } from '../types';

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, sessionsRes, profileRes] = await Promise.all([
          fetch('/api/stats'),
          fetch('/api/recent-sessions'),
          fetch('/api/profile')
        ]);
        const statsData = await statsRes.json();
        const sessionsData = await sessionsRes.json();
        const profileData = await profileRes.json();
        setStats(statsData);
        setRecentSessions(sessionsData);
        setProfile(profileData);
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const today = new Date().toLocaleDateString('en-NG', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  const statItems = [
    { label: 'Scripts Marked Today', value: stats?.markedToday ?? '0', icon: CheckCircle2, color: 'text-forest', bg: 'bg-forest/10' },
    { label: 'Total Sessions', value: stats?.sessionsCount ?? '0', icon: AlertCircle, color: 'text-amber', bg: 'bg-amber/10' },
    { label: 'Average Score', value: stats?.avgScore ?? '0%', icon: TrendingUp, color: 'text-forest', bg: 'bg-forest/10' },
    { label: 'Time Saved', value: stats?.timeSaved ?? '0 hrs', icon: Clock, color: 'text-forest', bg: 'bg-forest/10' },
  ];

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-sans font-extrabold text-forest mb-2">
            Good morning, {profile?.fullName || 'Teacher'} 👋
          </h1>
          <p className="text-forest/60 font-sans font-medium">
            {today}
          </p>
        </div>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {isLoading ? (
          Array(4).fill(0).map((_, i) => (
            <div key={i} className="bg-white p-6 rounded-3xl border border-forest/10 shadow-sm animate-pulse">
              <div className="w-12 h-12 bg-forest/5 rounded-2xl mb-4" />
              <div className="h-4 bg-forest/5 rounded w-24 mb-2" />
              <div className="h-8 bg-forest/5 rounded w-16" />
            </div>
          ))
        ) : (
          statItems.map((stat) => (
            <div key={stat.label} className="bg-white p-6 rounded-3xl border border-forest/10 shadow-sm hover:shadow-md transition-all duration-300">
              <div className={`w-12 h-12 ${stat.bg} rounded-2xl flex items-center justify-center mb-4`}>
                <stat.icon className={`w-6 h-6 ${stat.color}`} />
              </div>
              <p className="text-sm font-sans font-bold text-forest/50 uppercase tracking-wider mb-1">{stat.label}</p>
              <p className="text-3xl font-sans font-extrabold text-forest tracking-tight">{stat.value}</p>
            </div>
          ))
        )}
      </div>

      {/* Quick Start */}
      <section>
        <h2 className="text-xl font-sans font-bold text-forest mb-6 flex items-center gap-2">
          Quick Start
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link 
            to="/mark"
            className="group bg-forest p-8 rounded-3xl text-white shadow-xl shadow-forest/20 hover:scale-[1.02] transition-all duration-300 flex items-center justify-between"
          >
            <div className="space-y-2">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-2">
                <PenTool className="w-6 h-6" />
              </div>
              <h3 className="text-2xl font-sans font-extrabold">Mark New Scripts</h3>
              <p className="text-white/70 font-sans">Upload student work and start grading instantly.</p>
            </div>
            <ArrowRight className="w-8 h-8 opacity-0 group-hover:opacity-100 -translate-x-4 group-hover:translate-x-0 transition-all duration-300" />
          </Link>

          <Link 
            to="/rubrics"
            className="group bg-amber p-8 rounded-3xl text-white shadow-xl shadow-amber/20 hover:scale-[1.02] transition-all duration-300 flex items-center justify-between"
          >
            <div className="space-y-2">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-2">
                <Table className="w-6 h-6" />
              </div>
              <h3 className="text-2xl font-sans font-extrabold">Build a Rubric</h3>
              <p className="text-white/70 font-sans">Create custom marking schemes for your subjects.</p>
            </div>
            <ArrowRight className="w-8 h-8 opacity-0 group-hover:opacity-100 -translate-x-4 group-hover:translate-x-0 transition-all duration-300" />
          </Link>

          <Link 
            to="/model-answers"
            className="group bg-white p-8 rounded-3xl text-forest border border-forest/10 shadow-xl shadow-forest/5 hover:scale-[1.02] transition-all duration-300 flex items-center justify-between"
          >
            <div className="space-y-2">
              <div className="w-12 h-12 bg-forest/10 rounded-2xl flex items-center justify-center mb-2">
                <Lightbulb className="w-6 h-6 text-forest" />
              </div>
              <h3 className="text-2xl font-sans font-extrabold">Generate Model Answers</h3>
              <p className="text-forest/60 font-sans">Get WAEC-standard answers for any exam question.</p>
            </div>
            <ArrowRight className="w-8 h-8 opacity-0 group-hover:opacity-100 -translate-x-4 group-hover:translate-x-0 transition-all duration-300" />
          </Link>
        </div>
      </section>

      {/* Recent Activity */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-sans font-bold text-forest">Recent Activity</h2>
          <Link to="/reports" className="text-forest font-sans font-bold text-sm hover:underline flex items-center gap-1">
            View All Reports <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="bg-white rounded-3xl border border-forest/10 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array(3).fill(0).map((_, i) => (
                <div key={i} className="flex items-center justify-between py-4 border-b border-forest/5 last:border-0 animate-pulse">
                  <div className="space-y-2">
                    <div className="h-4 bg-forest/5 rounded w-32" />
                    <div className="h-3 bg-forest/5 rounded w-20" />
                  </div>
                  <div className="h-6 bg-forest/5 rounded w-12" />
                </div>
              ))}
            </div>
          ) : recentSessions.length === 0 ? (
            <div className="px-6 py-16 text-center flex flex-col items-center">
              <div className="w-20 h-20 bg-forest/5 rounded-full flex items-center justify-center mb-6">
                <PenTool className="w-10 h-10 text-forest/20" />
              </div>
              <h3 className="text-xl font-sans font-extrabold text-forest mb-2">No marking sessions yet</h3>
              <p className="text-forest/50 font-sans mb-8 max-w-xs mx-auto">Start your first marking session to see your student results and AI insights here!</p>
              <Link 
                to="/mark"
                className="bg-forest text-white px-8 py-3 rounded-xl font-sans font-bold shadow-lg shadow-forest/20 hover:scale-105 active:scale-95 transition-all"
              >
                Start Your First Session
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-forest/5 border-b border-forest/10">
                    <th className="px-6 py-4 text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Subject</th>
                    <th className="px-6 py-4 text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Class</th>
                    <th className="px-6 py-4 text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Date</th>
                    <th className="px-6 py-4 text-xs font-sans font-bold text-forest/60 uppercase tracking-widest text-center">Scripts</th>
                    <th className="px-6 py-4 text-xs font-sans font-bold text-forest/60 uppercase tracking-widest text-right">Avg Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest/5">
                  {recentSessions.map((session, idx) => (
                    <tr key={idx} className="hover:bg-forest/[0.02] transition-colors duration-150">
                      <td className="px-6 py-4 font-sans font-bold text-forest">{session.subject}</td>
                      <td className="px-6 py-4 font-sans text-forest/70">{session.className}</td>
                      <td className="px-6 py-4 font-sans text-forest/70">{new Date(session.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-4 font-sans text-forest/70 text-center">{session.scriptCount}</td>
                      <td className="px-6 py-4 font-sans font-bold text-forest text-right">68%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
