import React, { useState, useEffect, useRef } from 'react';
import { ChatbotConfig, Message } from '../types';
import { ICONS } from '../constants';
import Sidebar from './Sidebar';
import MarkdownRenderer from './MarkdownRenderer'; // Import the new MarkdownRenderer

interface ChatbotDemoWidgetProps {
    config: ChatbotConfig;
}

const ChatbotDemoWidget: React.FC<ChatbotDemoWidgetProps> = ({ config }) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Controlled locally for demo
    const scrollRef = useRef<HTMLDivElement>(null);

    // Mock messages for demo
    const mockMessages: Message[] = [
        { role: 'assistant', content: "Xin chào! 👋\nĐây là bản xem trước giao diện Chatbot của bạn.", timestamp: new Date() },
        { role: 'user', content: "Wow, nhìn hiện đại quá! Tôi có thể xem các tiện ích không?", timestamp: new Date() },
        { role: 'assistant', content: "Chắc chắn rồi! Bạn có thể truy cập các tiện ích qua menu bên trái hoặc các liên kết dưới đây:\n\n*   [Cổng thông tin sinh viên](https://ftu.edu.vn)\n*   [Hệ thống E-learning](https://elearning.ftu.edu.vn)\n*   [Tài liệu hướng dẫn Wi-Fi FTU](https://ttcntt.ftu.edu.vn/huong-dan-wifi)", timestamp: new Date() },
        { role: 'user', content: "Đổi màu sắc của bot đi!", timestamp: new Date() },
        { role: 'assistant', content: "Bạn có thể dễ dàng thay đổi màu sắc chủ đạo, màu phụ, và nhiều tùy chọn khác trong phần cài đặt 'Cấu hình Giao diện'. Tất cả những thay đổi đó sẽ được hiển thị trực tiếp tại đây để bạn xem trước.", timestamp: new Date() },
    ];

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [config]); // Scroll to bottom when config changes

    const cssVariables = {
        '--primary-color': config.primaryColor,
        '--secondary-color': config.secondaryColor,
        '--bg-gradient': config.headerBackground,
        '--sidebar-bg': config.sidebarBackground,
        '--body-bg': config.bodyBackground || '#FFFFFF',
        '--sidebar-text': config.sidebarTextColor,
        '--font-main': config.chatFontFamily || 'Inter, sans-serif',
        '--header-font': config.headerFontFamily || config.chatFontFamily || 'Inter, sans-serif',
    } as React.CSSProperties;

    // Helper to render the selected icon based on config
    const renderNotificationIcon = () => {
        const iconType = config.notificationStyle?.icon || 'bell';
        const IconWrapper = ({ children }: { children?: React.ReactNode }) => (
            <div className="relative w-6 h-6 text-white drop-shadow-md">
                {children}
                <svg className="absolute top-0 right-0 w-full h-full pointer-events-none" viewBox="0 0 24 24" fill="none">
                    <circle cx="19" cy="5" r="3" fill="#EF4444" stroke="white" strokeWidth="1.5"/>
                </svg>
            </div>
        );

        switch (iconType) {
            case 'megaphone': return <IconWrapper><ICONS.Megaphone /></IconWrapper>;
            case 'bolt': return <IconWrapper><ICONS.Bolt /></IconWrapper>;
            case 'star': return <IconWrapper><ICONS.Star /></IconWrapper>;
            case 'info': return <IconWrapper><ICONS.InfoSolid /></IconWrapper>;
            default: return (
                <div className="drop-shadow-md">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path fillRule="evenodd" clipRule="evenodd" d="M5.26517 11C5.26517 7.53469 7.95713 4.69494 11.3631 4.51274C11.3838 4.22384 11.6247 4 11.9168 4C12.209 4 12.4499 4.22384 12.4706 4.51274C15.8765 4.69494 18.5685 7.53469 18.5685 11V13.8415C18.5685 14.242 18.7276 14.626 19.0108 14.9092L19.5685 15.4669V16.25H4.26517V15.4669L4.82283 14.9092C5.10606 14.626 5.26517 14.242 5.26517 13.8415V11ZM11.9168 19.25C13.1595 19.25 14.1668 18.2426 14.1668 17H9.66684C9.66684 18.2426 10.6742 19.25 11.9168 19.25Z" fill="currentColor"/>
                        <circle cx="19" cy="5" r="3" fill="#EF4444" stroke="white" strokeWidth="1.5"/>
                    </svg>
                </div>
            );
        }
    };

    const renderNotifSet = () => (
        <div className="flex items-center shrink-0 gap-8 px-4">
           {config.notifications.filter(n => n.isActive).map((notif, index) => (
               <span 
                   key={`${notif.id}-${index}`} 
                   className="font-semibold tracking-wide inline-flex items-center whitespace-nowrap"
                   style={{ 
                       fontSize: config.notificationStyle?.fontSize || '11px', 
                       fontFamily: config.notificationStyle?.fontFamily || 'var(--font-main)'
                   }}
               >
                   <span>{notif.content}</span>
                   <span className="text-white/40 ml-8 text-[8px] transform scale-125">●</span>
               </span>
           ))}
        </div>
     );

    return (
        <div 
            className="relative w-full max-w-[400px] aspect-[9/16] max-h-[700px] bg-white rounded-[40px] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.3)] border-[8px] border-white overflow-hidden flex flex-col ring-1 ring-gray-900/5 animate-fade-in-up"
            style={cssVariables}
        >
            {/* Status Bar Mock */}
            <div className="h-7 bg-black text-white flex justify-between items-center px-6 text-[10px] font-bold shrink-0 z-20 relative">
                <span>9:41</span>
                <div className="flex gap-1.5">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" /></svg>
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" /></svg>
                </div>
            </div>

            {/* Simulated Sidebar */}
            <div 
                className={`
                    absolute top-0 left-0 h-full w-[85%] max-w-[300px] z-50 overflow-hidden shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] shadow-2xl border-r border-white/10
                    ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
                `}
                style={{ background: config.sidebarBackground, fontFamily: config.sidebarFontFamily }}
            >
                <Sidebar
                    isOpen={isSidebarOpen} // Pass local state
                    links={config.sidebarLinks}
                    onAdminClick={() => { /* no-op for demo */ }}
                    onClose={() => setIsSidebarOpen(false)} // Update local state
                    fontFamily={config.sidebarFontFamily}
                    textColor={config.sidebarTextColor}
                    backgroundColor={config.sidebarBackground}
                />
            </div>
            {isSidebarOpen && (
                <div className="absolute inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={() => setIsSidebarOpen(false)}></div>
            )}

            {/* App Header */}
            <div className="h-16 flex items-center px-4 justify-between shrink-0 relative z-10" style={{ background: config.headerBackground, fontFamily: config.headerFontFamily || config.chatFontFamily }}>
                <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="flex p-2.5 rounded-xl hover:bg-white/10 active:scale-95 transition-all text-white">
                    {isSidebarOpen ? <ICONS.ChevronLeft /> : <ICONS.Menu />}
                </button>
                
                <div className="flex items-center gap-2 overflow-hidden flex-1 ml-2">
                    <div className="w-8 h-8 rounded-full border-2 border-white/20 overflow-hidden bg-white/20 backdrop-blur-sm shrink-0">
                        {config.botAvatar ? <img src={config.botAvatar} alt="Bot" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-white"><ICONS.Chat /></div>}
                    </div>
                    <div className="text-white overflow-hidden">
                        <div className="text-sm font-bold leading-tight truncate">{config.botName}</div>
                        <div className="text-[9px] opacity-80 flex items-center gap-1"><span className="w-1.5 h-1.5 bg-green-400 rounded-full"></span> Trực tuyến</div>
                    </div>
                </div>
            </div>

            {/* Notification Banner */}
            {config.notifications.filter(n => n.isActive).length > 0 && (
                <div className="shrink-0 h-9 flex items-center relative overflow-hidden z-10 border-b border-black/5 shadow-sm"
                    style={{ 
                        backgroundColor: config.notificationStyle?.backgroundColor || 'var(--primary-color)', 
                        color: config.notificationStyle?.textColor || '#ffffff',
                    }}>
                    <div className="absolute left-0 top-0 bottom-0 z-20 px-4 flex items-center shadow-[4px_0_12px_rgba(0,0,0,0.15)] bg-inherit h-full">
                        <div className="animate-bell-shake scale-90 shrink-0">
                            {renderNotificationIcon()}
                        </div>
                    </div>
                    <div className="flex-1 h-full overflow-hidden relative flex items-center ml-12 md:ml-14 mask-linear-fade">
                        <div className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-inherit to-transparent z-10 pointer-events-none" style={{ ['--tw-gradient-from' as any]: config.notificationStyle?.backgroundColor }}></div>
                        <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-inherit to-transparent z-10 pointer-events-none" style={{ ['--tw-gradient-from' as any]: config.notificationStyle?.backgroundColor }}></div>
                        <div className="animate-marquee-infinite flex items-center">
                            {renderNotifSet()}
                            {renderNotifSet()}
                        </div>
                    </div>
                </div>
            )}

            {/* App Body (Chat Area) */}
            <div className="flex-1 flex flex-col relative" style={{ background: config.bodyBackground || '#FFFFFF', fontFamily: config.chatFontFamily }}>
                <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar" ref={scrollRef}>
                    {mockMessages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in-up`}>
                            {msg.role === 'assistant' && (
                                <div className="mr-2 self-end shrink-0 pb-0.5">
                                    <div className="w-6 h-6 rounded-full flex items-center justify-center bg-gradient-to-br from-[var(--primary-color)] to-[var(--secondary-color)] text-white shadow-md ring-1 ring-white/10 text-[10px]"><ICONS.Brain /></div>
                                </div>
                            )}
                            <div className="relative max-w-[85%]">
                                <div className={`px-3 py-2 rounded-2xl text-[12px] shadow-sm leading-relaxed ${msg.role === 'user' ? 'text-white rounded-br-none' : 'text-gray-800 rounded-bl-none border border-gray-100 bg-white'}`} style={msg.role === 'user' ? { background: 'var(--sidebar-bg)' } : {}}>
                                    <MarkdownRenderer content={msg.content} role={msg.role} />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Input Area */}
                <div className="p-3 bg-white/90 backdrop-blur-xl border-t border-gray-100/50">
                    <div className="flex items-center gap-2">
                        <div className="flex-1 h-10 bg-gray-50 rounded-full border border-gray-200 px-4 flex items-center text-gray-400 text-xs shadow-inner">
                            Nhập tin nhắn...
                        </div>
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-md transform hover:scale-105 transition-transform" style={{ background: config.primaryColor }}>
                            <ICONS.Send />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ChatbotDemoWidget;