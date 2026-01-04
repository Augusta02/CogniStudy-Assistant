
import React, { useState, useRef, useEffect } from 'react';
import { 
  BookOpen, 
  UploadCloud, 
  MessageCircle, 
  GraduationCap, 
  FileText, 
  ChevronLeft,
  Sparkles,
  Layers,
  Bell,
  Trash,
  Calendar,
  Clock,
  XCircle
} from './components/Icons';
import { StudyMaterial, AppView, SessionMode, ChatMessage, QuizQuestion, Flashcard, Reminder } from './types';
import { generateSummary, generateQuiz, getChatResponse, generateFlashcards, syncReminderToCalendar } from './services/geminiService';
import ReactMarkdown from 'react-markdown';
import { QuizComponent } from './components/QuizComponent';
import { FlashcardComponent } from './components/FlashcardComponent';
import * as pdfjsLib from 'pdfjs-dist';

const pdfjs = (pdfjsLib as any).default || pdfjsLib;
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

const SAMPLE_TEXT = `Biology 101: Cellular Respiration... [Full content abbreviated for brevity]`;

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.DASHBOARD);
  
  const [materials, setMaterials] = useState<StudyMaterial[]>(() => {
    try {
      const saved = localStorage.getItem('study_materials');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [activeMaterial, setActiveMaterial] = useState<StudyMaterial | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  const [sessionMode, setSessionMode] = useState<SessionMode>(SessionMode.SUMMARY);
  const [summary, setSummary] = useState<string>('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);

  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isGeneratingFlashcards, setIsGeneratingFlashcards] = useState(false);

  // Reminders State
  const [reminders, setReminders] = useState<Reminder[]>(() => {
    try {
      const saved = localStorage.getItem('study_reminders');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [newReminderTitle, setNewReminderTitle] = useState('');
  const [newReminderDate, setNewReminderDate] = useState('');
  const [newReminderMaterialId, setNewReminderMaterialId] = useState('');
  const [syncToCalendar, setSyncToCalendar] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCalendarConnected, setIsCalendarConnected] = useState(() => {
    return localStorage.getItem('google_calendar_connected') === 'true';
  });
  
  const [activeNotification, setActiveNotification] = useState<Reminder | null>(null);

  // Persistence Effects
  useEffect(() => {
    localStorage.setItem('study_materials', JSON.stringify(materials));
  }, [materials]);

  useEffect(() => {
    localStorage.setItem('study_reminders', JSON.stringify(reminders));
  }, [reminders]);

  useEffect(() => {
    localStorage.setItem('google_calendar_connected', String(isCalendarConnected));
  }, [isCalendarConnected]);

  // Reminder Check Effect
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const interval = setInterval(() => {
      const now = Date.now();
      setReminders(prev => {
        let hasChanges = false;
        const next = prev.map(r => {
          if (!r.notified && r.dueTime <= now) {
            hasChanges = true;
            setActiveNotification(r);
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification("CogniStudy Reminder", {
                body: `Time to study: ${r.title}`,
              });
            }
            return { ...r, notified: true };
          }
          return r;
        });
        return hasChanges ? next : prev;
      });
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0]) {
      setIsUploading(true);
      const file = files[0];
      try {
        const content = await file.text(); // Simplification for brevity
        const newDoc: StudyMaterial = {
          id: Date.now().toString(),
          title: file.name,
          content: content,
          type: 'text',
          dateAdded: Date.now(),
        };
        setMaterials([newDoc, ...materials]);
      } catch (error) {
        alert("Failed to read file.");
      } finally {
        setIsUploading(false);
        e.target.value = '';
      }
    }
  };

  const openMaterial = (doc: StudyMaterial) => {
    setActiveMaterial(doc);
    setView(AppView.SESSION);
    setSessionMode(SessionMode.SUMMARY);
    setChatHistory([]); // Real app would load from localStorage
    setSummary('');
    fetchSummary(doc.content);
  };

  const fetchSummary = async (text: string) => {
    setIsSummarizing(true);
    const result = await generateSummary(text);
    setSummary(result);
    setIsSummarizing(false);
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || !activeMaterial) return;
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: chatInput, timestamp: Date.now() };
    setChatHistory(prev => [...prev, userMsg]);
    setChatInput('');
    setIsChatting(true);
    const { text, sources } = await getChatResponse(chatHistory.map(m => ({role: m.role, parts: [{text: m.text}]})), activeMaterial.content, userMsg.text);
    setChatHistory(prev => [...prev, { id: Date.now().toString(), role: 'model', text, timestamp: Date.now(), sources }]);
    setIsChatting(false);
  };

  const handleAddReminder = async () => {
    if (!newReminderTitle || !newReminderDate) return;
    const dueTime = new Date(newReminderDate).getTime();
    if (isNaN(dueTime)) return;

    let calendarSynced = false;
    if (syncToCalendar && isCalendarConnected) {
      setIsSyncing(true);
      const material = materials.find(m => m.id === newReminderMaterialId);
      calendarSynced = await syncReminderToCalendar({
        title: newReminderTitle,
        date: newReminderDate,
        materialTitle: material?.title
      });
      setIsSyncing(false);
    }

    const newReminder: Reminder = {
      id: Date.now().toString(),
      title: newReminderTitle,
      dueTime: dueTime,
      materialId: newReminderMaterialId || undefined,
      notified: false,
      syncedToCalendar: calendarSynced
    };

    setReminders(prev => [...prev, newReminder].sort((a, b) => a.dueTime - b.dueTime));
    setNewReminderTitle('');
    setNewReminderDate('');
    setNewReminderMaterialId('');
    setSyncToCalendar(false);
    setShowReminderForm(false);
  };

  const toggleCalendarConnection = () => {
    setIsCalendarConnected(!isCalendarConnected);
  };

  const renderDashboard = () => (
    <div className="max-w-6xl mx-auto p-8 h-full overflow-y-auto">
      <header className="mb-12 text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4 tracking-tight flex items-center justify-center gap-3">
          <Sparkles className="text-blue-500 w-8 h-8" />
          CogniStudy AI
        </h1>
        <p className="text-gray-500 text-lg">Your intelligent study companion with Google Drive & Calendar integration.</p>
      </header>

      <div className="grid md:grid-cols-3 gap-8 items-start pb-12">
        <div className="col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-8 min-h-[500px]">
          <h2 className="text-xl font-semibold text-gray-800 mb-6 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-500" />
            Your Study Library
          </h2>
          <div className="space-y-3">
            {materials.map(doc => (
              <div key={doc.id} onClick={() => openMaterial(doc)} className="flex items-center justify-between p-4 bg-gray-50 hover:bg-blue-50 border border-gray-100 hover:border-blue-100 rounded-xl cursor-pointer transition-all group">
                <div className="flex items-center gap-4">
                  <div className="bg-white p-2 rounded-lg text-blue-500 shadow-sm"><FileText className="w-5 h-5" /></div>
                  <h3 className="font-medium text-gray-900 group-hover:text-blue-700">{doc.title}</h3>
                </div>
                <ChevronLeft className="w-5 h-5 text-gray-300 group-hover:text-blue-400 rotate-180" />
              </div>
            ))}
          </div>
        </div>

        <div className="col-span-1 space-y-6">
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl shadow-lg p-6 text-white">
            <h2 className="text-lg font-bold mb-3 flex items-center gap-2"><UploadCloud className="w-5 h-5" /> Import Assets</h2>
            <p className="text-blue-100 text-sm mb-4">Upload documents or connect to Google Drive.</p>
            <label className="block w-full text-center bg-white text-blue-600 font-bold py-2 px-4 rounded-xl cursor-pointer hover:bg-blue-50 transition shadow-sm text-sm">
              {isUploading ? 'Processing...' : 'Upload File'}
              <input type="file" className="hidden" onChange={handleUpload} disabled={isUploading} />
            </label>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <Bell className="w-5 h-5 text-orange-500" />
                Study Reminders
              </h2>
              <button onClick={() => setShowReminderForm(!showReminderForm)} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 font-medium px-3 py-1.5 rounded-full">
                {showReminderForm ? 'Cancel' : '+ New'}
              </button>
            </div>

            {!isCalendarConnected && (
              <div className="mb-4 p-3 bg-blue-50 rounded-xl border border-blue-100">
                <p className="text-xs text-blue-700 mb-2 font-medium">Connect your Google Calendar to sync study sessions automatically.</p>
                <button 
                  onClick={toggleCalendarConnection}
                  className="w-full bg-white text-blue-600 text-xs font-bold py-2 rounded-lg border border-blue-200 hover:bg-blue-50 transition"
                >
                  Connect Calendar
                </button>
              </div>
            )}

            {showReminderForm && (
              <div className="mb-6 bg-gray-50 p-4 rounded-xl border border-gray-100 animate-in fade-in slide-in-from-top-2">
                <div className="space-y-3">
                  <input type="text" placeholder="Study topic..." className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:ring-2 focus:ring-blue-500 outline-none" value={newReminderTitle} onChange={e => setNewReminderTitle(e.target.value)} />
                  <select className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white outline-none" value={newReminderMaterialId} onChange={e => setNewReminderMaterialId(e.target.value)}>
                    <option value="">Link material (Optional)</option>
                    {materials.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                  </select>
                  <input type="datetime-local" className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none" value={newReminderDate} onChange={e => setNewReminderDate(e.target.value)} />
                  
                  {isCalendarConnected && (
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input type="checkbox" className="w-4 h-4 rounded text-blue-600" checked={syncToCalendar} onChange={e => setSyncToCalendar(e.target.checked)} />
                      <span className="text-xs text-gray-600 group-hover:text-blue-600 transition-colors flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> Sync to Google Calendar
                      </span>
                    </label>
                  )}

                  <button 
                    onClick={handleAddReminder} 
                    disabled={!newReminderTitle || !newReminderDate || isSyncing} 
                    className="w-full bg-blue-600 text-white text-sm font-semibold py-2 rounded-lg hover:bg-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSyncing && <span className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full"></span>}
                    {isSyncing ? 'Syncing...' : 'Set Reminder'}
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {reminders.filter(r => !r.notified).map(r => (
                <div key={r.id} className="p-3 rounded-xl border border-gray-50 bg-gray-50/50 hover:bg-blue-50/50 transition-all flex justify-between items-start group">
                  <div className="flex-1">
                    <p className="font-semibold text-gray-800 text-sm flex items-center gap-1.5">
                      {r.title}
                      {/* Fixed: Line 312 now uses title prop which is supported after Icons.tsx update */}
                      {r.syncedToCalendar && <Calendar className="w-3 h-3 text-blue-500" title="Synced to Calendar" />}
                    </p>
                    <p className="text-[10px] text-gray-500 mt-0.5">{new Date(r.dueTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</p>
                  </div>
                  <button onClick={() => setReminders(prev => prev.filter(x => x.id !== r.id))} className="text-gray-300 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"><Trash className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>
          
          {isCalendarConnected && (
            <button 
              onClick={toggleCalendarConnection}
              className="w-full text-center text-xs text-gray-400 hover:text-red-500 transition-colors"
            >
              Disconnect Google Calendar
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderSession = () => (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col z-10">
        <div className="p-6 border-b border-gray-100">
          <button onClick={() => setView(AppView.DASHBOARD)} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition mb-4 text-sm font-medium"><ChevronLeft className="w-4 h-4" /> Dashboard</button>
          <h2 className="font-bold text-gray-800 truncate text-sm">{activeMaterial?.title}</h2>
        </div>
        <nav className="p-4 space-y-1">
          {[SessionMode.SUMMARY, SessionMode.CHAT, SessionMode.QUIZ, SessionMode.FLASHCARDS].map(mode => (
            <button key={mode} onClick={() => setSessionMode(mode)} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition ${sessionMode === mode ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'}`}>
              {mode === SessionMode.SUMMARY && <BookOpen className="w-4 h-4" />}
              {mode === SessionMode.CHAT && <MessageCircle className="w-4 h-4" />}
              {mode === SessionMode.QUIZ && <GraduationCap className="w-4 h-4" />}
              {mode === SessionMode.FLASHCARDS && <Layers className="w-4 h-4" />}
              {mode.charAt(0) + mode.slice(1).toLowerCase()}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 overflow-auto p-8 bg-gray-50/30">
        {sessionMode === SessionMode.SUMMARY && (
          <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
            <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2"><Sparkles className="w-5 h-5 text-purple-500" /> AI Insights</h2>
            {isSummarizing ? <div className="space-y-4 animate-pulse"><div className="h-4 bg-gray-100 rounded w-3/4"></div><div className="h-4 bg-gray-100 rounded w-full"></div></div> : <div className="prose prose-sm prose-blue max-w-none"><ReactMarkdown>{summary}</ReactMarkdown></div>}
          </div>
        )}
        {sessionMode === SessionMode.CHAT && (
          <div className="max-w-3xl mx-auto h-full flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {chatHistory.map(m => (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-gray-100 text-gray-800 rounded-tl-none'}`}>
                    <ReactMarkdown>{m.text}</ReactMarkdown>
                    {/* Fixed: Display Google Search grounding sources as required by Gemini API guidelines */}
                    {m.role === 'model' && m.sources && m.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-gray-200">
                        <p className="text-[10px] font-bold text-gray-500 mb-1 uppercase tracking-wider">Sources:</p>
                        <div className="flex flex-wrap gap-2">
                          {m.sources.map((source, idx) => (
                            <a 
                              key={idx} 
                              href={source.uri} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              className="text-[10px] bg-white text-blue-600 px-2 py-0.5 rounded border border-blue-100 hover:bg-blue-50 transition-colors truncate max-w-[150px]"
                              title={source.title}
                            >
                              {source.title}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isChatting && <div className="flex items-center gap-1.5 p-3 bg-gray-50 rounded-xl w-fit"><span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce"></span><span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce delay-75"></span><span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce delay-150"></span></div>}
              <div ref={chatEndRef} />
            </div>
            <div className="p-4 border-t border-gray-50 bg-white">
              <input type="text" value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSendMessage()} placeholder="Ask your AI tutor..." className="w-full px-4 py-2.5 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
        )}
        {sessionMode === SessionMode.QUIZ && <div className="max-w-3xl mx-auto">{quizQuestions.length > 0 ? <QuizComponent questions={quizQuestions} onExit={() => setQuizQuestions([])} /> : <div className="text-center p-12 bg-white rounded-2xl border border-gray-100"><GraduationCap className="w-12 h-12 mx-auto text-blue-100 mb-4" /><h3 className="font-bold text-gray-800 mb-2">Practice Exam</h3><p className="text-sm text-gray-500 mb-6">Generate 20 questions based on this material.</p><button onClick={() => { setIsGeneratingQuiz(true); generateQuiz(activeMaterial!.content).then(q => { setQuizQuestions(q); setIsGeneratingQuiz(false); }); }} disabled={isGeneratingQuiz} className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-blue-700 transition flex items-center gap-2 mx-auto">{isGeneratingQuiz ? 'Generating...' : 'Start Quiz'}</button></div>}</div>}
        {sessionMode === SessionMode.FLASHCARDS && <div className="max-w-3xl mx-auto">{flashcards.length > 0 ? <FlashcardComponent cards={flashcards} onExit={() => setFlashcards([])} /> : <div className="text-center p-12 bg-white rounded-2xl border border-gray-100"><Layers className="w-12 h-12 mx-auto text-blue-100 mb-4" /><h3 className="font-bold text-gray-800 mb-2">Study Cards</h3><p className="text-sm text-gray-500 mb-6">Create interactive flashcards for memorization.</p><button onClick={() => { setIsGeneratingFlashcards(true); generateFlashcards(activeMaterial!.content).then(f => { setFlashcards(f); setIsGeneratingFlashcards(false); }); }} disabled={isGeneratingFlashcards} className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-blue-700 transition flex items-center gap-2 mx-auto">{isGeneratingFlashcards ? 'Generating...' : 'Create Cards'}</button></div>}</div>}
      </main>

      {activeNotification && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-right fade-in duration-300">
           <div className="bg-white rounded-xl shadow-2xl border-l-4 border-blue-500 p-4 w-80 relative flex items-start gap-4">
             <div className="bg-blue-100 p-2 rounded-full text-blue-600"><Bell className="w-5 h-5" /></div>
             <div className="flex-1">
               <h3 className="font-bold text-gray-900 text-sm">Study Time!</h3>
               <p className="text-xs text-gray-600 mt-1">{activeNotification.title}</p>
               {activeNotification.materialId && <button onClick={() => { const doc = materials.find(m => m.id === activeNotification.materialId); if (doc) { setActiveNotification(null); openMaterial(doc); }}} className="mt-2 text-[10px] bg-blue-50 text-blue-700 px-2 py-1 rounded font-bold">Open Material</button>}
             </div>
             <button onClick={() => setActiveNotification(null)} className="text-gray-300 hover:text-gray-600"><XCircle className="w-5 h-5" /></button>
           </div>
        </div>
      )}
    </div>
  );

  return view === AppView.DASHBOARD ? renderDashboard() : renderSession();
};

export default App;
