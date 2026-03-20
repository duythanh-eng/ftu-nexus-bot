
import React from 'react';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}

const Tooltip: React.FC<TooltipProps> = ({ content, children, position = 'top', className = '' }) => {
  const positionClasses = {
    top: 'bottom-full mb-2 left-1/2 -translate-x-1/2',
    bottom: 'top-full mt-2 left-1/2 -translate-x-1/2',
    left: 'right-full mr-2 top-1/2 -translate-y-1/2',
    right: 'left-full ml-2 top-1/2 -translate-y-1/2',
  };

  // Cấu hình mũi tên cho từng vị trí (xoay 45 độ)
  const arrowClasses = {
    top: 'top-full -mt-1 left-1/2 -translate-x-1/2 border-r border-b', // Góc dưới phải -> Trỏ xuống
    bottom: 'bottom-full -mb-1 left-1/2 -translate-x-1/2 border-l border-t', // Góc trên trái -> Trỏ lên
    left: 'left-full -ml-1 top-1/2 -translate-y-1/2 border-r border-t', // Góc trên phải -> Trỏ phải
    right: 'right-full -mr-1 top-1/2 -translate-y-1/2 border-l border-b', // Góc dưới trái -> Trỏ trái
  };

  return (
    // Sử dụng group/tooltip để tách biệt ngữ cảnh hover, tránh bị kích hoạt bởi group cha (hàng bảng)
    <div className={`relative group/tooltip flex items-center justify-center ${className}`}>
      {children}
      <div 
        className={`absolute ${positionClasses[position]} z-[100] px-2.5 py-1.5 bg-gray-900 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover/tooltip:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap shadow-xl border border-white/10`}
      >
        {content}
        {/* Mũi tên */}
        <div className={`absolute w-2 h-2 bg-gray-900 rotate-45 border-white/10 ${arrowClasses[position]}`}></div>
      </div>
    </div>
  );
};

export default Tooltip;
