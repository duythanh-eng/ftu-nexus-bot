
import React from 'react';
import { StarterPrompt } from '../types';
import { useEmbed } from './EmbedContext';

interface StarterPromptsProps {
  prompts: StarterPrompt[];
  onSelect: (text: string) => void;
}

const StarterPrompts: React.FC<StarterPromptsProps> = ({ prompts, onSelect }) => {
  const { embedSize } = useEmbed();
  return (
    <div className="w-full max-w-4xl mx-auto mb-1">
      <div className="flex items-center space-x-2 mb-2 px-1 opacity-50">
        <span className="text-[9px] uppercase font-bold tracking-widest">Gợi ý hỗ trợ</span>
      </div>

      <div className={`grid gap-2 ${embedSize === 'compact' ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-2'}`}>
        {prompts.slice(0, 4).map((prompt) => (
          <button
            key={prompt.id}
            onClick={() => onSelect(prompt.text)}
            className="flex items-center p-2 md:p-3 bg-white border border-gray-100 rounded-xl hover:border-[var(--primary-color)] hover:shadow-sm transition-all text-left active:scale-95 group"
          >
            <div className="shrink-0 w-7 h-7 md:w-9 md:h-9 bg-gray-50 rounded-lg flex items-center justify-center text-sm md:text-base mr-2 group-hover:bg-[var(--primary-color)] group-hover:text-white transition-colors">
              {prompt.icon}
            </div>
            <span className="text-[10px] md:text-[12px] font-bold text-gray-700 leading-tight truncate md:whitespace-normal line-clamp-2">
              {prompt.text}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default StarterPrompts;
