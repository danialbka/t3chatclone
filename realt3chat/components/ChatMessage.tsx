import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Message } from '../types';
import { User, Bot, Copy, Check } from 'lucide-react';

interface ChatMessageProps {
  message: Message;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const isBot = message.role === 'model';
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`group w-full border-b border-transparent ${isBot ? 'bg-transparent' : 'bg-transparent'}`}>
      <div className="max-w-3xl mx-auto py-6 px-4 md:px-0 flex gap-4 md:gap-6">
        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${isBot ? 'bg-transparent border border-gray-200' : 'bg-gray-100'}`}>
          {isBot ? (
              // Simple bot icon or logo placeholder
              <div className="w-5 h-5 bg-gradient-to-br from-gray-700 to-gray-900 rounded-sm" />
          ) : (
             <User size={16} className="text-gray-500" />
          )}
        </div>
        
        <div className="relative flex-1 overflow-hidden">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-sm text-gray-900">{isBot ? 'Gemini' : 'You'}</span>
            {isBot && !message.isStreaming && (
              <button 
                onClick={handleCopy}
                className="text-gray-400 hover:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Copy message"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            )}
          </div>
          
          <div className="markdown-content prose prose-gray max-w-none text-[15px] leading-7 text-gray-800">
            <ReactMarkdown>{message.content}</ReactMarkdown>
            {message.isStreaming && (
              <span className="inline-block w-2 h-4 ml-1 bg-gray-400 animate-pulse align-middle rounded-sm" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};