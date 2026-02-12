import React, { useState, useEffect, useRef } from 'react';
import { PanelLeft, Search, MessageSquare, Trash2, LogIn, SquarePen, Sparkles } from 'lucide-react';
import { ChatSession } from '../types';

interface SidebarProps {
  sessions: ChatSession[];
  currentId: string | null;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  isOpen: boolean;
  toggleSidebar: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  sessions, 
  currentId, 
  onSelectSession, 
  onNewChat, 
  onDeleteSession,
  onRenameSession,
  isOpen,
  toggleSidebar
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editingId]);

  const handleDoubleClick = (id: string, title: string) => {
    setEditingId(id);
    setEditTitle(title);
  };

  const handleSave = () => {
    if (editingId && editTitle.trim()) {
      onRenameSession(editingId, editTitle.trim());
    }
    setEditingId(null);
    setEditTitle('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setEditingId(null);
      setEditTitle('');
    }
  };

  return (
    <>
    {/* Mobile Overlay */}
    <div 
        className={`fixed inset-0 bg-black/20 z-20 md:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        onClick={toggleSidebar}
    />

    <aside 
      className={`
        fixed md:static inset-y-0 left-0 z-30
        w-[280px] bg-sidebar flex flex-col 
        transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'} 
        md:translate-x-0
        border-r border-gray-200
      `}
    >
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
         <div className="flex items-center gap-2 font-semibold text-lg tracking-tight text-gray-900">
            <PanelLeft size={20} className="text-gray-500" />
            <span>T3.chat</span>
         </div>
         <button onClick={onNewChat} className="md:hidden p-2 text-gray-500">
             <SquarePen size={20} />
         </button>
      </div>

      <div className="px-3 py-3 space-y-3">
        <button 
          onClick={onNewChat}
          className="w-full py-2.5 px-4 rounded-lg bg-t3-purple text-t3-purple-text hover:bg-t3-purple-hover transition-all font-medium text-sm flex items-center justify-center gap-2 shadow-sm"
        >
          New Chat
        </button>
        
        <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input 
                type="text" 
                placeholder="Search your threads..." 
                className="w-full bg-white border border-gray-200 rounded-lg py-2 pl-9 pr-3 text-sm text-gray-800 placeholder-gray-500 focus:outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400 transition-all"
            />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1 scrollbar-thin">
        {sessions.length === 0 ? (
             <div className="px-4 py-8 text-center">
                 <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-2">History</p>
                 <p className="text-sm text-gray-400">No conversations yet.</p>
             </div>
        ) : (
            sessions.map((session) => (
            <div key={session.id}>
              {editingId === session.id ? (
                <div className="px-0 py-0.5">
                  <input
                    ref={inputRef}
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={handleSave}
                    onKeyDown={handleKeyDown}
                    className="w-full py-2 px-3 rounded-lg text-sm bg-white text-gray-900 border border-gray-300 focus:outline-none focus:border-gray-400"
                  />
                </div>
              ) : (
                <button
                    onClick={() => onSelectSession(session.id)}
                    onDoubleClick={() => handleDoubleClick(session.id, session.title)}
                    className={`group flex items-center justify-between w-full p-2.5 rounded-lg text-sm transition-all relative ${
                    currentId === session.id 
                        ? 'bg-white border border-gray-200 text-gray-900 shadow-sm' 
                        : 'text-gray-600 hover:bg-gray-200/60 hover:text-gray-900'
                    }`}
                >
                    <div className="flex items-center gap-2.5 overflow-hidden w-full">
                        <span className="truncate text-left flex-1 font-medium">
                            {session.title || 'New Chat'}
                        </span>
                    </div>
                    
                    {currentId === session.id && (
                        <div 
                            role="button"
                            onClick={(e) => onDeleteSession(session.id, e)}
                            className="p-1 text-gray-400 hover:text-red-500 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <Trash2 size={14} />
                        </div>
                    )}
                </button>
              )}
            </div>
            ))
        )}
      </div>

      <div className="p-3 mt-auto border-t border-gray-200">
         <button className="flex items-center gap-3 w-full px-3 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-200/60 rounded-lg transition-colors">
             <LogIn size={18} />
             <span>Login</span>
         </button>
      </div>
    </aside>
    </>
  );
};