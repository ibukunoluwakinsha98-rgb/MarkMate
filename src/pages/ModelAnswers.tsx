import React, { useState } from 'react';
import { 
  Lightbulb, 
  Search, 
  Copy, 
  Save, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ArrowRight,
  Sparkles,
  BookOpen,
  Target,
  FileText,
  HelpCircle,
  X,
  History,
  Trash2
} from 'lucide-react';
import { SUBJECTS, CLASS_LEVELS, EXAM_TYPES } from '../types';
import { GoogleGenAI, Type } from "@google/genai";
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function ModelAnswers() {
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [classLevel, setClassLevel] = useState(CLASS_LEVELS[0]);
  const [examType, setExamType] = useState(EXAM_TYPES[0]);
  const [question, setQuestion] = useState('');
  const [marks, setMarks] = useState(10);
  const [includeMarkingGuide, setIncludeMarkingGuide] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [savedAnswers, setSavedAnswers] = useState<any[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(true);

  React.useEffect(() => {
    fetch('/api/model-answers')
      .then(res => res.json())
      .then(data => {
        setSavedAnswers(data);
        setIsLoadingSaved(false);
      })
      .catch(err => {
        console.error('Failed to fetch saved answers:', err);
        setIsLoadingSaved(false);
      });
  }, []);

  const handleGenerate = async () => {
    if (!question.trim()) return;

    setIsGenerating(true);
    setResult(null);
    setSaveStatus('idle');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const prompt = `You are a senior WAEC examiner in Nigeria with 20 years experience. Generate a model answer for the following exam question.

Subject: ${subject}
Class: ${classLevel}
Exam type: ${examType}  
Question: ${question}
Total marks: ${marks}

Provide:
1. A complete model answer that would earn full marks from a WAEC examiner
2. A bullet list of the key marking points (what earns marks)
3. Three common mistakes students make on this question
4. A simplified version of the answer in plain English for weaker students

Format your response as JSON:
{
  "model_answer": "...",
  "marking_points": ["...", "..."],
  "common_mistakes": ["...", "..."],
  "simplified_version": "..."
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              model_answer: { type: Type.STRING },
              marking_points: { type: Type.ARRAY, items: { type: Type.STRING } },
              common_mistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
              simplified_version: { type: Type.STRING }
            },
            required: ["model_answer", "marking_points", "common_mistakes", "simplified_version"]
          }
        }
      });

      const data = JSON.parse(response.text || '{}');
      setResult(data);
    } catch (err) {
      console.error('Generation failed:', err);
      alert('Failed to generate model answer. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    // Could add a toast here
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/model-answers/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setSavedAnswers(savedAnswers.filter(a => a.id !== id));
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const handleSave = async () => {
    if (!result) return;
    setIsSaving(true);
    try {
      const response = await fetch('/api/model-answers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          subject,
          classLevel,
          examType,
          question,
          marks,
          modelAnswer: result.model_answer,
          markingPoints: result.marking_points,
          commonMistakes: result.common_mistakes,
          simplifiedVersion: result.simplified_version,
          createdAt: new Date().toISOString()
        })
      });

      if (response.ok) {
        setSaveStatus('success');
        const saved = await response.json();
        setSavedAnswers([saved, ...savedAnswers]);
      } else {
        setSaveStatus('error');
      }
    } catch (err) {
      console.error('Save failed:', err);
      setSaveStatus('error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-10 animate-in fade-in duration-700">
      {/* Header */}
      <header>
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-amber/10 rounded-xl flex items-center justify-center">
            <Lightbulb className="text-amber w-6 h-6" />
          </div>
          <h1 className="text-3xl font-sans font-extrabold text-forest">Generate Model Answers</h1>
        </div>
        <p className="text-forest/60 font-sans font-medium">
          Paste any exam question and get a WAEC-standard model answer instantly.
        </p>
      </header>

      {/* Input Section */}
      <section className="bg-white rounded-3xl border border-forest/10 p-8 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="space-y-2">
            <label className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest">Subject</label>
            <select 
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full bg-forest/5 border-none rounded-xl px-4 py-3 text-forest font-sans font-bold focus:ring-2 focus:ring-forest/20 outline-none"
            >
              {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest">Class Level</label>
            <select 
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              className="w-full bg-forest/5 border-none rounded-xl px-4 py-3 text-forest font-sans font-bold focus:ring-2 focus:ring-forest/20 outline-none"
            >
              {CLASS_LEVELS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest">Exam Type</label>
            <select 
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
              className="w-full bg-forest/5 border-none rounded-xl px-4 py-3 text-forest font-sans font-bold focus:ring-2 focus:ring-forest/20 outline-none"
            >
              {EXAM_TYPES.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-2 mb-6">
          <label className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest">Paste your question here</label>
          <textarea 
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Explain the process of photosynthesis in green plants."
            className="w-full bg-forest/5 border-none rounded-2xl px-6 py-4 text-forest font-sans font-medium focus:ring-2 focus:ring-forest/20 outline-none min-h-[150px] resize-none"
          />
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-8">
            <div className="space-y-2">
              <label className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest block">Marks Available</label>
              <input 
                type="number"
                value={marks}
                onChange={(e) => setMarks(parseInt(e.target.value))}
                className="w-24 bg-forest/5 border-none rounded-xl px-4 py-2 text-forest font-sans font-bold focus:ring-2 focus:ring-forest/20 outline-none"
              />
            </div>
            <label className="flex items-center gap-3 cursor-pointer group">
              <div className={cn(
                "w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all duration-200",
                includeMarkingGuide ? "bg-forest border-forest" : "border-forest/20 group-hover:border-forest/40"
              )} onClick={() => setIncludeMarkingGuide(!includeMarkingGuide)}>
                {includeMarkingGuide && <CheckCircle2 className="w-4 h-4 text-white" />}
              </div>
              <span className="text-sm font-sans font-bold text-forest/70">Include marking guide</span>
            </label>
          </div>

          <button
            onClick={handleGenerate}
            disabled={isGenerating || !question.trim()}
            className="bg-forest text-white px-8 py-4 rounded-2xl font-sans font-bold shadow-xl shadow-forest/20 hover:scale-105 active:scale-95 disabled:opacity-50 disabled:scale-100 transition-all duration-200 flex items-center gap-3"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Generate Model Answer
              </>
            )}
          </button>
        </div>
      </section>

      {/* Output Section */}
      {result && (
        <div className="space-y-8 animate-in slide-in-from-bottom-10 duration-700">
          {/* Model Answer Card */}
          <div className="bg-white rounded-3xl border border-forest/10 overflow-hidden shadow-sm">
            <div className="bg-forest px-8 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-white">
                <FileText className="w-5 h-5" />
                <h3 className="font-sans font-bold uppercase tracking-wider text-sm">Model Answer</h3>
              </div>
              <button 
                onClick={() => handleCopy(result.model_answer)}
                className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-colors"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <div className="p-8">
              <div className="prose prose-forest max-w-none">
                <p className="text-forest font-sans leading-relaxed whitespace-pre-wrap">
                  {result.model_answer}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Marking Points Card */}
            {includeMarkingGuide && (
              <div className="bg-white rounded-3xl border border-forest/10 overflow-hidden shadow-sm">
                <div className="bg-amber px-6 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white">
                    <Target className="w-4 h-4" />
                    <h3 className="font-sans font-bold uppercase tracking-wider text-xs">Marking Points</h3>
                  </div>
                  <button 
                    onClick={() => handleCopy(result.marking_points.join('\n'))}
                    className="p-1.5 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-6">
                  <ul className="space-y-3">
                    {result.marking_points.map((point: string, idx: number) => (
                      <li key={idx} className="flex gap-3 text-sm font-sans text-forest/80">
                        <div className="w-5 h-5 bg-amber/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-[10px] font-bold text-amber">{idx + 1}</span>
                        </div>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Common Mistakes Card */}
            <div className="bg-white rounded-3xl border border-forest/10 overflow-hidden shadow-sm">
              <div className="bg-rose-500 px-6 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-white">
                  <AlertCircle className="w-4 h-4" />
                  <h3 className="font-sans font-bold uppercase tracking-wider text-xs">Common Mistakes to Avoid</h3>
                </div>
                <button 
                  onClick={() => handleCopy(result.common_mistakes.join('\n'))}
                  className="p-1.5 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-6">
                <ul className="space-y-3">
                  {result.common_mistakes.map((mistake: string, idx: number) => (
                    <li key={idx} className="flex gap-3 text-sm font-sans text-forest/80">
                      <div className="w-5 h-5 bg-rose-50 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                        <X className="w-3 h-3 text-rose-500" />
                      </div>
                      {mistake}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Simplified Version Card */}
          <div className="bg-white rounded-3xl border border-forest/10 overflow-hidden shadow-sm">
            <div className="bg-emerald-600 px-8 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-white">
                <HelpCircle className="w-5 h-5" />
                <h3 className="font-sans font-bold uppercase tracking-wider text-sm">Simplified Version (for weaker students)</h3>
              </div>
              <button 
                onClick={() => handleCopy(result.simplified_version)}
                className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-colors"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <div className="p-8">
              <p className="text-forest/80 font-sans leading-relaxed italic">
                {result.simplified_version}
              </p>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-center pt-4">
            <button
              onClick={handleSave}
              disabled={isSaving || saveStatus === 'success'}
              className={cn(
                "px-10 py-4 rounded-2xl font-sans font-bold transition-all duration-300 flex items-center gap-3 shadow-xl",
                saveStatus === 'success' 
                  ? "bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-emerald-100" 
                  : "bg-white text-forest border border-forest/10 hover:bg-forest/5 shadow-forest/5"
              )}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Saving to Library...
                </>
              ) : saveStatus === 'success' ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  Saved to Library
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Save to My Library
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Saved Library Section */}
      <section className="space-y-6 pt-10 border-t border-forest/10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-forest/5 rounded-lg flex items-center justify-center">
            <History className="text-forest w-4 h-4" />
          </div>
          <h2 className="text-xl font-sans font-extrabold text-forest">Saved Model Answers</h2>
        </div>

        {isLoadingSaved ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Array(2).fill(0).map((_, i) => (
              <div key={i} className="bg-white rounded-3xl border border-forest/10 p-6 h-40 animate-pulse" />
            ))}
          </div>
        ) : savedAnswers.length === 0 ? (
          <div className="py-20 bg-white rounded-[2.5rem] border border-forest/10 flex flex-col items-center justify-center text-center space-y-4 shadow-sm">
            <div className="w-20 h-20 bg-amber/5 rounded-full flex items-center justify-center">
              <Lightbulb className="w-10 h-10 text-amber/20" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-sans font-extrabold text-forest">Your library is empty</h3>
              <p className="text-forest/60 font-sans max-w-xs mx-auto">
                Save model answers here for quick access later.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {savedAnswers.map((answer) => (
              <div key={answer.id} className="bg-white rounded-3xl border border-forest/10 p-6 shadow-sm hover:shadow-md transition-all group relative">
                <div className="flex items-start justify-between mb-4">
                  <div className="space-y-1">
                    <h4 className="font-sans font-bold text-forest line-clamp-1">{answer.question}</h4>
                    <p className="text-[10px] font-sans font-bold text-forest/40 uppercase tracking-widest">
                      {answer.subject} • {answer.classLevel}
                    </p>
                  </div>
                  <button 
                    onClick={() => handleDelete(answer.id)}
                    className="p-2 text-forest/20 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm font-sans text-forest/60 line-clamp-3 mb-6 italic">
                  "{answer.modelAnswer}"
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-sans font-bold text-forest/30 uppercase tracking-widest">
                    Saved {new Date(answer.createdAt).toLocaleDateString()}
                  </span>
                  <button 
                    onClick={() => handleCopy(answer.modelAnswer)}
                    className="flex items-center gap-2 text-xs font-sans font-bold text-forest hover:underline"
                  >
                    <Copy className="w-3 h-3" /> Copy Answer
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
