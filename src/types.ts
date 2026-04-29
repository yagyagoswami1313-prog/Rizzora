export interface ReplyOption {
  vibe: string;
  text: string;
}

export interface AnalysisResult {
  type: 'rizz';
  vibeCheck: string;
  bestReply: string;
  moreOptions: ReplyOption[];
  whyItWorks: string;
  recommendedTone?: Tone;
  optionalTip?: string;
}

export type AppMode = 'chat' | 'ghost' | 'story' | 'analyze';

export type Tone = 'auto' | 'playful' | 'serious' | 'bold' | 'witty' | 'flirt' | 'dirty' | 'savage';

export type SlangTier = 'normie' | 'trending' | 'brainrot';

export interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
  result?: AnalysisResult;
  image?: { data: string; mimeType: string; src: string };
}
