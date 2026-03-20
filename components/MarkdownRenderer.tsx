

import React from 'react';
import ReactMarkdown from 'react-markdown';
import LinkCard from './LinkCard'; // Import the new LinkCard component
import { useEmbed } from './EmbedContext';

interface MarkdownRendererProps {
  content: string;
  role: string; // 'user' or 'assistant'
  isUnitMessage?: boolean;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, role, isUnitMessage }) => {
  const { embedSize } = useEmbed();
  const isCompact = embedSize === 'compact';

  return (
    <ReactMarkdown
      components={{
        p: ({node, ...props}) => <div className={`mb-2 last:mb-0 ${isCompact ? 'leading-5' : 'leading-7'}`} {...props} />,
        ul: ({node, ...props}) => <ul className={`list-disc pl-5 mb-3 ${isCompact ? 'space-y-0.5' : 'space-y-1'}`} {...props} />,
        ol: ({node, ...props}) => <ol className={`list-decimal pl-5 mb-3 ${isCompact ? 'space-y-0.5' : 'space-y-1'}`} {...props} />,
        li: ({node, ...props}) => <li className="pl-1" {...props} />,
        strong: ({node, ...props}) => {
            const isAssistant = role === 'assistant';
            const color = isAssistant ? (isUnitMessage ? '#1D4ED8' : 'var(--primary-color)') : 'inherit';
            
            return (
                <span 
                    className="font-black tracking-tight" 
                    style={{ 
                        color: color,
                        fontSize: '1.02em'
                    }} 
                    {...props} 
                />
            );
        },
        a: ({node, href, children, ...props}) => (
            <LinkCard href={href} role={role}>{children}</LinkCard>
        ),
        blockquote: ({node, ...props}) => (
            <blockquote 
                className={`border-l-4 pl-3 italic my-2 text-sm ${role === 'assistant' ? (isUnitMessage ? 'border-blue-500 py-1 text-gray-600' : 'border-[var(--primary-color)] py-1 text-gray-600') : 'border-white/50'}`} 
                {...props} 
            />
        ),
        code: ({node, ...props}) => (
            <code 
                className={`px-1.5 py-0.5 rounded font-mono text-xs border ${role === 'assistant' ? (isUnitMessage ? 'text-blue-600 border-blue-100' : 'text-red-600 border-gray-200') : 'bg-white/20 border-white/10'}`} 
                {...props} 
            />
        )
      }}
    >
      {content}
    </ReactMarkdown>
  );
};

export default MarkdownRenderer;