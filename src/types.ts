export interface TeacherProfile {
  id?: string;
  fullName: string;
  schoolName: string;
  state: string;
  email: string;
  photoUrl?: string;
  subjects: string[];
  classLevels: string[];
  examTypePreference: string;
  aiLanguage: 'standard' | 'nigerian' | 'simplified';
  markingStrictness: 'lenient' | 'standard' | 'strict';
  showModelAnswerByDefault: boolean;
}

export interface Criterion {
  id: string;
  name: string;
  marks: number;
  description: string;
}

export interface Rubric {
  id: string;
  name: string;
  subject: string;
  classLevel: string;
  examType: string;
  totalMarks: number;
  criteria: Criterion[];
  createdAt: string;
}

export interface MarkingResult {
  criteria_scores: {
    criterion: string;
    awarded: number;
    max: number;
    comment: string;
  }[];
  total_awarded: number;
  total_max: number;
  feedback: string;
  model_answer: string;
}

export interface StudentEntry {
  id: string;
  studentNumber: number;
  answer: string;
  status: 'pending' | 'marking' | 'marked' | 'flagged';
  result?: MarkingResult;
  photoUrl?: string;
}

export interface ModelAnswer {
  id: string;
  subject: string;
  classLevel: string;
  examType: string;
  question: string;
  marks: number;
  modelAnswer: string;
  markingPoints: string[];
  commonMistakes: string[];
  simplifiedVersion: string;
  createdAt: string;
}

export const SUBJECTS = [
  'English', 'Mathematics', 'Biology', 'Chemistry', 'Physics', 
  'History', 'Geography', 'Economics', 'Civic Education', 
  'Literature', 'Other'
];

export const CLASS_LEVELS = ['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'];

export const EXAM_TYPES = ['Class Test', 'WAEC-Style', 'NECO-Style', 'JAMB CBT', 'End of Term Exam'];

export type WAECGrade = 'A1' | 'B2' | 'B3' | 'C4' | 'C5' | 'C6' | 'D7' | 'E8' | 'F9';

export function getWAECGrade(percentage: number): WAECGrade {
  if (percentage >= 75) return 'A1';
  if (percentage >= 70) return 'B2';
  if (percentage >= 65) return 'B3';
  if (percentage >= 60) return 'C4';
  if (percentage >= 55) return 'C5';
  if (percentage >= 50) return 'C6';
  if (percentage >= 45) return 'D7';
  if (percentage >= 40) return 'E8';
  return 'F9';
}

export function getGradeColor(grade: WAECGrade): string {
  if (grade.startsWith('A')) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
  if (grade.startsWith('B')) return 'text-blue-600 bg-blue-50 border-blue-200';
  if (grade.startsWith('C')) return 'text-amber-600 bg-amber-50 border-amber-200';
  if (grade.startsWith('D') || grade.startsWith('E')) return 'text-orange-600 bg-orange-50 border-orange-200';
  return 'text-rose-600 bg-rose-50 border-rose-200';
}
