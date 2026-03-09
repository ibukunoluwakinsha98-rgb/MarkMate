import React, { useState, useEffect, useMemo } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  Calendar, 
  Users, 
  BarChart3, 
  Download, 
  FileText, 
  Copy,
  Search,
  Flag,
  Loader2,
  Inbox
} from 'lucide-react';
import { cn } from '../lib/utils';
import { getWAECGrade, getGradeColor, WAECGrade } from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface SessionEntry {
  id: string;
  studentNumber: number;
  answer: string;
  status: string;
  result: any;
}

interface Session {
  id: string;
  question: string;
  rubricId: string;
  className: string;
  subject: string;
  term: string;
  year: string;
  markingMode: string;
  createdAt: string;
  entries: SessionEntry[];
}

export default function Reports() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetch('/api/sessions')
      .then(res => res.json())
      .then(data => {
        setSessions(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch sessions:', err);
        setIsLoading(false);
      });
  }, []);

  const filteredSessions = useMemo(() => {
    if (!searchTerm) return sessions;
    const term = searchTerm.toLowerCase();
    return sessions.filter(s => 
      s.subject.toLowerCase().includes(term) || 
      s.className.toLowerCase().includes(term) ||
      s.year.toLowerCase().includes(term)
    );
  }, [sessions, searchTerm]);

  const handleExportCSV = (session: Session) => {
    const headers = ['Student Number', 'Score', 'Total Marks', 'Percentage', 'WAEC Grade', 'AI Feedback', 'Flagged for Review'];
    const rows = session.entries.map(s => {
      const percentage = Math.round(((s.result?.total_awarded || 0) / (s.result?.total_max || 1)) * 100);
      return [
        s.studentNumber,
        s.result?.total_awarded,
        s.result?.total_max,
        `${percentage}%`,
        getWAECGrade(percentage),
        `"${s.result?.feedback?.replace(/"/g, '""')}"`,
        s.status === 'flagged' ? 'Yes' : 'No'
      ];
    });

    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `MarkMate_Results_${session.subject}_${session.className}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = (session: Session) => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(20);
    doc.setTextColor(20, 60, 60); // Forest color
    doc.text('MarkMate: Class Performance Report', 14, 22);
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Subject: ${session.subject} | Class: ${session.className}`, 14, 30);
    doc.text(`Date: ${new Date(session.createdAt).toLocaleDateString()}`, 14, 35);

    // Summary Stats
    const totalScripts = session.entries.length;
    const scores = session.entries.map(s => (s.result?.total_awarded || 0));
    const avgScore = scores.reduce((a, b) => a + b, 0) / totalScripts;
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);

    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`Total Scripts: ${totalScripts}`, 14, 45);
    doc.text(`Average Score: ${avgScore.toFixed(1)} / ${session.entries[0]?.result?.total_max || 0}`, 14, 52);
    doc.text(`Highest Score: ${maxScore}`, 80, 45);
    doc.text(`Lowest Score: ${minScore}`, 80, 52);

    // Table
    const tableData = session.entries.map(s => {
      const percentage = Math.round(((s.result?.total_awarded || 0) / (s.result?.total_max || 1)) * 100);
      return [
        s.studentNumber,
        `${s.result?.total_awarded} / ${s.result?.total_max}`,
        `${percentage}%`,
        getWAECGrade(percentage),
        s.status === 'flagged' ? 'YES' : 'No'
      ];
    });

    autoTable(doc, {
      startY: 60,
      head: [['Student No.', 'Score', '%', 'Grade', 'Flagged']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [20, 60, 60] }
    });

    doc.save(`MarkMate_Report_${session.subject}.pdf`);
  };

  const handleCopyModelAnswer = (session: Session) => {
    const modelAnswer = session.entries.find(s => s.result?.model_answer)?.result?.model_answer;
    if (modelAnswer) {
      navigator.clipboard.writeText(modelAnswer);
      alert('Model answer copied to clipboard!');
    }
  };

  const getGradeDistribution = (entries: SessionEntry[]) => {
    const distribution: Record<WAECGrade, number> = {
      'A1': 0, 'B2': 0, 'B3': 0, 'C4': 0, 'C5': 0, 'C6': 0, 'D7': 0, 'E8': 0, 'F9': 0
    };
    entries.forEach(e => {
      const percentage = Math.round(((e.result?.total_awarded || 0) / (e.result?.total_max || 1)) * 100);
      distribution[getWAECGrade(percentage)]++;
    });
    return distribution;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-700">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-sans font-extrabold text-forest">Marking Reports</h1>
          <p className="text-forest/60 font-sans font-medium">Review and export results from your past marking sessions.</p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-forest/40" />
          <input 
            type="text"
            placeholder="Filter by subject or class..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 bg-white border border-forest/10 rounded-xl text-sm font-sans focus:outline-none focus:ring-1 focus:ring-forest/20 w-full md:w-64 shadow-sm"
          />
        </div>
      </header>

      {isLoading ? (
        <div className="space-y-4">
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="bg-white rounded-[2rem] border border-forest/10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 animate-pulse">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-forest/5 rounded-2xl" />
                <div className="space-y-2">
                  <div className="h-5 bg-forest/5 rounded w-32" />
                  <div className="h-3 bg-forest/5 rounded w-20" />
                </div>
              </div>
              <div className="flex gap-4">
                <div className="h-4 bg-forest/5 rounded w-24" />
                <div className="h-4 bg-forest/5 rounded w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="py-24 bg-white rounded-[2.5rem] border border-forest/10 flex flex-col items-center justify-center text-center space-y-6 shadow-sm">
          <div className="w-24 h-24 bg-forest/5 rounded-full flex items-center justify-center">
            <BarChart3 className="w-12 h-12 text-forest/20" />
          </div>
          <div className="space-y-2">
            <h3 className="text-2xl font-sans font-extrabold text-forest">No reports found</h3>
            <p className="text-forest/60 font-sans max-w-xs mx-auto">
              {searchTerm ? "No sessions match your filter." : "Your marking history will appear here once you complete your first session."}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSessions.map((session) => {
            const isExpanded = expandedSessionId === session.id;
            const distribution = getGradeDistribution(session.entries);
            const scores = session.entries.map(e => e.result?.total_awarded || 0);
            const avgScore = scores.reduce((a, b) => a + b, 0) / (scores.length || 1);
            const maxPossible = session.entries[0]?.result?.total_max || 0;

            return (
              <div 
                key={session.id} 
                className={cn(
                  "bg-white rounded-[2rem] border border-forest/10 shadow-sm overflow-hidden transition-all duration-300",
                  isExpanded ? "ring-2 ring-forest/5" : "hover:border-forest/30"
                )}
              >
                {/* Accordion Header */}
                <button 
                  onClick={() => setExpandedSessionId(isExpanded ? null : session.id)}
                  className="w-full p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 text-left"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-forest/5 rounded-2xl flex items-center justify-center text-forest">
                      <BarChart3 className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-sans font-extrabold text-forest">{session.subject}</h3>
                      <p className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest">
                        {session.className} • {session.year}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-forest/30" />
                      <span className="text-sm font-sans font-medium text-forest/60">
                        {new Date(session.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-forest/30" />
                      <span className="text-sm font-sans font-medium text-forest/60">
                        {session.entries.length} Scripts
                      </span>
                    </div>
                    <div className="bg-forest/5 px-3 py-1 rounded-lg">
                      <span className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest mr-2">Avg:</span>
                      <span className="text-sm font-sans font-extrabold text-forest">{avgScore.toFixed(1)}/{maxPossible}</span>
                    </div>

                    {/* Grade Distribution Bar */}
                    <div className="hidden lg:flex items-center gap-0.5 w-32 h-2 bg-forest/5 rounded-full overflow-hidden">
                      {Object.entries(distribution).map(([grade, count]) => {
                        if (count === 0) return null;
                        const width = (count / session.entries.length) * 100;
                        let color = 'bg-rose-500';
                        if (grade.startsWith('A')) color = 'bg-emerald-500';
                        else if (grade.startsWith('B')) color = 'bg-blue-500';
                        else if (grade.startsWith('C')) color = 'bg-amber-500';
                        else if (grade.startsWith('D') || grade.startsWith('E')) color = 'bg-orange-500';
                        
                        return (
                          <div 
                            key={grade} 
                            className={cn("h-full", color)} 
                            style={{ width: `${width}%` }}
                            title={`${grade}: ${count}`}
                          />
                        );
                      })}
                    </div>

                    {isExpanded ? <ChevronUp className="w-5 h-5 text-forest/30" /> : <ChevronDown className="w-5 h-5 text-forest/30" />}
                  </div>
                </button>

                {/* Accordion Content */}
                {isExpanded && (
                  <div className="px-6 pb-6 space-y-6 animate-in slide-in-from-top-4 duration-300">
                    <div className="h-px bg-forest/5" />
                    
                    {/* Export Buttons */}
                    <div className="flex flex-wrap gap-3">
                      <button 
                        onClick={() => handleExportCSV(session)}
                        className="flex-1 min-w-[140px] flex items-center justify-center gap-2 bg-forest/5 text-forest py-2.5 rounded-xl font-sans font-bold text-xs hover:bg-forest/10 transition-colors"
                      >
                        <Download className="w-4 h-4" /> CSV
                      </button>
                      <button 
                        onClick={() => handleExportPDF(session)}
                        className="flex-1 min-w-[140px] flex items-center justify-center gap-2 bg-forest/5 text-forest py-2.5 rounded-xl font-sans font-bold text-xs hover:bg-forest/10 transition-colors"
                      >
                        <FileText className="w-4 h-4" /> PDF Report
                      </button>
                      <button 
                        onClick={() => handleCopyModelAnswer(session)}
                        className="flex-1 min-w-[140px] flex items-center justify-center gap-2 bg-forest/5 text-forest py-2.5 rounded-xl font-sans font-bold text-xs hover:bg-forest/10 transition-colors"
                      >
                        <Copy className="w-4 h-4" /> Model Answer
                      </button>
                    </div>

                    {/* Results Table */}
                    <div className="bg-forest/[0.02] rounded-2xl border border-forest/10 overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-forest/5 border-b border-forest/10">
                            <th className="px-4 py-3 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest">Student No.</th>
                            <th className="px-4 py-3 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest">Score</th>
                            <th className="px-4 py-3 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest">Grade</th>
                            <th className="px-4 py-3 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest">Feedback</th>
                            <th className="px-4 py-3 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest">Flagged</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-forest/5">
                          {session.entries.map((student) => {
                            const percentage = Math.round(((student.result?.total_awarded || 0) / (student.result?.total_max || 1)) * 100);
                            const grade = getWAECGrade(percentage);
                            
                            return (
                              <tr key={student.id} className={cn(student.status === 'flagged' && "bg-amber/5")}>
                                <td className="px-4 py-3 font-sans font-bold text-forest text-sm">#{student.studentNumber}</td>
                                <td className="px-4 py-3">
                                  <span className="font-sans font-bold text-forest text-sm">{student.result?.total_awarded}</span>
                                  <span className="text-forest/30 text-xs"> / {student.result?.total_max}</span>
                                </td>
                                <td className="px-4 py-3">
                                  <span className={cn(
                                    "px-2 py-0.5 rounded-full text-[9px] font-sans font-extrabold border",
                                    getGradeColor(grade)
                                  )}>
                                    {grade}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <p className="text-xs text-forest/60 font-sans italic line-clamp-1 max-w-[200px]">
                                    {student.result?.feedback}
                                  </p>
                                </td>
                                <td className="px-4 py-3">
                                  {student.status === 'flagged' ? (
                                    <Flag className="w-3 h-3 text-amber-600 fill-current" />
                                  ) : (
                                    <span className="text-forest/10 text-[10px] font-sans font-bold uppercase">No</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
