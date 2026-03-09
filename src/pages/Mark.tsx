import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle2, 
  Keyboard, 
  Camera, 
  ArrowRight, 
  Plus,
  BookOpen,
  Target,
  Trash2,
  Flag,
  ChevronDown,
  ChevronUp,
  Loader2,
  Upload,
  Image as ImageIcon,
  AlertCircle,
  Search,
  Download,
  Copy,
  FileText,
  ArrowUpDown,
  RefreshCw,
  WifiOff
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Rubric, StudentEntry, MarkingResult, getWAECGrade, getGradeColor, TeacherProfile } from '../types';
import { GoogleGenAI, Type } from "@google/genai";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const STEPS = [
  { id: 1, name: 'Setup' },
  { id: 2, name: 'Mark Scripts' },
  { id: 3, name: 'Review & Export' },
];

export default function Mark() {
  const location = useLocation();
  const [currentStep, setCurrentStep] = useState(1);
  const [savedRubrics, setSavedRubrics] = useState<Rubric[]>([]);
  const [isFetchingRubrics, setIsFetchingRubrics] = useState(true);
  
  // Fetch rubrics on mount
  useEffect(() => {
    const fetchRubrics = async () => {
      try {
        const res = await fetch('/api/rubrics');
        const data = await res.json();
        setSavedRubrics(data);
        localStorage.setItem('cached_rubrics', JSON.stringify(data));
        setIsFetchingRubrics(false);
      } catch (err) {
        console.error('Failed to fetch rubrics:', err);
        const cached = localStorage.getItem('cached_rubrics');
        if (cached) {
          setSavedRubrics(JSON.parse(cached));
        }
        setIsFetchingRubrics(false);
      }
    };
    
    fetchRubrics();
    
    // If rubricId was passed in state, select it
    if (location.state?.rubricId) {
      setSelectedRubricId(location.state.rubricId);
    }
  }, [location.state]);

  // Step 1 Form State
  const [question, setQuestion] = useState('');
  const [selectedRubricId, setSelectedRubricId] = useState<string | null>(null);
  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState('');
  const [term, setTerm] = useState('First Term');
  const [year, setYear] = useState('2024/2025');
  const [markingMode, setMarkingMode] = useState<'text' | 'photo'>('text');
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);

  // Fetch teacher profile for defaults
  useEffect(() => {
    fetch('/api/profile')
      .then(res => res.json())
      .then(profile => {
        if (profile) {
          setTeacherProfile(profile);
          if (profile.subjects?.length > 0) setSubject(profile.subjects[0]);
          if (profile.classLevels?.length > 0) setClassName(profile.classLevels[0]);
          if (profile.examTypePreference) setYear('2024/2025'); // Default year
          setShowModelAnswer(profile.showModelAnswerByDefault);
        }
      });
  }, []);

  // Step 2 State
  const [students, setStudents] = useState<StudentEntry[]>([
    { id: 's1', studentNumber: 1, answer: '', status: 'pending' }
  ]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>('s1');
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);
  const [markingError, setMarkingError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showSuccessAnim, setShowSuccessAnim] = useState<string | null>(null);

  // Offline Caching for in-progress session
  useEffect(() => {
    if (currentStep === 2) {
      const sessionCache = {
        question,
        selectedRubricId,
        className,
        subject,
        term,
        year,
        markingMode,
        students
      };
      localStorage.setItem('active_marking_session', JSON.stringify(sessionCache));
    }
  }, [question, selectedRubricId, className, subject, term, year, markingMode, students, currentStep]);

  // Restore session if exists
  useEffect(() => {
    const saved = localStorage.getItem('active_marking_session');
    if (saved && currentStep === 1) {
      // We could ask the user if they want to restore, but for now let's just keep it in mind
      // or auto-restore if they are on step 1 and it's empty
    }
  }, []);

  // Update subject when rubric is selected
  useEffect(() => {
    if (selectedRubricId) {
      const rubric = savedRubrics.find(r => r.id === selectedRubricId);
      if (rubric?.subject) setSubject(rubric.subject);
    }
  }, [selectedRubricId, savedRubrics]);

  const isStep1Valid = question.trim().length > 0 && selectedRubricId !== null;

  const handleAddStudent = () => {
    const newId = `s${students.length + 1}`;
    setStudents([...students, { id: newId, studentNumber: students.length + 1, answer: '', status: 'pending' }]);
    setSelectedStudentId(newId);
  };

  const handleUpdateAnswer = (id: string, answer: string) => {
    setStudents(students.map(s => s.id === id ? { ...s, answer, status: 'pending' } : s));
  };

  const markScript = async (studentId: string) => {
    const student = students.find(s => s.id === studentId);
    if (!student || !student.answer.trim()) return;

    const rubric = savedRubrics.find(r => r.id === selectedRubricId);
    if (!rubric) return;

    setStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: 'marking' } : s));
    setMarkingError(null);

    try {
      if (!navigator.onLine) {
        throw new Error('Offline');
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const languageMap = {
        'standard': 'Standard English',
        'nigerian': 'Nigerian English (use local context and expressions where appropriate)',
        'simplified': 'Simplified English (easy for students to understand)'
      };

      const strictnessMap = {
        'lenient': 'Be lenient and encouraging. Focus on what the student got right and provide constructive, motivating feedback.',
        'standard': 'Apply standard WAEC/NECO marking rigor. Be fair but firm.',
        'strict': 'Be very strict and rigorous. Mark as if this were a final external examination where every detail counts.'
      };

      const language = teacherProfile?.aiLanguage ? languageMap[teacherProfile.aiLanguage] : 'Standard English';
      const strictness = teacherProfile?.markingStrictness ? strictnessMap[teacherProfile.markingStrictness] : 'Standard rigor';

      const prompt = `You are an experienced Nigerian secondary school examiner. You are marking a student's answer to the following exam question. 

Question: ${question}
Student's Answer: ${student.answer}
Marking Rubric: ${rubric.criteria.map(c => `${c.name} (${c.marks} marks): ${c.description}`).join('\n')}
Total Marks: ${rubric.totalMarks}

Marking Tone & Language:
- Response Language: ${language}
- Marking Strictness: ${strictness}

Your task:
1. Award marks for each criterion in the rubric.
2. Give a brief 2-sentence feedback comment the teacher can share with the student.
3. Write a model answer that would earn full marks.

Respond ONLY in this JSON format:
{
  "criteria_scores": [{"criterion": "...", "awarded": 0, "max": 0, "comment": "..."}],
  "total_awarded": 0,
  "total_max": 0,
  "feedback": "...",
  "model_answer": "..."
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              criteria_scores: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    criterion: { type: Type.STRING },
                    awarded: { type: Type.NUMBER },
                    max: { type: Type.NUMBER },
                    comment: { type: Type.STRING }
                  },
                  required: ["criterion", "awarded", "max", "comment"]
                }
              },
              total_awarded: { type: Type.NUMBER },
              total_max: { type: Type.NUMBER },
              feedback: { type: Type.STRING },
              model_answer: { type: Type.STRING }
            },
            required: ["criteria_scores", "total_awarded", "total_max", "feedback", "model_answer"]
          }
        }
      });

      const result: MarkingResult = JSON.parse(response.text || '{}');
      
      setStudents(prev => prev.map(s => s.id === studentId ? { 
        ...s, 
        status: 'marked', 
        result 
      } : s));
      
      setShowSuccessAnim(studentId);
      setTimeout(() => setShowSuccessAnim(null), 2000);
    } catch (error: any) {
      console.error('Marking error:', error);
      setStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: 'pending' } : s));
      setMarkingError(error.message === 'Offline' 
        ? "You're offline. Marking will resume when connection returns." 
        : "AI marking failed — please check your connection and try again");
    }
  };

  const markAll = async () => {
    const pendingStudents = students.filter(s => s.status === 'pending' && s.answer.trim().length > 0);
    for (const student of pendingStudents) {
      await markScript(student.id);
    }
  };

  const handleFlag = (id: string) => {
    setStudents(students.map(s => s.id === id ? { ...s, status: s.status === 'flagged' ? 'marked' : 'flagged' } : s));
  };

  const handleSaveSession = async () => {
    const sessionData = {
      session: {
        id: Math.random().toString(36).substr(2, 9),
        question,
        rubricId: selectedRubricId,
        className,
        subject,
        term,
        year,
        markingMode,
        createdAt: new Date().toISOString()
      },
      students: students.map(s => ({
        ...s,
        result: s.result ? s.result : null
      }))
    };

    try {
      if (!navigator.onLine) {
        // Save to pending sync
        const pending = JSON.parse(localStorage.getItem('pending_sync_sessions') || '[]');
        pending.push(sessionData);
        localStorage.setItem('pending_sync_sessions', JSON.stringify(pending));
        
        // Clear active session cache
        localStorage.removeItem('active_marking_session');
        setCurrentStep(3);
        return;
      }

      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sessionData)
      });
      
      if (response.ok) {
        localStorage.removeItem('active_marking_session');
        setCurrentStep(3);
      } else {
        throw new Error('Failed to save');
      }
    } catch (err) {
      console.error('Failed to save session:', err);
      // Save to pending sync as fallback
      const pending = JSON.parse(localStorage.getItem('pending_sync_sessions') || '[]');
      pending.push(sessionData);
      localStorage.setItem('pending_sync_sessions', JSON.stringify(pending));
      localStorage.removeItem('active_marking_session');
      setCurrentStep(3);
    }
  };

  const handleExportCSV = () => {
    const markedStudents = students.filter(s => s.status === 'marked' || s.status === 'flagged');
    const headers = ['Student Number', 'Score', 'Total Marks', 'Percentage', 'WAEC Grade', 'AI Feedback', 'Flagged for Review'];
    const rows = markedStudents.map(s => {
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
    link.setAttribute("download", `MarkMate_Results_${subject}_${className}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const markedStudents = students.filter(s => s.status === 'marked' || s.status === 'flagged');
    const rubric = savedRubrics.find(r => r.id === selectedRubricId);
    
    // Header
    doc.setFontSize(20);
    doc.setTextColor(20, 60, 60); // Forest color
    doc.text('MarkMate: Class Performance Report', 14, 22);
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Subject: ${subject} | Class: ${className}`, 14, 30);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 35);

    // Summary Stats
    const totalScripts = markedStudents.length;
    const scores = markedStudents.map(s => (s.result?.total_awarded || 0));
    const avgScore = scores.reduce((a, b) => a + b, 0) / totalScripts;
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);

    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`Total Scripts: ${totalScripts}`, 14, 45);
    doc.text(`Average Score: ${avgScore.toFixed(1)} / ${rubric?.totalMarks}`, 14, 52);
    doc.text(`Highest Score: ${maxScore}`, 80, 45);
    doc.text(`Lowest Score: ${minScore}`, 80, 52);

    // Table
    const tableData = markedStudents.map(s => {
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

    doc.save(`MarkMate_Report_${subject}.pdf`);
  };

  const handleCopyModelAnswer = () => {
    const modelAnswer = students.find(s => s.result?.model_answer)?.result?.model_answer;
    if (modelAnswer) {
      navigator.clipboard.writeText(modelAnswer);
      alert('Model answer copied to clipboard!');
    }
  };

  const filteredStudents = useMemo(() => {
    let result = students.filter(s => s.status === 'marked' || s.status === 'flagged');
    
    if (searchTerm) {
      result = result.filter(s => s.studentNumber.toString().includes(searchTerm));
    }

    if (sortConfig) {
      result.sort((a, b) => {
        let aVal: any = 0;
        let bVal: any = 0;

        if (sortConfig.key === 'studentNumber') {
          aVal = a.studentNumber;
          bVal = b.studentNumber;
        } else if (sortConfig.key === 'score') {
          aVal = a.result?.total_awarded || 0;
          bVal = b.result?.total_awarded || 0;
        } else if (sortConfig.key === 'percentage') {
          aVal = (a.result?.total_awarded || 0) / (a.result?.total_max || 1);
          bVal = (b.result?.total_awarded || 0) / (b.result?.total_max || 1);
        }

        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [students, searchTerm, sortConfig]);

  const requestSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const selectedStudent = students.find(s => s.id === selectedStudentId);
  const selectedRubric = savedRubrics.find(r => r.id === selectedRubricId);

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-700">
      {/* Step Indicator */}
      <nav aria-label="Progress" className="mb-8">
        <ol className="flex items-center justify-between w-full max-w-4xl mx-auto">
          {STEPS.map((step, idx) => (
            <React.Fragment key={step.id}>
              <li className="relative flex flex-col items-center group">
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 font-sans font-bold",
                  currentStep === step.id 
                    ? "bg-forest border-forest text-white shadow-lg shadow-forest/20" 
                    : currentStep > step.id 
                      ? "bg-forest border-forest text-white" 
                      : "bg-white border-forest/20 text-forest/30"
                )}>
                  {currentStep > step.id ? <CheckCircle2 className="w-6 h-6" /> : step.id}
                </div>
                <span className={cn(
                  "absolute -bottom-7 whitespace-nowrap text-[10px] font-sans font-bold uppercase tracking-wider transition-colors duration-300",
                  currentStep >= step.id ? "text-forest" : "text-forest/30"
                )}>
                  {step.name}
                </span>
              </li>
              {idx < STEPS.length - 1 && (
                <div className={cn(
                  "flex-1 h-0.5 mx-4 transition-colors duration-500",
                  currentStep > step.id ? "bg-forest" : "bg-forest/10"
                )} />
              )}
            </React.Fragment>
          ))}
        </ol>
      </nav>

      {currentStep === 1 && (
        <div className="space-y-10 pt-4 max-w-4xl mx-auto">
          <header className="text-center space-y-2">
            <h1 className="text-3xl font-sans font-extrabold text-forest">Marking Session Setup</h1>
            <p className="text-forest/60 font-sans font-medium">Configure your session details to begin AI-assisted marking.</p>
          </header>

          <div className="space-y-8 bg-white p-8 md:p-10 rounded-[2.5rem] border border-forest/10 shadow-sm">
            {/* 1. Question Input */}
            <div className="space-y-3">
              <label className="text-sm font-sans font-bold text-forest uppercase tracking-widest flex items-center gap-2">
                1. Exam Question(s)
              </label>
              <div className="relative">
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="e.g. Question 3: Describe the process of photosynthesis and explain why it is important to living organisms. (10 marks)"
                  rows={4}
                  className="w-full bg-cream/30 border border-forest/10 rounded-2xl p-5 font-serif text-lg focus:outline-none focus:ring-2 focus:ring-forest/20 transition-all resize-none"
                />
                <div className="absolute bottom-4 right-4 text-[10px] font-sans font-bold text-forest/30 uppercase tracking-widest">
                  {question.length} characters
                </div>
              </div>
            </div>

            {/* 2. Rubric Selection */}
            <div className="space-y-4">
              <div className="flex items-end justify-between">
                <label className="text-sm font-sans font-bold text-forest uppercase tracking-widest">
                  2. Select Rubric
                </label>
                <Link to="/rubrics" className="text-xs font-sans font-bold text-forest hover:underline flex items-center gap-1">
                  Or create a new rubric <Plus className="w-3 h-3" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {isFetchingRubrics ? (
                  <div className="col-span-3 py-10 flex flex-col items-center justify-center text-forest/30">
                    <Loader2 className="w-8 h-8 animate-spin mb-2" />
                    <p className="text-xs font-sans font-bold uppercase tracking-widest">Loading Rubrics...</p>
                  </div>
                ) : savedRubrics.length === 0 ? (
                  <div className="col-span-3 py-10 px-6 rounded-2xl border-2 border-dashed border-forest/10 flex flex-col items-center justify-center text-center">
                    <p className="text-sm font-sans font-medium text-forest/40 mb-4">No rubrics found. Create one to start marking.</p>
                    <Link to="/rubrics" className="bg-forest text-white px-4 py-2 rounded-xl text-xs font-sans font-bold">Create Rubric</Link>
                  </div>
                ) : (
                  savedRubrics.map((rubric) => (
                    <button
                      key={rubric.id}
                      onClick={() => setSelectedRubricId(rubric.id)}
                      className={cn(
                        "relative p-5 rounded-2xl border-2 text-left transition-all duration-200 group",
                        selectedRubricId === rubric.id 
                          ? "border-forest bg-forest/5 shadow-md" 
                          : "border-forest/10 bg-white hover:border-forest/30"
                      )}
                    >
                      {selectedRubricId === rubric.id && (
                        <div className="absolute top-3 right-3 w-5 h-5 bg-forest rounded-full flex items-center justify-center">
                          <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                        </div>
                      )}
                      <BookOpen className={cn("w-5 h-5 mb-3", selectedRubricId === rubric.id ? "text-forest" : "text-forest/30")} />
                      <h3 className="font-sans font-bold text-forest text-sm leading-tight mb-2 line-clamp-2">
                        {rubric.name}
                      </h3>
                      <div className="flex items-center justify-between mt-auto">
                        <span className="text-[10px] font-sans font-bold text-forest/40 uppercase tracking-tighter">{rubric.subject}</span>
                        <span className="text-[10px] font-sans font-bold text-forest/60 bg-forest/10 px-2 py-0.5 rounded-full">{rubric.totalMarks} Marks</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* 3. Session Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Class Name</label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g. SS3A"
                  className="w-full bg-cream/30 border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Subject</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full bg-cream/30 border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Academic Term</label>
                <select
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className="w-full bg-cream/30 border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                >
                  <option>First Term</option>
                  <option>Second Term</option>
                  <option>Third Term</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Session Year</label>
                <select
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full bg-cream/30 border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                >
                  <option>2024/2025</option>
                  <option>2025/2026</option>
                </select>
              </div>
            </div>

            {/* 4. Marking Mode */}
            <div className="space-y-4">
              <label className="text-sm font-sans font-bold text-forest uppercase tracking-widest">
                4. Marking Mode
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  onClick={() => setMarkingMode('text')}
                  className={cn(
                    "flex items-center gap-4 p-6 rounded-2xl border-2 transition-all duration-200",
                    markingMode === 'text' 
                      ? "border-forest bg-forest/5 shadow-md" 
                      : "border-forest/10 bg-white hover:border-forest/30"
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    markingMode === 'text' ? "bg-forest text-white" : "bg-forest/5 text-forest/40"
                  )}>
                    <Keyboard className="w-6 h-6" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-sans font-bold text-forest">Type or Paste Answers</h4>
                    <p className="text-xs text-forest/50 font-sans">Students' answers typed in</p>
                  </div>
                </button>

                <button
                  onClick={() => setMarkingMode('photo')}
                  className={cn(
                    "flex items-center gap-4 p-6 rounded-2xl border-2 transition-all duration-200",
                    markingMode === 'photo' 
                      ? "border-forest bg-forest/5 shadow-md" 
                      : "border-forest/10 bg-white hover:border-forest/30"
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    markingMode === 'photo' ? "bg-forest text-white" : "bg-forest/5 text-forest/40"
                  )}>
                    <Camera className="w-6 h-6" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-sans font-bold text-forest">Upload Answer Photos</h4>
                    <p className="text-xs text-forest/50 font-sans">Photos of handwritten scripts</p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-center pb-10">
            <button
              disabled={!isStep1Valid}
              onClick={() => setCurrentStep(2)}
              className="group bg-forest text-white px-12 py-5 rounded-2xl font-sans font-extrabold text-xl shadow-xl shadow-forest/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100 flex items-center gap-3"
            >
              Start Marking
              <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      )}

      {currentStep === 2 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column - Student Scripts */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-[2.5rem] border border-forest/10 shadow-sm overflow-hidden flex flex-col h-[calc(100vh-200px)] min-h-[600px]">
              <div className="p-6 border-b border-forest/10 flex items-center justify-between bg-forest/5">
                <h2 className="text-xl font-sans font-extrabold text-forest">Student Scripts</h2>
                <button 
                  onClick={markAll}
                  disabled={students.filter(s => s.status === 'pending' && s.answer.trim().length > 0).length === 0}
                  className="bg-forest text-white px-4 py-2 rounded-xl font-sans font-bold text-sm shadow-md shadow-forest/10 hover:bg-forest/90 transition-all disabled:opacity-50"
                >
                  Mark All
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {markingMode === 'photo' && (
                  <div className="bg-amber/5 border border-amber/20 rounded-2xl p-4 flex items-start gap-3 mb-4">
                    <AlertCircle className="w-5 h-5 text-amber shrink-0 mt-0.5" />
                    <p className="text-xs font-sans text-amber/80 font-medium">
                      <span className="font-bold">Photo Mode:</span> AI will read the handwriting from the photos. Upload clear images for best results.
                    </p>
                  </div>
                )}

                {students.map((student) => (
                  <div 
                    key={student.id} 
                    onClick={() => setSelectedStudentId(student.id)}
                    className={cn(
                      "p-5 rounded-3xl border-2 transition-all cursor-pointer relative",
                      selectedStudentId === student.id 
                        ? "border-forest bg-forest/[0.02] shadow-sm" 
                        : "border-forest/5 bg-white hover:border-forest/20"
                    )}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-forest/10 rounded-full flex items-center justify-center text-xs font-sans font-bold text-forest">
                          {student.studentNumber}
                        </div>
                        <span className="font-sans font-bold text-forest">Student {student.studentNumber}</span>
                      </div>
                      <div className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-sans font-bold uppercase tracking-widest",
                        student.status === 'pending' ? "bg-forest/5 text-forest/40" :
                        student.status === 'marking' ? "bg-amber/10 text-amber animate-pulse" :
                        student.status === 'marked' ? "bg-forest/10 text-forest" :
                        "bg-red-50 text-red-500"
                      )}>
                        {student.status}
                      </div>
                    </div>

                    {markingMode === 'text' ? (
                      <textarea
                        value={student.answer}
                        onChange={(e) => handleUpdateAnswer(student.id, e.target.value)}
                        placeholder="Type or paste student's answer here..."
                        rows={3}
                        className={cn(
                          "w-full bg-white border border-forest/10 rounded-xl p-3 text-sm font-serif focus:outline-none focus:ring-1 focus:ring-forest/20 resize-none transition-all",
                          student.answer.trim() === '' && "border-amber/30 bg-amber/[0.01]"
                        )}
                      />
                    ) : (
                      <div className="space-y-3">
                        <div className="bg-forest/5 border-2 border-dashed border-forest/10 rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-2 group hover:border-forest/30 transition-colors relative overflow-hidden">
                          <Upload className="w-6 h-6 text-forest/30 group-hover:text-forest transition-colors" />
                          <p className="text-xs font-sans font-bold text-forest/40">Drop photo or click to upload</p>
                          <input 
                            type="file" 
                            className="absolute inset-0 opacity-0 cursor-pointer" 
                            onChange={() => {
                              setUploadError("Photo couldn't be uploaded — you can type the answer instead");
                            }}
                          />
                        </div>
                        {uploadError && selectedStudentId === student.id && (
                          <div className="flex flex-col gap-2">
                            <p className="text-[10px] font-sans font-bold text-red-500 flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" /> {uploadError}
                            </p>
                            <button 
                              onClick={() => {
                                setMarkingMode('text');
                                setUploadError(null);
                              }}
                              className="text-[10px] font-sans font-extrabold text-forest uppercase tracking-widest hover:underline text-left"
                            >
                              Switch to text entry
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <AnimatePresence>
                      {showSuccessAnim === student.id && (
                        <motion.div 
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0, opacity: 0 }}
                          className="absolute inset-0 bg-forest/10 rounded-3xl flex items-center justify-center z-10 pointer-events-none"
                        >
                          <div className="bg-white rounded-full p-3 shadow-xl">
                            <CheckCircle2 className="w-10 h-10 text-forest" />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {student.status === 'pending' && student.answer.trim().length > 0 && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); markScript(student.id); }}
                        className="mt-4 w-full py-2 bg-forest/5 text-forest font-sans font-bold text-xs rounded-xl hover:bg-forest/10 transition-colors"
                      >
                        Mark This Script
                      </button>
                    )}
                  </div>
                ))}

                <button 
                  onClick={handleAddStudent}
                  className="w-full py-4 border-2 border-dashed border-forest/10 rounded-3xl text-forest/40 font-sans font-bold hover:border-forest/30 hover:text-forest/60 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="w-5 h-5" /> Add Student
                </button>
              </div>
            </div>
          </div>

          {/* Right Column - AI Results */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-[2.5rem] border border-forest/10 shadow-sm overflow-hidden flex flex-col h-[calc(100vh-200px)] min-h-[600px]">
              <div className="p-6 border-b border-forest/10 bg-white flex items-center justify-between">
                <h2 className="text-xl font-sans font-extrabold text-forest">AI Marking Results</h2>
                {selectedStudent?.status === 'marked' && (
                  <button 
                    onClick={() => handleFlag(selectedStudent.id)}
                    className={cn(
                      "p-2 rounded-xl transition-colors",
                      selectedStudent.status === 'flagged' ? "bg-red-50 text-red-500" : "hover:bg-forest/5 text-forest/30"
                    )}
                  >
                    <Flag className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-8">
                {markingError && (
                  <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center justify-between gap-4 animate-in slide-in-from-top-2">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="w-5 h-5 text-red-500" />
                      <p className="text-sm font-sans font-medium text-red-700">{markingError}</p>
                    </div>
                    <button 
                      onClick={() => selectedStudentId && markScript(selectedStudentId)}
                      className="flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-xl text-xs font-sans font-bold hover:bg-red-600 transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry
                    </button>
                  </div>
                )}

                {!selectedStudent || selectedStudent.status === 'pending' ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-40">
                    <div className="w-20 h-20 bg-forest/5 rounded-full flex items-center justify-center">
                      <CheckCircle2 className="w-10 h-10 text-forest" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-sans font-extrabold text-forest">Ready to Mark</h3>
                      <p className="text-forest/60 font-sans max-w-xs mx-auto">
                        Results will appear here once you mark scripts. Select a student to see their breakdown.
                      </p>
                    </div>
                  </div>
                ) : selectedStudent.status === 'marking' ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
                    <div className="relative">
                      <div className="w-24 h-24 bg-forest/5 rounded-full animate-ping absolute inset-0" />
                      <div className="w-24 h-24 bg-forest/10 rounded-full flex items-center justify-center relative">
                        <Loader2 className="w-10 h-10 text-forest animate-spin" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-sans font-extrabold text-forest">Marking in progress...</h3>
                      <p className="text-forest/60 font-sans">AI is analyzing the script against your WAEC-standard rubric.</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                    {/* Score Header */}
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest">Student {selectedStudent.studentNumber} Score</p>
                        <h3 className="text-5xl font-sans font-extrabold text-forest tracking-tighter">
                          {selectedStudent.result?.total_awarded} <span className="text-forest/20">/ {selectedStudent.result?.total_max}</span>
                        </h3>
                      </div>
                      <div className={cn(
                        "px-6 py-3 rounded-2xl text-lg font-sans font-extrabold shadow-lg",
                        (selectedStudent.result?.total_awarded || 0) / (selectedStudent.result?.total_max || 1) >= 0.6 
                          ? "bg-forest text-white shadow-forest/20" 
                          : (selectedStudent.result?.total_awarded || 0) / (selectedStudent.result?.total_max || 1) >= 0.4
                            ? "bg-amber text-white shadow-amber/20"
                            : "bg-red-500 text-white shadow-red-500/20"
                      )}>
                        {Math.round(((selectedStudent.result?.total_awarded || 0) / (selectedStudent.result?.total_max || 1)) * 100)}%
                      </div>
                    </div>

                    {/* Breakdown Table */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-sans font-bold text-forest uppercase tracking-widest">Score Breakdown</h4>
                      <div className="bg-forest/[0.02] rounded-3xl border border-forest/10 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-forest/5 border-b border-forest/10">
                              <th className="px-6 py-3 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest">Criterion</th>
                              <th className="px-6 py-3 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest text-right">Marks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-forest/5">
                            {selectedStudent.result?.criteria_scores.map((score, idx) => (
                              <tr key={idx}>
                                <td className="px-6 py-4">
                                  <p className="font-sans font-bold text-forest text-sm">{score.criterion}</p>
                                  <p className="text-xs text-forest/50 font-sans italic">{score.comment}</p>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <span className="font-sans font-bold text-forest">{score.awarded}</span>
                                  <span className="text-forest/30 text-xs"> / {score.max}</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Feedback */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-sans font-bold text-forest uppercase tracking-widest">AI Feedback</h4>
                      <div className="bg-amber/5 border border-amber/10 p-6 rounded-3xl">
                        <p className="font-serif text-lg text-forest leading-relaxed italic">
                          "{selectedStudent.result?.feedback}"
                        </p>
                      </div>
                    </div>

                    {/* Model Answer */}
                    <div className="space-y-4">
                      <button 
                        onClick={() => setShowModelAnswer(!showModelAnswer)}
                        className="flex items-center justify-between w-full text-sm font-sans font-bold text-forest uppercase tracking-widest group"
                      >
                        <span>Model Answer</span>
                        {showModelAnswer ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      {showModelAnswer && (
                        <div className="bg-forest/5 p-6 rounded-3xl border border-forest/10 animate-in slide-in-from-top-2 duration-300">
                          <p className="font-serif text-forest leading-relaxed whitespace-pre-wrap">
                            {selectedStudent.result?.model_answer}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2 Footer */}
              {students.some(s => s.status === 'marked' || s.status === 'flagged') && (
                <div className="p-6 border-t border-forest/10 bg-white">
                  <button 
                    onClick={handleSaveSession}
                    className="w-full bg-forest text-white py-4 rounded-2xl font-sans font-extrabold text-lg shadow-xl shadow-forest/20 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    Finish & Save Session <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {currentStep === 3 && (
        <div className="space-y-8 animate-in fade-in zoom-in-95 duration-700">
          {/* Summary Header */}
          <div className="bg-white rounded-[2.5rem] border border-forest/10 p-8 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-emerald-600 font-sans font-extrabold">
                  <CheckCircle2 className="w-6 h-6" />
                  <span className="text-2xl">Session Complete ✓</span>
                </div>
                <p className="text-forest/60 font-sans">
                  {selectedRubric?.subject} | {selectedRubric?.classLevel} | {new Date().toLocaleDateString()}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Scripts', value: filteredStudents.length },
                  { label: 'Avg Score', value: `${(filteredStudents.reduce((acc, s) => acc + (s.result?.total_awarded || 0), 0) / (filteredStudents.length || 1)).toFixed(1)}` },
                  { label: 'Highest', value: Math.max(...filteredStudents.map(s => s.result?.total_awarded || 0)) },
                  { label: 'Lowest', value: Math.min(...filteredStudents.map(s => s.result?.total_awarded || 0)) },
                ].map((stat, i) => (
                  <div key={i} className="bg-forest/5 rounded-2xl p-4 text-center">
                    <p className="text-[10px] font-sans font-bold text-forest/40 uppercase tracking-widest mb-1">{stat.label}</p>
                    <p className="text-xl font-sans font-extrabold text-forest">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Export Options */}
            <div className="mt-8 flex flex-wrap gap-3">
              <button 
                onClick={handleExportCSV}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-2 bg-white border border-forest/20 text-forest py-3 rounded-xl font-sans font-bold text-sm hover:bg-forest/5 transition-colors"
              >
                <Download className="w-4 h-4" /> Download CSV
              </button>
              <button 
                onClick={handleExportPDF}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-2 bg-white border border-forest/20 text-forest py-3 rounded-xl font-sans font-bold text-sm hover:bg-forest/5 transition-colors"
              >
                <FileText className="w-4 h-4" /> Download PDF Report
              </button>
              <button 
                onClick={handleCopyModelAnswer}
                className="flex-1 min-w-[160px] flex items-center justify-center gap-2 bg-white border border-forest/20 text-forest py-3 rounded-xl font-sans font-bold text-sm hover:bg-forest/5 transition-colors"
              >
                <Copy className="w-4 h-4" /> Copy Model Answer
              </button>
            </div>
          </div>

          {/* Results Table */}
          <div className="bg-white rounded-[2.5rem] border border-forest/10 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-forest/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h3 className="text-xl font-sans font-extrabold text-forest">Full Results</h3>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-forest/40" />
                <input 
                  type="text"
                  placeholder="Search student number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 bg-forest/5 border border-forest/10 rounded-xl text-sm font-sans focus:outline-none focus:ring-1 focus:ring-forest/20 w-full sm:w-64"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-forest/5 border-b border-forest/10">
                    {[
                      { label: 'Student No.', key: 'studentNumber' },
                      { label: 'Score', key: 'score' },
                      { label: 'Percentage', key: 'percentage' },
                      { label: 'WAEC Grade', key: null },
                      { label: 'Feedback Summary', key: null },
                      { label: 'Flagged?', key: null },
                    ].map((col, i) => (
                      <th 
                        key={i} 
                        className={cn(
                          "px-6 py-4 text-[10px] font-sans font-bold text-forest/60 uppercase tracking-widest",
                          col.key && "cursor-pointer hover:text-forest transition-colors"
                        )}
                        onClick={() => col.key && requestSort(col.key)}
                      >
                        <div className="flex items-center gap-2">
                          {col.label}
                          {col.key && <ArrowUpDown className="w-3 h-3" />}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest/5">
                  {filteredStudents.map((student) => {
                    const percentage = Math.round(((student.result?.total_awarded || 0) / (student.result?.total_max || 1)) * 100);
                    const grade = getWAECGrade(percentage);
                    
                    return (
                      <tr 
                        key={student.id} 
                        className={cn(
                          "hover:bg-forest/[0.02] transition-colors",
                          student.status === 'flagged' && "bg-amber/5"
                        )}
                      >
                        <td className="px-6 py-4 font-sans font-bold text-forest">#{student.studentNumber}</td>
                        <td className="px-6 py-4">
                          <span className="font-sans font-bold text-forest">{student.result?.total_awarded}</span>
                          <span className="text-forest/30 text-xs"> / {student.result?.total_max}</span>
                        </td>
                        <td className="px-6 py-4 font-sans text-forest/70">{percentage}%</td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-sans font-extrabold border",
                            getGradeColor(grade)
                          )}>
                            {grade}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs text-forest/60 font-sans italic line-clamp-1 max-w-xs">
                            {student.result?.feedback}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          {student.status === 'flagged' ? (
                            <span className="flex items-center gap-1 text-amber-600 font-sans font-bold text-[10px] uppercase">
                              <Flag className="w-3 h-3 fill-current" /> Flagged
                            </span>
                          ) : (
                            <span className="text-forest/20 text-[10px] font-sans font-bold uppercase">No</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredStudents.length === 0 && (
              <div className="py-20 text-center opacity-40">
                <p className="font-sans font-bold text-forest">No results found matching your search.</p>
              </div>
            )}
          </div>

          <div className="flex justify-center">
            <button 
              onClick={() => window.location.href = '/'}
              className="text-forest font-sans font-bold hover:underline flex items-center gap-2"
            >
              ← Return to Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
