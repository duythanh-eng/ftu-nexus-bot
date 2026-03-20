import React, { useState, useEffect, useRef } from 'react';
import { ICONS } from '../constants';
import { ChatLogService } from '../services/chatLog';
import { ChatSession, DailyStats, TopicStat, UnitConfig } from '../types';
import { generateReportInsight } from '../services/gemini';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// --- TYPES LOCAL ---
type TimeFilter = 'today' | '7_days' | '30_days' | 'year';
type ScopeType = 'global' | 'portal' | 'unit';

interface ScopeSelection {
  type: ScopeType;
  unitId?: string;
  unitName?: string;
}

interface KPI {
    label: string;
    value: number | string;
    trend: number;
    unit?: string;
}

// --- UTILS (VIETNAM TIMEZONE LOGIC) ---
const getVNDateKey = (d: Date | string) => {
    const date = new Date(d);
    const vnTime = date.getTime() + (7 * 60 * 60 * 1000);
    const vnDate = new Date(vnTime);
    return vnDate.getUTCFullYear() + '-' + 
           String(vnDate.getUTCMonth() + 1).padStart(2, '0') + '-' + 
           String(vnDate.getUTCDate()).padStart(2, '0');
};

const getVNHourKey = (d: Date | string) => {
    const date = new Date(d);
    const vnTime = date.getTime() + (7 * 60 * 60 * 1000);
    const vnDate = new Date(vnTime);
    return `${vnDate.getUTCFullYear()}-${String(vnDate.getUTCMonth() + 1).padStart(2, '0')}-${String(vnDate.getUTCDate()).padStart(2, '0')} ${String(vnDate.getUTCHours()).padStart(2, '0')}:00`;
};

const getVNMonthKey = (d: Date | string) => {
    const date = new Date(d);
    const vnTime = date.getTime() + (7 * 60 * 60 * 1000);
    const vnDate = new Date(vnTime);
    return vnDate.getUTCFullYear() + '-' + String(vnDate.getUTCMonth() + 1).padStart(2, '0');
}

const formatDisplayDate = (dateStr: string, filter: TimeFilter) => {
    if (filter === 'today') {
        const timePart = dateStr.split(' ')[1];
        return timePart ? timePart : dateStr;
    }
    if (filter === 'year') {
        const parts = dateStr.split('-');
        if (parts.length === 2) return `T.${parts[1]}`;
        return dateStr;
    }
    const parts = dateStr.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}`;
    return dateStr;
};

const formatDateForHeader = (date: Date) => {
    return date.toLocaleDateString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit', month: '2-digit', year: 'numeric'
    });
};

// --- SCOPE SELECTOR COMPONENT ---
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

    const getScopeLabel = () => {
        if (scope.type === 'global') return 'Toàn bộ hệ thống';
        if (scope.type === 'portal') return 'FTU NEXUS Portal';
        return scope.unitName || 'Bot Vệ tinh';
    };

    const getScopeIcon = () => {
        if (scope.type === 'global') return '🌐';
        if (scope.type === 'portal') return '🏛️';
        const unit = units.find(u => u.id === scope.unitId);
        return unit?.logoUrl ? null : '🛰️';
    };

    const getScopeBadgeStyle = () => {
        if (scope.type === 'global') return 'bg-violet-100 text-violet-700 border-violet-200';
        if (scope.type === 'portal') return 'bg-red-100 text-red-700 border-red-200';
        return 'bg-blue-100 text-blue-700 border-blue-200';
    };

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-1 flex items-center gap-1 mb-6 shrink-0">
            {/* Global */}
            <button
                onClick={() => onScopeChange({ type: 'global' })}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    scope.type === 'global'
                        ? 'bg-violet-600 text-white shadow-sm shadow-violet-200'
                        : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                }`}
            >
                <span>🌐</span>
                <span>Toàn hệ thống</span>
            </button>

            {/* Portal */}
            <button
                onClick={() => onScopeChange({ type: 'portal' })}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    scope.type === 'portal'
                        ? 'bg-red-700 text-white shadow-sm shadow-red-200'
                        : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                }`}
            >
                <span>🏛️</span>
                <span>FTU NEXUS Portal</span>
            </button>

            {/* Divider */}
            {units.length > 0 && (
                <div className="w-px h-6 bg-gray-200 mx-1 shrink-0"></div>
            )}

            {/* Unit Dropdown */}
            {units.length > 0 && (
                <div className="relative flex-1" ref={dropdownRef}>
                    <button
                        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all w-full max-w-[240px] ${
                            scope.type === 'unit'
                                ? 'bg-blue-600 text-white shadow-sm shadow-blue-200'
                                : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                        }`}
                    >
                        {scope.type === 'unit' ? (
                            <>
                                {(() => {
                                    const unit = units.find(u => u.id === scope.unitId);
                                    return unit?.logoUrl
                                        ? <img src={unit.logoUrl} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
                                        : <span>🛰️</span>;
                                })()}
                                <span className="truncate">{scope.unitName}</span>
                            </>
                        ) : (
                            <>
                                <span>🛰️</span>
                                <span>Bot Vệ tinh</span>
                            </>
                        )}
                        <svg className={`w-3 h-3 shrink-0 ml-auto transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>

                    {isDropdownOpen && (
                        <div className="absolute top-full left-0 mt-2 w-64 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden animate-fade-in-up">
                            <div className="p-2 border-b border-gray-100 bg-gray-50">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2">Chọn Bot Vệ tinh</span>
                            </div>
                            <div className="max-h-64 overflow-y-auto custom-scrollbar py-1">
                                {units.map(unit => (
                                    <button
                                        key={unit.id}
                                        onClick={() => {
                                            onScopeChange({ type: 'unit', unitId: unit.id, unitName: unit.name });
                                            setIsDropdownOpen(false);
                                        }}
                                        className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-blue-50 transition-colors text-left ${
                                            scope.type === 'unit' && scope.unitId === unit.id ? 'bg-blue-50' : ''
                                        }`}
                                    >
                                        <div className="w-7 h-7 rounded-full bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-sm">
                                            {unit.logoUrl
                                                ? <img src={unit.logoUrl} alt="" className="w-full h-full object-cover" />
                                                : '🛰️'}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="text-xs font-bold text-gray-900 truncate">{unit.name}</div>
                                            {unit.keywords?.length > 0 && (
                                                <div className="text-[10px] text-gray-400 truncate">{unit.keywords.slice(0, 3).join(', ')}</div>
                                            )}
                                        </div>
                                        {scope.type === 'unit' && scope.unitId === unit.id && (
                                            <span className="text-blue-600 shrink-0">✓</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Current scope badge */}
            <div className={`ml-auto mr-1 px-3 py-1.5 rounded-lg border text-[10px] font-bold shrink-0 hidden lg:flex items-center gap-1.5 ${getScopeBadgeStyle()}`}>
                {getScopeIcon() && <span>{getScopeIcon()}</span>}
                <span className="truncate max-w-[120px]">{getScopeLabel()}</span>
            </div>
        </div>
    );
};

// --- CHART COMPONENT ---
const EnterpriseLineChart = ({ data, timeFilter }: { data: DailyStats[], timeFilter: TimeFilter }) => {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    if (!data || data.length === 0) return <div className="text-gray-400 text-xs flex items-center justify-center h-full">Chưa có dữ liệu</div>;

    const width = 1000;
    const height = 300;
    const paddingX = 40;
    const paddingBottom = 40;
    const paddingTop = 20;
    const chartHeight = height - paddingBottom;
    
    const maxVal = Math.max(...data.map(d => d.sessions)) || 1;
    
    const getX = (index: number) => (index / (data.length - 1)) * (width - paddingX * 2) + paddingX;
    const getY = (val: number) => chartHeight - ((val / maxVal) * (chartHeight - paddingTop));

    const points = data.map((d, i) => `${getX(i)},${getY(d.sessions)}`).join(" ");
    const areaPoints = `${getX(0)},${chartHeight} ${points} ${getX(data.length - 1)},${chartHeight}`;

    return (
        <div className="w-full h-[250px] relative mt-4 select-none group">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
                <defs>
                    <linearGradient id="chartGradientRed" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity="0.1" />
                        <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                    </linearGradient>
                </defs>
                {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                    const y = paddingTop + (chartHeight - paddingTop) * t;
                    return <line key={i} x1={paddingX} y1={y} x2={width - paddingX} y2={y} stroke="#e2e8f0" strokeWidth="1" strokeDasharray="4 4" />;
                })}
                <polygon points={areaPoints} fill="url(#chartGradientRed)" />
                <polyline points={points} fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                {data.map((d, i) => {
                    const x = getX(i);
                    const y = getY(d.sessions);
                    return (
                        <g key={i}>
                            <circle cx={x} cy={y} r={4} fill="#dc2626" stroke="#fff" strokeWidth={1} />
                            <text x={x} y={y - 8} textAnchor="middle" fill="#4a5568" fontSize="10" fontWeight="600" fontFamily="'Inter', sans-serif">{d.sessions}</text>
                        </g>
                    );
                })}
                {data.map((d, i) => {
                    let showLabel = false;
                    if (timeFilter === 'today') showLabel = i % 4 === 0 || i === data.length - 1;
                    else if (timeFilter === '7_days') showLabel = true;
                    else if (timeFilter === '30_days') showLabel = i === 0 || i === data.length - 1 || i % 3 === 0;
                    else if (timeFilter === 'year') showLabel = true;
                    if (!showLabel) return null;
                    const x = getX(i);
                    let textAnchor: "inherit" | "middle" | "end" | "start" = "middle";
                    if (i === 0) textAnchor = "start";
                    if (i === data.length - 1) textAnchor = "end";
                    return (
                        <text key={i} x={x} y={height - 10} textAnchor={textAnchor} fill="#64748b" fontSize="11" fontWeight="500" fontFamily="'Inter', sans-serif">
                            {formatDisplayDate(d.date, timeFilter)}
                        </text>
                    );
                })}
                {data.map((d, i) => (
                    <g key={i} onMouseEnter={() => setHoveredIndex(i)} onMouseLeave={() => setHoveredIndex(null)}>
                        <rect x={getX(i) - (width / data.length / 2)} y="0" width={width / data.length} height={height} fill="transparent" className="cursor-crosshair" />
                        <circle cx={getX(i)} cy={getY(d.sessions)} r={hoveredIndex === i ? 6 : 0} fill="#dc2626" stroke="#fff" strokeWidth={2} className="transition-all" />
                    </g>
                ))}
            </svg>
            {hoveredIndex !== null && data[hoveredIndex] && (
                <div 
                    className="absolute z-20 bg-gray-900 text-white p-2 rounded shadow-lg pointer-events-none transition-all border border-gray-700"
                    style={{ left: `${(hoveredIndex / (data.length - 1)) * 100}%`, top: `${(getY(data[hoveredIndex].sessions) / height) * 100}%`, transform: 'translate(-50%, -140%)' }}
                >
                    <div className="text-[10px] text-gray-400 font-medium mb-0.5">{formatDisplayDate(data[hoveredIndex].date, timeFilter)}</div>
                    <div className="font-bold text-sm">{data[hoveredIndex].sessions} truy cập</div>
                    <div className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-2 h-2 bg-gray-900 rotate-45 border-r border-b border-gray-700"></div>
                </div>
            )}
        </div>
    );
};

interface StatisticsPanelProps {
    unitId?: string | null;     // Scope mặc định từ AdminPanel (dùng lần đầu)
    units?: UnitConfig[];       // Danh sách tất cả unit bots
}

// Cache key = `${scopeKey}-${timeFilter}`
type CacheEntry = {
    kpi: { sessions: KPI; messages: KPI; satisfaction: KPI };
    dailyData: DailyStats[];
    topics: TopicStat[];
    dateRangeLabel: string;
};

const StatisticsPanel: React.FC<StatisticsPanelProps> = ({ unitId, units = [] }) => {
    // Khởi tạo scope từ unitId prop
    const getInitialScope = (): ScopeSelection => {
        if (unitId) return { type: 'unit', unitId, unitName: units.find(u => u.id === unitId)?.name || 'Bot Vệ tinh' };
        return { type: 'portal' };
    };

    const [scope, setScope] = useState<ScopeSelection>(getInitialScope);
    const [timeFilter, setTimeFilter] = useState<TimeFilter>('today');
    const [isLoading, setIsLoading] = useState(true);
    const [aiInsight, setAiInsight] = useState<string | null>(null);
    const [isInsightLoading, setIsInsightLoading] = useState(false);
    const [dateRangeLabel, setDateRangeLabel] = useState<string>('');
    const [isExporting, setIsExporting] = useState(false);

    // Sub-topic AI analysis — chỉ dùng cho scope = unit, click thủ công
    const [aiSubTopics, setAiSubTopics] = useState<TopicStat[] | null>(null);
    const [isSubTopicLoading, setIsSubTopicLoading] = useState(false);
    // Giữ raw logs để dùng khi user click "Phân tích AI sub-topic"
    const currentLogsRef = useRef<ChatSession[]>([]);

    const [kpi, setKpi] = useState<{ sessions: KPI; messages: KPI; satisfaction: KPI }>({
        sessions: { label: 'Tổng phiên truy cập', value: 0, trend: 0 },
        messages: { label: 'Tổng lượt hỏi', value: 0, trend: 0 },
        satisfaction: { label: 'Độ hài lòng', value: 0, trend: 0, unit: '%' }
    });
    const [dailyData, setDailyData] = useState<DailyStats[]>([]);
    const [topics, setTopics] = useState<TopicStat[]>([]);

    // Cache: key = `${scopeType}-${unitId||''}-${timeFilter}`
    const dataCache = useRef<Map<string, CacheEntry>>(new Map());
    // Track in-flight fetches to avoid duplicate
    const fetchingRef = useRef<Set<string>>(new Set());

    const filterLabels: Record<TimeFilter, string> = {
        'today': 'Hôm nay', '7_days': '7 ngày qua', '30_days': '30 ngày qua', 'year': '12 Tháng qua'
    };

    const getCacheKey = (s: ScopeSelection, tf: TimeFilter) =>
        `${s.type}-${s.unitId || ''}-${tf}`;

    // Khi scope thay đổi → reset insight và sub-topics
    const handleScopeChange = (newScope: ScopeSelection) => {
        setScope(newScope);
        setAiInsight(null);
        setAiSubTopics(null);
    };

    useEffect(() => {
        const key = getCacheKey(scope, timeFilter);
        const cached = dataCache.current.get(key);
        if (cached) {
            // Hiện dữ liệu cache tức thì, không loading
            setKpi(cached.kpi);
            setDailyData(cached.dailyData);
            setTopics(cached.topics);
            setDateRangeLabel(cached.dateRangeLabel);
            setIsLoading(false);
            return;
        }
        loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [timeFilter, scope]);

    const handleExportPDF = async () => {
        setIsExporting(true);
        try {
            const input = document.getElementById('statistics-panel-root');
            if (!input) throw new Error("Không tìm thấy phần tử báo cáo.");
            window.scrollTo(0, 0);
            const canvas = await html2canvas(input, {
                scale: 2, useCORS: true, backgroundColor: '#F1F5F9', logging: false, scrollX: 0, scrollY: 0,
                onclone: (clonedDoc) => {
                    const clonedRoot = clonedDoc.getElementById('statistics-panel-root');
                    if (clonedRoot) {
                        clonedRoot.style.height = 'auto';
                        clonedRoot.style.overflow = 'visible';
                        const innerScroll = clonedRoot.querySelector('.overflow-y-auto') as HTMLElement | null;
                        if (innerScroll) { innerScroll.style.height = 'auto'; innerScroll.style.overflow = 'visible'; innerScroll.style.maxHeight = 'none'; }
                    }
                }
            });
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('l', 'mm', 'a4');
            const pageWidth = 297; const pageHeight = 210; const margin = 10;
            const pdfContentWidth = pageWidth - (margin * 2); const pdfContentHeight = pageHeight - (margin * 2);
            const imgRatio = canvas.width / canvas.height;
            let finalPdfWidth = pdfContentWidth;
            let finalPdfHeight = pdfContentWidth / imgRatio;
            if (finalPdfHeight > pdfContentHeight) { finalPdfHeight = pdfContentHeight; finalPdfWidth = pdfContentHeight * imgRatio; }
            pdf.addImage(imgData, 'PNG', (pageWidth - finalPdfWidth) / 2, (pageHeight - finalPdfHeight) / 2, finalPdfWidth, finalPdfHeight);
            const dateStr = new Date().toLocaleDateString('vi-VN').replace(new RegExp('/', 'g'), '-');
            pdf.save(`Bao-cao-${scope.type === 'unit' ? scope.unitName : scope.type}-${dateStr}.pdf`);
        } catch (err) {
            console.error("Lỗi xuất PDF:", err);
            alert("Có lỗi xảy ra khi tạo file PDF.");
        } finally {
            setIsExporting(false);
        }
    };

    const getDateRange = (filter: TimeFilter) => {
        const now = new Date();
        const vnNowMs = now.getTime() + (7 * 60 * 60 * 1000);
        const vnNowDate = new Date(vnNowMs);
        const y = vnNowDate.getUTCFullYear(); const m = vnNowDate.getUTCMonth(); const d = vnNowDate.getUTCDate();
        const vnTodayStart = Date.UTC(y, m, d) - (7 * 60 * 60 * 1000);
        const vnTodayEnd = vnTodayStart + (24 * 60 * 60 * 1000) - 1;
        let startMs = vnTodayStart; let prevStartMs = vnTodayStart; let prevEndMs = vnTodayStart - 1;
        if (filter === 'today') { startMs = vnTodayStart; prevEndMs = vnTodayStart - 1; prevStartMs = prevEndMs - (24 * 60 * 60 * 1000) + 1; }
        else if (filter === '7_days') { startMs = vnTodayStart - (6 * 24 * 60 * 60 * 1000); prevEndMs = startMs - 1; prevStartMs = prevEndMs - (6 * 24 * 60 * 60 * 1000); }
        else if (filter === '30_days') { startMs = vnTodayStart - (29 * 24 * 60 * 60 * 1000); prevEndMs = startMs - 1; prevStartMs = prevEndMs - (29 * 24 * 60 * 60 * 1000); }
        else if (filter === 'year') {
            const currentMonthStart = new Date(Date.UTC(y, m, 1) - (7 * 60 * 60 * 1000));
            const past12MonthsStart = new Date(currentMonthStart);
            past12MonthsStart.setMonth(past12MonthsStart.getMonth() - 11);
            startMs = past12MonthsStart.getTime(); prevEndMs = startMs - 1;
            const prev12MonthsStart = new Date(past12MonthsStart);
            prev12MonthsStart.setFullYear(prev12MonthsStart.getFullYear() - 1);
            prevStartMs = prev12MonthsStart.getTime();
        }
        return { start: new Date(startMs), end: new Date(vnTodayEnd), prevStart: new Date(prevStartMs), prevEnd: new Date(prevEndMs) };
    };

    /**
     * Fetch logs theo scope hiện tại.
     * - portal: unitId = null (chỉ portal)
     * - unit: unitId = scope.unitId
     * - global: fetch portal + tất cả units song song, merge lại
     */
    const fetchLogsByScope = async (s: ScopeSelection, startIso: string, endIso: string): Promise<ChatSession[]> => {
        if (s.type === 'portal') {
            return ChatLogService.getLogsByDateRange(startIso, endIso, null);
        }
        if (s.type === 'unit') {
            return ChatLogService.getLogsByDateRange(startIso, endIso, s.unitId);
        }
        // Global: fetch tất cả song song
        const fetchPromises = [
            ChatLogService.getLogsByDateRange(startIso, endIso, null), // portal
            ...units.map(u => ChatLogService.getLogsByDateRange(startIso, endIso, u.id))
        ];
        const results = await Promise.all(fetchPromises);
        // Dedup by session id
        const seen = new Set<string>();
        const merged: ChatSession[] = [];
        for (const arr of results) {
            for (const log of arr) {
                if (!seen.has(log.id)) { seen.add(log.id); merged.push(log); }
            }
        }
        return merged;
    };

    const loadData = async () => {
        const key = getCacheKey(scope, timeFilter);
        if (fetchingRef.current.has(key)) return;
        fetchingRef.current.add(key);
        setIsLoading(true);
        setAiInsight(null);

        const { start, end, prevStart, prevEnd } = getDateRange(timeFilter);
        const label = timeFilter === 'today'
            ? `(${formatDateForHeader(start)})`
            : `(${formatDateForHeader(start)} - ${formatDateForHeader(end)})`;

        const [currentLogs, prevLogs] = await Promise.all([
            fetchLogsByScope(scope, start.toISOString(), end.toISOString()),
            fetchLogsByScope(scope, prevStart.toISOString(), prevEnd.toISOString())
        ]);

        const currentStats = calculateStats(currentLogs);
        const prevStats = calculateStats(prevLogs);
        const getTrend = (curr: number, prev: number) => prev === 0 ? (curr > 0 ? 100 : 0) : Math.round(((curr - prev) / prev) * 100);

        const newKpi = {
            sessions: { label: 'Tổng phiên truy cập', value: currentStats.sessions, trend: getTrend(currentStats.sessions, prevStats.sessions) },
            messages: { label: 'Tổng lượt hỏi', value: currentStats.messages, trend: getTrend(currentStats.messages, prevStats.messages) },
            satisfaction: { label: 'Độ hài lòng', value: currentStats.satisfaction, trend: getTrend(currentStats.satisfaction, prevStats.satisfaction), unit: '%' }
        };

        // Build chart data
        const dataMap = new Map<string, number>();
        let loopTime = new Date(start.getTime());
        if (timeFilter === 'year') {
            const endDate = new Date(end); loopTime.setDate(1);
            while (loopTime <= endDate || (loopTime.getMonth() === endDate.getMonth() && loopTime.getFullYear() === endDate.getFullYear())) {
                const dateKey = getVNMonthKey(loopTime);
                if (!dataMap.has(dateKey)) dataMap.set(dateKey, 0);
                loopTime.setMonth(loopTime.getMonth() + 1);
            }
            currentLogs.forEach(log => { const d = getVNMonthKey(log.startTime); if (dataMap.has(d)) dataMap.set(d, (dataMap.get(d) || 0) + 1); });
        } else {
            const step = timeFilter === 'today' ? 3600000 : 86400000;
            let currentTime = start.getTime();
            while (currentTime <= end.getTime()) {
                const dateStr = timeFilter === 'today' ? getVNHourKey(new Date(currentTime)) : getVNDateKey(new Date(currentTime));
                if (!dataMap.has(dateStr)) dataMap.set(dateStr, 0);
                currentTime += step;
            }
            currentLogs.forEach(log => { const d = timeFilter === 'today' ? getVNHourKey(log.startTime) : getVNDateKey(log.startTime); if (dataMap.has(d)) dataMap.set(d, (dataMap.get(d) || 0) + 1); });
        }
        const chartData: DailyStats[] = Array.from(dataMap.entries()).map(([date, sessions]) => ({ date, sessions, messages: 0 })).sort((a, b) => a.date.localeCompare(b.date));
        const newTopics = analyzeTopics(currentLogs);

        // Lưu raw logs để dùng cho AI sub-topic analysis sau
        currentLogsRef.current = currentLogs;
        // Reset sub-topics khi load data mới
        setAiSubTopics(null);

        // Save to cache
        const entry: CacheEntry = { kpi: newKpi, dailyData: chartData, topics: newTopics, dateRangeLabel: label };
        dataCache.current.set(key, entry);
        fetchingRef.current.delete(key);

        setKpi(newKpi);
        setDailyData(chartData);
        setTopics(newTopics);
        setDateRangeLabel(label);
        setIsLoading(false);
    };

    const handleGenerateInsight = async () => {
        setIsInsightLoading(true);
        const { start, end } = getDateRange(timeFilter);
        const summary = `
            Phạm vi: ${scope.type === 'global' ? 'Toàn hệ thống' : scope.type === 'portal' ? 'Portal FTU NEXUS' : scope.unitName}
            Thời gian: ${timeFilter === 'today' ? 'Hôm nay' : start.toLocaleDateString('vi-VN') + ' - ' + end.toLocaleDateString('vi-VN')}
            Phiên chat: ${kpi.sessions.value} (Change: ${kpi.sessions.trend}%)
            Hài lòng: ${kpi.satisfaction.value}%
            Top chủ đề: ${topics.slice(0, 5).map(t => `${t.name}: ${t.count}`).join(', ')}
        `;
        const insightText = await generateReportInsight(summary);
        setAiInsight(insightText);
        setIsInsightLoading(false);
    };

    // Phân tích sub-topic cho Bot Vệ tinh bằng Gemini
    // Chỉ lấy tin nhắn user có message.unitId === scope.unitId để tránh lẫn dữ liệu
    const handleAnalyzeSubTopics = async () => {
        if (!scope.unitId || isSubTopicLoading) return;
        setIsSubTopicLoading(true);
        try {
            const questions = extractUnitUserQuestions(currentLogsRef.current, scope.unitId);
            if (questions.length === 0) {
                setAiSubTopics([]);
                return;
            }

            // Giới hạn 200 câu hỏi để tránh token quá dài
            const sample = questions.slice(0, 200);
            const prompt = `Bạn là chuyên gia phân tích dữ liệu giáo dục đại học tại Đại học Ngoại thương (FTU).

Dưới đây là ${sample.length} câu hỏi mà sinh viên đã hỏi bộ phận "${scope.unitName}":

${sample.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Hãy phân tích và gom nhóm các câu hỏi trên thành 4-7 chủ đề chính (sub-topics) phù hợp với nghiệp vụ của bộ phận này.

Trả về KẾT QUẢ DUY NHẤT dưới dạng JSON array, KHÔNG giải thích thêm, KHÔNG markdown, KHÔNG backtick:
[{"name":"Tên chủ đề ngắn gọn","count":số_lượng},...]

Ví dụ đầu ra hợp lệ:
[{"name":"Đăng ký tín chỉ","count":45},{"name":"Lịch thi","count":32}]`;

            let rawJson = '';
            try {
                rawJson = await generateReportInsight(prompt);
            } catch {
                rawJson = '';
            }

            // Parse JSON
            const cleaned = rawJson.replace(/```json|```/g, '').trim();
            const parsed = JSON.parse(cleaned) as { name: string; count: number }[];
            const result: TopicStat[] = parsed
                .filter(p => p.name && p.count > 0)
                .map(p => ({ name: p.name, count: p.count, trend: 0 }))
                .sort((a, b) => b.count - a.count);
            setAiSubTopics(result);
        } catch (err) {
            console.error('[SubTopic Analysis Error]', err);
            // Fallback: dùng keyword matching đơn giản trên câu hỏi đã lọc
            const questions = extractUnitUserQuestions(currentLogsRef.current, scope.unitId);
            const wordFreq = new Map<string, number>();
            questions.forEach(q => {
                const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 3);
                words.forEach(w => wordFreq.set(w, (wordFreq.get(w) || 0) + 1));
            });
            const topWords = Array.from(wordFreq.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([name, count]) => ({ name, count, trend: 0 }));
            setAiSubTopics(topWords.length > 0 ? topWords : []);
        } finally {
            setIsSubTopicLoading(false);
        }
    };

    const calculateStats = (logs: ChatSession[]) => {
        const sessions = logs.length;
        const messages = logs.reduce((sum, log) => sum + log.messages.filter(m => m.role === 'user').length, 0);
        let likes = 0, dislikes = 0;
        logs.forEach(l => l.messages.forEach(m => { if (m.feedback === 'like') likes++; if (m.feedback === 'dislike') dislikes++; }));
        const total = likes + dislikes;
        const satisfaction = total > 0 ? Math.round((likes / total) * 100) : 100;
        return { sessions, messages, satisfaction };
    };

    // ─────────────────────────────────────────────────────────────────
    // ANALYZE TOPICS — 3 chế độ tương ứng 3 scope
    // ─────────────────────────────────────────────────────────────────

    // Scope GLOBAL: đếm số session theo unitId của session
    // → "Đơn vị nào đang bận nhất" — không cần đọc nội dung message
    const analyzeTopicsGlobal = (logs: ChatSession[]): TopicStat[] => {
        const counts = new Map<string, { name: string; count: number }>();
        logs.forEach(log => {
            const uid = log.unitId || 'portal';
            const name = uid === 'portal'
                ? 'FTU NEXUS Portal'
                : (units.find(u => u.id === uid)?.name || uid);
            const prev = counts.get(uid) || { name, count: 0 };
            counts.set(uid, { name, count: prev.count + 1 });
        });
        return Array.from(counts.values())
            .map(v => ({ name: v.name, count: v.count, trend: 0 }))
            .sort((a, b) => b.count - a.count);
    };

    // Scope PORTAL: chỉ lấy tin nhắn user có unitId === 'portal' (hoặc null/undefined)
    // → tránh bị lẫn câu hỏi của bot vệ tinh
    // → dùng keyword matching chuẩn FTU
    const analyzeTopicsPortal = (logs: ChatSession[]): TopicStat[] => {
        const FTU_CATEGORIES = [
            {
                name: "Tài khoản & Email (Microsoft 365)",
                keywords: ["quên mật khẩu", "reset pass", "cấp lại mật khẩu", "email sinh viên", "tài khoản teams", "office 365", "đăng nhập", "mất tài khoản", "outlook", "ftu id", "microsoft", "tài khoản ftu", "xác thực", "two factor", "2fa"]
            },
            {
                name: "Wifi & Hạ tầng mạng",
                keywords: ["wifi", "mạng", "internet", "ftu-students", "eduroam", "kết nối mạng", "pass wifi", "mật khẩu wifi", "vpn", "không vào được mạng", "mất mạng", "kết nối"]
            },
            {
                name: "Học phí & Tài chính",
                keywords: ["học phí", "nộp tiền", "công nợ", "hóa đơn", "biên lai", "chuyển khoản", "hạn đóng", "hoàn trả", "miễn giảm học phí", "học bổng", "thanh toán", "nộp học phí", "phí ký túc xá", "phí bảo hiểm"]
            },
            {
                name: "Đào tạo & Học vụ",
                keywords: ["lịch thi", "đăng ký tín chỉ", "thời khóa biểu", "hoãn thi", "phòng thi", "số báo danh", "bảng điểm", "xem điểm", "tốt nghiệp", "luận văn", "khóa luận", "chương trình đào tạo", "môn học", "tín chỉ", "học lại", "cải thiện điểm", "bằng tốt nghiệp", "transcript"]
            },
            {
                name: "Công tác sinh viên",
                keywords: ["ctsv", "hỗ trợ sinh viên", "tư vấn", "kỷ luật", "khen thưởng", "xét học bổng", "giấy xác nhận", "giấy tờ sinh viên", "nghỉ học", "bảo lưu", "rút môn", "thôi học", "chuyển trường", "ngoại trú", "nội trú", "ký túc xá"]
            },
            {
                name: "Hệ thống & Phần mềm",
                keywords: ["portal sinh viên", "hệ thống", "website", "app", "lỗi hệ thống", "không đăng nhập được", "elearning", "lms", "teams", "zoom", "phần mềm", "ứng dụng", "cổng thông tin", "tra cứu online"]
            },
            {
                name: "Tổ chức & Liên hệ",
                keywords: ["liên hệ", "địa chỉ", "hotline", "điện thoại", "giám đốc", "trưởng phòng", "hiệu trưởng", "lãnh đạo", "ban giám hiệu", "phòng ban", "khoa", "viện", "trung tâm", "văn phòng"]
            },
            { name: "Chủ đề khác", keywords: [] }
        ];

        const counts: Record<string, number> = {};
        FTU_CATEGORIES.forEach(c => counts[c.name] = 0);

        logs.forEach(log => {
            // Chỉ lấy tin nhắn user thuộc portal (unitId === 'portal' hoặc null/undefined)
            const portalUserMsgs = log.messages.filter(m =>
                m.role === 'user' &&
                (!m.unitId || m.unitId === 'portal')
            );
            if (portalUserMsgs.length === 0) return;

            const text = portalUserMsgs.map(m => m.content.toLowerCase()).join(' ; ');
            const normalizedText = ' ' + text.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ' ') + ' ';

            let matched = false;
            for (const cat of FTU_CATEGORIES) {
                if (cat.keywords.some(k => normalizedText.includes(k.toLowerCase()))) {
                    counts[cat.name]++;
                    matched = true;
                    break;
                }
            }
            if (!matched) counts['Chủ đề khác']++;
        });

        return FTU_CATEGORIES
            .map(c => ({ name: c.name, count: counts[c.name], trend: 0 }))
            .filter(t => t.count > 0)
            .sort((a, b) => b.count - a.count);
    };

    // Scope UNIT: chỉ lấy tin nhắn user thuộc đúng unit đó
    // → dùng message.unitId để lọc chính xác, không bị lẫn câu hỏi từ portal
    // → kết quả dùng cho AI Sub-topic analysis (click thủ công)
    const extractUnitUserQuestions = (logs: ChatSession[], targetUnitId: string): string[] => {
        const questions: string[] = [];
        logs.forEach(log => {
            log.messages.forEach(m => {
                if (m.role === 'user' && m.unitId === targetUnitId && m.content.trim().length > 3) {
                    questions.push(m.content.trim());
                }
            });
        });
        return questions;
    };

    // Wrapper gọi đúng hàm theo scope (dùng trong loadData)
    const analyzeTopics = (logs: ChatSession[]): TopicStat[] => {
        if (scope.type === 'global') return analyzeTopicsGlobal(logs);
        if (scope.type === 'portal') return analyzeTopicsPortal(logs);
        // Unit scope: trả về empty — sẽ được fill sau khi user click "Phân tích AI"
        return [];
    };

    const renderTrend = (trend: number) => {
        const isPositive = trend >= 0;
        return (
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ml-2 flex items-center ${isPositive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {isPositive ? '▲' : '▼'} {Math.abs(trend)}%
            </span>
        );
    };

    // Tiêu đề phạm vi cho Header
    const getScopeHeaderLabel = () => {
        if (scope.type === 'global') return { text: 'Toàn bộ hệ thống', color: 'text-violet-700', bg: 'bg-violet-50 border-violet-200' };
        if (scope.type === 'portal') return { text: 'FTU NEXUS Portal', color: 'text-red-700', bg: 'bg-red-50 border-red-200' };
        return { text: scope.unitName || 'Bot Vệ tinh', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' };
    };
    const scopeLabel = getScopeHeaderLabel();

    return (
        <div id="statistics-panel-root" className="h-full flex flex-col animate-fade-in pb-4 relative bg-[#F1F5F9]">
            {/* === SCOPE SELECTOR === */}
            {/* Chỉ hiện khi là Portal Admin (không bị lock vào unit cụ thể) */}
            {!unitId && (
                <ScopeSelector scope={scope} onScopeChange={handleScopeChange} units={units} />
            )}

            <header className="mb-6 shrink-0 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex-1">
                    <div className="flex items-center gap-3">
                        <h2 className="text-gray-900 font-bold text-2xl tracking-tight">Analytics Dashboard</h2>
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${scopeLabel.bg} ${scopeLabel.color}`}>
                            {scopeLabel.text}
                        </span>
                    </div>
                    <div className="mt-1 text-gray-500 text-xs font-medium flex items-center">
                        <span className="text-gray-900 font-bold mr-1">Kỳ báo cáo: {filterLabels[timeFilter]}</span>
                        <span>{dateRangeLabel}</span>
                    </div>
                </div>
                
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 shrink-0 mt-2 md:mt-0" data-html2canvas-ignore="true">
                    <button 
                        onClick={handleExportPDF} 
                        disabled={isExporting}
                        className={`flex items-center space-x-2 px-4 py-2 bg-[#B71C1C] hover:bg-[#991b1b] text-white rounded-md transition-all text-xs font-bold uppercase tracking-wide shadow-sm ${isExporting ? 'opacity-70 cursor-wait' : ''}`}
                    >
                        {isExporting ? (<><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div><span>Exporting...</span></>) : (<><ICONS.FileText /> <span>Export PDF</span></>)}
                    </button>
                    <div className="bg-white rounded-md border border-gray-200 p-1 flex gap-1 shadow-sm">
                        {[{ id: 'today', label: 'Hôm nay' }, { id: '7_days', label: '7 Ngày' }, { id: '30_days', label: '30 Ngày' }, { id: 'year', label: 'Năm' }].map(opt => (
                            <button key={opt.id} onClick={() => setTimeFilter(opt.id as TimeFilter)} className={`px-3 py-1.5 rounded text-[11px] font-bold transition-all whitespace-nowrap ${timeFilter === opt.id ? 'bg-gray-900 text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            {isLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3">
                    <div className="scale-150 text-gray-400 animate-spin"><ICONS.Gear /></div>
                    <p className="text-xs text-gray-400 font-medium animate-pulse">
                        {scope.type === 'global' ? 'Đang tổng hợp dữ liệu toàn hệ thống...' : 'Đang tải dữ liệu...'}
                    </p>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto custom-scrollbar space-y-6 pr-2">
                    
                    {/* Nếu là Global → hiện bảng top units */}
                    {scope.type === 'global' && units.length > 0 && (
                        <GlobalUnitOverview units={units} />
                    )}

                    {/* AI INSIGHT CARD */}
                    <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-violet-600 to-indigo-600"></div>
                        <div className="flex items-start space-x-4">
                            <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white rounded-xl shadow-lg shadow-purple-500/20 shrink-0 flex items-center justify-center">
                                <ICONS.Brain />
                            </div>
                            <div className="flex-1">
                                <h3 className="text-gray-900 font-bold text-sm uppercase tracking-wide mb-2 flex items-center justify-between">
                                    <span>AI Executive Summary</span>
                                    {isInsightLoading && <span className="ml-2 w-2 h-2 bg-violet-500 rounded-full animate-ping"></span>}
                                </h3>
                                {isInsightLoading ? (
                                    <p className="text-gray-500 text-sm animate-pulse">Đang phân tích dữ liệu...</p>
                                ) : aiInsight ? (
                                    <p className="text-gray-600 text-sm leading-relaxed">{aiInsight}</p>
                                ) : (
                                    <div className="flex items-center justify-between">
                                        <p className="text-gray-500 text-xs">Phân tích dữ liệu bằng AI để nhận diện xu hướng.</p>
                                        <button onClick={handleGenerateInsight} className="px-4 py-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold rounded-lg hover:shadow-lg transition-all shadow-md flex items-center gap-2 transform active:scale-95">
                                            <ICONS.Brain /> <span>Phân tích ngay</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* KPI CARDS */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {[kpi.sessions, kpi.messages, kpi.satisfaction].map((item, idx) => (
                            <div key={idx} className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
                                <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">{item.label}</div>
                                <div className="flex items-end justify-between">
                                    <span className="text-3xl font-extrabold text-gray-900">{item.value}{item.unit}</span>
                                    <div className="mb-1">{renderTrend(item.trend)}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* CHARTS SECTION */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2 bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-gray-900 font-bold text-lg">Xu hướng truy cập</h3>
                            </div>
                            <EnterpriseLineChart data={dailyData} timeFilter={timeFilter} />
                        </div>
                        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm flex flex-col">
                            {/* Header */}
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-gray-900 font-bold text-lg">
                                    {scope.type === 'global' ? 'Hoạt động theo Đơn vị' : scope.type === 'unit' ? 'Sub-topic phân tích' : 'Top Chủ đề'}
                                </h3>
                                {scope.type === 'global' && (
                                    <span className="text-[10px] font-bold text-violet-700 bg-violet-50 px-2 py-1 rounded border border-violet-100">THEO ĐƠN VỊ</span>
                                )}
                                {scope.type === 'portal' && (
                                    <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded border border-blue-100">KEYWORD</span>
                                )}
                                {scope.type === 'unit' && (
                                    <span className="text-[10px] font-bold text-fuchsia-700 bg-fuchsia-50 px-2 py-1 rounded border border-fuchsia-100">AI PHÂN TÍCH</span>
                                )}
                            </div>

                            {/* Scope UNIT: nút phân tích AI */}
                            {scope.type === 'unit' && (
                                <>
                                    {isSubTopicLoading ? (
                                        <div className="flex-1 flex flex-col items-center justify-center py-8 gap-3">
                                            <div className="w-8 h-8 border-2 border-fuchsia-300 border-t-fuchsia-600 rounded-full animate-spin"></div>
                                            <p className="text-xs text-gray-400 animate-pulse">AI đang phân tích câu hỏi...</p>
                                        </div>
                                    ) : aiSubTopics === null ? (
                                        <div className="flex-1 flex flex-col items-center justify-center py-8 gap-4 text-center">
                                            <div className="w-14 h-14 bg-gradient-to-br from-fuchsia-100 to-violet-100 rounded-2xl flex items-center justify-center text-fuchsia-600 border border-fuchsia-200">
                                                <ICONS.Brain />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-gray-700 mb-1">Phân tích Sub-topic AI</p>
                                                <p className="text-xs text-gray-400 leading-relaxed">
                                                    AI sẽ tự động gom nhóm câu hỏi của sinh viên theo chủ đề phù hợp với <span className="font-semibold text-gray-600">{scope.unitName}</span>
                                                </p>
                                            </div>
                                            <button
                                                onClick={handleAnalyzeSubTopics}
                                                className="px-5 py-2.5 bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white text-xs font-bold rounded-xl hover:shadow-lg transition-all shadow-md flex items-center gap-2 transform active:scale-95"
                                            >
                                                <ICONS.Brain />
                                                <span>Phân tích ngay</span>
                                            </button>
                                        </div>
                                    ) : aiSubTopics.length === 0 ? (
                                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 py-8 gap-2">
                                            <span className="scale-125 opacity-30"><ICONS.ChartBar /></span>
                                            <span className="text-xs">Chưa đủ dữ liệu để phân tích.</span>
                                            <button onClick={() => setAiSubTopics(null)} className="text-[10px] text-fuchsia-600 hover:underline mt-1">Thử lại</button>
                                        </div>
                                    ) : (
                                        <div className="space-y-2.5">
                                            {aiSubTopics.map((t, i) => {
                                                const totalCount = aiSubTopics.reduce((sum, x) => sum + x.count, 0);
                                                const percentage = totalCount > 0 ? (t.count / totalCount * 100).toFixed(1) : '0.0';
                                                const colors = [
                                                    { rank: 'bg-fuchsia-500', pct: 'bg-fuchsia-50 text-fuchsia-700', bar: 'bg-fuchsia-500' },
                                                    { rank: 'bg-violet-500', pct: 'bg-violet-50 text-violet-700', bar: 'bg-violet-500' },
                                                    { rank: 'bg-blue-500', pct: 'bg-blue-50 text-blue-700', bar: 'bg-blue-500' },
                                                    { rank: 'bg-indigo-400', pct: 'bg-indigo-50 text-indigo-700', bar: 'bg-indigo-400' },
                                                    { rank: 'bg-sky-400', pct: 'bg-sky-50 text-sky-700', bar: 'bg-sky-400' },
                                                ];
                                                const c = colors[i] || { rank: 'bg-gray-300', pct: 'bg-gray-50 text-gray-500', bar: 'bg-gray-300' };
                                                return (
                                                    <div key={i} className="p-3 rounded-xl border border-gray-100 bg-white shadow-sm hover:border-fuchsia-200 transition-all">
                                                        <div className="flex items-center justify-between mb-1.5">
                                                            <div className="flex items-center gap-2">
                                                                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 text-white ${c.rank}`}>{i + 1}</span>
                                                                <span className="text-xs font-semibold text-gray-900 truncate">{t.name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                <span className="text-sm font-extrabold text-gray-900">{t.count}</span>
                                                                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${c.pct}`}>{percentage}%</span>
                                                            </div>
                                                        </div>
                                                        <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                                            <div className={`h-full rounded-full transition-all duration-700 ${c.bar}`} style={{ width: `${(t.count / (aiSubTopics[0]?.count || 1)) * 100}%` }}></div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            <button onClick={() => setAiSubTopics(null)} className="w-full text-center text-[10px] text-gray-400 hover:text-fuchsia-600 font-medium pt-1 transition-colors">
                                                🔄 Phân tích lại
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}

                            {/* Scope GLOBAL hoặc PORTAL: render danh sách topics thông thường */}
                            {scope.type !== 'unit' && (
                                <>
                                    {topics.length === 0 ? (
                                        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 py-10">
                                            <span className="scale-125 mb-2 opacity-30"><ICONS.ChartBar /></span>
                                            <span className="text-xs">Chưa có dữ liệu chủ đề.</span>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {topics.map((t, i) => {
                                                const totalCount = topics.reduce((sum, topic) => sum + topic.count, 0);
                                                const percentage = totalCount > 0 ? (t.count / totalCount * 100).toFixed(1) : '0.0';
                                                let rankBgClass = 'bg-gray-100', rankTextColorClass = 'text-gray-700', percentageBgClass = 'bg-gray-50', percentageTextColorClass = 'text-gray-400', progressBarClass = 'bg-gray-400';
                                                if (i === 0) { rankBgClass = 'bg-red-500'; rankTextColorClass = 'text-white'; percentageBgClass = 'bg-red-50'; percentageTextColorClass = 'text-red-700'; progressBarClass = 'bg-red-500'; }
                                                else if (i === 1) { rankBgClass = 'bg-blue-500'; rankTextColorClass = 'text-white'; percentageBgClass = 'bg-blue-50'; percentageTextColorClass = 'text-blue-700'; progressBarClass = 'bg-blue-500'; }
                                                else if (i === 2) { rankBgClass = 'bg-green-500'; rankTextColorClass = 'text-white'; percentageBgClass = 'bg-green-50'; percentageTextColorClass = 'text-green-700'; progressBarClass = 'bg-green-500'; }
                                                // Unit logo cho scope global
                                                const unitLogo = scope.type === 'global'
                                                    ? units.find(u => u.name === t.name)?.logoUrl
                                                    : null;
                                                return (
                                                    <div key={i} className="p-3 rounded-xl border border-gray-200 bg-white shadow-sm transition-all hover:border-blue-300">
                                                        <div className="flex items-center justify-between mb-1.5">
                                                            <div className="flex items-center gap-2">
                                                                {unitLogo ? (
                                                                    <img src={unitLogo} alt="" className="w-5 h-5 rounded-full object-cover shrink-0 border border-gray-100" />
                                                                ) : (
                                                                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${rankBgClass} ${rankTextColorClass}`}>{i + 1}</span>
                                                                )}
                                                                <span className="text-xs font-semibold text-gray-900 truncate flex-1">{t.name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="text-sm font-extrabold text-gray-900">{t.count}</span>
                                                                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${percentageBgClass} ${percentageTextColorClass}`}>{percentage}%</span>
                                                            </div>
                                                        </div>
                                                        <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                                            <div className={`h-full rounded-full transition-all duration-500 ease-out ${progressBarClass}`} style={{ width: `${(t.count / (topics[0]?.count || 1)) * 100}%` }}></div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- GLOBAL OVERVIEW: Bảng tóm tắt từng unit (chỉ hiện khi scope = global) ---
interface GlobalUnitOverviewProps {
    units: UnitConfig[];
}

const GlobalUnitOverview: React.FC<GlobalUnitOverviewProps> = ({ units }) => {
    const [unitStats, setUnitStats] = useState<{ id: string; name: string; logo: string; sessions: number; loading: boolean }[]>(
        units.map(u => ({ id: u.id, name: u.name, logo: u.logoUrl, sessions: 0, loading: true }))
    );

    useEffect(() => {
        // Fetch session count cho mỗi unit (today)
        const now = new Date();
        const vnNowMs = now.getTime() + (7 * 60 * 60 * 1000);
        const vnNowDate = new Date(vnNowMs);
        const y = vnNowDate.getUTCFullYear(); const m = vnNowDate.getUTCMonth(); const d = vnNowDate.getUTCDate();
        const todayStart = new Date(Date.UTC(y, m, d) - (7 * 60 * 60 * 1000));
        const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000 - 1);

        units.forEach(async (unit) => {
            try {
                const logs = await ChatLogService.getLogsByDateRange(todayStart.toISOString(), todayEnd.toISOString(), unit.id);
                setUnitStats(prev => prev.map(s => s.id === unit.id ? { ...s, sessions: logs.length, loading: false } : s));
            } catch {
                setUnitStats(prev => prev.map(s => s.id === unit.id ? { ...s, loading: false } : s));
            }
        });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const sorted = [...unitStats].sort((a, b) => b.sessions - a.sessions);
    const maxSessions = Math.max(...sorted.map(s => s.sessions), 1);

    return (
        <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-900 font-bold text-base flex items-center gap-2">
                    <span className="w-6 h-6 bg-violet-100 text-violet-700 rounded-md flex items-center justify-center text-xs font-bold">🌐</span>
                    Hoạt động hôm nay — Toàn hệ thống
                </h3>
                <span className="text-[10px] font-bold text-violet-700 bg-violet-50 px-2 py-1 rounded border border-violet-100">
                    {units.length} Bot Vệ tinh
                </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {sorted.map((unit) => (
                    <div key={unit.id} className="p-3 rounded-xl border border-gray-100 bg-gray-50 hover:border-violet-200 hover:bg-violet-50/30 transition-all">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-7 h-7 rounded-full bg-white border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center text-sm shadow-sm">
                                {unit.logo ? <img src={unit.logo} alt="" className="w-full h-full object-cover" /> : '🛰️'}
                            </div>
                            <span className="text-[10px] font-bold text-gray-700 truncate leading-tight">{unit.name}</span>
                        </div>
                        {unit.loading ? (
                            <div className="h-3 bg-gray-200 rounded animate-pulse"></div>
                        ) : (
                            <>
                                <div className="text-lg font-extrabold text-gray-900">{unit.sessions}</div>
                                <div className="w-full bg-gray-200 rounded-full h-1 mt-1.5 overflow-hidden">
                                    <div className="h-full bg-violet-500 rounded-full transition-all duration-700" style={{ width: `${(unit.sessions / maxSessions) * 100}%` }}></div>
                                </div>
                                <div className="text-[9px] text-gray-400 mt-0.5 font-medium">phiên hôm nay</div>
                            </>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default StatisticsPanel;
