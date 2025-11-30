import { HarmCategory, HarmBlockThreshold } from '@google/genai';

export interface Character {
  id: string;
  name: string;
  description: string;
  systemInstruction: string;
  greeting: string; // The initial message sent by the character
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  avatarSeed: string; // Used for picsum
  tags: string[];
  visibility: 'public' | 'private';
  nsfw: boolean;
}

export interface Message {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  image?: string; // Base64 image data
}

export enum AppView {
  EXPLORE = 'EXPLORE',
  MY_CHATS = 'MY_CHATS',
  CREATE_CHARACTER = 'CREATE_CHARACTER',
  TEXT_CHAT = 'TEXT_CHAT',
  LIVE_CHAT = 'LIVE_CHAT',
}

// Safety settings types for the SDK configuration
export const UNRESTRICTED_SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];