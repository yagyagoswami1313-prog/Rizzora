import { GoogleGenAI } from "@google/genai";
import { AnalysisResult, Tone, ChatMessage, SlangTier, AppMode } from "../types";
import { SYSTEM_PROMPT } from "../constants";

export async function chatWithRizzWing(
  history: ChatMessage[],
  currentMessage: string,
  image?: { data: string; mimeType: string },
  tone: Tone = 'auto',
  slangTier: SlangTier = 'trending',
  mode: AppMode = 'chat'
): Promise<{ result?: AnalysisResult; chatMessage?: string }> {
  // Use simple process.env access - Vite will replace this due to 'define' config
  // Also check for VITE_ prefixed version for local development/Vercel
  const apiKey = (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'undefined') 
    ? process.env.GEMINI_API_KEY 
    : (import.meta as any).env?.VITE_GEMINI_API_KEY;
  
  if (!apiKey || apiKey === 'undefined' || apiKey === '') {
    throw new Error("Gemini API Key is missing. Please ensure your project is configured with a valid Google AI API Key in the AI Studio settings or VITE_GEMINI_API_KEY for Vercel.");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const instruction = `${SYSTEM_PROMPT}\n\n[USER SETTINGS]\nMode: ${mode.toUpperCase()}\nSlang Tier: ${slangTier.toUpperCase()}\nRequested Tone: ${tone.toUpperCase()}`;

  const messageParts: any[] = [{ text: currentMessage }];
  
  if (image) {
    messageParts.push({
      inlineData: {
        data: image.data,
        mimeType: image.mimeType,
      },
    });
  }

  const chatHistory = history.map(m => ({
    role: m.role as "user" | "model",
    parts: m.parts,
  }));

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [...chatHistory, { role: "user", parts: messageParts }],
    config: {
      systemInstruction: instruction,
      responseMimeType: "application/json"
    },
  });
  
  const responseText = response.text;
  
  try {
    const jsonStr = responseText?.replace(/```json\n?|```/gi, '').trim() || '{}';
    const parsed = JSON.parse(jsonStr);
    if (parsed.type === 'rizz') {
      return { result: parsed };
    } else {
      return { chatMessage: parsed.message };
    }
  } catch (e) {
    console.error("Failed to parse Gemini response", e, responseText);
    return { chatMessage: responseText };
  }
}
