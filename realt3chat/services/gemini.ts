import { GoogleGenAI, Chat, GenerateContentResponse } from "@google/genai";

const apiKey = process.env.API_KEY || '';

// Initialize the AI client
const ai = new GoogleGenAI({ apiKey });

export const createChatSession = (history: { role: 'user' | 'model'; parts: { text: string }[] }[] = []) => {
  try {
    const chat: Chat = ai.chats.create({
      model: 'gemini-2.5-flash',
      history: history,
      config: {
        systemInstruction: "You are a helpful, expert coding assistant and general knowledge AI. You answer concisely but thoroughly. You use Markdown for formatting.",
      },
    });
    return chat;
  } catch (error) {
    console.error("Failed to create chat session:", error);
    throw error;
  }
};

export const sendMessageStream = async (
  chat: Chat,
  message: string,
  onChunk: (text: string) => void
) => {
  try {
    const resultStream = await chat.sendMessageStream({ message });
    
    for await (const chunk of resultStream) {
      const c = chunk as GenerateContentResponse;
      if (c.text) {
        onChunk(c.text);
      }
    }
  } catch (error) {
    console.error("Error in stream:", error);
    throw error;
  }
};