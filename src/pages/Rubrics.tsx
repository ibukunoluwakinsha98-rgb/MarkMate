import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  X, 
  Edit3, 
  Play, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2,
  ChevronRight,
  BookOpen,
  Users,
  Target
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Rubric, Criterion, SUBJECTS, CLASS_LEVELS, EXAM_TYPES } from '../types';

export default function Rubrics() {
  const navigate = useNavigate();
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [editingRubricId, setEditingRubricId] = useState<string | null>(null);
  
  // Fetch rubrics on mount
  useEffect(() => {
    fetch('/api/rubrics')
      .then(res => res.json())
      .then(data => {
        setRubrics(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch rubrics:', err);
        setIsLoading(false);
      });
  }, []);

  // Form State
  const [name, setName] = useState('');
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [classLevel, setClassLevel] = useState(CLASS_LEVELS[0]);
  const [examType, setExamType] = useState(EXAM_TYPES[0]);
  const [totalMarks, setTotalMarks] = useState(50);
  const [criteria, setCriteria] = useState<Criterion[]>([
    { id: Math.random().toString(36).substr(2, 9), name: '', marks: 0, description: '' }
  ]);

  // Fetch teacher profile for defaults
  useEffect(() => {
    fetch('/api/profile')
      .then(res => res.json())
      .then(profile => {
        if (profile) {
          if (profile.subjects?.length > 0) setSubject(profile.subjects[0]);
          if (profile.classLevels?.length > 0) setClassLevel(profile.classLevels[0]);
          if (profile.examTypePreference) setExamType(profile.examTypePreference);
        }
      });
  }, []);

  const criteriaTotal = useMemo(() => 
    criteria.reduce((sum, c) => sum + (Number(c.marks) || 0), 0), 
  [criteria]);

  const isTotalMatching = criteriaTotal === Number(totalMarks);

  const handleAddCriterion = () => {
    setCriteria([...criteria, { id: Math.random().toString(36).substr(2, 9), name: '', marks: 0, description: '' }]);
  };

  const handleRemoveCriterion = (id: string) => {
    if (criteria.length > 1) {
      setCriteria(criteria.filter(c => c.id !== id));
    }
  };

  const handleUpdateCriterion = (id: string, field: keyof Criterion, value: string | number) => {
    setCriteria(criteria.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleEdit = (rubric: Rubric) => {
    setEditingRubricId(rubric.id);
    setName(rubric.name);
    setSubject(rubric.subject);
    setClassLevel(rubric.classLevel);
    setExamType(rubric.examType);
    setTotalMarks(rubric.totalMarks);
    setCriteria(rubric.criteria);
    setIsPanelOpen(true);
  };

  const handleUse = (rubricId: string) => {
    navigate('/mark', { state: { rubricId } });
  };

  const handleSave = async () => {
    const rubricData: Rubric = {
      id: editingRubricId || Math.random().toString(36).substr(2, 9),
      name,
      subject,
      classLevel,
      examType,
      totalMarks,
      criteria,
      createdAt: new Date().toISOString().split('T')[0]
    };

    try {
      const response = await fetch('/api/rubrics', {
        method: editingRubricId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rubricData)
      });
      
      if (response.ok) {
        if (editingRubricId) {
          setRubrics(rubrics.map(r => r.id === editingRubricId ? rubricData : r));
        } else {
          setRubrics([rubricData, ...rubrics]);
        }
        setIsPanelOpen(false);
        resetForm();
      }
    } catch (err) {
      console.error('Failed to save rubric:', err);
    }
  };

  const resetForm = () => {
    setEditingRubricId(null);
    setName('');
    setSubject(SUBJECTS[0]);
    setClassLevel(CLASS_LEVELS[0]);
    setExamType(EXAM_TYPES[0]);
    setTotalMarks(50);
    setCriteria([{ id: Math.random().toString(36).substr(2, 9), name: '', marks: 0, description: '' }]);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-sans font-extrabold text-forest">My Rubrics</h1>
          <p className="text-forest/60 font-sans font-medium">Manage your marking schemes for WAEC, NECO, and JAMB standards.</p>
        </div>
        <button 
          onClick={() => setIsPanelOpen(true)}
          className="bg-forest text-white px-6 py-3 rounded-2xl font-sans font-bold flex items-center justify-center gap-2 shadow-lg shadow-forest/20 hover:scale-[1.02] active:scale-95 transition-all"
        >
          <Plus className="w-5 h-5" />
          New Rubric
        </button>
      </div>

      {/* Rubric List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => (
            <div key={i} className="bg-white rounded-3xl border border-forest/10 p-6 shadow-sm animate-pulse">
              <div className="w-12 h-12 bg-forest/5 rounded-2xl mb-4" />
              <div className="h-6 bg-forest/5 rounded w-3/4 mb-4" />
              <div className="space-y-2 mb-6">
                <div className="h-4 bg-forest/5 rounded w-1/2" />
                <div className="h-4 bg-forest/5 rounded w-1/3" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="h-10 bg-forest/5 rounded-xl" />
                <div className="h-10 bg-forest/5 rounded-xl" />
              </div>
            </div>
          ))
        ) : rubrics.length === 0 ? (
          <div className="col-span-full py-24 bg-white rounded-[2.5rem] border border-forest/10 flex flex-col items-center justify-center text-center space-y-6 shadow-sm">
            <div className="w-24 h-24 bg-forest/5 rounded-full flex items-center justify-center">
              <BookOpen className="w-12 h-12 text-forest/20" />
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-sans font-extrabold text-forest">No rubrics yet</h3>
              <p className="text-forest/60 font-sans max-w-xs mx-auto">
                Create your first rubric to get started with AI-assisted marking.
              </p>
            </div>
            <button 
              onClick={() => setIsPanelOpen(true)}
              className="bg-forest text-white px-8 py-3 rounded-xl font-sans font-bold shadow-lg shadow-forest/20 hover:scale-105 active:scale-95 transition-all"
            >
              Create Your First Rubric
            </button>
          </div>
        ) : (
          rubrics.map((rubric) => (
          <div key={rubric.id} className="bg-white rounded-3xl border border-forest/10 p-6 shadow-sm hover:shadow-md transition-all group">
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 bg-forest/5 rounded-2xl flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-forest" />
              </div>
              <span className="bg-amber/10 text-amber text-[10px] font-sans font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                {rubric.examType}
              </span>
            </div>
            
            <h3 className="text-xl font-sans font-extrabold text-forest mb-4 line-clamp-2 leading-tight">
              {rubric.name}
            </h3>

            <div className="space-y-3 mb-6">
              <div className="flex items-center gap-2 text-sm font-sans text-forest/60">
                <Users className="w-4 h-4" />
                <span>Class: <span className="font-bold text-forest">{rubric.classLevel}</span></span>
              </div>
              <div className="flex items-center gap-2 text-sm font-sans text-forest/60">
                <Target className="w-4 h-4" />
                <span>Total Marks: <span className="font-bold text-forest">{rubric.totalMarks}</span></span>
              </div>
              <div className="text-[10px] font-sans font-bold text-forest/30 uppercase tracking-widest">
                Created {rubric.createdAt}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => handleEdit(rubric)}
                className="flex items-center justify-center gap-2 py-3 rounded-xl border border-forest/10 text-forest font-sans font-bold text-sm hover:bg-forest/5 transition-colors"
              >
                <Edit3 className="w-4 h-4" />
                Edit
              </button>
              <button 
                onClick={() => handleUse(rubric.id)}
                className="flex items-center justify-center gap-2 py-3 rounded-xl bg-forest text-white font-sans font-bold text-sm shadow-lg shadow-forest/10 hover:bg-forest/90 transition-colors"
              >
                <Play className="w-4 h-4" />
                Use
              </button>
            </div>
          </div>
        ))
      )}
    </div>

      {/* Slide-over Panel */}
      <AnimatePresence>
        {isPanelOpen && (
          <>
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPanelOpen(false)}
              className="fixed inset-0 bg-forest/20 backdrop-blur-sm z-[60]"
            />
            
            {/* Panel */}
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-full max-w-2xl bg-cream shadow-2xl z-[70] flex flex-col border-l border-forest/10"
            >
              <div className="p-6 border-b border-forest/10 flex items-center justify-between bg-white">
                <div>
                  <h2 className="text-2xl font-sans font-extrabold text-forest">
                    {editingRubricId ? 'Edit Rubric' : 'Create New Rubric'}
                  </h2>
                  <p className="text-sm text-forest/60 font-sans">Define your marking criteria and standards.</p>
                </div>
                <button 
                  onClick={() => setIsPanelOpen(false)}
                  className="p-2 hover:bg-forest/5 rounded-full transition-colors"
                >
                  <X className="w-6 h-6 text-forest" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-8">
                {/* Basic Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Rubric Name</label>
                    <input 
                      type="text" 
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. English Language — Essay Writing"
                      className="w-full bg-white border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Subject</label>
                    <select 
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full bg-white border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                    >
                      {SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Class Level</label>
                    <select 
                      value={classLevel}
                      onChange={(e) => setClassLevel(e.target.value)}
                      className="w-full bg-white border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                    >
                      {CLASS_LEVELS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Exam Type</label>
                    <select 
                      value={examType}
                      onChange={(e) => setExamType(e.target.value)}
                      className="w-full bg-white border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                    >
                      {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Total Marks</label>
                    <input 
                      type="number" 
                      value={totalMarks}
                      onChange={(e) => setTotalMarks(Number(e.target.value))}
                      className="w-full bg-white border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20 font-bold text-forest"
                    />
                  </div>
                </div>

                {/* Criteria Section */}
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-sans font-extrabold text-forest">Marking Criteria</h3>
                    <button 
                      onClick={handleAddCriterion}
                      className="text-forest font-sans font-bold text-sm flex items-center gap-1 hover:underline"
                    >
                      <Plus className="w-4 h-4" /> Add Criterion
                    </button>
                  </div>

                  <div className="space-y-4">
                    {criteria.map((criterion, index) => (
                      <div key={criterion.id} className="bg-white p-6 rounded-2xl border border-forest/10 space-y-4 relative group">
                        <button 
                          onClick={() => handleRemoveCriterion(criterion.id)}
                          className="absolute top-4 right-4 p-1 text-forest/30 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          <div className="md:col-span-3 space-y-1">
                            <label className="text-[10px] font-sans font-bold text-forest/40 uppercase tracking-widest">Criterion Name</label>
                            <input 
                              type="text" 
                              value={criterion.name}
                              onChange={(e) => handleUpdateCriterion(criterion.id, 'name', e.target.value)}
                              placeholder="e.g. Content & Accuracy"
                              className="w-full border-b border-forest/10 py-1 font-sans font-bold text-forest focus:outline-none focus:border-forest"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-sans font-bold text-forest/40 uppercase tracking-widest">Marks</label>
                            <input 
                              type="number" 
                              value={criterion.marks}
                              onChange={(e) => handleUpdateCriterion(criterion.id, 'marks', Number(e.target.value))}
                              className="w-full border-b border-forest/10 py-1 font-sans font-bold text-forest focus:outline-none focus:border-forest"
                            />
                          </div>
                        </div>
                        
                        <div className="space-y-1">
                          <label className="text-[10px] font-sans font-bold text-forest/40 uppercase tracking-widest">Full Marks Description</label>
                          <textarea 
                            value={criterion.description}
                            onChange={(e) => handleUpdateCriterion(criterion.id, 'description', e.target.value)}
                            placeholder="What earns the student full marks for this criterion?"
                            rows={2}
                            className="w-full bg-forest/[0.02] rounded-xl p-3 text-sm font-sans focus:outline-none focus:ring-1 focus:ring-forest/10"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-8 bg-white border-t border-forest/10 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-sans font-bold text-forest/40 uppercase tracking-widest">Running Total</p>
                    <p className={`text-2xl font-sans font-extrabold ${isTotalMatching ? 'text-forest' : 'text-amber'}`}>
                      {criteriaTotal} / {totalMarks}
                    </p>
                  </div>
                  {!isTotalMatching && (
                    <div className="flex items-center gap-2 text-amber bg-amber/10 px-4 py-2 rounded-xl text-xs font-sans font-bold">
                      <AlertTriangle className="w-4 h-4" />
                      Marks do not match total
                    </div>
                  )}
                  {isTotalMatching && criteriaTotal > 0 && (
                    <div className="flex items-center gap-2 text-forest bg-forest/10 px-4 py-2 rounded-xl text-xs font-sans font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      Ready to save
                    </div>
                  )}
                </div>

                <button 
                  disabled={!name || criteria.length === 0}
                  onClick={handleSave}
                  className="w-full bg-forest text-white py-4 rounded-2xl font-sans font-extrabold text-lg shadow-xl shadow-forest/20 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100"
                >
                  Save Rubric
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
