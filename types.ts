
/**
 * Types and Enums for the CogniStudy AI application.
 * These interfaces ensure type safety across components and services.
 */

export interface StudyMaterial {
  id: string;
  title: string;
  content: string;
  type: 'text' | 'pdf';
  dateAdded: number;
}

export enum AppView {
  DASHBOARD = 'DASHBOARD',
  SESSION = 'SESSION',
}

export enum SessionMode {
  SUMMARY = 'SUMMARY',
  CHAT = 'CHAT',
  QUIZ = 'QUIZ',
  FLASHCARDS = 'FLASHCARDS',
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  sources?: { title: string; uri: string }[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

export interface QuizResult {
  score: number;
  total: number;
  percentage: number;
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface Reminder {
  id: string;
  title: string;
  dueTime: number;
  materialId?: string;
  notified: boolean;
  syncedToCalendar: boolean;
}
