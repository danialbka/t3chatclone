import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from './components/ChatMessage';
import { ChatInput } from './components/ChatInput';
import { Sidebar } from './components/Sidebar';
import { Message, ChatSession } from './types';
import { createChatSession, sendMessageStream } from './services/gemini';
import { Menu, Sparkles, Compass, Code, BookOpen } from 'lucide-react';

// Initialize outside
let activeChatInstance: any = null;

const App: React.FC = () => {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const createNewSession = () => {
    const newId = Date.now().toString();
    const newSession: ChatSession = {
      id: newId,
      title: 'New Chat',
      messages: [],
      createdAt: Date.now(),
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newId);
    setMessages([]);
    setIsSidebarOpen(false);
    
    activeChatInstance = createChatSession([]);
  };

  useEffect(() => {
    if (sessions.length === 0) {
      createNewSession();
    }
  }, []);

  const handleSelectSession = (id: string) => {
    const session = sessions.find(s => s.id === id);
    if (session) {
      setCurrentSessionId(id);
      setMessages(session.messages);
      
      const history = session.messages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));
      activeChatInstance = createChatSession(history);
      
      setIsSidebarOpen(false);
    }
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions(prev => prev.filter(s => s.id !== id));
    if (currentSessionId === id) {
      const remaining = sessions.filter(s => s.id !== id);
      if (remaining.length > 0) {
        handleSelectSession(remaining[0].id);
      } else {
        createNewSession();
      }
    }
  };

  const updateSessionTitle = (sessionId: string, firstMessage: string) => {
    setSessions(prev => prev.map(s => {
      if (s.id === sessionId && s.title === 'New Chat') {
        return { ...s, title: firstMessage.slice(0, 30) + (firstMessage.length > 30 ? '...' : '') };
      }
      return s;
    }));
  };

  const handleRenameSession = (id: string, newTitle: string) => {
    setSessions(prev => prev.map(s => 
      s.id === id ? { ...s, title: newTitle } : s
    ));
  };

  const handleSendMessage = async (text: string) => {
    if (!currentSessionId) return;
    
    const userMsgId = Date.now().toString();
    const userMessage: Message = {
      id: userMsgId,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    
    setSessions(prev => prev.map(s => 
      s.id === currentSessionId ? { ...s, messages: updatedMessages } : s
    ));
    
    updateSessionTitle(currentSessionId, text);
    setIsLoading(true);

    const botMsgId = (Date.now() + 1).toString();
    const botMessage: Message = {
      id: botMsgId,
      role: 'model',
      content: '',
      isStreaming: true,
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, botMessage]);

    let accumulatedText = '';

    try {
      if (!activeChatInstance) {
         activeChatInstance = createChatSession();
      }

      await sendMessageStream(activeChatInstance, text, (chunkText) => {
        accumulatedText += chunkText;
        setMessages(currentMsgs => currentMsgs.map(msg => 
          msg.id === botMsgId 
            ? { ...msg, content: accumulatedText } 
            : msg
        ));
      });

    } catch (error) {
      console.error("Streaming error:", error);
      setMessages(currentMsgs => currentMsgs.map(msg => 
        msg.id === botMsgId 
          ? { ...msg, content: accumulatedText + "\n\n*[Error generating response]*" } 
          : msg
      ));
    } finally {
      setIsLoading(false);
      setMessages(currentMsgs => {
        const finalMsgs = currentMsgs.map(msg => 
          msg.id === botMsgId ? { ...msg, isStreaming: false } : msg
        );
        setSessions(prev => prev.map(s => 
          s.id === currentSessionId ? { ...s, messages: finalMsgs } : s
        ));
        return finalMsgs;
      });
    }
  };

  const suggestions = [
      "How does AI work?",
      "Are black holes real?",
      "How many Rs are in the word \"strawberry\"?",
      "What is the meaning of life?"
  ];

  return (
    <div className="flex h-screen bg-background text-gray-900 font-sans overflow-hidden">
      <Sidebar 
        sessions={sessions}
        currentId={currentSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={createNewSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        isOpen={isSidebarOpen}
        toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      <main className="flex-1 flex flex-col h-full relative w-full max-w-full transition-all duration-300">
        {/* Header for Mobile */}
        <header className="md:hidden flex items-center justify-between p-4 border-b border-gray-200 bg-background">
          <button onClick={() => setIsSidebarOpen(true)} className="text-gray-500 hover:text-gray-900">
            <Menu size={24} />
          </button>
          <span className="font-medium text-sm text-gray-700">T3 Chat</span>
          <div className="w-6" />
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto scrollbar-thin relative flex flex-col">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-4 pb-20">
               <h1 className="text-3xl font-bold mb-8 text-gray-900 tracking-tight">How can I help you?</h1>
               
               {/* Chips */}
               <div className="flex flex-wrap justify-center gap-2 mb-10">
                  <button className="flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gray-200 hover:bg-gray-50 transition-colors text-sm text-gray-600 shadow-sm">
                      <Sparkles size={14} className="text-blue-500" /> Create
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gray-200 hover:bg-gray-50 transition-colors text-sm text-gray-600 shadow-sm">
                      <Compass size={14} className="text-orange-500" /> Explore
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gray-200 hover:bg-gray-50 transition-colors text-sm text-gray-600 shadow-sm">
                      <Code size={14} className="text-green-500" /> Code
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gray-200 hover:bg-gray-50 transition-colors text-sm text-gray-600 shadow-sm">
                      <BookOpen size={14} className="text-purple-500" /> Learn
                  </button>
               </div>

               {/* Suggestions List */}
               <div className="w-full max-w-2xl space-y-1">
                 {suggestions.map((suggestion, idx) => (
                   <button 
                    key={idx}
                    onClick={() => handleSendMessage(suggestion)}
                    className="w-full text-left p-3 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors text-[15px]"
                   >
                     {suggestion}
                   </button>
                 ))}
               </div>
            </div>
          ) : (
            <div className="flex flex-col w-full max-w-full">
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}
              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </div>

        {/* Chat Input */}
        <div className="w-full bg-background z-10">
            <ChatInput onSend={handleSendMessage} isLoading={isLoading} />
        </div>
      </main>
    </div>
  );
};

export default App;