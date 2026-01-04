
// Fixed: Using correct imports and following @google/genai guidelines
import { GoogleGenAI, Type, FunctionDeclaration, GenerateContentResponse } from "@google/genai";
import { QuizQuestion, Flashcard } from "../types";

// Fixed: Initializing client directly with process.env.API_KEY as per guidelines
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateSummary = async (text: string): Promise<string> => {
  if (!text) return "No content to summarize.";
  
  try {
    // Fixed: Using gemini-3-flash-preview for basic text tasks
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `You are an expert academic tutor. Analyze the following study material and provide a comprehensive summary. 
      
      Structure the summary with:
      1. A high-level overview (2-3 sentences).
      2. Key Concepts (bullet points with definitions).
      3. Important Dates/Figures (if applicable).
      4. A "Why this matters" conclusion.
      
      Format the output in clean Markdown.
      
      Study Material:
      ${text.substring(0, 100000)}
      `,
    });
    return response.text || "Failed to generate summary.";
  } catch (error) {
    console.error("Summary error:", error);
    return "An error occurred while generating the summary. Please try again.";
  }
};

export const syncReminderToCalendar = async (reminder: { title: string; date: string; materialTitle?: string }): Promise<boolean> => {
  const calendarTool: FunctionDeclaration = {
    name: 'createCalendarEvent',
    parameters: {
      type: Type.OBJECT,
      description: 'Creates a Google Calendar event for a study session.',
      properties: {
        summary: { type: Type.STRING, description: 'Title of the event' },
        description: { type: Type.STRING, description: 'Detailed description of the study topic' },
        startTime: { type: Type.STRING, description: 'ISO 8601 formatted start time' },
        endTime: { type: Type.STRING, description: 'ISO 8601 formatted end time (usually 1 hour after start)' },
      },
      required: ['summary', 'description', 'startTime', 'endTime'],
    },
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `The student wants to schedule a study session for "${reminder.title}" ${reminder.materialTitle ? `using the material "${reminder.materialTitle}"` : ''} on ${reminder.date}. 
      Use the createCalendarEvent tool to sync this to their Google Calendar.`,
      config: {
        tools: [{ functionDeclarations: [calendarTool] }],
      },
    });

    if (response.functionCalls && response.functionCalls.length > 0) {
      console.debug("Calendar Function Call generated:", response.functionCalls[0]);
      // In a real app, this is where you'd call the Google Calendar API with the extracted args
      return true;
    }
    return false;
  } catch (error) {
    console.error("Calendar sync error:", error);
    return false;
  }
};

export const generateQuiz = async (text: string, chatContext?: string): Promise<QuizQuestion[]> => {
  if (!text) return [];

  // Fixed: Defined schema using Type enum as per guidelines
  const schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        question: { type: Type.STRING },
        options: { 
          type: Type.ARRAY, 
          items: { type: Type.STRING },
        },
        correctAnswerIndex: { type: Type.INTEGER, description: "Index of the correct option (0-3)" },
        explanation: { type: Type.STRING, description: "Explanation of why the answer is correct" }
      },
      required: ["question", "options", "correctAnswerIndex", "explanation"],
    }
  };

  let prompt = `Create a difficult, exam-style multiple choice quiz (20 questions) based EXCLUSIVELY on the educational content of the provided text.`;

  if (chatContext && chatContext.trim().length > 0) {
    const recentChat = chatContext.length > 30000 ? chatContext.slice(-30000) : chatContext;
    prompt += `
    
    IMPORTANT: The student has been discussing specific topics with a tutor. 
    The following is the recent chat history. You MUST PRIORITIZE questions related to the topics discussed recently in this chat:
    
    --- START OF CHAT HISTORY ---
    ${recentChat}
    --- END OF CHAT HISTORY ---
    `;
  }

  prompt += `
      Rules:
      1. Generate exactly 20 questions.
      2. Questions must be derived ONLY from the information present in the text below. Do not use outside knowledge.
      3. Focus purely on the academic concepts, definitions, theories, and facts discussed.
      
      Text Content:
      ${text.substring(0, 100000)}
  `;

  try {
    // Fixed: Using gemini-3-pro-preview for complex reasoning/quiz tasks
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim()) as QuizQuestion[];
    }
    return [];
  } catch (error) {
    console.error("Quiz error:", error);
    return [];
  }
};

export const generateFlashcards = async (text: string, chatContext?: string): Promise<Flashcard[]> => {
  if (!text) return [];

  const schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        front: { type: Type.STRING, description: "The concept, term, or question" },
        back: { type: Type.STRING, description: "The definition, explanation, or answer" }
      },
      required: ["front", "back"],
    }
  };

  let prompt = `Create a set of study flashcards based on the provided text.`;

  if (chatContext && chatContext.trim().length > 0) {
    const recentChat = chatContext.length > 30000 ? chatContext.slice(-30000) : chatContext;
    prompt += `
    
    IMPORTANT: The student has been discussing specific topics with a tutor. 
    The following is the recent chat history. You MUST PRIORITIZE terms and concepts related to the topics discussed recently in this chat:
    
    --- START OF CHAT HISTORY ---
    ${recentChat}
    --- END OF CHAT HISTORY ---
    `;
  }

  prompt += `
      Goal: Extract 15-20 key concepts, definitions, or important facts for memorization.
      
      Rules:
      1. "Front": Should be a specific term, concept name, or a short "What is...?" question.
      2. "Back": Should be a concise (1-2 sentences) definition or explanation.
      
      Text Content:
      ${text.substring(0, 100000)}
  `;

  try {
    // Fixed: Using gemini-3-flash-preview for flashcard generation
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim()) as Flashcard[];
    }
    return [];
  } catch (error) {
    console.error("Flashcard generation error:", error);
    return [];
  }
};

export const getChatResponse = async (history: { role: string; parts: { text: string }[] }[], context: string, newMessage: string): Promise<{ text: string, sources?: { title: string, uri: string }[] }> => {
  try {
    // Fixed: Using gemini-3-flash-preview for chat tasks
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: { tools: [{ googleSearch: {} }] },
      history: [
        {
          role: "user",
          parts: [{ text: `You are an expert, patient, and engaging academic tutor. 
          Context Material: ${context.substring(0, 100000)}` }]
        },
        {
          role: "model",
          parts: [{ text: "Understood. I am ready to help you study this material." }]
        },
        ...history
      ],
    });

    const result: GenerateContentResponse = await chat.sendMessage({ message: newMessage });
    
    // Fixed: Correctly extracting grounding chunks for Google Search sources
    const sources: { title: string; uri: string }[] = [];
    const chunks = result.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (chunks) {
      chunks.forEach(chunk => {
        if (chunk.web) {
          sources.push({ title: chunk.web.title || 'Source', uri: chunk.web.uri || '#' });
        }
      });
    }

    return {
      text: result.text || "I'm sorry, I couldn't generate a response.",
      sources: sources.length > 0 ? sources : undefined
    };

  } catch (error) {
    console.error("Chat error:", error);
    return { text: "I'm having trouble connecting right now." };
  }
};
