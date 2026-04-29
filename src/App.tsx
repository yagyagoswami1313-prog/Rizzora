/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, ChangeEvent, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Camera, 
  Send, 
  Sparkles, 
  Upload, 
  X, 
  Check, 
  Copy, 
  RefreshCcw,
  Image as ImageIcon,
  User,
  Bot,
  LogOut,
  LayoutDashboard,
  ChevronDown
} from 'lucide-react';
import { chatWithRizzWing } from './services/geminiService';
import { AnalysisResult, Tone, ChatMessage, SlangTier, AppMode } from './types';
import { auth, signUpUser, loginUser, logout, logAnalysis, checkIfAdmin } from './lib/firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { Dashboard } from './components/Dashboard';
import { ProfileModal } from './components/ProfileModal';

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [guestName, setGuestName] = useState<string | null>(null);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<'chat' | 'dashboard'>('chat');
  const [slangTier, setSlangTier] = useState<SlangTier>('trending');
  const [isSlangOpen, setIsSlangOpen] = useState(false);
  const [isToneOpen, setIsToneOpen] = useState(false);
  const [mode, setMode] = useState<AppMode>('chat');
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Auth State
  const [isLogin, setIsLogin] = useState(true);
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Welcome message with suggestions
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      parts: [{ text: "Yo! I'm Rizzora, your personal Gen Z wingman. Throw me a screenshot or tell me what's happening. I'll help you secure that W.\n\n✨ Pro Features coming soon:\n1. Save your best plays to your profile\n2. Track relationship vibes over time\n3. Personalize your slang vocabulary" }]
    }
  ]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [inputText, setInputText] = useState('');

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [inputText]);
  const [tone, setTone] = useState<Tone>('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<{ msgIdx: number; optIdx: number } | null>(null);
  const [pendingImage, setPendingImage] = useState<{ src: string; data: string; mimeType: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const tones: { id: Tone; label: string; description: string }[] = [
    { id: 'auto', label: 'Auto', description: 'Let Rizzora decide the best vibe for you' },
    { id: 'playful', label: 'Playful', description: 'Lighthearted, teasing, and fun energy' },
    { id: 'flirt', label: 'Flirt', description: 'Charming and romantic with high tension' },
    { id: 'witty', label: 'Witty', description: 'Sharp, clever comebacks and fast thinking' },
    { id: 'bold', label: 'Bold', description: 'Direct, confident, and no hesitation' },
    { id: 'dirty', label: 'Dirty', description: 'Risqué and suggestive (use with caution)' },
    { id: 'savage', label: 'Savage', description: 'Sharp roasts and aggressive "alpha" energy' },
    { id: 'serious', label: 'Serious', description: 'Grounded, sincere, and direct communication' },
  ];

  const slangTiers: { id: SlangTier; label: string; icon: string }[] = [
    { id: 'normie', label: 'Normie', icon: '🍃' },
    { id: 'trending', label: 'Trending', icon: '🔥' },
    { id: 'brainrot', label: 'Max Brainrot', icon: '💀' },
  ];

  // Get recommended tone from last message
  const lastMessage = [...messages].reverse().find(m => m.role === 'model' && m.result?.recommendedTone);
  const recommendedToneId = lastMessage?.result?.recommendedTone;

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        setPendingImage({
          src: reader.result as string,
          data: base64,
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const adminStatus = await checkIfAdmin(u.uid);
        setIsAdmin(adminStatus || u.email === 'yagyagoswami1313@gmail.com');
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleSend = async () => {
    if (!inputText.trim() && !pendingImage) return;
    if (!user && !guestName) return;

    const userMsg: ChatMessage = {
      role: 'user',
      parts: [{ text: inputText }],
      image: pendingImage || undefined
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputText('');
    setPendingImage(null);
    setLoading(true);
    setError(null);

    try {
      const response = await chatWithRizzWing(
        messages, 
        userMsg.parts[0].text || (pendingImage ? "Analyze this screenshot for me." : ""), 
        userMsg.image,
        tone,
        slangTier,
        mode
      );

      const modelMsg: ChatMessage = {
        role: 'model',
        parts: [{ text: response.chatMessage || (response.result ? "I've got the perfect play for you. Check this out:" : "Bet. Here is the rizz:") }],
        result: response.result
      };

      setMessages(prev => [...prev, modelMsg]);

      // Log to Firebase
      if (response.result && user && user.uid) {
        try {
          await logAnalysis(
            user.uid, 
            user.email || 'anonymous', 
            pendingImage && inputText ? 'both' : pendingImage ? 'image' : 'text',
            tone,
            response.result.bestReply
          );
        } catch (e) {
          console.error(e);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The rizz machine broke. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, msgIdx: number, optIdx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex({ msgIdx, optIdx });
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const resetChat = () => {
    setMessages([
      {
        role: 'model',
        parts: [{ text: "Yo! We're starting fresh. What's the new sitch? Upload a screen or type it out." }]
      }
    ]);
    setPendingImage(null);
    setInputText('');
    setTone('auto');
    setSlangTier('trending');
    setMode('chat');
  };

  if (!authReady) {
    return (
      <div className="h-screen bg-nebula-deep flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-nebula-violet border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const handleAuth = async (e: any) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthenticating(true);
    
    try {
      if (isLogin) {
        await loginUser(authEmail, authPass);
      } else {
        if (!authUsername.trim()) throw new Error('Username is required');
        await signUpUser(authEmail, authPass, authUsername);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed');
    } finally {
      setIsAuthenticating(false);
    }
  };

  if (!user && !guestName) {
    return (
      <div className="flex flex-col h-screen bg-[#03030b] text-white font-sans selection:bg-nebula-violet/30 overflow-hidden items-center justify-center p-6 text-center grain">
        <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <div className="absolute top-[20%] left-[10%] w-[40vw] h-[40vw] bg-nebula-violet/10 mix-blend-screen rounded-full blur-[120px] animate-pulse" />
          <div className="absolute bottom-[10%] right-[10%] w-[30vw] h-[30vw] bg-nebula-teal/10 mix-blend-screen rounded-full blur-[100px]" />
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 max-w-md w-full p-10 glass rounded-[2rem] shadow-2xl"
        >
          <div className="w-16 h-16 rounded-2xl glass-dark text-nebula-violet flex items-center justify-center mx-auto mb-8 shadow-[0_0_30px_rgba(168,85,247,0.2)]">
            <Sparkles className="w-8 h-8 drop-shadow-[0_0_10px_rgba(168,85,247,0.8)]" />
          </div>
          <p className="text-nebula-teal text-[10px] font-black uppercase tracking-[0.4em] mb-4 text-glow-teal opacity-80">Rizzora OS // v2.0</p>
          <h1 className="text-4xl font-black font-display tracking-tight mb-8 text-transparent bg-clip-text bg-gradient-to-br from-white via-white/80 to-white/20 drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]">Rizzora</h1>
          
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              if (showAdminLogin) {
                handleAuth(e);
              } else {
                if (authUsername.trim()) setGuestName(authUsername);
              }
            }} 
            className="space-y-4 text-left relative z-20"
          >
            <div>
              <label className="block text-[10px] font-black uppercase tracking-widest text-white/50 mb-2">Identifier</label>
              <input 
                type="text" 
                value={authUsername}
                onChange={e => setAuthUsername(e.target.value)}
                className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-nebula-violet focus:bg-white/[0.05] transition-all backdrop-blur-md"
                placeholder="What should I call you?"
                required
              />
            </div>

            {showAdminLogin && (
              <>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-white/50 mb-2">Email (Admin)</label>
                  <input 
                    type="email" 
                    value={authEmail}
                    onChange={e => setAuthEmail(e.target.value)}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-nebula-violet focus:bg-white/[0.05] transition-all backdrop-blur-md"
                    placeholder="operator@sys.com"
                    required={showAdminLogin}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-white/50 mb-2">Password</label>
                  <input 
                    type="password" 
                    value={authPass}
                    onChange={e => setAuthPass(e.target.value)}
                    className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-nebula-violet focus:bg-white/[0.05] transition-all backdrop-blur-md"
                    placeholder="••••••••"
                    required={showAdminLogin}
                  />
                </div>
              </>
            )}

            {authError && showAdminLogin && (
              <p className="text-nebula-rose text-xs font-medium text-center bg-nebula-rose/10 py-2 rounded-lg border border-nebula-rose/20">
                {authError}
              </p>
            )}

            <button 
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-4 mt-2 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 shadow-[0_0_20px_rgba(255,255,255,0.1)]"
            >
              {isAuthenticating ? 'Processing...' : (showAdminLogin ? 'Initialize Override' : 'Enter System')}
            </button>
          </form>

          <div className="mt-8 flex flex-col items-center gap-4 relative z-20">
            <button 
              onClick={() => setShowAdminLogin(!showAdminLogin)}
              className="text-[10px] text-white/20 hover:text-white/60 uppercase tracking-[0.2em] font-bold transition-colors"
            >
              {showAdminLogin ? 'Return to Standard Access' : 'Override Sequence'}
            </button>
            <span className="text-[10px] font-black uppercase tracking-[0.4em] bg-gradient-to-r from-nebula-violet to-nebula-teal bg-clip-text text-transparent pt-2">Cooked by Yagya</span>
          </div>
        </motion.div>
      </div>
    );
  }

  if (view === 'dashboard' && isAdmin) {
    return <Dashboard onBack={() => setView('chat')} />;
  }

  return (
    <div className="flex flex-col h-screen bg-nebula-deep text-white font-sans selection:bg-nebula-violet/30 overflow-hidden grain">
      {/* Mystic Nebula Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-nebula-violet/10 mix-blend-screen rounded-[100%] blur-[150px] animate-pulse" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-nebula-teal/10 mix-blend-screen rounded-[100%] blur-[120px]" />
      </div>

      {/* Cyberpunk Header */}
      <header className="relative z-50 flex items-center justify-between px-4 sm:px-6 py-4 sm:py-6 bg-white/[0.01] backdrop-blur-3xl border-b border-white/[0.05]">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="relative group">
            <div className="absolute inset-0 bg-nebula-violet/50 rounded-xl sm:rounded-2xl blur-xl group-hover:blur-2xl transition-all opacity-0 group-hover:opacity-100"></div>
            <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl glass flex items-center justify-center shadow-2xl">
              <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-nebula-violet drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
            </div>
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-white/90 to-white/50 drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">
              RIZZORA
            </h1>
            <div className="flex items-center gap-2 opacity-60">
               <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-[0.4em] text-nebula-teal drop-shadow-[0_0_8px_rgba(45,212,191,0.8)]">By YAGYA</span>
               <div className="w-1.5 h-1.5 bg-nebula-teal rounded-full animate-[pulse_2s_ease-in-out_infinite] shadow-[0_0_8px_rgba(45,212,191,0.6)]"></div>
               <span className="text-[8px] font-black uppercase tracking-[0.4em] text-nebula-rose">Live</span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2 lg:gap-3">
          {isAdmin && (
            <button 
              onClick={() => setView('dashboard')}
              className="p-2 sm:p-3 glass rounded-full sm:rounded-2xl hover:bg-white/10 transition-all group scale-90 sm:scale-100"
              title="Dashboard"
            >
              <LayoutDashboard className="w-4 h-4 sm:w-5 sm:h-5 text-white/40 group-hover:text-nebula-violet transition-colors" />
            </button>
          )}
          <button 
            onClick={resetChat}
            className="p-2 sm:p-3 glass rounded-full sm:rounded-2xl hover:bg-white/10 transition-all group scale-90 sm:scale-100"
            title="Reset"
          >
            <RefreshCcw className="w-4 h-4 sm:w-5 sm:h-5 text-white/40 group-hover:text-nebula-teal transition-colors" />
          </button>
          <div className="h-6 sm:h-8 w-[1px] bg-white/10 mx-1 sm:mx-2"></div>
          <div className="flex items-center gap-2 sm:gap-3 glass rounded-full sm:rounded-2xl pl-3 sm:pl-4 pr-1 sm:pr-1.5 py-1 sm:py-1.5">
             <span className="text-[10px] sm:text-[11px] font-bold tracking-widest text-white/50 hidden md:inline uppercase">{user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || guestName?.split(' ')[0]}</span>
             <button 
               onClick={() => user && setShowProfile(true)}
               className="relative group/avatar"
               disabled={!user}
             >
               {user?.photoURL ? (
                 <img src={user.photoURL} alt="" className="w-6 h-6 sm:w-8 sm:h-8 rounded-full sm:rounded-xl border border-white/20 object-cover group-hover/avatar:border-nebula-violet transition-all" />
               ) : (
                 <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full sm:rounded-xl border border-white/20 bg-nebula-violet/20 flex items-center justify-center text-[10px] sm:text-xs font-black text-white/70 uppercase group-hover/avatar:border-nebula-violet transition-all">
                   {(user?.displayName || user?.email || guestName || '?')[0]}
                 </div>
               )}
               {user && (
                 <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-nebula-violet rounded-full border-2 border-nebula-deep opacity-0 group-hover/avatar:opacity-100 transition-opacity" />
               )}
             </button>
             <button onClick={() => { logout(); setGuestName(null); setMessages([]); }} className="p-1 sm:p-1.5 hover:text-nebula-rose transition-colors text-white/40 glass rounded-full">
               <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
             </button>
          </div>
        </div>
      </header>

      {/* Top Scenario Switcher - Segmented Control */}
      <div className="relative z-40 bg-[#050505]/95 backdrop-blur-2xl border-b border-[#1f1f1f] py-3 sm:py-4">
        <div className="max-w-3xl mx-auto flex flex-col items-center gap-2">
           <div className="flex justify-center p-1 rounded-xl bg-zinc-900/50 border border-[#1f1f1f] backdrop-blur-3xl shadow-inner mt-1">
              {[
                { id: 'chat', label: 'General', color: 'white' },
                { id: 'ghost', label: 'Ghost', color: 'nebula-violet' },
                { id: 'story', label: 'Story', color: 'nebula-teal' },
                { id: 'analyze', label: 'Analyze', color: 'nebula-rose' }
              ].map((m) => (
                <button 
                  key={m.id}
                  onClick={() => setMode(m.id as AppMode)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-[9px] sm:text-[10px] font-bold uppercase tracking-widest transition-all duration-300 relative ${
                    mode === m.id 
                      ? m.id === 'chat' 
                        ? 'bg-zinc-100 text-black shadow-sm' 
                        : `bg-${m.color} text-${m.id === 'story' ? 'black' : 'white'} shadow-md shadow-${m.color}/20`
                      : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50'
                  }`}
                >
                  <span className="relative z-10">{m.label}</span>
                </button>
              ))}
           </div>
        </div>
      </div>

      {/* Cleaner Message Area with Fading Masks */}
      <div className="flex-1 relative z-10 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none z-20 bg-gradient-to-b from-nebula-deep via-transparent to-transparent h-8 sm:h-12 opacity-80" />
        <div className="absolute bottom-0 left-0 right-0 pointer-events-none z-20 bg-gradient-to-t from-nebula-deep via-transparent to-transparent h-8 sm:h-12 opacity-80" />
        
        <div className="h-full overflow-y-auto px-4 sm:px-8 md:px-32 lg:px-64 py-6 sm:py-12 space-y-6 sm:space-y-10 custom-scrollbar scroll-smooth">
          {messages.map((msg, msgIdx) => (
          <motion.div 
            key={msgIdx}
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} w-full`}
          >
            <div className={`max-w-[100%] sm:max-w-[80%] flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <motion.div 
                className={`p-4 sm:p-5 rounded-2xl sm:rounded-[2rem] border backdrop-blur-3xl transition-all duration-500 shadow-2xl ${
                msg.role === 'user' 
                  ? 'bg-white/[0.05] border-white/10 text-white rounded-br-sm' 
                  : 'bg-[#0a0a14]/80 border-[#1f1f2e] text-white/90 rounded-bl-sm relative overflow-hidden'
              }`}>
                {msg.role === 'model' && (
                   <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-nebula-violet via-nebula-teal to-nebula-rose" />
                )}
                {msg.image && (
                  <div className="mb-3 rounded-xl sm:rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
                    <img src={msg.image.src} alt="Screenshot" className="max-w-full h-auto" />
                  </div>
                )}
                {msg.parts.map((p, i) => (
                  <p key={i} className={`leading-relaxed font-medium ${msg.role === 'user' ? 'text-[15px]' : 'text-[15px] sm:text-[17px] pl-2 sm:pl-4 text-white/80'}`}>
                    {p.text}
                  </p>
                ))}
              </motion.div>

              {msg.result && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 }}
                  className="w-full space-y-4 mt-6 sm:mt-8"
                >
                  {/* Unified Result Panel */}
                  <div className="w-full space-y-4 mt-2 sm:mt-4">
                    <motion.div 
                      initial={{ x: -20, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: 0.3 }}
                      className="p-6 sm:p-10 rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-br from-nebula-violet/20 via-nebula-teal/10 to-nebula-rose/20 border border-white/10 shadow-[0_32px_64px_-16px_rgba(168,85,247,0.3)] relative overflow-hidden group backdrop-blur-3xl"
                    >
                      <div className="absolute inset-0 bg-white/[0.02] mix-blend-overlay opacity-50 group-hover:opacity-100 transition-opacity duration-1000" />
                      
                      <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-6 sm:mb-8">
                           <div className="w-2 h-2 rounded-full bg-nebula-violet animate-pulse shadow-[0_0_10px_rgba(168,85,247,0.8)]"></div>
                           <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-[0.4em] text-white/50 font-display">Primary Vector</span>
                           {msg.result.recommendedTone && (
                             <span className="ml-auto text-[9px] bg-nebula-amber/20 border border-nebula-amber/50 text-nebula-amber px-2.5 py-1 rounded-full font-black uppercase tracking-widest shadow-[0_0_15px_rgba(245,158,11,0.3)]">
                               AI TONE: {tones.find(t => t.id === msg.result?.recommendedTone)?.label}
                             </span>
                           )}
                        </div>

                        <p className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-8 sm:mb-10 leading-tight drop-shadow-2xl font-display">
                          {msg.result.bestReply}
                        </p>
                        
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-t border-white/10 pt-6 sm:pt-8 bg-black/20 -mx-6 sm:-mx-10 -mb-6 sm:-mb-10 px-6 sm:px-10 pb-6 sm:pb-10">
                          <div className="flex flex-col gap-2">
                            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-white/40">Analysis Breakdown</span>
                            <p className="text-[13px] sm:text-[14px] text-white/60 max-w-sm leading-relaxed font-medium">
                              {msg.result.whyItWorks}
                            </p>
                          </div>
                          <button 
                            onClick={() => copyToClipboard(msg.result!.bestReply, msgIdx, -1)}
                            className={`px-6 sm:px-8 py-3 sm:py-4 rounded-full font-black text-[12px] sm:text-[13px] uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 shadow-2xl flex items-center justify-center gap-2 sm:gap-3 ${
                              copiedIndex?.msgIdx === msgIdx && copiedIndex?.optIdx === -1 
                                ? 'bg-nebula-teal text-nebula-deep shadow-[0_0_30px_rgba(45,212,191,0.4)]' 
                                : 'bg-white text-black hover:bg-white/90 shadow-[0_0_30px_rgba(255,255,255,0.2)]'
                            }`}
                          >
                            {copiedIndex?.msgIdx === msgIdx && copiedIndex?.optIdx === -1 ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-4 h-4" />
                                <span>Copy Text</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </motion.div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                      {msg.result.moreOptions.map((opt, optIdx) => (
                        <motion.div 
                          key={optIdx} 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.4 + (optIdx * 0.1) }}
                          className="px-6 sm:px-8 py-5 sm:py-6 rounded-2xl sm:rounded-[2rem] bg-white/[0.02] border border-white/[0.05] hover:border-nebula-violet/30 hover:bg-white/[0.04] transition-all duration-300 flex items-center justify-between group/opt backdrop-blur-md overflow-hidden relative cursor-pointer"
                          onClick={() => copyToClipboard(opt.text, msgIdx, optIdx)}
                        >
                          <div className="absolute inset-0 bg-gradient-to-r from-nebula-violet/0 via-nebula-violet/5 to-transparent -translate-x-full group-hover/opt:translate-x-full transition-transform duration-1000" />
                          <div className="flex flex-col relative z-10">
                            <span className="text-[10px] sm:text-[11px] uppercase font-black tracking-[0.3em] text-white/30 mb-1 sm:mb-1.5 group-hover/opt:text-nebula-teal transition-colors duration-500 font-display">ALT: {opt.vibe}</span>
                            <p className="text-[14px] sm:text-[15px] font-medium text-white/70 group-hover/opt:text-white transition-colors duration-500">{opt.text}</p>
                          </div>
                          <div
                            className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl transition-all duration-500 relative z-10 ${
                              copiedIndex?.msgIdx === msgIdx && copiedIndex?.optIdx === optIdx 
                                ? 'bg-nebula-teal/20 text-nebula-teal shadow-[0_0_15px_rgba(45,212,191,0.3)]' 
                                : 'bg-white/[0.03] text-white/30 group-hover/opt:bg-white/[0.08] group-hover/opt:text-white group-hover/opt:shadow-xl'
                            }`}
                          >
                            <AnimatePresence mode="wait">
                              {copiedIndex?.msgIdx === msgIdx && copiedIndex?.optIdx === optIdx ? (
                                <motion.div
                                  key="check"
                                  initial={{ scale: 0.5, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  exit={{ scale: 0.5, opacity: 0 }}
                                >
                                  <Check className="w-4 h-4" />
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="copy"
                                  initial={{ scale: 0.8, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  exit={{ scale: 0.8, opacity: 0 }}
                                >
                                  <Copy className="w-4 h-4" />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </motion.div>
                      ))}
                    </div>

                    {msg.result.optionalTip && (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6 }}
                        className="p-6 sm:p-8 bg-white/[0.01] rounded-2xl sm:rounded-[2rem] border border-white/[0.05] backdrop-blur-xl flex items-start gap-4 sm:gap-6"
                      >
                        <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-white/40 mt-1" />
                        <div className="flex flex-col gap-1.5 sm:gap-2">
                           <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30 font-display">System Tip</span>
                           <p className="text-[13px] sm:text-[14px] text-white/60 leading-relaxed font-medium">{msg.result.optionalTip}</p>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        ))}
        {loading && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex justify-start">
             <div className="relative bg-white/[0.02] backdrop-blur-3xl px-8 py-5 rounded-[2.5rem] border border-white/[0.08] flex items-center gap-6 shadow-2xl overflow-hidden">
               {/* Background Glow */}
               <motion.div 
                 animate={{ 
                   scale: [1, 1.2, 1],
                   opacity: [0.2, 0.4, 0.2]
                 }}
                 transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                 className="absolute inset-0 bg-gradient-to-r from-nebula-violet/10 via-nebula-teal/10 to-nebula-rose/10 blur-[40px]"
               />

               {/* Stylized AI Face Character */}
               <div className="relative w-12 h-12 flex items-center justify-center">
                 <motion.div 
                   animate={{ 
                     y: [0, -4, 0],
                     boxShadow: [
                       '0 0 0px rgba(168,85,247,0)',
                       '0 0 20px rgba(168,85,247,0.2)',
                       '0 0 0px rgba(168,85,247,0)'
                     ]
                   }}
                   transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                   className="relative w-10 h-10 rounded-2xl bg-white/[0.05] border border-white/10 flex flex-col items-center justify-center shadow-inner backdrop-blur-md"
                 >
                   <div className="flex gap-2 mb-1">
                      <motion.div 
                        animate={{ scaleY: [1, 0.1, 1] }} 
                        transition={{ duration: 3, repeat: Infinity, repeatDelay: 1.5 }}
                        className="w-2 h-2 bg-nebula-teal rounded-full shadow-[0_0_8px_rgba(45,212,191,0.6)]"
                      />
                      <motion.div 
                        animate={{ scaleY: [1, 0.1, 1] }} 
                        transition={{ duration: 3, repeat: Infinity, repeatDelay: 1.5 }}
                        className="w-2 h-2 bg-nebula-teal rounded-full shadow-[0_0_8px_rgba(45,212,191,0.6)]"
                      />
                   </div>
                   <motion.div 
                     animate={{ 
                       width: [12, 16, 12],
                       opacity: [0.3, 0.6, 0.3]
                     }}
                     transition={{ duration: 4, repeat: Infinity }}
                     className="h-[1.5px] bg-white rounded-full"
                   />
                 </motion.div>
                 
                 {/* Orbiting Data Particles */}
                 <motion.div 
                   animate={{ rotate: 360 }}
                   transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                   className="absolute inset-0"
                 >
                   <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-1 bg-nebula-rose rounded-full blur-[1px]"></div>
                 </motion.div>
                 <motion.div 
                   animate={{ rotate: -360 }}
                   transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                   className="absolute inset-[-8px]"
                 >
                   <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-nebula-violet rounded-full blur-[1px] opacity-40"></div>
                 </motion.div>
               </div>

               {/* Progress Text */}
               <div className="flex flex-col gap-1.5 z-10">
                 <div className="relative">
                   <span className="text-white text-[11px] font-black uppercase tracking-[0.4em] font-display">
                     Decrypting Aura
                   </span>
                   <motion.div 
                     animate={{ x: ['-100%', '200%'] }}
                     transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                     className="absolute inset-0 bg-gradient-to-r from-transparent via-nebula-teal/30 to-transparent skew-x-12"
                   />
                 </div>
                 <div className="flex items-center gap-1">
                   <motion.div 
                     animate={{ width: [20, 60, 40] }}
                     transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                     className="h-1 bg-nebula-violet/20 rounded-full overflow-hidden"
                   >
                     <motion.div 
                       animate={{ x: [-40, 60] }}
                       transition={{ duration: 1.5, repeat: Infinity }}
                       className="w-full h-full bg-nebula-violet"
                     />
                   </motion.div>
                   <div className="flex gap-1">
                     {[0, 1, 2].map((i) => (
                        <motion.div
                          key={i}
                          animate={{ opacity: [0.2, 1, 0.2] }}
                          transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
                          className="w-1 h-1 bg-nebula-teal rounded-full"
                        />
                      ))}
                   </div>
                 </div>
               </div>
             </div>
          </motion.div>
        )}
        {error && (
           <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex justify-center mt-4">
             <div className="bg-nebula-rose/10 border border-nebula-rose/30 backdrop-blur-xl px-6 py-4 rounded-2xl text-center shadow-2xl">
                <span className="text-nebula-rose uppercase font-black text-[10px] tracking-widest mb-1 block">Connection Failed</span>
                <span className="text-white/80 text-[13px] font-medium">{error}</span>
             </div>
           </motion.div>
        )}
        <div ref={messagesEndRef} className="h-10" />
      </div>

      <AnimatePresence>
        {showProfile && user && (
          <ProfileModal 
            user={user} 
            onClose={() => setShowProfile(false)} 
            onUpdate={() => {
              // Firebase Auth state change will trigger re-render, 
              // but we can manually force a local user refresh if needed or just rely on state
            }}
          />
        )}
      </AnimatePresence>
    </div>

    {/* Unified Command Center */}
      <footer className="relative z-50 px-4 pb-6 sm:pb-10 pt-2">
        <div className="max-w-3xl mx-auto flex flex-col gap-4">
          
          {/* Quick Suggestions Pills */}
          {mode !== 'chat' && (
            <div className="flex flex-col items-center gap-3 mb-1">
              <button 
                onClick={() => setShowSuggestions(!showSuggestions)}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.02] border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/50 hover:text-white/80 hover:bg-white/[0.05] transition-all"
              >
                {showSuggestions ? <ChevronDown className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                {showSuggestions ? 'Close Prompts' : 'View Prompts'}
              </button>
              
              <AnimatePresence>
                {showSuggestions && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0, y: 10 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: 10 }}
                    className="flex flex-wrap justify-center gap-2 px-4 overflow-hidden"
                  >
                    {mode === 'ghost' && [
                      "1 Week Silence",
                      "Left on Read",
                      "Dying Energy",
                      "Absurd Check-in",
                      "Always Busy",
                      "Just Emojis",
                      "Random 2AM Text",
                      "Likes but ignores",
                      "Dry AF"
                    ].map(txt => (
                      <button 
                        key={txt}
                        onClick={() => { setInputText(txt); setShowSuggestions(false); }}
                        className="px-4 py-2 rounded-full bg-white/[0.02] border border-white/10 text-[10px] font-black text-white/40 hover:text-nebula-violet hover:border-nebula-violet/30 hover:bg-nebula-violet/5 transition-all duration-300"
                      >
                        {txt}
                      </button>
                    ))}
                    {mode === 'story' && [
                      "Gym Story",
                      "Food Pic",
                      "Mirror Shot",
                      "Pet Story",
                      "Music Flow",
                      "Travel/Vacation",
                      "Out with Friends",
                      "OOTD / Fit Check",
                      "Late Night Drive",
                      "Coffee Shop"
                    ].map(txt => (
                      <button 
                        key={txt}
                        onClick={() => { setInputText(txt); setShowSuggestions(false); }}
                        className="px-4 py-2 rounded-full bg-white/[0.02] border border-white/10 text-[10px] font-black text-white/40 hover:text-nebula-teal hover:border-nebula-teal/30 hover:bg-nebula-teal/5 transition-all duration-300"
                      >
                        {txt}
                      </button>
                    ))}
                    {mode === 'analyze' && [
                      "Analyze Outfit",
                      "Vibe Check",
                      "How to improve?",
                      "What does this photo say?",
                      "Room Setup",
                      "Rate the Aesthetic",
                      "First Impressions?",
                      "Dating Profile Material?",
                      "Roast My Fit"
                    ].map(txt => (
                      <button 
                        key={txt}
                        onClick={() => { setInputText(txt); setShowSuggestions(false); }}
                        className="px-4 py-2 rounded-full bg-white/[0.02] border border-white/10 text-[10px] font-black text-white/40 hover:text-nebula-rose hover:border-nebula-rose/30 hover:bg-nebula-rose/5 transition-all duration-300"
                      >
                        {txt}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Control Strip */}
          <div className="flex justify-center gap-3 px-4">
            {/* Slang Tier Selector */}
            <div className="relative group flex-1 sm:flex-initial">
              <button 
                onClick={() => { setIsSlangOpen(!isSlangOpen); setIsToneOpen(false); }}
                className="w-full sm:w-[150px] flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3 bg-white/[0.02] backdrop-blur-3xl rounded-3xl border border-white/10 text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white/80 hover:bg-white/[0.05] transition-all"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="text-xs sm:text-sm">{slangTiers.find(s => s.id === slangTier)?.icon}</span>
                  <span className="hidden sm:inline truncate">{slangTiers.find(s => s.id === slangTier)?.label}</span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 transition-transform duration-500 ${isSlangOpen ? 'rotate-180' : ''}`} />
              </button>
              
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                 <span className="text-[8px] font-medium text-white/20 uppercase tracking-[0.2em]">Slang: {slangTier}</span>
              </div>

              <AnimatePresence>
                {isSlangOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setIsSlangOpen(false)} />
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: -8, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute bottom-full left-0 mb-2 w-48 bg-[#0c0c14] border border-white/10 rounded-2xl shadow-2xl p-1.5 z-20 backdrop-blur-3xl"
                    >
                      {slangTiers.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => { setSlangTier(s.id); setIsSlangOpen(false); }}
                          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                            slangTier === s.id ? 'bg-white text-black' : 'text-white/40 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          <span className="text-base">{s.icon}</span>
                          <span>{s.label}</span>
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Tone Selector */}
            <div className="relative group flex-1 sm:flex-initial">
              <button 
                onClick={() => { setIsToneOpen(!isToneOpen); setIsSlangOpen(false); }}
                className="w-full sm:w-[150px] flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3 bg-white/[0.02] backdrop-blur-3xl rounded-3xl border border-white/10 text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white/80 hover:bg-white/[0.05] transition-all"
              >
                <span className="truncate">Vibe: {tones.find(t => t.id === tone)?.label}</span>
                <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 transition-transform duration-500 ${isToneOpen ? 'rotate-180' : ''}`} />
              </button>

              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                 <span className="text-[8px] font-medium text-white/20 uppercase tracking-[0.2em]">{tones.find(t => t.id === tone)?.description}</span>
              </div>

              <AnimatePresence>
                {isToneOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setIsToneOpen(false)} />
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: -8, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute bottom-full right-0 mb-2 w-64 bg-[#0c0c14] border border-white/10 rounded-2xl shadow-2xl p-2 z-20 backdrop-blur-3xl"
                    >
                      <div className="grid grid-cols-1 gap-1">
                        {tones.map((t) => {
                          const isRecommended = recommendedToneId === t.id;
                          return (
                            <button
                              key={t.id}
                              onClick={() => { setTone(t.id); setIsToneOpen(false); }}
                              className={`w-full text-left px-4 py-3 rounded-xl transition-all ${
                                tone === t.id ? 'bg-white text-black' : 'text-white/40 hover:bg-white/5 hover:text-white'
                              }`}
                            >
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-[10px] font-black uppercase tracking-widest">{t.label}</span>
                                {isRecommended && (
                                  <span className="text-[8px] bg-nebula-violet px-1.5 py-0.5 rounded text-white uppercase font-black">AI Recommended</span>
                                )}
                              </div>
                              <p className={`text-[9px] font-medium leading-tight ${tone === t.id ? 'text-black/60' : 'text-white/30'}`}>
                                {t.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Input Pod - Floating Aesthetic */}
          <div className="relative group px-1 sm:px-4">
            <div className="absolute -inset-2 bg-gradient-to-r from-nebula-violet/20 via-nebula-teal/20 to-nebula-rose/20 rounded-[3rem] blur-2xl opacity-0 group-focus-within:opacity-100 transition-all duration-1000"></div>
            <div className="relative bg-[#080810] border border-white/[0.08] rounded-[2rem] sm:rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.9)] overflow-hidden transition-all duration-500 group-focus-within:border-white/[0.15] group-focus-within:scale-[1.005]">
              
              {pendingImage && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  className="px-6 sm:px-8 py-4 sm:py-6 border-b border-white/5 bg-white/[0.02]"
                >
                  <div className="inline-flex items-center gap-3 sm:gap-4 bg-white/[0.05] p-2 pr-3 sm:pr-4 rounded-xl sm:rounded-2xl border border-white/10">
                    <img src={pendingImage.src} className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg sm:rounded-xl object-cover border-2 border-white/20 shadow-2xl" />
                    <div className="flex flex-col">
                       <span className="text-[8px] sm:text-[10px] font-black text-white/20 uppercase tracking-[0.2em] mb-0.5 sm:mb-1">Visual Input</span>
                       <span className="text-[9px] sm:text-[11px] font-bold text-white/60">Screenshot.png</span>
                    </div>
                    <button onClick={() => setPendingImage(null)} className="ml-2 sm:ml-4 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/5 hover:bg-red-500/20 hover:text-red-400 flex items-center justify-center transition-all">
                      <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>
                </motion.div>
              )}

              <div className="flex items-center px-4 sm:px-6 py-2 sm:py-4 gap-1 sm:gap-2">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center text-white/20 hover:text-nebula-teal hover:bg-white/5 rounded-xl sm:rounded-2xl transition-all"
                >
                  {pendingImage ? <RefreshCcw className="w-4 h-4 sm:w-5 sm:h-5 animate-spin-slow" /> : <Camera className="w-5 h-5 sm:w-6 sm:h-6" />}
                </button>
                <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                
                <textarea 
                  ref={textareaRef}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder={
                    mode === 'ghost' ? "The last text..." : 
                    mode === 'story' ? "What's in the story?" : 
                    mode === 'analyze' ? "What do you want to know about this image?" :
                    "Drop the chat logs..."
                  }
                  className="flex-1 bg-transparent py-3 sm:py-4 px-2 sm:px-4 focus:outline-none text-white/90 placeholder:text-white/5 resize-none max-h-32 sm:max-h-48 min-h-[44px] sm:min-h-[56px] text-[14px] sm:text-[16px] leading-relaxed custom-scrollbar"
                  rows={1}
                />
                
                <button 
                  onClick={handleSend}
                  disabled={loading || (!inputText.trim() && !pendingImage)}
                  className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center bg-white text-black rounded-xl sm:rounded-2xl hover:scale-110 active:scale-90 disabled:opacity-5 transition-all shadow-xl shadow-white/10"
                >
                  {loading ? (
                    <RefreshCcw className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 0px;
        }
        .custom-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        @keyframes float {
          0% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(2deg); }
          100% { transform: translateY(0px) rotate(0deg); }
        }
      `}</style>
    </div>
  );
}
