

import React from 'react';
import { ICONS } from '../constants';

interface LinkCardProps {
    href?: string;
    children?: React.ReactNode;
    role: string; // 'user' or 'assistant'
}

const LinkCard: React.FC<LinkCardProps> = ({ href, children, role }) => {
    if (!href) return <span className="font-bold text-blue-600">{children}</span>;
    
    const isFile = href.match(/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar)$/i);
    const isInternal = href.includes('ftu.edu.vn');
    
    // Style classes based on Internal/External and File type
    const baseClasses = "group flex items-center gap-4 p-4 my-3 rounded-2xl transition-all duration-300 no-underline shadow-sm hover:shadow-lg transform hover:-translate-y-0.5 active:scale-95 border relative overflow-hidden";
    
    const variantClasses = role === 'assistant' 
        ? (isInternal 
            ? "bg-gradient-to-br from-red-50 to-white border-red-100 hover:border-red-200" 
            : "bg-white border-blue-100 hover:border-blue-300 hover:bg-blue-50")
        : "bg-white/10 border-white/10 hover:bg-white/20";

    const iconBoxClass = role === 'assistant'
        ? (isInternal ? "bg-red-100 text-red-600" : "bg-blue-100 text-blue-600")
        : "bg-black/20 text-white";

    return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={`${baseClasses} ${variantClasses}`}>
            {/* Decorative background blob for internal links */}
            {isInternal && role === 'assistant' && (
                <div className="absolute top-0 right-0 w-16 h-16 bg-red-500/5 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-150"></div>
            )}

            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 text-2xl shadow-sm ${iconBoxClass}`}>
                {isFile ? '📄' : (isInternal ? '🏫' : '🔗')}
            </div>
            
            <div className="flex flex-col min-w-0 relative z-10">
                <span className={`text-sm font-bold truncate ${role === 'assistant' ? (isInternal ? 'text-red-700' : 'text-blue-700') : 'text-white'}`}>
                    {children}
                </span>
                <span className={`text-[10px] truncate font-medium mt-0.5 ${role === 'assistant' ? 'text-gray-500' : 'text-gray-300'}`}>
                    {isInternal ? 'Cổng thông tin chính thức FTU' : (isFile ? 'Tài liệu tải về' : 'Liên kết ngoài')}
                </span>
            </div>
            
            <div className={`ml-auto pl-2 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0 ${role === 'assistant' ? 'text-gray-400' : 'text-white'}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
            </div>
        </a>
    );
};

export default LinkCard;