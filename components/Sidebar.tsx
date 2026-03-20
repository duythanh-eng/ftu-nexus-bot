import React from 'react';
import { ICONS } from '../constants';
import { SidebarLink } from '../types';
import { useEmbed } from './EmbedContext';

interface SidebarProps {
  isOpen: boolean;
  links: SidebarLink[];
  onAdminClick: () => void;
  onClearChat?: () => void;
  onClose: () => void;
  fontFamily?: string;
  textColor?: string;
  backgroundColor?: string;
  botName?: string;
  botAvatar?: string;
  primaryColor?: string;
  // [NEW] fields tùy chỉnh sidebar header
  sidebarLogoUrl?: string;
  sidebarTitle?: string;
  sidebarSubtitle?: string;
}

const Sidebar: React.FC<SidebarProps> = ({
  isOpen, links, onAdminClick, onClearChat, onClose,
  fontFamily, textColor, backgroundColor,
  botName, botAvatar, primaryColor,
  sidebarLogoUrl, sidebarTitle, sidebarSubtitle,
}) => {
  const { embedSize } = useEmbed();
  // Tên hiển thị: ưu tiên sidebarTitle → botName → 'FTU NEXUS'
  const displayName = sidebarTitle || botName || 'FTU NEXUS';

  // Subtitle: ưu tiên sidebarSubtitle → tự động theo Portal/Unit
  const isPortal = !botName || botName === 'FTU NEXUS';
  const autoSubtitle = isPortal ? 'Hệ sinh thái số' : 'Chatbot chuyên trách';
  const displaySubtitle = sidebarSubtitle || autoSubtitle;

  // Logo: ưu tiên sidebarLogoUrl → botAvatar → FTU default
  const displayLogo = sidebarLogoUrl || botAvatar || null;

  const adminIconColor = primaryColor || '#B71C1C';

  return (
    <div
      className="h-full flex flex-col relative z-[100] w-full overflow-hidden font-sans"
      style={{
        fontFamily: fontFamily,
        background: backgroundColor || 'var(--sidebar-bg)'
      }}
    >
      {/* --- BACKGROUND AMBIENCE --- */}
      <div className="absolute inset-0 bg-black/10 pointer-events-none z-[0]"></div>
      <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/10 to-transparent pointer-events-none z-[0]"></div>
      <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-white/5 rounded-full blur-[60px] pointer-events-none z-[0]"></div>

      {/* Close button for Mobile */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-50 p-2 rounded-full bg-white/10 text-white md:hidden hover:bg-white/20 transition-colors backdrop-blur-md border border-white/10"
      >
        <ICONS.Close />
      </button>

      <div className="flex flex-col h-full w-full relative z-10">

        {/* --- 1. HEADER: LOGO AREA --- */}
        <div className={`${embedSize === 'compact' ? 'pt-6 pb-4 px-4' : 'pt-10 pb-8 px-6'} flex flex-col items-center text-center`}>
          <div className="relative mb-5 group cursor-pointer">
            <div className="absolute -inset-2 bg-white/10 rounded-full blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
            <div className={`relative ${embedSize === 'compact' ? 'w-24 h-24' : 'w-36 h-36'} rounded-full bg-white flex items-center justify-center shadow-[0_10px_40px_rgba(0,0,0,0.2)] border-[3px] border-white/30 overflow-hidden transition-transform duration-500 group-hover:scale-105 group-hover:border-white/50`}>
              {displayLogo ? (
                <img
                  src={displayLogo}
                  alt={displayName}
                  className="w-full h-full object-cover relative z-10"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://upload.wikimedia.org/wikipedia/vi/4/47/FTU_logo_2020.svg';
                  }}
                />
              ) : (
                <img
                  src="https://upload.wikimedia.org/wikipedia/vi/4/47/FTU_logo_2020.svg"
                  alt="FTU Logo"
                  className="w-full h-full object-cover transform scale-105 relative z-10"
                />
              )}
              <div className="absolute top-0 -left-[150%] w-[80%] h-full bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-[-25deg] transition-all duration-1000 ease-in-out group-hover:left-[150%] z-20 pointer-events-none"></div>
            </div>
          </div>

          <div className="space-y-1.5 w-full animate-fade-in-up">
            <h2 className="text-xl md:text-2xl font-black tracking-tighter text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)] uppercase font-['Inter'] leading-tight">
              {displayName}
            </h2>
            <div className="flex items-center justify-center gap-3 opacity-60">
              <div className="h-[1px] w-6 bg-white/50"></div>
              <p className="text-[9px] font-bold tracking-[0.25em] text-white uppercase">
                {displaySubtitle}
              </p>
              <div className="h-[1px] w-6 bg-white/50"></div>
            </div>
          </div>
        </div>

        {/* --- 2. NAVIGATION MENU --- */}
        <div className="flex-1 px-4 overflow-y-auto custom-scrollbar-dark py-2 space-y-2">
          {links.map((link, index) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (link.id === 'email') {
                  e.preventDefault();
                  window.open(link.url, '_blank');
                }
              }}
              style={{ animationDelay: `${0.1 + (index * 0.05)}s` }}
              className="animate-slide-in-item group relative flex items-center p-3.5 rounded-xl transition-all duration-300 cursor-pointer overflow-hidden border border-transparent hover:border-white/20 hover:bg-white/10 hover:shadow-lg active:scale-[0.98]"
            >
              <div className="absolute top-0 -left-[150%] w-[100%] h-full bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-[-20deg] transition-all duration-700 ease-in-out group-hover:left-[150%] pointer-events-none z-0"></div>

              <div
                className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-lg shadow-inner shrink-0 group-hover:scale-110 group-hover:bg-white/20 transition-all duration-300 border border-white/5 relative z-10 overflow-hidden"
                style={{ color: textColor || 'var(--sidebar-text)' }}
              >
                {link.logoUrl ? (
                  <img
                    src={link.logoUrl}
                    alt={link.label}
                    className="w-full h-full object-cover rounded-md"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                ) : link.icon}
              </div>

              <div className="ml-4 flex-1 min-w-0 relative z-10">
                <span
                  className="block text-[13px] font-bold truncate transition-colors group-hover:translate-x-1 duration-300 drop-shadow-sm"
                  style={{ color: textColor || 'var(--sidebar-text)' }}
                >
                  {link.label}
                </span>
                <span
                  className="text-[10px] block opacity-50 font-medium tracking-wide mt-0.5 group-hover:opacity-90 transition-opacity"
                  style={{ color: textColor || 'var(--sidebar-text)' }}
                >
                  {link.subtitle || 'Truy cập ngay'}
                </span>
              </div>

              <div className="opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300 text-white/70 relative z-10">
                <ICONS.ChevronRight />
              </div>
            </a>
          ))}
        </div>

        {/* --- 3. FOOTER: ADMIN & CLEAR CHAT BUTTONS --- */}
        <div className="p-5 mt-auto relative z-20 pb-8 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
          <div className="flex items-center justify-center gap-4 mb-5 opacity-30">
            <div className="h-px w-full bg-gradient-to-r from-transparent via-white to-transparent"></div>
          </div>

          <div className="space-y-3">
            {onClearChat && (
              <button
                onClick={onClearChat}
                className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all group"
              >
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center group-hover:bg-red-500/20 group-hover:text-red-400 transition-all">
                  <ICONS.Trash />
                </div>
                <span className="text-xs font-bold tracking-wide">Làm mới cuộc trò chuyện</span>
              </button>
            )}

            <button
              onClick={onAdminClick}
              className="w-full group relative overflow-hidden rounded-2xl bg-gradient-to-br from-white/5 to-white/10 hover:from-white/10 hover:to-white/20 border border-white/10 hover:border-white/30 transition-all duration-500 shadow-lg hover:shadow-xl active:scale-[0.98]"
            >
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <div className="absolute top-0 -left-[150%] w-[100%] h-full bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-[-20deg] transition-all duration-1000 ease-in-out group-hover:left-[150%] pointer-events-none z-0"></div>

            <div className="flex items-center p-3.5 relative z-10">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shadow-lg shadow-black/40 border border-white/10 text-white shrink-0 group-hover:scale-110 transition-transform duration-500 relative overflow-hidden"
                style={{ backgroundColor: adminIconColor }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none"></div>
                <div className="relative z-10 drop-shadow-md transform scale-[0.6]">
                  <ICONS.Shield />
                </div>
              </div>

              <div className="ml-3.5 flex flex-col items-start min-w-0">
                <span className="text-[12px] font-bold text-white tracking-wide uppercase group-hover:text-white/90 transition-colors drop-shadow-md">
                  Quản trị hệ thống
                </span>
                <span className="text-[9px] text-white/50 font-medium group-hover:text-white/80 transition-colors tracking-wider">
                  Khu vực giới hạn
                </span>
              </div>

              <div className="ml-auto w-8 h-8 flex items-center justify-center rounded-full bg-black/20 group-hover:bg-white/10 transition-all duration-300 border border-white/5 group-hover:border-white/20">
                <div className="text-white/30 group-hover:text-white transition-all duration-300 scale-75 group-hover:scale-90">
                  <div className="group-hover:hidden"><ICONS.Lock /></div>
                  <div className="hidden group-hover:block"><ICONS.ChevronRight /></div>
                </div>
              </div>
            </div>
          </button>
          </div>

          <div className="text-center mt-4">
            <p className="text-[8px] text-white/20 font-mono tracking-widest uppercase">FTU IT Center • v3.3.0</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
