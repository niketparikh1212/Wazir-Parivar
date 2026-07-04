import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { X, Sparkles, Loader2, ShieldAlert } from 'lucide-react';
import { Chore, UserProfile, Family } from '../types';
import ReactMarkdown from 'react-markdown';

interface HabitsAnalysisModalProps {
  onClose: () => void;
  chores: Chore[];
  members: UserProfile[];
  family: Family;
}

export const HabitsAnalysisModal = ({ onClose, chores, members, family }: HabitsAnalysisModalProps) => {
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (modalRef.current) {
      modalRef.current.focus();
    }
  }, []);

  useEffect(() => {
    const analyzeHabits = async () => {
      try {
        setLoading(true);
        setError(null);

        // Prepare data for server-side evaluation
        const cleanChores = chores.map(c => ({
          title: c.title,
          assignedToName: members.find(m => m.uid === c.assignedTo)?.displayName || 'Unassigned',
          status: c.status,
          points: c.points,
          isRecurring: c.isRecurring,
          recurrence: c.recurrence
        }));

        const cleanMembers = members.map(m => ({
          name: m.displayName || 'Anonymous',
          role: m.role
        }));

        const response = await fetch('/api/gemini/insights', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            chores: cleanChores,
            members: cleanMembers
          })
        });

        if (!response.ok) throw new Error("Failed to compile workspace analytics");
        const data = await response.json();
        setAnalysis(data.text);
      } catch (err) {
        console.error("Error analyzing workspace workings:", err);
        setError("Failed to compile team insights. Please ensure the backend is running and the GEMINI_API_KEY environment variable is configured.");
      } finally {
        setLoading(false);
      }
    };

    analyzeHabits();
  }, [chores, members, family]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-zinc-900/40 backdrop-blur-sm"
      />
      <motion.div 
        ref={modalRef}
        tabIndex={-1}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative modern-box w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] bg-white dark:bg-slate-900 outline-none"
      >
        <div className="p-6 md:p-8 border-b border-zinc-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Sparkles size={20} />
            </div>
            <h2 className="text-2xl font-display text-zinc-900 dark:text-white">Workspace Performance Insights</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-slate-800 rounded-full transition-all"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6 md:p-8 overflow-y-auto flex-1 custom-scrollbar">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-zinc-500 dark:text-zinc-400 text-center">
              <Loader2 className="animate-spin mb-4 text-emerald-500" size={32} />
              <p className="font-serif italic text-lg">Wazir AI is evaluating workspace velocity and impact...</p>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-500 flex flex-col items-center gap-3">
              <ShieldAlert className="text-amber-500" size={36} />
              <p>{error}</p>
            </div>
          ) : (
            <div className="prose prose-zinc dark:prose-invert max-w-none prose-h3:text-xl prose-p:text-zinc-600 dark:prose-p:text-zinc-300">
              <ReactMarkdown>{analysis || ''}</ReactMarkdown>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
