import React, { useState, useEffect } from 'react';
import { 
  User, 
  School, 
  MapPin, 
  Mail, 
  BookOpen, 
  GraduationCap, 
  Settings as SettingsIcon,
  Save,
  Trash2,
  CheckCircle2,
  Camera,
  Loader2,
  Globe,
  Scale,
  Eye
} from 'lucide-react';
import { motion } from 'motion/react';
import { SUBJECTS, CLASS_LEVELS, EXAM_TYPES, TeacherProfile } from '../types';
import { NIGERIAN_STATES, LANGUAGES, STRICTNESS_LEVELS } from '../constants/settings';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = (supabaseUrl && supabaseKey) ? createClient(supabaseUrl, supabaseKey) : null;

export default function Settings() {
  const [profile, setProfile] = useState<TeacherProfile>({
    fullName: '',
    schoolName: '',
    state: NIGERIAN_STATES[0],
    email: '',
    subjects: [],
    classLevels: [],
    examTypePreference: EXAM_TYPES[0],
    aiLanguage: 'standard',
    markingStrictness: 'standard',
    showModelAnswerByDefault: true
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    fetch('/api/profile')
      .then(res => res.json())
      .then(data => {
        if (data) setProfile(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error('Failed to fetch profile:', err);
        setIsLoading(false);
      });
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile)
      });
      if (response.ok) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to save profile:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('teacher-profiles')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('teacher-profiles')
        .getPublicUrl(filePath);

      setProfile(prev => ({ ...prev, photoUrl: publicUrl }));
    } catch (err) {
      console.error('Error uploading photo:', err);
      alert('Failed to upload photo. Ensure Supabase is configured.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleClearData = async () => {
    if (window.confirm('Are you sure you want to clear all local data? This will delete all rubrics, sessions, and scripts. This action cannot be undone.')) {
      try {
        const response = await fetch('/api/clear-data', { method: 'POST' });
        if (response.ok) {
          alert('All local data has been cleared.');
          window.location.reload();
        }
      } catch (err) {
        console.error('Failed to clear data:', err);
      }
    }
  };

  const toggleSubject = (subject: string) => {
    setProfile(prev => ({
      ...prev,
      subjects: prev.subjects.includes(subject)
        ? prev.subjects.filter(s => s !== subject)
        : [...prev.subjects, subject]
    }));
  };

  const toggleClassLevel = (level: string) => {
    setProfile(prev => ({
      ...prev,
      classLevels: prev.classLevels.includes(level)
        ? prev.classLevels.filter(l => l !== level)
        : [...prev.classLevels, level]
    }));
  };

  if (isLoading) {
    return (
      <div className="h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-forest animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-12 pb-20 animate-in fade-in duration-700">
      <header>
        <h1 className="text-3xl font-sans font-extrabold text-forest">Settings</h1>
        <p className="text-forest/60 font-sans font-medium">Personalise your MarkMate experience.</p>
      </header>

      {/* Section 1: My Profile */}
      <section className="bg-white rounded-[2.5rem] border border-forest/10 p-8 shadow-sm space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-forest/5 rounded-xl flex items-center justify-center text-forest">
            <User className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-sans font-extrabold text-forest">My Profile</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          {/* Photo Upload */}
          <div className="flex flex-col items-center space-y-4">
            <div className="relative group">
              <div className="w-32 h-32 rounded-full bg-forest/5 border-2 border-dashed border-forest/20 flex items-center justify-center overflow-hidden">
                {profile.photoUrl ? (
                  <img src={profile.photoUrl} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-12 h-12 text-forest/20" />
                )}
                {isUploading && (
                  <div className="absolute inset-0 bg-forest/40 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </div>
              <label className="absolute bottom-0 right-0 w-10 h-10 bg-forest text-white rounded-full flex items-center justify-center cursor-pointer shadow-lg hover:scale-110 transition-transform">
                <Camera className="w-5 h-5" />
                <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
              </label>
            </div>
            <p className="text-[10px] font-sans font-bold text-forest/40 uppercase tracking-widest text-center">
              Profile Photo
            </p>
          </div>

          {/* Profile Fields */}
          <div className="md:col-span-2 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest flex items-center gap-2">
                  <User className="w-3 h-3" /> Full Name
                </label>
                <input 
                  type="text"
                  value={profile.fullName}
                  onChange={e => setProfile(prev => ({ ...prev, fullName: e.target.value }))}
                  placeholder="e.g. Mrs. Funke Adebayo"
                  className="w-full bg-forest/[0.02] border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest flex items-center gap-2">
                  <School className="w-3 h-3" /> School Name
                </label>
                <input 
                  type="text"
                  value={profile.schoolName}
                  onChange={e => setProfile(prev => ({ ...prev, schoolName: e.target.value }))}
                  placeholder="e.g. King's College Lagos"
                  className="w-full bg-forest/[0.02] border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest flex items-center gap-2">
                  <MapPin className="w-3 h-3" /> State
                </label>
                <select 
                  value={profile.state}
                  onChange={e => setProfile(prev => ({ ...prev, state: e.target.value }))}
                  className="w-full bg-forest/[0.02] border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                >
                  {NIGERIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest flex items-center gap-2">
                  <Mail className="w-3 h-3" /> Email Address
                </label>
                <input 
                  type="email"
                  value={profile.email}
                  onChange={e => setProfile(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="funke@example.com"
                  className="w-full bg-forest/[0.02] border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: My Subjects & Classes */}
      <section className="bg-white rounded-[2.5rem] border border-forest/10 p-8 shadow-sm space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-forest/5 rounded-xl flex items-center justify-center text-forest">
            <BookOpen className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-sans font-extrabold text-forest">My Subjects & Classes</h2>
        </div>

        <div className="space-y-8">
          <div className="space-y-4">
            <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Subjects I Teach</label>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map(subject => (
                <button
                  key={subject}
                  onClick={() => toggleSubject(subject)}
                  className={`px-4 py-2 rounded-full text-sm font-sans font-bold transition-all ${
                    profile.subjects.includes(subject)
                      ? 'bg-forest text-white shadow-md shadow-forest/20'
                      : 'bg-forest/5 text-forest/60 hover:bg-forest/10'
                  }`}
                >
                  {subject}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest">Classes I Teach</label>
            <div className="flex flex-wrap gap-2">
              {CLASS_LEVELS.map(level => (
                <button
                  key={level}
                  onClick={() => toggleClassLevel(level)}
                  className={`px-4 py-2 rounded-full text-sm font-sans font-bold transition-all ${
                    profile.classLevels.includes(level)
                      ? 'bg-forest text-white shadow-md shadow-forest/20'
                      : 'bg-forest/5 text-forest/60 hover:bg-forest/10'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="max-w-xs space-y-2">
            <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest flex items-center gap-2">
              <GraduationCap className="w-3 h-3" /> Default Exam Type
            </label>
            <select 
              value={profile.examTypePreference}
              onChange={e => setProfile(prev => ({ ...prev, examTypePreference: e.target.value }))}
              className="w-full bg-forest/[0.02] border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
            >
              {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              <option value="Mixed">Mixed</option>
            </select>
          </div>
        </div>
      </section>

      {/* Section 3: App Preferences */}
      <section className="bg-white rounded-[2.5rem] border border-forest/10 p-8 shadow-sm space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-forest/5 rounded-xl flex items-center justify-center text-forest">
            <SettingsIcon className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-sans font-extrabold text-forest">App Preferences</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest flex items-center gap-2">
              <Globe className="w-3 h-3" /> AI Response Language
            </label>
            <select 
              value={profile.aiLanguage}
              onChange={e => setProfile(prev => ({ ...prev, aiLanguage: e.target.value as any }))}
              className="w-full bg-forest/[0.02] border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
            >
              {LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-sans font-bold text-forest/60 uppercase tracking-widest flex items-center gap-2">
              <Scale className="w-3 h-3" /> Marking Strictness
            </label>
            <select 
              value={profile.markingStrictness}
              onChange={e => setProfile(prev => ({ ...prev, markingStrictness: e.target.value as any }))}
              className="w-full bg-forest/[0.02] border border-forest/10 rounded-xl px-4 py-3 font-sans focus:outline-none focus:ring-2 focus:ring-forest/20"
            >
              {STRICTNESS_LEVELS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div className="flex items-center justify-between p-4 bg-forest/[0.02] rounded-2xl border border-forest/10">
            <div className="flex items-center gap-3">
              <Eye className="w-5 h-5 text-forest/40" />
              <div>
                <p className="text-sm font-sans font-bold text-forest">Show model answer by default</p>
                <p className="text-[10px] font-sans text-forest/40">Always display the AI-generated model answer.</p>
              </div>
            </div>
            <button 
              onClick={() => setProfile(prev => ({ ...prev, showModelAnswerByDefault: !prev.showModelAnswerByDefault }))}
              className={`w-12 h-6 rounded-full transition-colors relative ${profile.showModelAnswerByDefault ? 'bg-forest' : 'bg-forest/20'}`}
            >
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${profile.showModelAnswerByDefault ? 'left-7' : 'left-1'}`} />
            </button>
          </div>

          <div className="flex items-center justify-between p-4 bg-red-50 rounded-2xl border border-red-100">
            <div className="flex items-center gap-3">
              <Trash2 className="w-5 h-5 text-red-400" />
              <div>
                <p className="text-sm font-sans font-bold text-red-600">Clear all local data</p>
                <p className="text-[10px] font-sans text-red-400">Delete all rubrics, sessions, and scripts.</p>
              </div>
            </div>
            <button 
              onClick={handleClearData}
              className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-sans font-bold hover:bg-red-700 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
      </section>

      {/* Save Button */}
      <div className="fixed bottom-8 right-8 z-50">
        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="bg-forest text-white px-8 py-4 rounded-2xl font-sans font-extrabold text-lg shadow-2xl shadow-forest/40 flex items-center gap-3 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
        >
          {isSaving ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : saveSuccess ? (
            <CheckCircle2 className="w-6 h-6" />
          ) : (
            <Save className="w-6 h-6" />
          )}
          {saveSuccess ? 'Saved!' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
