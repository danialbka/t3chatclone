import React, { useRef, useEffect, useState } from 'react';
import { ArrowUp, Paperclip, Search, Globe, ChevronDown } from 'lucide-react';

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
}

export const ChatInput: React.FC<ChatInputProps> = ({ onSend, isLoading }) => {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(scrollHeight, 200)}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [input]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;
    
    onSend(input);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="w-full pb-6 pt-4 px-4">
      <div className="max-w-3xl mx-auto relative">
        
        {/* Input Box Container */}
        <div className="relative flex flex-col bg-white border border-gray-200 rounded-2xl shadow-lg focus-within:ring-1 focus-within:ring-gray-400 focus-within:border-gray-400 transition-all overflow-hidden">
          
          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message here..."
            className="w-full bg-transparent border-0 focus:ring-0 resize-none min-h-[60px] py-4 px-4 text-gray-800 placeholder-gray-400 outline-none scrollbar-thin leading-relaxed"
            rows={1}
            disabled={isLoading}
            style={{ maxHeight: '200px' }}
          />

          {/* Toolbar */}
          <div className="flex items-center justify-between px-3 pb-3 pt-2">
             <div className="flex items-center gap-2">
                {/* Model Selector */}
                <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-medium text-gray-600 transition-colors">
                    <span>Gemini 2.5 Flash</span>
                    <ChevronDown size={12} className="text-gray-500" />
                </button>

                {/* Search Toggle */}
                <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-gray-100 text-xs font-medium text-gray-500 transition-colors">
                    <Globe size={14} />
                    <span>Search</span>
                </button>

                 {/* Attachment */}
                 <button className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
                    <Paperclip size={16} />
                </button>
             </div>

             {/* Send Button */}
             <button
                onClick={() => handleSubmit()}
                disabled={!input.trim() || isLoading}
                className={`p-2 rounded-lg transition-all duration-200 flex items-center justify-center ${
                  input.trim() && !isLoading
                    ? 'bg-gray-900 text-white hover:bg-gray-800'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                 {isLoading ? (
                     <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                 ) : (
                     <ArrowUp size={18} strokeWidth={2.5} />
                 )}
              </button>
          </div>
        </div>

        {/* Footer Disclaimer */}
        <div className="text-center mt-3">
             <p className="text-[10px] text-gray-400">
                Make sure you agree to our <a href="#" className="underline hover:text-gray-500">Terms</a> and our <a href="#" className="underline hover:text-gray-500">Privacy Policy</a>.
             </p>
        </div>
      </div>
    </div>
  );
};