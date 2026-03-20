import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { ICONS } from '../constants';
import { ChatLogService } from '../services/chatLog';
import { ChatSession, ChatStatus, Message, Account, UnitConfig } from '../types';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface ChatHistoryProps {
  currentUser: Account;
  viewMode?: 'monitor' | 'support';
  unitId?: string | null;
  units?: UnitConfig[];
}

type SupportTab = 'workspace' | 'history';
type ScopeType = 'global' | 'portal' | 'unit';

interface ScopeSelection {
  type: ScopeType;
  unitId?: string;
  unitName?: string;
}

// --- SCOPE SELECTOR (inline, compact cho ChatHistory) ---
interface ScopeSelectorProps {
  scope: ScopeSelection;
  onScopeChange: (scope: ScopeSelection) => void;
  units: UnitConfig[];
}

const ScopeSelector: React.FC<ScopeSelectorProps> = ({ scope, onScopeChange, units }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="w-full bg-gray-100 p-1 rounded-lg flex items-center gap-1">
      {/* Global */}
      <button
        onClick={() => onScopeChange({ type: 'global' })}
        className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold transition-all whitespace-nowrap ${
          scope.type === 'global'
            ? 'bg-white text-violet-700 shadow-sm'
            : 'text-gray-500 hover:text-gray-700'
        }`}
      >
        <span>🌐</span>
        <span>Toàn hệ thống</span>
      </button>

      {/* Portal */}
      <button
        onClick={() => onScopeChange({ type: 'portal' })}
        className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold transition-all whitespace-nowrap ${
          scope.type === 'portal'
            ? 'bg-white text-red-700 shadow-sm'
            : 'text-gray-500 hover:text-gray-700'
        }`}
      >
        <span>🏛️</span>
        <span>FTU NEXUS Portal</span>
      </button>

      {/* Divider */}
      {units.length > 0 && <div className="w-px h-5 bg-gray-300 mx-0.5 shrink-0"></div>}

      {/* Unit Dropdown */}
      {units.length > 0 && (
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold transition-all whitespace-nowrap ${
              scope.type === 'unit'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {scope.type === 'unit' ? (
              <>
                {(() => {
                  const unit = units.find(u => u.id === scope.unitId);
                  return unit?.logoUrl
                    ? <img src={unit.logoUrl} alt="" className="w-3.5 h-3.5 rounded-full object-cover shrink-0" />
                    : <span>🛰️</span>;
                })()}
                <span className="max-w-[140px] truncate">{scope.unitName}</span>
              </>
            ) : (
              <>
                <span>🛰️</span>
                <span>Bot Vệ tinh</span>
              </>
            )}
            <svg className={`w-2.5 h-2.5 shrink-0 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {isDropdownOpen && (
            <div className="absolute top-full left-0 mt-2 w-60 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="p-2 border-b border-gray-100 bg-gray-50">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-1">Bot Vệ tinh</span>
              </div>
              <div className="max-h-64 overflow-y-auto custom-scrollbar py-1">
                {units.map(unit => (
                  <button
                    key={unit.id}
                    onClick={() => { onScopeChange({ type: 'unit', unitId: unit.id, unitName: unit.name }); setIsDropdownOpen(false); }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-blue-50 transition-colors text-left ${scope.type === 'unit' && scope.unitId === unit.id ? 'bg-blue-50' : ''}`}
                  >
                    <div className="w-7 h-7 rounded-full bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-sm">
                      {unit.logoUrl ? <img src={unit.logoUrl} alt="" className="w-full h-full object-cover" /> : '🛰️'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-gray-900 truncate">{unit.name}</div>
                    </div>
                    {scope.type === 'unit' && scope.unitId === unit.id && <span className="text-blue-600 text-xs shrink-0">✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const ChatHistory: React.FC<ChatHistoryProps> = ({ currentUser, viewMode = 'monitor', unitId, units = [] }) => {
  const canReply = currentUser.role === 'Quản trị viên' || (currentUser.permissions && currentUser.permissions.includes('live_agent'));

  // Khởi tạo scope từ unitId prop
  const getInitialScope = (): ScopeSelection => {
    if (unitId) return { type: 'unit', unitId, unitName: units.find(u => u.id === unitId)?.name || 'Bot Vệ tinh' };
    // Portal Admin mặc định xem "toàn hệ thống" cho monitor, "portal" cho support
    if (viewMode === 'support') return { type: 'portal' };
    return { type: 'global' };
  };

  // STATE
  const [scope, setScope] = useState<ScopeSelection>(getInitialScope);
  const [logs, setLogs] = useState<ChatSession[]>([]);
  const [selectedLog, setSelectedLog] = useState<ChatSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // SUPPORT MODE TABS
  const [supportTab, setSupportTab] = useState<SupportTab>('workspace');

  // FILTERS
  const [filterStatus, setFilterStatus] = useState<ChatStatus | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // CHAT INTERACTION
  const [adminInput, setAdminInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // RESET STATE ON VIEW CHANGE
  useEffect(() => {
    setSelectedLog(null);
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
    if (viewMode === 'support') {
      setSupportTab('workspace');
      // Support mode luôn dùng Portal scope (live agent chỉ operate trên portal)
      setScope({ type: 'portal' });
    }
  }, [viewMode]);

  // Khi scope thay đổi → reset selected log
  const handleScopeChange = (newScope: ScopeSelection) => {
    setScope(newScope);
    setSelectedLog(null);
  };

  /**
   * Fetch logs theo scope.
   * - global: fetch portal + tất cả units, merge + dedup
   * - portal: chỉ portal (unitId = null)
   * - unit: theo unitId cụ thể
   */
  const fetchLogsByScope = async (s: ScopeSelection, limit: number): Promise<ChatSession[]> => {
    if (s.type === 'portal') {
      return ChatLogService.getLogs(limit, null, false);
    }
    if (s.type === 'unit') {
      return ChatLogService.getLogs(limit, s.unitId, false);
    }
    // Global: fetch portal + tất cả units song song
    const fetchPromises = [
      ChatLogService.getLogs(limit, null, false),
      ...units.map(u => ChatLogService.getLogs(Math.floor(limit / Math.max(units.length, 1)), u.id, false))
    ];
    const results = await Promise.all(fetchPromises);
    const seen = new Set<string>();
    const merged: ChatSession[] = [];
    for (const arr of results) {
      for (const log of arr) {
        if (!seen.has(log.id)) { seen.add(log.id); merged.push(log); }
      }
    }
    // Sort by lastActivity desc
    return merged.sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime());
  };

  const fetchLogs = async () => {
    if (!selectedLog) setIsLoading(true);
    const fetchLimit = (viewMode === 'support' && supportTab === 'workspace') ? 50 : 100;
    const data = await fetchLogsByScope(scope, fetchLimit);
    setLogs(data);
    if (!selectedLog) setIsLoading(false);
  };

  // DATA FETCHING LOOP
  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, viewMode === 'support' ? 5000 : 10000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, supportTab, scope]);

  // REAL-TIME SESSION SUBSCRIPTION
  useEffect(() => {
    let unsubscribe: () => void;
    if (selectedLog) {
      unsubscribe = ChatLogService.subscribeToSession(selectedLog.id, (updatedSession) => {
        if (updatedSession) {
          setSelectedLog(updatedSession);
          setLogs(prev => prev.map(l => l.id === updatedSession.id ? updatedSession : l));
        }
      });
    }
    return () => { if (unsubscribe) unsubscribe(); };
  }, [selectedLog?.id]);

  // AUTO SCROLL
  useEffect(() => {
    if (messagesEndRef.current) messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [selectedLog?.messages]);

  const handleUpdateStatus = async (status: ChatStatus) => {
    if (!selectedLog) return;
    await ChatLogService.updateStatus(selectedLog.id, status);
    setSelectedLog(prev => prev ? { ...prev, status } : null);
  };

  const handleDeleteLog = async () => {
    if (!selectedLog) return;
    if (!window.confirm("Bạn có chắc chắn muốn xóa vĩnh viễn lịch sử hội thoại này không?")) return;
    alert("Tính năng xóa đang được phát triển.");
  };

  const handleSendAdminMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminInput.trim() || !selectedLog) return;
    if (!canReply) { alert("Bạn không có quyền trả lời tin nhắn này."); return; }
    setIsSending(true);
    await ChatLogService.sendAdminMessage(selectedLog.id, adminInput, selectedLog.messages);
    setAdminInput('');
    setIsSending(false);
  };

  const handleExportPDF = async () => {
    if (!selectedLog) return;
    setIsExporting(true);
    try {
      const input = document.getElementById('chat-history-content');
      if (!input) throw new Error("Element not found");
      const canvas = await html2canvas(input, { scale: 2, useCORS: true, logging: false, backgroundColor: '#FFFFFF', windowWidth: 800 });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const imgWidth = canvas.width; const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdf.internal.pageSize.getHeight() / imgHeight);
      pdf.addImage(imgData, 'PNG', 10, 10, imgWidth * ratio - 20, imgHeight * ratio);
      pdf.save(`Chat-History-${selectedLog.id}.pdf`);
    } catch (err) {
      console.error(err); alert("Lỗi xuất PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  const getStatusBadge = (status: ChatStatus) => {
    switch (status) {
      case 'resolved': return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700 border border-green-200">Đã xong</span>;
      case 'manual_intervention': return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-100">Cần can thiệp</span>;
      case 'incorrect_info': return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-100">Sai thông tin</span>;
      case 'pending_agent': return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200 animate-pulse">Wait</span>;
      case 'agent_chatting': return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200">Chatting</span>;
      default: return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-gray-50 text-gray-500 border border-gray-100">Mới</span>;
    }
  };

  // Nhãn unit cho mỗi log (dùng khi xem Global)
  const getUnitLabel = (log: ChatSession) => {
    if (!log.unitId) return null;
    const unit = units.find(u => u.id === log.unitId);
    if (!unit) return null;
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
        {unit.logoUrl ? <img src={unit.logoUrl} alt="" className="w-2.5 h-2.5 rounded-full object-cover" /> : '🛰️'}
        {unit.name}
      </span>
    );
  };

  // --- FILTERING LOGIC ---
  const filteredLogs = logs.filter(l => {
    let matchesView = true;
    if (viewMode === 'support') {
      if (supportTab === 'workspace') matchesView = (l.status === 'pending_agent' || l.status === 'agent_chatting');
      else matchesView = l.status === 'resolved';
    }
    const matchesSearch = searchTerm === '' ? true : (l.id.toLowerCase().includes(searchTerm.toLowerCase()) || l.preview?.toLowerCase().includes(searchTerm.toLowerCase()));
    let matchesDate = true;
    const shouldCheckDate = (viewMode === 'monitor') || (viewMode === 'support' && supportTab === 'history');
    if (shouldCheckDate && (startDate || endDate)) {
      const logDate = new Date(l.startTime).setHours(0, 0, 0, 0);
      const start = startDate ? new Date(startDate).setHours(0, 0, 0, 0) : null;
      const end = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : null;
      if (start && logDate < start) matchesDate = false;
      if (end && logDate > end) matchesDate = false;
    }
    return matchesView && matchesSearch && matchesDate;
  });

  const sortedLogs = [...filteredLogs].sort((a, b) => {
    if (viewMode === 'support' && supportTab === 'workspace') {
      if (a.status === 'pending_agent' && b.status !== 'pending_agent') return -1;
      if (b.status === 'pending_agent' && a.status !== 'pending_agent') return 1;
    }
    return new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime();
  });

  const pendingCount = logs.filter(l => l.status === 'pending_agent').length;
  const chattingCount = logs.filter(l => l.status === 'agent_chatting').length;

  // Nhãn scope hiện tại
  const getScopeBadgeColor = () => {
    if (scope.type === 'global') return 'bg-violet-50 text-violet-700 border-violet-200';
    if (scope.type === 'portal') return 'bg-red-50 text-red-700 border-red-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
  };

  return (
    <div className="h-full flex flex-col bg-[#F8F9FA] rounded-xl overflow-hidden border border-gray-200 shadow-sm font-['Inter']">

      {/* --- TOP BAR --- */}
      <div className="bg-white border-b border-gray-200 shrink-0">

        {/* Row 1: Scope Selector (toàn bộ chiều rộng) */}
        {!unitId && viewMode === 'monitor' && (
          <div className="px-3 pt-3 pb-0">
            <ScopeSelector scope={scope} onScopeChange={handleScopeChange} units={units} />
          </div>
        )}

        {/* Row 1 (support mode): Support Tabs */}
        {viewMode === 'support' && (
          <div className="px-3 pt-3 pb-0 flex justify-between items-center">
            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button
                onClick={() => setSupportTab('workspace')}
                className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${supportTab === 'workspace' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <span className={supportTab === 'workspace' ? 'text-red-600' : ''}><ICONS.Support /></span>
                <span>Bàn trực</span>
                {(pendingCount > 0 || chattingCount > 0) && (
                  <span className="bg-red-500 text-white text-[9px] px-1.5 rounded-full">{pendingCount + chattingCount}</span>
                )}
              </button>
              <button
                onClick={() => setSupportTab('history')}
                className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-2 ${supportTab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <span><ICONS.Layers /></span>
                <span>Lịch sử tư vấn</span>
              </button>
            </div>
          </div>
        )}

        {/* Row 1 (unit locked mode): Badge */}
        {unitId && (
          <div className="px-3 pt-3 pb-0">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold ${getScopeBadgeColor()}`}>
              🛰️ {scope.unitName || 'Bot Vệ tinh'}
            </span>
          </div>
        )}

        {/* Row 2: Search + Date filters */}
        <div className="p-3 flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative w-full md:w-64 shrink-0">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>
            <input
              type="text"
              placeholder="Tìm kiếm ID, nội dung..."
              className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:bg-white focus:border-[#B71C1C] focus:ring-1 focus:ring-[#B71C1C] outline-none transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Contextual Filters */}
          {viewMode === 'support' && supportTab === 'workspace' ? (
            <>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold bg-red-50 border-red-200 text-red-700">
                🔥 Chờ xử lý: {pendingCount}
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold bg-blue-50 border-blue-200 text-blue-700">
                💬 Đang chat: {chattingCount}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 animate-fade-in">
              <span className="text-xs font-bold text-gray-500 uppercase shrink-0">Lọc ngày:</span>
              <input
                type="date"
                className="px-2 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-700 focus:border-[#B71C1C] outline-none shadow-sm"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <span className="text-gray-400">-</span>
              <input
                type="date"
                className="px-2 py-1.5 bg-white border border-gray-200 rounded-md text-xs font-medium text-gray-700 focus:border-[#B71C1C] outline-none shadow-sm"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          )}

          {/* Scope count indicator */}
          {!unitId && scope.type !== 'portal' && viewMode === 'monitor' && (
            <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold ml-auto ${getScopeBadgeColor()}`}>
              {scope.type === 'global' ? '🌐 Toàn hệ thống' : `🛰️ ${scope.unitName}`}
              <span className="text-gray-400 font-normal ml-1">· {sortedLogs.length} phiên</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* --- LEFT COLUMN: LIST --- */}
        <div className="w-full md:w-[320px] flex flex-col border-r border-gray-200 bg-white h-full overflow-hidden shrink-0">
          <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
            {isLoading && !logs.length ? (
              <div className="flex flex-col items-center justify-center pt-10 gap-2">
                <div className="animate-spin text-gray-400"><ICONS.Gear /></div>
                {scope.type === 'global' && <p className="text-xs text-gray-400 text-center">Đang tải toàn hệ thống...</p>}
              </div>
            ) : sortedLogs.length === 0 ? (
              <div className="text-center text-gray-400 text-xs pt-20 flex flex-col items-center">
                <span className="scale-150 opacity-20 mb-2"><ICONS.Chat /></span>
                <span>Không tìm thấy dữ liệu.</span>
              </div>
            ) : (
              sortedLogs.map(log => {
                const isSelected = selectedLog?.id === log.id;
                const isPending = log.status === 'pending_agent';
                return (
                  <button
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className={`w-full text-left p-3.5 rounded-xl transition-all group relative border shadow-sm hover:shadow-md ${
                      isSelected
                        ? 'border-blue-500 ring-1 ring-blue-500 bg-blue-50/50'
                        : (isPending && viewMode === 'support' && supportTab === 'workspace'
                          ? 'bg-red-50/30 border-red-500 border-l-[4px] hover:bg-red-50'
                          : 'bg-white border-gray-200 hover:border-gray-300')
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1.5">
                      <div className="flex items-center gap-2">
                        {isPending && viewMode === 'support' && <span className="w-2 h-2 rounded-full bg-red-600 animate-ping"></span>}
                        <span className={`text-xs font-bold font-mono ${isSelected ? 'text-blue-700' : 'text-gray-900'}`}>
                          #{log.id.substring(0, 24).slice(-5).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-[10px] font-medium text-gray-400">
                        {new Date(log.lastActivity).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className={`text-xs line-clamp-1 font-medium pr-2 ${isPending ? 'text-gray-800 font-semibold' : 'text-gray-500'}`}>
                        {log.preview || '(Trống)'}
                      </div>
                      <span className="text-[10px] text-gray-300">{log.deviceInfo === 'Mobile' ? '📱' : '💻'}</span>
                    </div>
                    <div className="mt-2 flex justify-between items-center flex-wrap gap-1">
                      {getStatusBadge(log.status)}
                      <div className="flex items-center gap-1">
                        {/* Unit label khi đang xem global */}
                        {scope.type === 'global' && getUnitLabel(log)}
                        <span className="text-[9px] text-gray-400">
                          {new Date(log.startTime).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* --- RIGHT COLUMN: DETAILS --- */}
        <div className="flex-1 bg-[#F8F9FA] flex flex-col relative h-full overflow-hidden min-w-0">
          {selectedLog ? (
            <>
              {/* Detail Header & Toolbar */}
              <div className="h-16 px-6 border-b border-gray-200 bg-white flex justify-between items-center shrink-0 shadow-sm z-20">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-gray-900 font-bold text-sm">Phiên #{selectedLog.id}</h2>
                    {getStatusBadge(selectedLog.status)}
                    {/* Hiện unit badge nếu session thuộc unit */}
                    {selectedLog.unitId && scope.type === 'global' && (() => {
                      const unit = units.find(u => u.id === selectedLog.unitId);
                      return unit ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
                          {unit.logoUrl ? <img src={unit.logoUrl} alt="" className="w-3 h-3 rounded-full" /> : '🛰️'}
                          {unit.name}
                        </span>
                      ) : null;
                    })()}
                  </div>
                  <span className="text-[11px] text-gray-500 flex items-center gap-1">
                    <span>Bắt đầu: {new Date(selectedLog.startTime).toLocaleString('vi-VN')}</span>
                    <span>•</span>
                    <span>{selectedLog.deviceInfo || 'Web User'}</span>
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  {(viewMode === 'monitor' || (viewMode === 'support' && supportTab === 'history')) && (
                    <>
                      <button
                        onClick={handleExportPDF}
                        disabled={isExporting}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all disabled:opacity-50"
                      >
                        {isExporting ? <div className="w-3 h-3 border-2 border-gray-400 border-t-gray-700 rounded-full animate-spin"></div> : <ICONS.FileText />}
                        <span>PDF</span>
                      </button>
                      <button onClick={handleDeleteLog} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors" title="Xóa lịch sử">
                        <ICONS.Trash />
                      </button>
                    </>
                  )}
                  {viewMode === 'support' && supportTab === 'workspace' && (
                    <>
                      {selectedLog.status !== 'agent_chatting' && (
                        <button onClick={() => handleUpdateStatus('agent_chatting')} className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-blue-600 text-white hover:bg-blue-700 shadow-sm">
                          Tiếp nhận
                        </button>
                      )}
                      <button onClick={() => handleUpdateStatus('resolved')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-bold hover:bg-green-700 transition-all shadow-sm">
                        <ICONS.Shield /> <span>Hoàn tất</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Chat Content */}
              <div className="flex-1 overflow-y-auto p-6 custom-scrollbar relative bg-[#F1F5F9]" style={{ paddingBottom: (viewMode === 'support' && supportTab === 'workspace') ? '20px' : '40px' }}>
                <div id="chat-history-content" className="max-w-3xl mx-auto space-y-6">
                  <div className="flex justify-center mb-6">
                    <span className="text-[10px] font-bold text-gray-400 bg-gray-200/50 px-3 py-1 rounded-full uppercase tracking-wider">
                      {new Date(selectedLog.startTime).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                  {selectedLog.messages.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div key={idx} className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
                        <div className={`flex max-w-[85%] gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                          <div className={`w-8 h-8 rounded-full flex shrink-0 items-center justify-center text-xs shadow-sm mt-1 border overflow-hidden ${isUser ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200'}`}>
                            {isUser ? 'U' : (msg.avatar ? <img src={msg.avatar} alt="Bot" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <ICONS.Brain />)}
                          </div>
                          <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                            {!isUser && (
                              <span className="text-[10px] font-bold text-gray-500 mb-1 ml-1 uppercase tracking-tight">
                                {msg.senderName || 'FTU NEXUS'}
                              </span>
                            )}
                            <div className={`px-4 py-2.5 text-sm leading-relaxed shadow-sm ${isUser ? 'bg-white border border-blue-100 text-gray-900 rounded-2xl rounded-tr-none' : 'bg-white text-gray-900 border border-gray-200 rounded-2xl rounded-tl-none'}`}>
                              <div className="prose prose-sm max-w-none break-words">
                                <ReactMarkdown components={{
                                  p: ({ node, ...props }) => <p className="mb-1 last:mb-0" {...props} />,
                                  a: ({ node, ...props }) => <a className="text-blue-600 underline font-bold" target="_blank" {...props} />
                                }}>
                                  {msg.content}
                                </ReactMarkdown>
                              </div>
                            </div>
                            <span className="text-[10px] text-gray-400 mt-1 px-1">
                              {new Date(msg.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              {viewMode === 'support' && supportTab === 'workspace' && canReply && (
                <div className="p-4 bg-white border-t border-gray-200 z-20 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
                  <div className="max-w-4xl mx-auto">
                    {selectedLog.status === 'pending_agent' && (
                      <div className="mb-3 flex items-center justify-between text-xs font-bold text-red-700 bg-red-50 px-3 py-2 rounded-lg border border-red-200 animate-fade-in-up">
                        <div className="flex items-center gap-2">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                          </span>
                          <span>Khách hàng đang đợi phản hồi...</span>
                        </div>
                        <button onClick={() => handleUpdateStatus('agent_chatting')} className="text-[10px] underline hover:text-red-900">Bắt đầu chat</button>
                      </div>
                    )}
                    <form onSubmit={handleSendAdminMessage} className="relative flex items-center gap-3">
                      <div className="flex-1 relative">
                        <input
                          type="text"
                          value={adminInput}
                          onChange={(e) => setAdminInput(e.target.value)}
                          placeholder="Nhập tin nhắn..."
                          className="w-full bg-gray-50 border border-gray-300 rounded-xl py-3.5 pl-5 pr-12 text-gray-900 text-sm focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all shadow-inner"
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                          <button type="button" className="p-1.5 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors" title="Gửi ảnh (Chưa hỗ trợ)">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          </button>
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={isSending || !adminInput.trim()}
                        className="p-3.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 transition-all shadow-md active:scale-95 flex items-center justify-center aspect-square"
                      >
                        {isSending ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <ICONS.Send />}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-300 select-none bg-[#F8F9FA]">
              <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mb-4 shadow-sm border border-gray-100">
                <div className="scale-150 opacity-20 text-gray-400"><ICONS.Chat /></div>
              </div>
              <h3 className="text-lg font-bold text-gray-400">Chọn phiên hội thoại</h3>
              <p className="text-sm text-gray-400 mt-1">Chọn một mục từ danh sách bên trái để xem chi tiết.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatHistory;
