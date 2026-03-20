import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ICONS, DEFAULT_CONFIG } from './constants';
import { Message, Account, ChatbotConfig, ChatSession, ChatStatus, EmbedSize } from './types';
import Sidebar from './components/Sidebar';
import StarterPrompts from './components/StarterPrompts';
import AdminPanel from './components/AdminPanel';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider, useToast } from './components/Toast';
import AdminLogin from './components/AdminLogin';
import { sendMessageToGemini, sendMessageToGeminiStream } from './services/gemini';
import { ConfigService } from './services/config';
import { AccountService } from './services/account';
import { ChatLogService } from './services/chatLog';
import MarkdownRenderer from './components/MarkdownRenderer';
import { auth } from './services/firebase';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';

import { EmbedProvider, useEmbed } from './components/EmbedContext';

type ViewType = 'chat' | 'admin';

const SUPPORT_TIMEOUT_MS = 2 * 60 * 1000;
const SUPPORT_REMINDER_MS = 60 * 1000;

const UNIT_CONTACTS: Record<string, { phone: string, email: string }> = {
  'portal': { phone: '024.32595158', email: 'truyenthong@ftu.edu.vn' },
  'dao_tao': { phone: '024.32595158 (máy lẻ 202, 205)', email: 'qlgd@ftu.edu.vn' },
  'ctsv': { phone: '024.32595158 (máy lẻ 215)', email: 'ctsv@ftu.edu.vn' },
  'tai_chinh': { phone: '024.32595158 (máy lẻ 210)', email: 'khtc@ftu.edu.vn' },
  'cntt': { phone: '024.32595158 (máy lẻ 222)', email: 'it@ftu.edu.vn' },
};

const AppContent: React.FC = () => {
  const { embedSize } = useEmbed();
  const { showToast } = useToast();
  const [isMobile, setIsMobile] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('embedSize')) return false; 
    return window.innerWidth < 768;
  });
  
  // Kiểm tra thực tế có đang nhúng hay không
  const isEmbedded = !!embedSize;

  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const sidebarParam = params.get('sidebar');
    const eSize = params.get('embedSize') as EmbedSize;
    if (sidebarParam === '0') return false;
    if (eSize === 'compact' || eSize === 'standard') return false;
    if (eSize === 'large') return true;
    return window.innerWidth > 768;
  });
  const [isWidgetOpen, setIsWidgetOpen] = useState(true);
  const [showTooltip, setShowTooltip] = useState(false);
  const [currentView, setCurrentView] = useState<ViewType>('chat');
  const [currentUser, setCurrentUser] = useState<Account | null>(null);
  const [adminLoginError, setAdminLoginError] = useState<string | undefined>();
  const [config, setConfig] = useState<ChatbotConfig>(DEFAULT_CONFIG);
  const [isConfigLoading, setIsConfigLoading] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const hasInitializedRef = useRef(false);
  const lastSentWidthRef = useRef<string | number>('');

  const [chatStatus, setChatStatus] = useState<ChatStatus>('new');
  const [isLiveChatActive, setIsLiveChatActive] = useState(false);

  const [showSupportConfirm, setShowSupportConfirm] = useState(false);
  const [showEndSupportConfirm, setShowEndSupportConfirm] = useState(false);
  const [showClearChatConfirm, setShowClearChatConfirm] = useState(false);

  const sessionIdRef = useRef<string>(`sess_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`);
  const initialUnitRef = useRef<string | null>(null);
  const involvedUnitsRef = useRef<string[]>([]);
  const lastSendTimeRef = useRef<number>(0);
  const supportStartTimeRef = useRef<number>(0);
  const lastReminderTimeRef = useRef<number>(0);

  const [unitId, setUnitId] = useState<string | null>(null);
  const [isUnitMode, setIsUnitMode] = useState(false);
  const [activeUnit, setActiveUnit] = useState<{id: string, name: string, avatar?: string} | null>(null);
  const activeUnitRef = useRef<{id: string, name: string, avatar?: string} | null>(null);

  useEffect(() => {
    activeUnitRef.current = activeUnit;
  }, [activeUnit]);

  // --- TET EFFECT ---
  const [petals, setPetals] = useState<number[]>([]);
  useEffect(() => {
    const isTetTheme = config.headerBackground === 'linear-gradient(90deg, #ED1C24 0%, #C40016 100%)';
    if (isTetTheme && currentView === 'chat') {
      setPetals(Array.from({ length: 15 }, (_, i) => i));
    } else {
      setPetals([]);
    }
  }, [config.headerBackground, currentView]);

  const renderTetEffects = () => {
    if (petals.length === 0) return null;
    return (
      <div className="absolute inset-0 pointer-events-none z-[60] overflow-hidden">
        {petals.map((i) => (
          <div key={i} className="tet-petal" style={{ left: `${Math.random() * 100}%`, animationDuration: `${5 + Math.random() * 5}s`, animationDelay: `${Math.random() * 5}s`, width: `${10 + Math.random() * 10}px`, height: `${10 + Math.random() * 10}px` }} />
        ))}
      </div>
    );
  };

  const renderSupportButton = () => {
    const isCompact = embedSize === 'compact';
    if (isLiveChatActive) {
      return (
        <button onClick={handleEndSupport} className={`flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/20 text-white font-bold hover:bg-white/30 transition-all border border-white/20 backdrop-blur-md shadow-sm active:scale-95 ${isCompact ? 'text-[9px] px-2' : 'text-[10px]'}`}>
          <div className={`flex items-center justify-center ${isCompact ? 'w-3 h-3' : 'w-4 h-4'}`}><ICONS.Brain /></div>
          <span>Quay lại AI</span>
        </button>
      );
    }
    return (
      <button onClick={handleRequestSupport} className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all shadow-md border active:scale-95 ${isCompact ? 'bg-white/10 text-white border-white/20 px-2 py-1.5 text-[9px]' : 'bg-white text-[#C41E3A] border-white/50 hover:bg-gray-50 text-[10px]'}`} style={!isCompact ? { color: config.primaryColor } : {}}>
        <div className={`flex items-center justify-center ${isCompact ? 'w-3 h-3' : 'w-4 h-4'}`}><ICONS.Support /></div>
        <span>Tư vấn viên</span>
      </button>
    );
  };

  // --- TOOLTIP ---
  useEffect(() => {
    let hideTimeout: ReturnType<typeof setTimeout>;
    const triggerTooltip = () => {
      if (isWidgetOpen) return;
      setShowTooltip(true);
      hideTimeout = setTimeout(() => setShowTooltip(false), 5000);
    };
    const initialTimer = setTimeout(triggerTooltip, 1500);
    const intervalTimer = setInterval(triggerTooltip, 60000);
    return () => { clearTimeout(initialTimer); clearInterval(intervalTimer); clearTimeout(hideTimeout); };
  }, [isWidgetOpen]);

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

  const sendResizeCommand = useCallback((width: number | string) => {
    const commandWidth = window.innerWidth < 768 ? '100%' : width;
    if (window.parent && lastSentWidthRef.current !== commandWidth) {
      lastSentWidthRef.current = commandWidth;
      window.parent.postMessage({ type: 'CHAT_RESIZE', w: commandWidth }, '*');
    }
  }, []);

  useEffect(() => {
    const handleResize = () => { 
      const params = new URLSearchParams(window.location.search);
      if (params.get('embedSize')) return;
      const mobile = window.innerWidth < 768; 
      setIsMobile(prev => prev !== mobile ? mobile : prev); 
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (isMobile && !isEmbedded) { sendResizeCommand('100%'); }
    else if (isEmbedded) { const widths = { compact: 380, standard: 600, large: 850 }; sendResizeCommand(widths[embedSize as keyof typeof widths] || 550); }
    else { sendResizeCommand(currentView === 'admin' ? 900 : isSidebarOpen ? 850 : 550); }
  }, [isMobile, isSidebarOpen, currentView, sendResizeCommand, isEmbedded, embedSize]);

  // --- DATA LOADING & AUTH ---
  useEffect(() => {
    const loadSystemData = async () => {
      setIsConfigLoading(true);
      try {
        if (!auth.currentUser) { try { await signInAnonymously(auth); } catch (e) { console.warn('Lỗi đăng nhập ẩn danh:', e); } }

        const urlParams = new URLSearchParams(window.location.search);
        const unitParam = urlParams.get('unit');
        initialUnitRef.current = unitParam;
        if (unitParam && !involvedUnitsRef.current.includes(unitParam)) { involvedUnitsRef.current.push(unitParam); }

        const [loadedConfig, loadedAccounts] = await Promise.all([ConfigService.get(unitParam), AccountService.get(unitParam)]);

        let finalConfig = loadedConfig;
        let unitFocus = '';
        let customGreeting = '';

        if (unitParam) {
          const { UnitService } = await import('./services/unitService');
          const unitData = await UnitService.getById(unitParam);
          if (unitData) {
            unitFocus = unitData.unitFocus || '';
            customGreeting = unitData.customGreeting || '';
            finalConfig = { ...loadedConfig, botName: unitData.name, botAvatar: unitData.logoUrl || loadedConfig.sidebarLogoUrl || loadedConfig.botAvatar };
            setUnitId(unitParam);
            setIsUnitMode(true);
            setActiveUnit({ id: unitParam, name: unitData.name, avatar: unitData.logoUrl || loadedConfig.sidebarLogoUrl || loadedConfig.botAvatar });
          }
        } else {
          setActiveUnit({ id: 'portal', name: finalConfig.botName, avatar: finalConfig.botAvatar });
        }

        setConfig(finalConfig);
        setAccounts(loadedAccounts);

        if (!hasInitializedRef.current) {
          hasInitializedRef.current = true;
          let welcomeContent = '';
          if (unitParam) {
            if (customGreeting) { welcomeContent = customGreeting; }
            else if (unitFocus) { welcomeContent = `**Xin chào! Tôi là trợ lý AI chuyên trách về ${unitFocus} của ${finalConfig.botName}**. Tôi có thể giúp gì cho bạn hôm nay?`; }
            else { welcomeContent = `**Xin chào! Tôi là trợ lý AI của ${finalConfig.botName}**. Tôi có thể giúp gì cho bạn hôm nay?`; }
          } else {
            if (finalConfig.welcomeGreeting) { welcomeContent = finalConfig.welcomeGreeting; }
            else { welcomeContent = `**Xin chào! Chào mừng bạn đến với ${finalConfig.botName}** - Hệ thống điều phối thông tin trung tâm của Đại học Ngoại thương.\n\nTôi có thể hỗ trợ bạn kết nối tới các đơn vị (Đào tạo, Tài chính, CTSV, CNTT...) hoặc giải đáp thắc mắc chung. Bạn cần giúp gì hôm nay?`; }
          }
          const initialMsg: Message = { role: 'assistant', content: welcomeContent, timestamp: new Date(), senderName: finalConfig.botName, avatar: finalConfig.botAvatar };
          setMessages([initialMsg]);
          syncLogToCloud([initialMsg], unitParam);
        }
      } catch (error) { console.error('Error loading system data:', error); }
      finally { setIsConfigLoading(false); }
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) { if (!hasInitializedRef.current) loadSystemData(); } else { loadSystemData(); }
    });
    return () => unsubscribe();
  }, []);

  // --- ACCOUNT HANDLERS ---
  const handleUpdateAccounts = async (newAccounts: Account[]) => { setAccounts(newAccounts); await AccountService.save(newAccounts, initialUnitRef.current); };
  const handleAddAccount = (acc: Account, pass?: string) => { handleUpdateAccounts([...accounts, { ...acc, password: pass }]); };
  const handleUpdateAccountInfo = (id: string, updatedData: Partial<Account>) => { handleUpdateAccounts(accounts.map(a => a.id === id ? { ...a, ...updatedData } : a)); };
  const handleDeleteAccount = (id: string) => { handleUpdateAccounts(accounts.filter(a => a.id !== id)); };
  const handleToggleLock = (id: string) => { handleUpdateAccounts(accounts.map(a => a.id === id ? { ...a, isLocked: !a.isLocked } : a)); };
  const handleResetPassword = (id: string, newPassword?: string) => { handleUpdateAccounts(accounts.map(a => a.id === id ? { ...a, password: newPassword } : a)); showToast(`Đã cập nhật mật khẩu thành công.`, 'success'); };
  const handleUpdatePermissions = (id: string, permissions: string[]) => { handleUpdateAccounts(accounts.map(a => a.id === id ? { ...a, permissions } : a)); };

  const messagesRef = useRef<Message[]>(messages);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  const chatStatusRef = useRef<ChatStatus>(chatStatus);
  useEffect(() => { chatStatusRef.current = chatStatus; }, [chatStatus]);

  // --- LIVE CHAT SUBSCRIPTION ---
  useEffect(() => {
    const unsubscribe = ChatLogService.subscribeToSession(sessionIdRef.current, (session) => {
      if (session) {
        setChatStatus(session.status);
        if (session.involvedUnitIds) {
          involvedUnitsRef.current = session.involvedUnitIds;
        }
        if (session.status === 'agent_chatting' || session.status === 'pending_agent') { setIsLiveChatActive(true); } else { setIsLiveChatActive(false); }
        if (session.messages && session.messages.length > messages.length) {
          const lastMsg = session.messages[session.messages.length - 1];
          if (lastMsg.role === 'assistant') { setMessages(session.messages); setIsLoading(false); }
        }
      }
    });
    return () => unsubscribe();
  }, [messages.length]);

  // --- SUPPORT TIMEOUT & REMINDERS ---
  useEffect(() => {
    let timeoutTimer: ReturnType<typeof setInterval>;
    if (chatStatus === 'pending_agent') {
      timeoutTimer = setInterval(() => {
        const now = Date.now();
        const totalElapsed = now - supportStartTimeRef.current;
        const sinceLastReminder = now - lastReminderTimeRef.current;
        if (totalElapsed > SUPPORT_TIMEOUT_MS) { handleAutoFallback(); }
        else if (sinceLastReminder >= SUPPORT_REMINDER_MS) { sendSupportReminder(); lastReminderTimeRef.current = now; }
      }, 2000);
    }
    return () => { if (timeoutTimer) clearInterval(timeoutTimer); };
  }, [chatStatus]);

  // --- AUTO SCROLL ---
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [messages, currentView, isSidebarOpen, isLoading, isWidgetOpen]);

  // ✅ Cắt slice tin nhắn phù hợp cho từng unit bot.
  // - Portal (effectiveUnitId = undefined): lưu toàn bộ
  // - Unit bot X: lưu từ lời dẫn portal ngay trước → đến trước khi unit khác xuất hiện
  const sliceMessagesForUnit = (msgs: Message[], targetUnitId: string): Message[] => {
    if (targetUnitId === 'portal') return msgs;
    
    // Lọc tin nhắn: Giữ lại toàn bộ tin nhắn của User, của Portal, và của Unit này.
    // Loại bỏ tin nhắn của các Unit khác để bảo mật/tập trung, nhưng vẫn giữ nguyên ngữ cảnh.
    return msgs.filter(m => 
      m.role === 'user' || 
      m.unitId === 'portal' || 
      m.unitId === targetUnitId
    );
  };

  const syncLogToCloud = (currentMsgs: Message[], overrideUnitId?: string | null) => {
    if (currentView === 'admin') return;

    // 1. Nếu đang ở chế độ Bot Vệ tinh độc lập (Standalone Unit Mode)
    if (isUnitMode && initialUnitRef.current) {
      // CHỈ lưu bản cho Unit Bot, TUYỆT ĐỐI không lưu cho Portal
      const unitSession: ChatSession = {
        id: `${sessionIdRef.current}_${initialUnitRef.current}`,
        startTime: currentMsgs[0]?.timestamp.toISOString() || new Date().toISOString(),
        lastActivity: new Date().toISOString(),
        preview: currentMsgs[currentMsgs.length - 1]?.content.substring(0, 100) || '',
        messages: currentMsgs,
        status: chatStatus === 'new' ? 'new' : chatStatus,
        deviceInfo: isMobile ? 'Mobile' : 'Desktop',
        unitId: initialUnitRef.current,
        rootUnitId: initialUnitRef.current,
        involvedUnitIds: [initialUnitRef.current]
      };
      ChatLogService.saveLog(unitSession);
      return; // Kết thúc, không chạy tiếp phần lưu cho Portal
    }

    // 2. Nếu đang ở chế độ Bot Tổng (Portal Mode)
    // Lưu bản FULL cho Portal
    const portalSession: ChatSession = {
      id: sessionIdRef.current,
      startTime: currentMsgs[0]?.timestamp.toISOString() || new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      preview: currentMsgs[currentMsgs.length - 1]?.content.substring(0, 100) || '',
      messages: currentMsgs,
      status: chatStatus === 'new' ? 'new' : chatStatus,
      deviceInfo: isMobile ? 'Mobile' : 'Desktop',
      unitId: undefined, // Portal log
      rootUnitId: initialUnitRef.current,
      involvedUnitIds: involvedUnitsRef.current
    };
    ChatLogService.saveLog(portalSession);

    // CẬP NHẬT HỒI TỐ cho các Bot vệ tinh liên quan trong phiên chat của Portal
    involvedUnitsRef.current.forEach(uId => {
      if (uId === 'portal') return;
      const slicedMsgs = sliceMessagesForUnit(currentMsgs, uId);
      if (slicedMsgs.length > 0) {
        const unitSession: ChatSession = {
          id: `${sessionIdRef.current}_${uId}`,
          startTime: slicedMsgs[0]?.timestamp.toISOString() || new Date().toISOString(),
          lastActivity: new Date().toISOString(),
          preview: slicedMsgs[slicedMsgs.length - 1]?.content.substring(0, 100) || '',
          messages: slicedMsgs,
          status: chatStatus === 'new' ? 'new' : chatStatus,
          deviceInfo: isMobile ? 'Mobile' : 'Desktop',
          unitId: uId,
          rootUnitId: initialUnitRef.current,
          involvedUnitIds: involvedUnitsRef.current
        };
        ChatLogService.saveLog(unitSession);
      }
    });
  };

  const handleClearChat = () => { setShowClearChatConfirm(true); };

  const confirmClearChat = async () => {
    if (isLiveChatActive || chatStatus === 'pending_agent' || chatStatus === 'agent_chatting') { await ChatLogService.endSupportSession(sessionIdRef.current); }
    sessionIdRef.current = `sess_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    setIsLiveChatActive(false); setChatStatus('new'); setIsLoading(false);
    setUnitId(initialUnitRef.current); setIsUnitMode(!!initialUnitRef.current);
    involvedUnitsRef.current = initialUnitRef.current ? [initialUnitRef.current] : [];
    setActiveUnit(initialUnitRef.current ? { id: initialUnitRef.current, name: config.botName, avatar: config.botAvatar } : null);
    const initialMsg: Message = {
      role: 'assistant',
      content: initialUnitRef.current && config.botName
        ? `**Xin chào! Tôi là ${config.botName}**.\n\nTôi có thể giúp gì cho bạn hôm nay?`
        : `**Xin chào! Tôi là ${config.botName}** - Hệ thống điều phối thông tin trung tâm của Đại học Ngoại thương.\n\nTôi có thể hỗ trợ bạn kết nối tới các đơn vị (Đào tạo, Tài chính, CTSV, CNTT...) hoặc giải đáp thắc mắc chung. Bạn cần giúp gì hôm nay?`,
      timestamp: new Date(), senderName: config.botName, avatar: config.botAvatar
    };
    setMessages([initialMsg]);
    syncLogToCloud([initialMsg], initialUnitRef.current);
    setShowClearChatConfirm(false);
  };

  const checkWorkingHours = () => {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', hour: 'numeric', minute: 'numeric', hour12: false, weekday: 'short' });
    const parts = formatter.formatToParts(now);
    let hour = 0, minute = 0, weekday = '';
    for (const part of parts) { if (part.type === 'hour') hour = parseInt(part.value, 10); if (part.type === 'minute') minute = parseInt(part.value, 10); if (part.type === 'weekday') weekday = part.value; }
    const currentTime = hour + minute / 60;
    if (weekday === 'Sun' || weekday === 'Sat') return { isOpen: false, reason: 'weekend' };
    if (currentTime < 7.5 || currentTime >= 18.0) return { isOpen: false, reason: 'off_hours' };
    if (currentTime >= 12.0 && currentTime < 13.5) return { isOpen: false, reason: 'lunch_break' };
    return { isOpen: true, reason: 'open' };
  };

  const handleRequestSupport = async () => {
    if (chatStatus === 'pending_agent' || chatStatus === 'agent_chatting') return;
    const status = checkWorkingHours();
    if (!status.isOpen) {
      const message = status.reason === 'lunch_break'
        ? `**[Hệ thống]** Hiện tại đang là giờ nghỉ trưa (**12:00 - 13:30**).\n\nCác tư vấn viên sẽ quay lại hỗ trợ vào lúc 13:30 chiều nay.\n\n**Tuy nhiên, Chatbot AI vẫn có thể giải đáp các thông tin tự động cho bạn ngay lúc này. Bạn đang cần hỗ trợ về vấn đề gì ạ?**`
        : `**[Hệ thống]** Rất tiếc, hiện tại đã hết giờ làm việc hành chính hoặc là ngày nghỉ.\n\n- Giờ làm việc: **07:30 - 18:00** (Thứ 2 - Thứ 6).\n- Giờ nghỉ trưa: **12:00 - 13:30**.\n\nBạn vui lòng quay lại vào giờ làm việc tiếp theo.\n\n**Tuy nhiên, Chatbot AI vẫn có thể giải đáp các thông tin tự động cho bạn ngay lúc này. Bạn đang cần hỗ trợ về vấn đề gì ạ?**`;
      const sysMsg: Message = { role: 'assistant', content: message, timestamp: new Date() };
      const newMsgs = [...messages, sysMsg]; setMessages(newMsgs); syncLogToCloud(newMsgs); return;
    }
    setShowSupportConfirm(true);
  };

  const handleConfirmSupport = async () => {
    setShowSupportConfirm(false); setIsLiveChatActive(true); setChatStatus('pending_agent');
    supportStartTimeRef.current = Date.now(); lastReminderTimeRef.current = Date.now();
    await ChatLogService.requestSupport(sessionIdRef.current);
    const sysMsg: Message = { role: 'assistant', content: `**[Hệ thống]** Đã gửi yêu cầu hỗ trợ trực tuyến. Vui lòng chờ trong giây lát, nhân viên sẽ tiếp nhận cuộc trò chuyện của bạn.`, timestamp: new Date() };
    const newMsgs = [...messages, sysMsg]; setMessages(newMsgs); syncLogToCloud(newMsgs);
  };

  const sendSupportReminder = () => {
    const sysMsg: Message = { role: 'assistant', content: `**[Hệ thống]** Hiện tại các Tư vấn viên đều đang bận xử lý các yêu cầu khác. Bạn có thể tiếp tục kiên nhẫn chờ đợi hoặc nhấn nút **"Quay lại AI"** ở phía trên để được hỗ trợ tự động ngay lập tức.`, timestamp: new Date() };
    setMessages(prev => { const updated = [...prev, sysMsg]; syncLogToCloud(updated); return updated; });
  };

  const handleEndSupport = async () => { setShowEndSupportConfirm(true); showToast('Vui lòng xác nhận quay lại AI ở phía dưới.', 'info'); };

  const handleConfirmEndSupport = async () => {
    setShowEndSupportConfirm(false); setIsLiveChatActive(false); setChatStatus('resolved'); setIsLoading(false);
    await ChatLogService.endSupportSession(sessionIdRef.current);
    const sysMsg: Message = { role: 'assistant', content: '_[Hệ thống] Đã kết thúc hỗ trợ trực tuyến. Chatbot AI đã hoạt động trở lại._', timestamp: new Date() };
    const newMsgs = [...messages, sysMsg]; setMessages(newMsgs); syncLogToCloud(newMsgs);
  };

  const handleAutoFallback = async () => {
    if (chatStatusRef.current !== 'pending_agent') return;
    setIsLiveChatActive(false); setChatStatus('resolved'); setIsLoading(false);
    const contact = UNIT_CONTACTS[unitId || 'portal'] || UNIT_CONTACTS['portal'];
    const unitName = activeUnit?.name || config.botName;
    const fallbackMessage = `**[Hệ thống]** Rất xin lỗi bạn, hiện tại các tư vấn viên của **${unitName}** đều đang bận xử lý các yêu cầu khác và chưa thể tiếp nhận ngay cuộc trò chuyện này.\n\nĐể không làm gián đoạn việc hỗ trợ, hệ thống đã tự động kết nối lại với **Chatbot AI**. Bạn có thể tiếp tục đặt câu hỏi tại đây.\n\nNgoài ra, nếu vấn đề của bạn cần xử lý gấp, bạn có thể liên hệ trực tiếp qua:\n- **Hotline:** ${contact.phone}\n- **Email:** ${contact.email}\n\nHoặc bạn hãy để lại **Số điện thoại/Email** và nội dung cần hỗ trợ, chúng tôi sẽ chuyển thông tin đến bộ phận chuyên trách để liên hệ lại với bạn sớm nhất.`;
    const sysMsg: Message = { role: 'assistant', content: fallbackMessage, timestamp: new Date() };
    setMessages(prev => {
      const updated = [...prev, sysMsg];
      syncLogToCloud(updated);
      ChatLogService.saveLog({ id: sessionIdRef.current, startTime: updated[0]?.timestamp.toISOString() || new Date().toISOString(), lastActivity: new Date().toISOString(), preview: sysMsg.content.substring(0, 100), messages: updated, status: 'resolved', unitId: isUnitMode ? initialUnitRef.current || undefined : undefined, rootUnitId: initialUnitRef.current, involvedUnitIds: involvedUnitsRef.current });
      return updated;
    });
    await ChatLogService.endSupportSession(sessionIdRef.current);
  };

  const handleFeedback = (index: number, feedback: 'like' | 'dislike') => {
    if (isLiveChatActive) return;
    const newMessages = [...messages]; newMessages[index].feedback = feedback; setMessages(newMessages);
    ChatLogService.sendFeedback(sessionIdRef.current, index, feedback, newMessages);
  };

  const handleSend = useCallback(async (content: string, isAutoResend = false, customHistory?: Message[], customUnitId?: string) => {
    if (!content.trim()) return;
    const now = Date.now();
    if (!isAutoResend && now - lastSendTimeRef.current < 2000) { showToast('Vui lòng chờ giây lát...', 'warning'); return; }
    lastSendTimeRef.current = now;

    const originalUnit = activeUnitRef.current ? { ...activeUnitRef.current } : null;

    let msgsWithUser = customHistory || messages;
    if (!isAutoResend) {
      const userMessage: Message = { role: 'user', content, timestamp: new Date(), unitId: activeUnit?.id || 'portal' };
      msgsWithUser = [...messages, userMessage];
      setMessages(msgsWithUser); setInputValue(''); 
    }
    setIsLoading(true);
    syncLogToCloud(msgsWithUser);

    if (isLiveChatActive) { setIsLoading(false); return; }

    const botPlaceholder: Message = { role: 'assistant', content: '', timestamp: new Date(), unitId: customUnitId || activeUnit?.id || 'portal' };
    setMessages([...msgsWithUser, botPlaceholder]);

    try {
      // ... (parseNextTag remains same)
      const parseNextTag = (raw: string) => {
        // ...
        let customAvatar: string | undefined;
        let customName: string | undefined;
        let newUnitId: string | undefined;
        let finalContent = raw;
        const tagMatch = raw.match(/\[ACTION: SWITCH_UNIT(.*?)(?:\])/i);
        if (tagMatch) {
          const tagParts = tagMatch[1].split('|').map(p => p.trim());
          const idPart = tagParts.find(p => p.toLowerCase().startsWith('id:'));
          const namePart = tagParts.find(p => p.toLowerCase().startsWith('name:'));
          const avatarPart = tagParts.find(p => p.toLowerCase().startsWith('avatar:'));
          if (idPart) newUnitId = idPart.replace(/id:/i, '').trim();
          if (namePart) customName = namePart.replace(/name:/i, '').trim();
          if (avatarPart) customAvatar = avatarPart.replace(/avatar:/i, '').trim();
          finalContent = raw.replace(tagMatch[0], '').trim();
        }
        return { customName, customAvatar, newUnitId, finalContent };
      };

      console.log(`[handleSend] Starting. isAutoResend: ${isAutoResend}, customUnitId: ${customUnitId}, isUnitMode: ${isUnitMode}, unitId: ${unitId}`);
      
      const rawResponse = await sendMessageToGeminiStream(
        msgsWithUser,
        (accumulatedText) => {
          // Detect unit switch để cập nhật activeUnit realtime trong lúc streaming
          const nextPart = accumulatedText.includes('__HANDOFF__')
            ? accumulatedText.split('__HANDOFF__')[1]
            : accumulatedText;

          if (nextPart.includes('__NEXT__')) {
            const afterNext = nextPart.split('__NEXT__')[1]?.trim() || '';
            const { newUnitId, customName, customAvatar } = parseNextTag(afterNext);
            if (newUnitId && customName && activeUnitRef.current?.id !== newUnitId) {
              const newUnit = { id: newUnitId, name: customName, avatar: customAvatar };
              activeUnitRef.current = newUnit; setActiveUnit(newUnit); setUnitId(newUnitId);
            }
          }

          setMessages(() => {
            // Trường hợp có __HANDOFF__: 2 bong bóng (Unit A + Portal)
            if (accumulatedText.includes('__HANDOFF__')) {
              const [handoffPart, afterHandoff] = accumulatedText.split('__HANDOFF__');
              const handoffContent = handoffPart.trim();

              if (afterHandoff?.includes('__NEXT__')) {
                const [routerPart] = afterHandoff.split('__NEXT__');
                const routerContent = routerPart.trim();
                return [
                  ...msgsWithUser,
                  { role: 'assistant' as const, content: handoffContent, timestamp: new Date(), senderName: originalUnit?.name, avatar: originalUnit?.avatar, unitId: originalUnit?.id },
                  { role: 'assistant' as const, content: routerContent, timestamp: new Date(), unitId: 'portal' }
                ];
              }
              return [
                ...msgsWithUser,
                { role: 'assistant' as const, content: handoffContent, timestamp: new Date(), senderName: originalUnit?.name, avatar: originalUnit?.avatar, unitId: originalUnit?.id },
                { role: 'assistant' as const, content: afterHandoff?.trim() || '', timestamp: new Date(), unitId: 'portal' }
              ];
            }

            // Trường hợp có __NEXT__ (không có __HANDOFF__): 2 bong bóng
            if (accumulatedText.includes('__NEXT__')) {
              const [routerPart, unitPart] = accumulatedText.split('__NEXT__');
              const routerContent = routerPart.trim();
              const { customName, customAvatar, finalContent } = parseNextTag(unitPart?.trim() || '');
              return [
                ...msgsWithUser,
                { role: 'assistant' as const, content: routerContent, timestamp: new Date(), unitId: 'portal' },
                { role: 'assistant' as const, content: finalContent, timestamp: new Date(), senderName: customName, avatar: customAvatar, unitId: activeUnitRef.current?.id }
              ];
            }

            // Trường hợp thường: 1 bong bóng
            // SỬA: Luôn ưu tiên dùng Ref để tránh stale state danh tính
            const currentName = activeUnitRef.current?.name || config.botName;
            const currentAvatar = activeUnitRef.current?.avatar || config.botAvatar;
            return [...msgsWithUser, { role: 'assistant' as const, content: accumulatedText, timestamp: new Date(), senderName: currentName, avatar: isUnitMode ? undefined : currentAvatar }];
          });
        },
        customUnitId || (isUnitMode ? unitId : undefined),
        isUnitMode,
        isAutoResend
      );

      // Xử lý rawResponse cuối cùng sau khi stream hoàn tất
      // Trường hợp có __HANDOFF__: 2 bong bóng (Unit A + Portal), sau đó tự động gọi Unit B
      if (rawResponse.includes('__HANDOFF__')) {
        const [handoffPart, afterHandoff] = rawResponse.split('__HANDOFF__');
        const handoffContent = handoffPart.trim();

        if (afterHandoff?.includes('__NEXT__')) {
          const [routerPart, unitPart] = afterHandoff.split('__NEXT__');
          const routerContent = routerPart.trim();
          const { customName, customAvatar, newUnitId } = parseNextTag(unitPart?.trim() || '');
          
          let updatedUnitId = activeUnitRef.current?.id;
          if (newUnitId && customName) {
            updatedUnitId = newUnitId;
            const newUnit = { id: newUnitId, name: customName, avatar: customAvatar };
            activeUnitRef.current = newUnit; // Cập nhật Ref ngay lập tức
            setUnitId(newUnitId);
            if (!involvedUnitsRef.current.includes(newUnitId)) involvedUnitsRef.current.push(newUnitId);
            setActiveUnit(newUnit);
          }
          
          const handoffMsg: Message = { role: 'assistant', content: handoffContent, timestamp: new Date(), senderName: originalUnit?.name, avatar: originalUnit?.avatar, unitId: originalUnit?.id };
          const routerMsg: Message = { role: 'assistant', content: routerContent, timestamp: new Date(), unitId: 'portal' };
          
          const finalMsgs = [...msgsWithUser, handoffMsg, routerMsg];
          setMessages(finalMsgs);
          syncLogToCloud(finalMsgs);
          
          setIsLoading(false);
          
          // TỰ ĐỘNG GỌI TIẾP UNIT MỚI (Sequential Handoff)
          // Tăng delay lên 1.5s để mượt mà hơn và tránh race condition
          setTimeout(() => {
            handleSend(content, true, finalMsgs, updatedUnitId);
          }, 1500);
          return;
        }
      }

      // Trường hợp có __NEXT__ (không có __HANDOFF__): 2 bong bóng như cũ
      if (rawResponse.includes('__NEXT__')) {
        const [routerPart, unitPart] = rawResponse.split('__NEXT__');
        const routerContent = routerPart.trim();
        const { customName, customAvatar, newUnitId, finalContent } = parseNextTag(unitPart?.trim() || '');
        const routerMsg: Message = { role: 'assistant', content: routerContent, timestamp: new Date(), unitId: 'portal' };
        if (newUnitId) { setUnitId(newUnitId); if (!involvedUnitsRef.current.includes(newUnitId)) involvedUnitsRef.current.push(newUnitId); }
        if (newUnitId && customName) setActiveUnit({ id: newUnitId, name: customName, avatar: customAvatar });
        const unitMsg: Message = { role: 'assistant', content: finalContent || (customName ? `Xin chào, ${customName} sẵn sàng hỗ trợ bạn. Bạn cần giúp gì ạ?` : 'Xin lỗi.'), timestamp: new Date(), senderName: customName, avatar: customAvatar, unitId: activeUnitRef.current?.id };
        setMessages(() => { const final = [...msgsWithUser, routerMsg, unitMsg]; syncLogToCloud(final); return final; });
        setIsLoading(false);
        return;
      }

      // Trường hợp thường: 1 bong bóng
      let customAvatar: string | undefined = activeUnitRef.current?.avatar || config.botAvatar;
      let customName: string | undefined = activeUnitRef.current?.name || config.botName;
      let finalContent = rawResponse;
      const tagMatch = rawResponse.match(/\[ACTION: SWITCH_UNIT(.*?)(?:\])/i);
      if (tagMatch) {
        const { customName: n, customAvatar: a, newUnitId, finalContent: fc } = parseNextTag(rawResponse);
        customName = n; customAvatar = a; finalContent = fc;
        if (newUnitId && customName) { 
          const newUnit = { id: newUnitId, name: customName, avatar: customAvatar };
          activeUnitRef.current = newUnit;
          setUnitId(newUnitId); 
          if (!involvedUnitsRef.current.includes(newUnitId)) involvedUnitsRef.current.push(newUnitId); 
          setActiveUnit(newUnit); 
        }
      }
      setMessages(() => { 
        const final: Message[] = [...msgsWithUser, { role: 'assistant', content: finalContent, timestamp: new Date(), senderName: customName, avatar: customAvatar, unitId: activeUnitRef.current?.id }]; 
        syncLogToCloud(final); 
        return final; 
      });
      setIsLoading(false);

    } catch (e) {
      setMessages(prev => { const withoutPlaceholder = prev.filter((m, i) => !(i === prev.length - 1 && m.role === 'assistant' && m.content === '')); return [...withoutPlaceholder, { role: 'assistant' as const, content: 'Xin lỗi, hệ thống đang bận. Vui lòng thử lại sau giây lát.', timestamp: new Date() }]; });
      setIsLoading(false);
    }
  }, [messages, isMobile, currentView, isLiveChatActive, unitId, isUnitMode, activeUnit]);

  const handleAdminLogin = (u: string, p: string) => {
    if (u === 'administrator' && p === 'Ftu@root') { setCurrentUser({ id: 'master', username: 'administrator', fullName: 'Quản trị viên Hệ thống', email: 'administrator@ftu.edu.vn', role: 'Quản trị viên', isLocked: false }); setAdminLoginError(undefined); return; }
    const user = accounts.find(a => a.username === u && a.password === p);
    if (user) { if (user.isLocked) { setAdminLoginError('Tài khoản đã bị khóa.'); return; } setCurrentUser(user); setAdminLoginError(undefined); }
    else { setAdminLoginError('Sai tên đăng nhập hoặc mật khẩu.'); }
  };

  const handleCloseAdmin = () => setCurrentView('chat');
  const handleLogoutAdmin = () => { setCurrentUser(null); setCurrentView('chat'); };

  const handleSaveConfig = async () => {
    const targetUnitId = initialUnitRef.current;
    const success = await ConfigService.save(config, targetUnitId);
    if (success) {
      showToast('Đã lưu cấu hình thành công!', 'success');
      if (isUnitMode && targetUnitId) {
        const { UnitService } = await import('./services/unitService');
        const unitData = await UnitService.getById(targetUnitId);
        if (unitData) {
          const newLogo = config.sidebarLogoUrl || config.botAvatar || '';
          if (unitData.logoUrl !== newLogo || unitData.name !== config.botName) { await UnitService.save({ ...unitData, logoUrl: newLogo, name: config.botName || unitData.name }); }
          setActiveUnit(prev => prev ? { ...prev, name: config.botName || prev.name, avatar: newLogo } : null);
        }
      }
    } else showToast('Lỗi khi lưu cấu hình.', 'error');
  };

  const getActiveNotifications = () => {
    const now = new Date();
    return (config.notifications || []).filter(n => {
      if (!n.isActive) return false;
      const start = n.startTime ? new Date(n.startTime) : null;
      const end = n.endTime ? new Date(n.endTime) : null;
      if (start && now < start) return false;
      if (end && now > end) return false;
      return true;
    });
  };

  const activeNotifs = getActiveNotifications();

  const renderNotificationIcon = () => {
    const iconType = config.notificationStyle?.icon || 'bell';
    const IconWrapper = ({ children }: { children?: React.ReactNode }) => (
      <div className="relative w-6 h-6 text-white drop-shadow-md">
        {children}
        <svg className="absolute top-0 right-0 w-full h-full pointer-events-none" viewBox="0 0 24 24" fill="none"><circle cx="19" cy="5" r="3" fill="#EF4444" stroke="white" strokeWidth="1.5" /></svg>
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
            <path fillRule="evenodd" clipRule="evenodd" d="M5.26517 11C5.26517 7.53469 7.95713 4.69494 11.3631 4.51274C11.3838 4.22384 11.6247 4 11.9168 4C12.209 4 12.4499 4.22384 12.4706 4.51274C15.8765 4.69494 18.5685 7.53469 18.5685 11V13.8415C18.5685 14.242 18.7276 14.626 19.0108 14.9092L19.5685 15.4669V16.25H4.26517V15.4669L4.82283 14.9092C5.10606 14.626 5.26517 14.242 5.26517 13.8415V11ZM11.9168 19.25C13.1595 19.25 14.1668 18.2426 14.1668 17H9.66684C9.66684 18.2426 10.6742 19.25 11.9168 19.25Z" fill="currentColor" />
            <circle cx="19" cy="5" r="3" fill="#EF4444" stroke="white" strokeWidth="1.5" />
          </svg>
        </div>
      );
    }
  };

  const renderNotifSet = () => (
    <div className="flex items-center shrink-0 gap-8 px-4">
      {activeNotifs.map((notif, index) => (
        <span key={`${notif.id}-${index}`} className="font-semibold tracking-wide inline-flex items-center whitespace-nowrap" style={{ fontSize: config.notificationStyle?.fontSize || '11px', fontFamily: config.notificationStyle?.fontFamily || 'var(--font-main)' }}>
          <span>{notif.content}</span>
          <span className="text-white/40 ml-8 text-[8px] transform scale-125">●</span>
        </span>
      ))}
    </div>
  );

  // --- WIDGET CLOSED STATE ---
  if (!isWidgetOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-[999999] animate-fade-in-up font-sans" style={{ fontFamily: "'Inter', sans-serif" }}>
        <div className={`absolute bottom-full mb-4 right-1/2 translate-x-1/2 md:translate-x-0 md:right-0 group cursor-pointer transition-all duration-500 ease-out ${showTooltip ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-90 pointer-events-none'}`} onClick={() => setIsWidgetOpen(true)}>
          <div className="relative bg-white border border-[#C41E3A] py-3 px-5 rounded-[20px] shadow-[0_8px_30px_rgba(0,0,0,0.12)] whitespace-nowrap flex items-center gap-3 hover:scale-105 transition-transform">
            <span className="text-[13px] font-bold text-[#C41E3A] tracking-wide font-['Inter']">{config.botName} - Hỗ trợ 24/7</span>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-8 w-4 h-4 bg-white border-b border-r border-[#C41E3A] transform rotate-45"></div>
          </div>
        </div>
        <button onClick={() => setIsWidgetOpen(true)} className="w-[72px] h-[72px] rounded-full bg-white shadow-[0_8px_30px_rgba(183,28,28,0.25)] flex items-center justify-center hover:scale-105 transition-all duration-300 relative overflow-hidden group border-2 border-[#C41E3A]">
          <div className="absolute inset-0 rounded-full animate-ping [animation-duration:2s] border border-red-500/20"></div>
          <div className="relative z-10 w-full h-full p-3.5 flex items-center justify-center">
            <img src="https://upload.wikimedia.org/wikipedia/vi/4/47/FTU_logo_2020.svg" alt="FTU" className="w-[65%] h-[65%] object-contain drop-shadow-md" />
          </div>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`flex w-full overflow-hidden text-white relative ${(isMobile && !isEmbedded) ? 'fixed bottom-0 left-0 w-full rounded-t-[24px] shadow-[0_-10px_40px_rgba(0,0,0,0.2)] animate-fade-in-up' : ''}`}
      style={{ ...cssVariables, height: (isMobile && !isEmbedded) ? '85vh' : '100vh', fontFamily: 'var(--font-main)', backgroundColor: isEmbedded ? 'transparent' : 'var(--sidebar-bg)' }}
      data-embed-size={embedSize || 'none'}
    >
      {renderTetEffects()}

      {isConfigLoading && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/90">
          <div className="flex flex-col items-center space-y-4">
            <div className="animate-spin text-[var(--primary-color)] scale-150"><ICONS.Gear /></div>
            <p className="text-sm text-gray-200 animate-pulse font-bold uppercase tracking-widest">Khởi động hệ thống NEXUS...</p>
          </div>
        </div>
      )}

      {currentView === 'chat' && (
        <>
          {isMobile && isSidebarOpen && (<div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-40 animate-fade-in" onClick={() => setIsSidebarOpen(false)} />)}
          <div
            className={`h-full transition-all duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] z-50 overflow-hidden shrink-0 border-r border-white/10 ${isMobile ? 'absolute top-0 left-0 shadow-2xl' : 'relative'} ${isSidebarOpen ? (isMobile ? 'w-[85%] max-w-[300px] translate-x-0 opacity-100' : (embedSize ? 'w-[220px]' : 'w-[280px]') + ' opacity-100') : (isMobile ? 'w-[85%] max-w-[300px] -translate-x-full opacity-0' : 'w-0 opacity-0 border-none')}`}
            style={{ background: 'var(--sidebar-bg)' }}
          >
            <Sidebar
              isOpen={isSidebarOpen}
              links={config.sidebarLinks}
              onAdminClick={() => setCurrentView('admin')}
              onClearChat={handleClearChat}
              onClose={() => setIsSidebarOpen(false)}
              fontFamily={config.sidebarFontFamily}
              textColor={config.sidebarTextColor}
              backgroundColor={config.sidebarBackground}
              primaryColor={config.primaryColor}
              botName={config.botName}
              botAvatar={config.botAvatar}
              sidebarLogoUrl={config.sidebarLogoUrl}
              sidebarTitle={config.sidebarTitle}
              sidebarSubtitle={config.sidebarSubtitle}
            />
          </div>
        </>
      )}

      <div className="flex-1 relative min-w-0 shadow-2xl bg-white overflow-hidden" style={{ backgroundColor: 'var(--body-bg)', height: '100vh', display: 'grid', gridTemplateRows: 'auto auto 1fr' }}>
        {/* HEADER */}
        <div
          className={`shrink-0 flex items-center justify-between border-b z-20 transition-all duration-300 ${embedSize === 'compact' ? 'h-14 px-3' : (embedSize ? 'h-14 md:h-16 px-4' : 'h-16 md:h-20 px-4 md:px-6')}`}
          style={{ background: currentView === 'chat' ? config.headerBackground : '#1e293b', borderColor: 'rgba(0,0,0,0.05)', color: '#ffffff', fontFamily: config.headerFontFamily || config.chatFontFamily }}
        >
          <div className="flex items-center relative overflow-hidden flex-1 h-full">
            {currentView === 'chat' ? (
              <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="flex p-2.5 rounded-xl hover:bg-white/10 active:scale-95 transition-all mr-2 md:mr-3 text-white">
                {isSidebarOpen ? <ICONS.ChevronLeft /> : <ICONS.Menu />}
              </button>
            ) : (
              <button onClick={handleCloseAdmin} className="flex p-2.5 rounded-xl hover:bg-white/10 active:scale-95 transition-all mr-2 md:mr-3 text-white/80 hover:text-white" title="Quay lại Chatbot"><ICONS.ChevronLeft /></button>
            )}
            <div className="flex items-center overflow-hidden h-full">
              <div className="w-8 h-8 rounded-full border-2 border-white/20 overflow-hidden bg-white/20 backdrop-blur-sm shrink-0 z-10 relative">
                {config.botAvatar ? <img src={config.botAvatar} alt="Bot" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-white"><ICONS.Chat /></div>}
              </div>
              <div className="animate-reveal-text pl-3 flex flex-col justify-center text-white h-full">
                <span className="font-black text-base md:text-xl tracking-wider truncate block pr-2 drop-shadow-md uppercase">{currentView === 'chat' ? config.botName : 'Quản trị hệ thống'}</span>
                {isLiveChatActive && currentView === 'chat' && (<div className="flex items-center gap-1.5 opacity-90"><span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span><span className="text-[10px] font-medium uppercase tracking-wider">Nhân viên đang chat</span></div>)}
                {!isLiveChatActive && currentView === 'chat' && (<div className="flex items-center gap-1.5 opacity-80"><span className="w-2 h-2 rounded-full bg-green-400"></span><span className="text-[10px] font-medium uppercase tracking-wider">Trực tuyến</span></div>)}
              </div>
            </div>
          </div>
          {currentView === 'chat' && (<div className="flex items-center gap-2 self-center">{renderSupportButton()}</div>)}
        </div>

        {/* NOTIFICATION BANNER */}
        {currentView === 'chat' && activeNotifs.length > 0 && (
          <div className="shrink-0 h-9 md:h-10 flex items-center relative overflow-hidden z-10 border-b border-black/5 shadow-sm" style={{ backgroundColor: config.notificationStyle?.backgroundColor || config.primaryColor, color: config.notificationStyle?.textColor || '#ffffff', fontFamily: config.notificationStyle?.fontFamily || 'var(--font-main)' }}>
            <div className="absolute left-0 top-0 bottom-0 z-20 px-4 flex items-center shadow-[4px_0_12px_rgba(0,0,0,0.15)] bg-inherit h-full"><div className="animate-bell-shake scale-90 shrink-0">{renderNotificationIcon()}</div></div>
            <div className="flex-1 h-full overflow-hidden relative flex items-center ml-12 md:ml-14 mask-linear-fade">
              <div className="absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-inherit to-transparent z-10 pointer-events-none" style={{ ['--tw-gradient-from' as any]: config.notificationStyle?.backgroundColor || config.primaryColor }}></div>
              <div className="absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-inherit to-transparent z-10 pointer-events-none" style={{ ['--tw-gradient-from' as any]: config.notificationStyle?.backgroundColor || config.primaryColor }}></div>
              <div className="animate-marquee-infinite flex items-center">{renderNotifSet()}{renderNotifSet()}</div>
            </div>
          </div>
        )}

        <div className="flex flex-col overflow-hidden" style={{ minHeight: 0, height: '100%' }}>
          {currentView === 'chat' ? (
            <>
              <div className={`flex-1 overflow-y-auto space-y-5 custom-scrollbar transition-all flex flex-col justify-end ${isEmbedded ? 'p-3 pb-2' : 'p-4 md:p-6'}`} style={{ flexGrow: 1 }} ref={scrollRef}>
                {messages.map((msg, idx) => {
                  const isUnitMessage = msg.role === 'assistant' && !!msg.senderName && msg.senderName !== config.botName;
                  return (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in-up w-full group/msg`}>
                      {msg.role === 'assistant' && (
                        <div className="mr-3 self-end shrink-0 pb-1 flex flex-col items-center gap-1">
                          <div className="w-9 h-9 rounded-full flex items-center justify-center bg-white text-white shadow-sm ring-1 ring-black/5 overflow-hidden border-2 border-white">
                            {msg.avatar ? <img src={msg.avatar} className="w-full h-full object-cover" alt="Unit Avatar" onError={(e) => { (e.target as HTMLImageElement).src = 'https://cdn-icons-png.flaticon.com/512/4712/4712035.png'; }} /> : config.botAvatar ? <img src={config.botAvatar} className="w-full h-full object-cover" alt="Bot" /> : <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[var(--primary-color)] to-[var(--secondary-color)]"><ICONS.Brain /></div>}
                          </div>
                        </div>
                      )}
                      <div className="relative max-w-[85%]">
                        {msg.role === 'assistant' && msg.senderName && (() => {
                          const isPortalBot = msg.senderName === config.botName;
                          const isOnline = isPortalBot || (activeUnit && activeUnit.name === msg.senderName);
                          const unitColor = isUnitMessage ? '#1D4ED8' : 'var(--primary-color)';
                          
                          return (
                            <div className="flex items-center gap-3 mb-2 ml-1 animate-fade-in">
                              <span className="text-[12px] md:text-[13px] font-black uppercase tracking-tight" style={{ color: unitColor }}>
                                {msg.senderName}
                              </span>
                              <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border shadow-sm transition-all duration-500 ${isOnline ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                                <div className="relative flex h-1.5 w-1.5">
                                  {isOnline && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>}
                                  <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></span>
                                </div>
                                <span className={`text-[9px] font-bold uppercase tracking-tight ${isOnline ? 'text-green-700' : 'text-gray-600'}`}>
                                  {isOnline ? 'Trực tuyến' : 'Ngoại tuyến'}
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                        <div className={`px-5 py-4 rounded-[24px] shadow-md border transition-all duration-300 ${embedSize === 'compact' ? 'text-[13px] leading-relaxed' : 'text-[14.5px] leading-relaxed'} ${msg.role === 'user' ? 'text-white rounded-br-none border-transparent' : isUnitMessage ? 'text-gray-800 rounded-bl-none border-blue-100 bg-white hover:shadow-lg' : 'text-gray-800 rounded-bl-none border-gray-100 bg-white hover:shadow-lg'}`} style={msg.role === 'user' ? { background: 'var(--sidebar-bg)' } : {}}>
                          {msg.content ? <MarkdownRenderer content={msg.content} role={msg.role} isUnitMessage={isUnitMessage} /> : <div className="flex space-x-1.5 items-center h-6"><div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce"></div><div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce [animation-delay:0.15s]"></div><div className="w-2 h-2 bg-gray-300 rounded-full animate-bounce [animation-delay:0.3s]"></div></div>}
                        </div>
                        {msg.role === 'assistant' && !isLiveChatActive && (
                          <div className="flex items-center space-x-1 mt-1 ml-1 opacity-0 group-hover/msg:opacity-100 transition-opacity">
                            <button onClick={() => handleFeedback(idx, 'like')} className={`p-1 rounded-full hover:bg-gray-100 transition-colors ${msg.feedback === 'like' ? 'text-green-500' : 'text-gray-400'}`}><svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor"><path d="M2 10.5a1.5 1.5 0 113 0v6a1.5 1.5 0 01-3 0v-6zM6 10.333v5.43a2 2 0 001.106 1.79l.05.025A4 4 0 008.943 18h5.416a2 2 0 001.962-1.608l1.2-6A2 2 0 0015.56 8H12V4a2 2 0 00-2-2 1 1 0 00-1 1v.667a4 4 0 01-.8 2.4L6.8 7.933a4 4 0 00-.8 2.4z" /></svg></button>
                            <button onClick={() => handleFeedback(idx, 'dislike')} className={`p-1 rounded-full hover:bg-gray-100 transition-colors ${msg.feedback === 'dislike' ? 'text-red-500' : 'text-gray-400'}`}><svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor"><path d="M18 9.5a1.5 1.5 0 11-3 0v-6a1.5 1.5 0 013 0v6zM14 9.667v-5.43a2 2 0 00-1.105-1.79l-.05-.025A4 4 0 0011.055 2H5.64a2 2 0 00-1.962 1.608l-1.2 6A2 2 0 004.44 12H8v4a2 2 0 002 2 1 1 0 001-1v-.667a4 4 0 01.8-2.4l1.4-1.866a4 4 0 00.8-2.4z" /></svg></button>
                            {msg.feedback === 'dislike' && <span className="text-[9px] text-red-400 ml-1">Đã báo cáo</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {messages.length <= 1 && !isLoading && (
                  <div className={`mt-auto pt-4 ${embedSize === 'compact' ? 'px-0' : 'px-0'}`}>
                    <StarterPrompts prompts={config.starterPrompts} onSelect={handleSend} />
                  </div>
                )}
              </div>

              <div className={`bg-white/90 backdrop-blur-xl border-t border-gray-100/50 transition-all shrink-0 ${isEmbedded ? 'p-3' : 'p-4 md:p-6'}`}>

                {showClearChatConfirm && (
                  <div className="mb-3 animate-fade-in-up">
                    <div className="bg-white border border-gray-100 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.10)] overflow-hidden">
                      <div className="px-4 pt-4 pb-3 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm bg-red-500"><ICONS.Trash /></div>
                        <div className="flex-1 min-w-0"><p className="text-sm font-bold text-gray-900 leading-tight">Xóa lịch sử trò chuyện</p><p className="text-xs text-gray-400 mt-0.5 leading-relaxed">Bạn có chắc chắn muốn xóa toàn bộ lịch sử trò chuyện hiện tại không? Hành động này không thể hoàn tác.</p></div>
                        <button onClick={() => setShowClearChatConfirm(false)} className="w-6 h-6 flex items-center justify-center rounded-full text-gray-300 hover:text-gray-500 hover:bg-gray-100 transition-all shrink-0 -mt-0.5 -mr-1"><svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
                      </div>
                      <div className="h-px bg-gray-50 mx-4" />
                      <div className="px-4 py-3 flex items-center justify-end gap-2">
                        <button onClick={() => setShowClearChatConfirm(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-all active:scale-95">Huỷ bỏ</button>
                        <button onClick={confirmClearChat} className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-500 hover:bg-red-600 transition-all shadow-sm active:scale-95">Xóa lịch sử</button>
                      </div>
                    </div>
                  </div>
                )}

                {showSupportConfirm && (
                  <div className="mb-3 animate-fade-in-up">
                    <div className="bg-white border border-gray-100 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.10)] overflow-hidden">
                      <div className="px-4 pt-4 pb-3 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm" style={{ background: 'var(--sidebar-bg)' }}><div className="w-5 h-5 text-white"><ICONS.Support /></div></div>
                        <div className="flex-1 min-w-0"><p className="text-sm font-bold text-gray-900 leading-tight">Kết nối tư vấn viên trực tuyến</p><p className="text-xs text-gray-400 mt-0.5 leading-relaxed">AI tạm dừng — nhân viên sẽ tiếp nhận và hỗ trợ bạn trực tiếp</p></div>
                        <button onClick={() => setShowSupportConfirm(false)} className="w-6 h-6 flex items-center justify-center rounded-full text-gray-300 hover:text-gray-500 hover:bg-gray-100 transition-all shrink-0 -mt-0.5 -mr-1"><svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
                      </div>
                      <div className="h-px bg-gray-50 mx-4" />
                      <div className="px-4 py-3 flex items-center justify-end gap-2">
                        <button onClick={() => setShowSupportConfirm(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-all active:scale-95">Huỷ bỏ</button>
                        <button onClick={handleConfirmSupport} className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 flex items-center gap-1.5" style={{ background: 'var(--sidebar-bg)' }}>
                          <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                          Kết nối ngay
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {showEndSupportConfirm && (
                  <div className="mb-3 animate-fade-in-up">
                    <div className="bg-white border border-gray-100 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.10)] overflow-hidden">
                      <div className="px-4 pt-4 pb-3 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center shrink-0 shadow-sm"><div className="w-5 h-5 text-gray-500"><ICONS.Brain /></div></div>
                        <div className="flex-1 min-w-0"><p className="text-sm font-bold text-gray-900 leading-tight">Quay lại Chatbot AI?</p><p className="text-xs text-gray-400 mt-0.5 leading-relaxed">Phiên tư vấn sẽ kết thúc và AI sẽ hoạt động trở lại</p></div>
                        <button onClick={() => setShowEndSupportConfirm(false)} className="w-6 h-6 flex items-center justify-center rounded-full text-gray-300 hover:text-gray-500 hover:bg-gray-100 transition-all shrink-0 -mt-0.5 -mr-1"><svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
                      </div>
                      <div className="h-px bg-gray-50 mx-4" />
                      <div className="px-4 py-3 flex items-center justify-end gap-2">
                        <button onClick={() => setShowEndSupportConfirm(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-all active:scale-95">Tiếp tục chờ</button>
                        <button onClick={handleConfirmEndSupport} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gray-700 hover:bg-gray-800 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all active:scale-95 flex items-center gap-1.5">
                          <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                          Quay lại AI
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={(e) => { e.preventDefault(); handleSend(inputValue); }} className="relative max-w-4xl mx-auto mb-0">
                  <input
                    type="text" value={inputValue} onChange={(e) => setInputValue(e.target.value)}
                    placeholder={isLiveChatActive ? 'Nhập tin nhắn cho nhân viên...' : 'Nhập câu hỏi của bạn...'}
                    className={`w-full bg-gray-50/80 border border-gray-200/60 rounded-2xl focus:ring-2 focus:ring-[var(--primary-color)]/20 focus:border-[var(--primary-color)] outline-none text-gray-800 transition-all shadow-sm hover:bg-white ${embedSize === 'compact' ? 'py-2.5 px-4 pr-12 text-sm' : 'py-4 px-6 pr-14 text-base'}`}
                  />
                  <button type="submit" disabled={!inputValue.trim() || isLoading} className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-xl text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-md active:scale-95 hover:shadow-lg ${embedSize === 'compact' ? 'p-2' : 'p-2.5'}`} style={{ background: inputValue.trim() ? 'var(--sidebar-bg)' : '#9ca3af' }}>
                    <ICONS.Send />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden">
              {currentUser ? (
                <ErrorBoundary fallbackTitle="Admin Panel gặp sự cố" fallbackMessage="Vui lòng tải lại trang. Nếu lỗi vẫn tiếp tục, hãy liên hệ kỹ thuật viên.">
                  <AdminPanel
                    currentUser={currentUser} accounts={accounts}
                    onAddAccount={handleAddAccount} onUpdateAccount={handleUpdateAccountInfo}
                    onToggleLock={handleToggleLock} onResetPassword={handleResetPassword}
                    onUpdatePermissions={handleUpdatePermissions} onDeleteAccount={handleDeleteAccount}
                    config={config} onUpdateConfig={setConfig} onSaveConfig={handleSaveConfig}
                    onBack={handleLogoutAdmin} onClose={handleCloseAdmin}
                    isUnitMode={isUnitMode} unitId={initialUnitRef.current}
                  />
                </ErrorBoundary>
              ) : (
                <AdminLogin onLogin={handleAdminLogin} onCancel={() => setCurrentView('chat')} error={adminLoginError} />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <ToastProvider>
      <ErrorBoundary fallbackTitle="Ứng dụng gặp sự cố" fallbackMessage="Vui lòng tải lại trang để tiếp tục sử dụng.">
        <EmbedProvider>
          <AppContent />
        </EmbedProvider>
      </ErrorBoundary>
    </ToastProvider>
  );
};

export default App;
