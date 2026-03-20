import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { UnitService } from '../services/unitService';
import { UnitConfig } from '../types';
import { ICONS } from '../constants';

const BASE_URL = window.location.hostname === 'localhost' ? window.location.origin : 'https://ftu-nexus-951794180066.us-west1.run.app';

const UnitManager: React.FC = () => {
    const [units, setUnits] = useState<UnitConfig[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedUnit, setSelectedUnit] = useState<UnitConfig | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [showEmbedModal, setShowEmbedModal] = useState(false);
    const [embedCode, setEmbedCode] = useState('');
    const [embedSize, setEmbedSize] = useState<'compact' | 'standard' | 'large'>('standard');
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);

    // Preset kích thước — đơn vị chọn phù hợp với website của mình
    // sidebar=false: ẩn sidebar mặc định (compact/standard)
    // sidebar=true: sidebar hiện mặc định (large)
    const EMBED_SIZES = {
        compact:  { label: 'Nhỏ gọn',    w: 420, h: 580, sidebar: false, desc: 'Sidebar ẩn — chat chiếm toàn bộ khung' },
        standard: { label: 'Tiêu chuẩn', w: 600, h: 640, sidebar: false, desc: 'Sidebar ẩn mặc định, có thể mở bằng nút menu' },
        large:    { label: 'Rộng',        w: 850, h: 650, sidebar: true,  desc: 'Sidebar hiện mặc định — đầy đủ tính năng' },
    };

    const [formData, setFormData] = useState<Partial<UnitConfig>>({});
    const [activeTab, setActiveTab] = useState<'basic' | 'appearance' | 'ai' | 'knowledge'>('basic');
    const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    useEffect(() => {
        setIsLoading(true);
        const unsubscribe = UnitService.listenAll((data) => {
            setUnits(data);
            setIsLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const handleCreateNew = () => {
        setSelectedUnit(null);
        setFormData({
            id: `UNIT_${Date.now()}`,
            name: '',
            keywords: [],
            logoUrl: '',
            apiKey: '',
            systemInstruction: '',
            knowledgeData: '',
            bubbleType: 'logo',
            bubbleColor: '#C41E3A',
            welcomeMessage: 'Hỗ trợ trực tuyến 24/7',
            unitFocus: '',
            customGreeting: '',
            hasPulse: true,
            hasShadow: true
        });
        setActiveTab('basic');
        setIsEditing(true);
    };

    const handleEdit = (unit: UnitConfig) => {
        setSelectedUnit(unit);
        setFormData({
            ...unit,
            welcomeMessage: unit.welcomeMessage || 'Hỗ trợ trực tuyến 24/7',
            unitFocus: unit.unitFocus || '',
            customGreeting: unit.customGreeting || '',
            hasPulse: unit.hasPulse ?? true,
            hasShadow: unit.hasShadow ?? true
        });
        setActiveTab('basic');
        setIsEditing(true);
    };

    const handleDelete = async (id: string) => {
        // Sử dụng UI confirm thay vì window.confirm nếu muốn chuyên nghiệp hơn
        // Nhưng tạm thời giữ logic đơn giản, chỉ thay đổi thông báo
        if (window.confirm('Hành động này không thể hoàn tác. Bạn có chắc chắn muốn xóa chatbot vệ tinh này?')) {
            await UnitService.delete(id);
            showToast('Đã xóa chatbot vệ tinh thành công');
            if (selectedUnit?.id === id) {
                setIsEditing(false);
                setSelectedUnit(null);
            }
        }
    };

    const handleSave = async () => {
        if (!formData.name || !formData.id) {
            showToast('Vui lòng nhập đầy đủ thông tin bắt buộc (*)', 'error');
            return;
        }
        
        const unitToSave = formData as UnitConfig;
        if (!unitToSave.createdAt) {
            unitToSave.createdAt = new Date().toISOString();
        }

        const success = await UnitService.save(unitToSave);
        if (success) {
            showToast('Đã lưu cấu hình chatbot vệ tinh thành công');
            setIsEditing(false);
            setSelectedUnit(null);
        } else {
            showToast('Lỗi khi lưu dữ liệu. Vui lòng thử lại.', 'error');
        }
    };

    const handleKeywordsChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const val = e.target.value;
        const keywords = val.split(',').map(k => k.trim()).filter(k => k);
        setFormData({ ...formData, keywords });
    };

    const handlePreview = (unit: UnitConfig) => {
        const url = `${BASE_URL}/?unit=${unit.id}`;
        window.open(url, '_blank');
    };

    // Tách riêng để dùng được cả khi user đổi size trong modal
    const generateEmbedCode = (unit: UnitConfig, size: 'compact' | 'standard' | 'large' = 'standard'): string => {
        const { w, h, sidebar } = EMBED_SIZES[size];
        const url = `${BASE_URL}/?unit=${unit.id}&sidebar=${sidebar ? '1' : '0'}&embedSize=${size}`;
        return _buildEmbedHTML(url, unit, w, h);
    };

    const _buildEmbedHTML = (url: string, unit: UnitConfig, w: number, h: number): string => {
        const bubbleColor = unit.bubbleColor || '#B71C1C';
        const bubbleType = unit.bubbleType || 'logo';
        const bubbleImg = bubbleType === 'custom' ? (unit.bubbleCustomUrl || unit.logoUrl) : (unit.logoUrl || 'https://upload.wikimedia.org/wikipedia/vi/4/47/FTU_logo_2020.svg');
        const welcomeMsg = unit.welcomeMessage || 'Hỗ trợ trực tuyến 24/7';
        const hasPulse = unit.hasPulse ?? true;
        const hasShadow = unit.hasShadow ?? true;
        
        return `<div id="ftu-chatbot-wrapper" style="position:fixed;bottom:30px;right:30px;z-index:999999;font-family:'Inter',sans-serif;display:flex;flex-direction:column;align-items:flex-end;">

<style>
@keyframes ftu-spin-slow{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes ftu-ripple-glow{0%{box-shadow:0 0 0 0 ${bubbleColor}66}70%{box-shadow:0 0 0 20px ${bubbleColor}00}100%{box-shadow:0 0 0 0 ${bubbleColor}66}}
#ftu-chatbot-toggle:hover{transform:scale(1.05)}
</style>

<div id="ftu-tooltip-message" style="background:white;color:${bubbleColor};padding:10px 18px;border-radius:20px;box-shadow:0 5px 20px rgba(0,0,0,0.15);margin-bottom:12px;font-size:14px;font-weight:700;white-space:nowrap;opacity:0;transform:translateY(10px) scale(0.9);transition:all 0.4s cubic-bezier(0.16,1,0.3,1);pointer-events:none;position:relative;border:1px solid ${bubbleColor}1a;margin-right:5px;">
  ${welcomeMsg}
  <div style="position:absolute;bottom:-6px;right:28px;width:12px;height:12px;background:white;border-bottom:1px solid ${bubbleColor}1a;border-right:1px solid ${bubbleColor}1a;transform:rotate(45deg);"></div>
</div>

<button id="ftu-chatbot-toggle" style="width:70px;height:70px;border-radius:50%;background:#fff;border:2px solid ${bubbleColor};cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.3s cubic-bezier(0.25,0.8,0.25,1);box-shadow:${hasShadow ? `0 12px 40px ${bubbleColor}50` : 'none'};outline:none;padding:0;position:relative;${hasPulse ? 'animation:ftu-ripple-glow 2s infinite;' : ''}">
  ${bubbleType === 'icon' ? `
  <svg xmlns="http://www.w3.org/2000/svg" style="width:35px;height:35px;color:${bubbleColor}" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/></svg>
  ` : `
  <img id="ftu-widget-logo" src="${bubbleImg}" alt="Logo" style="width:85%;height:85%;object-fit:contain;position:relative;z-index:10;border-radius:50%;${!unit.logoUrl && bubbleType === 'logo' ? 'animation:ftu-spin-slow 12s linear infinite;' : ''}" />
  `}
  <svg id="ftu-icon-close" xmlns="http://www.w3.org/2000/svg" style="width:32px;height:32px;color:${bubbleColor};display:none;position:relative;z-index:11;" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
</button>

<!-- FIX #3: container dùng visibility:hidden thay vì display:none để iframe không bị unload -->
<!-- FIX #1: bỏ background:white — dùng transparent để không lộ nền trắng khi iframe đang tải -->
<div id="ftu-chatbot-container" style="position:fixed;bottom:110px;right:30px;width:${w}px;height:${h}px;background:#ffffff;border-radius:24px;box-shadow:0 20px 60px rgba(0,0,0,0.3);overflow:hidden;visibility:hidden;pointer-events:none;opacity:0;transform:scale(0.9) translateY(20px);transform-origin:bottom right;transition:opacity 0.3s ease,transform 0.3s cubic-bezier(0.16,1,0.3,1);border:1px solid rgba(0,0,0,0.1);z-index:1000000;">
  <!-- FIX #2: src rỗng ban đầu, chỉ load khi user bấm lần đầu -->
  <iframe id="ftu-chatbot-iframe" src="" data-src="${url}" style="width:100%;height:100%;border:none;" allow="microphone"></iframe>
</div>
</div>

<script>
(function() {
  const toggleBtn = document.getElementById('ftu-chatbot-toggle');
  const container = document.getElementById('ftu-chatbot-container');
  const iframe    = document.getElementById('ftu-chatbot-iframe');
  const logoIcon  = document.getElementById('ftu-widget-logo');
  const closeIcon = document.getElementById('ftu-icon-close');
  const tooltip   = document.getElementById('ftu-tooltip-message');

  let isOpen = false, tooltipTimeout, iframeLoaded = false;

  // Load iframe lần đầu khi user mở — sau đó giữ nguyên (không unload)
  function ensureIframeLoaded() {
    if (!iframeLoaded) {
      iframe.src = iframe.getAttribute('data-src');
      iframeLoaded = true;
    }
  }

  function showTooltip() {
    if (isOpen) return;
    tooltip.style.opacity = '1';
    tooltip.style.transform = 'translateY(0) scale(1)';
    if (tooltipTimeout) clearTimeout(tooltipTimeout);
    tooltipTimeout = setTimeout(hideTooltip, 5000);
  }
  function hideTooltip() {
    tooltip.style.opacity = '0';
    tooltip.style.transform = 'translateY(10px) scale(0.9)';
  }

  setTimeout(showTooltip, 1500);
  setInterval(showTooltip, 60000);

  function updateLayout() {
    if (window.innerWidth < 1024) {
      container.style.width  = 'calc(100vw - 40px)';
      container.style.height = '70vh';
      container.style.right  = '20px';
    } else {
      container.style.width  = '${w}px';
      container.style.height = '${h}px';
      container.style.right  = '30px';
    }
  }
  updateLayout();
  window.addEventListener('resize', updateLayout);

  toggleBtn.addEventListener('click', () => {
    isOpen = !isOpen;
    if (isOpen) {
      hideTooltip();
      ensureIframeLoaded(); // Load lần đầu tại đây
      // Dùng visibility thay vì display — iframe không bị unload
      container.style.visibility   = 'visible';
      container.style.pointerEvents = 'all';
      void container.offsetWidth;
      container.style.opacity    = '1';
      container.style.transform  = 'scale(1) translateY(0)';
      logoIcon.style.display  = 'none';
      closeIcon.style.display = 'block';
      toggleBtn.style.animation = 'none';
    } else {
      container.style.opacity   = '0';
      container.style.transform = 'scale(0.9) translateY(20px)';
      setTimeout(() => {
        // Ẩn bằng visibility, KHÔNG dùng display:none — giữ iframe sống
        container.style.visibility    = 'hidden';
        container.style.pointerEvents = 'none';
      }, 300);
      logoIcon.style.display  = 'block';
      closeIcon.style.display = 'none';
      toggleBtn.style.animation = 'ftu-ripple-glow 2s infinite';
    }
  });
})();
</script>`;
    };

    const handleGetEmbedCode = (unit: UnitConfig, size: 'compact' | 'standard' | 'large' = 'standard') => {
        const code = generateEmbedCode(unit, size);
        setEmbedCode(code);
        setEmbedSize(size);
        setIsPreviewOpen(false);
        setShowEmbedModal(true);
    };

    const filteredUnits = units.filter(u => 
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (u.keywords || []).some(k => k.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    if (isLoading) {
        return <div className="flex items-center justify-center h-full"><div className="animate-spin text-blue-600"><ICONS.Gear /></div></div>;
    }

    return (
        <div className="h-full flex flex-col relative w-full overflow-y-auto bg-gray-50/30">
            {isEditing ? (
                // Editor View (Full Width)
                <div className="flex-1 bg-white lg:rounded-3xl shadow-sm lg:border border-gray-100 overflow-hidden flex flex-col lg:min-h-[600px] lg:m-6 shrink-0 animate-in fade-in slide-in-from-right-8 duration-500 z-10 w-full relative">
                    <>
                        <div className="p-5 border-b border-gray-100 bg-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0">
                            <div className="flex items-center gap-4">
                                <button 
                                    onClick={() => setIsEditing(false)}
                                    className="w-12 h-12 flex flex-col items-center justify-center rounded-2xl bg-gray-50 text-gray-400 hover:bg-[#C41E3A]/10 hover:text-[#C41E3A] transition-all active:scale-95 border border-gray-100 shadow-sm shrink-0"
                                    title="Quay lại danh sách"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 mb-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
                                    <span className="text-[8px] font-black uppercase">Trở về</span>
                                </button>
                                <div className="min-w-0">
                                    <h3 className="text-xl font-black text-gray-900 tracking-tight truncate">
                                        {formData.id?.startsWith('UNIT_') ? 'Cấu hình Vệ tinh mới' : `Chỉnh sửa: ${formData.name}`}
                                    </h3>
                                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest truncate">Thiết lập tham số AI & Giao diện</p>
                                </div>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar pb-2 sm:pb-0 shrink-0">
                                <button 
                                    onClick={() => handleGetEmbedCode(formData as UnitConfig)}
                                    className="px-5 py-2.5 text-xs font-bold text-blue-600 bg-blue-50 border border-blue-100 rounded-xl hover:bg-blue-100 transition-all flex items-center gap-2"
                                >
                                    <ICONS.Code /> NHÚNG
                                </button>
                                <button onClick={handleSave} className="px-6 py-2.5 text-xs font-black text-white bg-[#C41E3A] rounded-xl hover:bg-[#8B0000] transition-all shadow-md">
                                    <ICONS.Save /> LƯU THAY ĐỔI
                                </button>
                            </div>
                        </div>

                        {/* Tabs Navigation */}
                        <div className="flex bg-gray-50/50 p-1 border-b border-gray-100 shrink-0 overflow-x-auto no-scrollbar">
                            {[
                                { id: 'basic', label: 'Thông tin chung', icon: <ICONS.Brain /> },
                                { id: 'appearance', label: 'Giao diện', icon: <ICONS.Link /> },
                                { id: 'ai', label: 'Cấu hình AI', icon: <ICONS.Code /> },
                                { id: 'knowledge', label: 'Dữ liệu tri thức', icon: <ICONS.Search /> }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id as any)}
                                    className={`flex items-center gap-2 px-6 py-3 text-xs font-bold rounded-xl transition-all whitespace-nowrap ${
                                        activeTab === tab.id 
                                        ? 'bg-white text-[#C41E3A] shadow-sm ring-1 ring-gray-100' 
                                        : 'text-gray-500 hover:text-gray-700 hover:bg-white/50'
                                    }`}
                                >
                                    <span className="w-4 h-4 opacity-70">{tab.icon}</span>
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex-1 overflow-y-auto p-8 bg-gray-50/30">
                            <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                
                                {activeTab === 'basic' && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-6">
                                            <div className="flex items-center gap-2 mb-2">
                                                <div className="w-1.5 h-4 bg-blue-600 rounded-full"></div>
                                                <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">Định danh Vệ tinh</h4>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Tên hiển thị *</label>
                                                <input 
                                                    type="text" 
                                                    value={formData.name || ''} 
                                                    onChange={e => setFormData({...formData, name: e.target.value})}
                                                    className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                                    placeholder="VD: Phòng Đào tạo"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Mã định danh (ID)</label>
                                                <input 
                                                    type="text" 
                                                    value={formData.id || ''} 
                                                    disabled
                                                    className="w-full p-3.5 bg-gray-100 border border-gray-200 rounded-2xl text-sm font-bold text-gray-400 outline-none cursor-not-allowed"
                                                />
                                                <p className="text-[10px] text-gray-400 italic">ID được tạo tự động để đảm bảo tính duy nhất.</p>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Lĩnh vực chuyên môn (Focus)</label>
                                                <input 
                                                    type="text" 
                                                    value={formData.unitFocus || ''} 
                                                    onChange={e => setFormData({...formData, unitFocus: e.target.value})}
                                                    className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                                    placeholder="VD: Đào tạo, Tín chỉ và Học tập"
                                                />
                                                <p className="text-[10px] text-gray-400 italic">Dùng để tự động tạo câu chào theo chuyên môn.</p>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Câu chào riêng biệt (Tùy chọn)</label>
                                                <textarea 
                                                    value={formData.customGreeting || ''} 
                                                    onChange={e => setFormData({...formData, customGreeting: e.target.value})}
                                                    className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all h-24 resize-none"
                                                    placeholder="Nhập câu chào riêng nếu không muốn dùng mẫu tự động..."
                                                />
                                            </div>
                                        </div>

                                        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-6">
                                            <div className="flex items-center gap-2 mb-2">
                                                <div className="w-1.5 h-4 bg-emerald-500 rounded-full"></div>
                                                <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">Điều phối (Routing)</h4>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Từ khóa kích hoạt</label>
                                                <textarea 
                                                    value={formData.keywords?.join(', ') || ''} 
                                                    onChange={handleKeywordsChange}
                                                    className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold text-gray-900 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all h-32 resize-none"
                                                    placeholder="học phí, đăng ký môn, lịch thi..."
                                                />
                                                <p className="text-[10px] text-gray-400 leading-relaxed">
                                                    Phân tách bằng dấu phẩy. Portal sẽ tự động chuyển hướng người dùng đến vệ tinh này nếu câu hỏi chứa các từ khóa trên.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'appearance' && (
                                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
                                        {/* Left: Settings (7/12) */}
                                        <div className="xl:col-span-7 space-y-6">
                                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-6">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <div className="w-1.5 h-4 bg-purple-500 rounded-full"></div>
                                                    <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">Nhận diện & Lời chào</h4>
                                                </div>
                                                <div className="space-y-4">
                                                    <div className="flex items-center gap-6 p-4 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                                                        <div className="w-16 h-16 rounded-2xl bg-white shadow-md border border-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                                                            {formData.logoUrl ? (
                                                                <img src={formData.logoUrl} alt="Preview" className="w-full h-full object-contain" />
                                                            ) : (
                                                                <ICONS.Brain />
                                                            )}
                                                        </div>
                                                        <div className="flex-1 space-y-2">
                                                            <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Link Logo (Avatar)</label>
                                                            <input 
                                                                type="text" 
                                                                value={formData.logoUrl || ''} 
                                                                onChange={e => setFormData({...formData, logoUrl: e.target.value})}
                                                                className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                                                                placeholder="https://..."
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="space-y-2">
                                                        <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Thông điệp chào mừng (Tooltip)</label>
                                                        <input 
                                                            type="text" 
                                                            value={formData.welcomeMessage || ''} 
                                                            onChange={e => setFormData({...formData, welcomeMessage: e.target.value})}
                                                            className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-bold outline-none focus:bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
                                                            placeholder="Hỗ trợ trực tuyến 24/7"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-6">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <div className="w-1.5 h-4 bg-[#C41E3A] rounded-full"></div>
                                                    <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">Kiểu dáng & Hiệu ứng</h4>
                                                </div>
                                                
                                                <div className="grid grid-cols-3 gap-3">
                                                    {[
                                                        { id: 'logo', label: 'Logo', icon: <ICONS.Brain /> },
                                                        { id: 'icon', label: 'Icon', icon: <ICONS.Code /> },
                                                        { id: 'custom', label: 'Ảnh riêng', icon: <ICONS.Link /> }
                                                    ].map(type => (
                                                        <button
                                                            key={type.id}
                                                            onClick={() => setFormData({...formData, bubbleType: type.id as any})}
                                                            className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                                                                (formData.bubbleType || 'logo') === type.id 
                                                                ? 'border-[#C41E3A] bg-[#C41E3A]/5 text-[#C41E3A] shadow-sm' 
                                                                : 'border-gray-100 bg-gray-50 text-gray-400 hover:border-gray-200 hover:bg-white'
                                                            }`}
                                                        >
                                                            <div className="w-6 h-6">{type.icon}</div>
                                                            <span className="text-[10px] font-black uppercase tracking-tighter">{type.label}</span>
                                                        </button>
                                                    ))}
                                                </div>

                                                <div className="grid grid-cols-2 gap-4">
                                                    <button 
                                                        onClick={() => setFormData({...formData, hasPulse: !formData.hasPulse})}
                                                        className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${formData.hasPulse ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-gray-50 border-gray-100 text-gray-400'}`}
                                                    >
                                                        <span className="text-[11px] font-black uppercase tracking-widest">Hiệu ứng Nhịp đập</span>
                                                        <div className={`w-10 h-5 rounded-full relative transition-all ${formData.hasPulse ? 'bg-emerald-500' : 'bg-gray-300'}`}>
                                                            <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${formData.hasPulse ? 'right-1' : 'left-1'}`}></div>
                                                        </div>
                                                    </button>
                                                    <button 
                                                        onClick={() => setFormData({...formData, hasShadow: !formData.hasShadow})}
                                                        className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${formData.hasShadow ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-gray-50 border-gray-100 text-gray-400'}`}
                                                    >
                                                        <span className="text-[11px] font-black uppercase tracking-widest">Đổ bóng nổi bật</span>
                                                        <div className={`w-10 h-5 rounded-full relative transition-all ${formData.hasShadow ? 'bg-blue-500' : 'bg-gray-300'}`}>
                                                            <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${formData.hasShadow ? 'right-1' : 'left-1'}`}></div>
                                                        </div>
                                                    </button>
                                                </div>

                                                <div className="space-y-4 pt-2">
                                                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
                                                        <div className="space-y-1">
                                                            <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Màu chủ đạo</label>
                                                            <p className="text-[10px] text-gray-400">Dùng cho bong bóng & tooltip</p>
                                                        </div>
                                                        <div className="flex items-center gap-3">
                                                            <input 
                                                                type="color" 
                                                                value={formData.bubbleColor || '#C41E3A'} 
                                                                onChange={e => setFormData({...formData, bubbleColor: e.target.value})}
                                                                className="w-10 h-10 rounded-full cursor-pointer border-2 border-white shadow-md p-0 bg-transparent overflow-hidden"
                                                            />
                                                            <input 
                                                                type="text" 
                                                                value={formData.bubbleColor || '#C41E3A'} 
                                                                onChange={e => setFormData({...formData, bubbleColor: e.target.value})}
                                                                className="w-24 p-2 bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold text-center uppercase"
                                                                placeholder="#HEX"
                                                            />
                                                        </div>
                                                    </div>

                                                    {(formData.bubbleType === 'custom') && (
                                                        <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                                                            <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Link ảnh bong bóng riêng</label>
                                                            <input 
                                                                type="text" 
                                                                value={formData.bubbleCustomUrl || ''} 
                                                                onChange={e => setFormData({...formData, bubbleCustomUrl: e.target.value})}
                                                                className="w-full p-3.5 bg-gray-50 border border-gray-100 rounded-2xl text-xs font-bold outline-none focus:bg-white focus:ring-2 focus:ring-[#C41E3A]/20 focus:border-[#C41E3A] transition-all"
                                                                placeholder="https://..."
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right: Live Preview (5/12) */}
                                        <div className="xl:col-span-5">
                                            <div className="bg-gray-900 rounded-[2.5rem] p-8 h-full min-h-[400px] flex flex-col items-center justify-center relative overflow-hidden border border-white/5 shadow-2xl">
                                                <div className="absolute top-6 left-8 flex items-center gap-2">
                                                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                                                    <span className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Live Preview</span>
                                                </div>

                                                {/* Simulated Bubble Preview */}
                                                <div className="flex flex-col items-center gap-6">
                                                    {/* Tooltip Preview */}
                                                    <div className="bg-white px-6 py-3 rounded-2xl shadow-2xl border border-gray-100 animate-in fade-in slide-in-from-bottom-2 duration-500 relative">
                                                        <p className="text-xs font-black" style={{ color: formData.bubbleColor || '#C41E3A' }}>
                                                            {formData.welcomeMessage || 'Hỗ trợ trực tuyến 24/7'}
                                                        </p>
                                                        <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-b border-r border-gray-100 rotate-45"></div>
                                                    </div>

                                                    {/* Bubble Button Preview */}
                                                    <div 
                                                        className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-500 relative ${formData.hasPulse ? 'animate-[ftu-ripple-glow_2s_infinite]' : ''}`}
                                                        style={{ 
                                                            backgroundColor: formData.bubbleColor || '#C41E3A',
                                                            boxShadow: formData.hasShadow ? `0 15px 45px ${(formData.bubbleColor || '#C41E3A')}66` : 'none'
                                                        }}
                                                    >
                                                        <div className="w-full h-full flex items-center justify-center overflow-hidden rounded-full">
                                                            {formData.bubbleType === 'logo' && formData.logoUrl ? (
                                                                <img src={formData.logoUrl} className="w-12 h-12 object-contain" alt="Logo" />
                                                            ) : formData.bubbleType === 'custom' && formData.bubbleCustomUrl ? (
                                                                <img src={formData.bubbleCustomUrl} className="w-full h-full object-cover" alt="Custom" />
                                                            ) : (
                                                                <div className="text-white w-10 h-10"><ICONS.Brain /></div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="absolute bottom-8 text-center px-8">
                                                    <p className="text-[10px] text-gray-500 font-medium leading-relaxed">
                                                        Đây là cách bong bóng chat sẽ hiển thị trên website của bạn. Mọi thay đổi sẽ được cập nhật tức thì.
                                                    </p>
                                                </div>

                                                {/* Custom Animation Style for Preview */}
                                                <style>{`
                                                    @keyframes ftu-ripple-glow {
                                                        0% { box-shadow: 0 0 0 0 ${(formData.bubbleColor || '#C41E3A')}66; }
                                                        70% { box-shadow: 0 0 0 20px ${(formData.bubbleColor || '#C41E3A')}00; }
                                                        100% { box-shadow: 0 0 0 0 ${(formData.bubbleColor || '#C41E3A')}66; }
                                                    }
                                                `}</style>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'ai' && (
                                    <div className="space-y-8">
                                        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 space-y-8">
                                            <div className="flex items-center gap-3">
                                                <div className="w-2 h-6 bg-orange-500 rounded-full"></div>
                                                <h4 className="text-lg font-black text-gray-900 tracking-tight">Cấu hình Trí tuệ nhân tạo</h4>
                                            </div>

                                            <div className="space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Gemini API Key (Tùy chọn)</label>
                                                    <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-full">Hỗ trợ Fallback</span>
                                                </div>
                                                <div className="relative group">
                                                    <input 
                                                        type="password" 
                                                        value={formData.apiKey || ''} 
                                                        onChange={e => setFormData({...formData, apiKey: e.target.value})}
                                                        className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-mono focus:bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all pr-12"
                                                        placeholder="AIzaSy..."
                                                    />
                                                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 group-hover:text-orange-400 transition-colors">
                                                        <ICONS.Code />
                                                    </div>
                                                </div>
                                                <div className="p-4 bg-orange-50/50 rounded-2xl border border-orange-100/50">
                                                    <p className="text-[11px] text-orange-800 leading-relaxed font-medium">
                                                        <span className="font-black">💡 Lưu ý:</span> Nếu để trống, hệ thống sẽ tự động sử dụng API Key của Portal (FTU NEXUS) để vận hành chatbot này. Điều này giúp bạn dễ dàng quản lý chi phí tập trung.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="space-y-4 pt-4">
                                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">System Instruction (Chỉ dẫn hệ thống) *</label>
                                                <textarea 
                                                    value={formData.systemInstruction || ''} 
                                                    onChange={e => setFormData({...formData, systemInstruction: e.target.value})}
                                                    className="w-full p-6 bg-gray-50 border border-gray-100 rounded-[2rem] text-sm font-medium text-gray-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none h-64 resize-none transition-all leading-relaxed"
                                                    placeholder="Bạn là chuyên viên tư vấn của Phòng Đào tạo, hãy trả lời lịch sự và chính xác..."
                                                />
                                                <div className="flex gap-2 flex-wrap">
                                                    {['Lịch sự', 'Chuyên nghiệp', 'Ngắn gọn', 'Hỗ trợ sinh viên'].map(tag => (
                                                        <span key={tag} className="text-[10px] font-bold text-gray-400 bg-gray-100 px-3 py-1.5 rounded-full">#{tag}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'knowledge' && (
                                    <div className="space-y-8">
                                        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-gray-100 space-y-6">
                                            <div className="flex items-center gap-3">
                                                <div className="w-2 h-6 bg-purple-600 rounded-full"></div>
                                                <h4 className="text-lg font-black text-gray-900 tracking-tight">Kho tri thức chuyên biệt</h4>
                                            </div>
                                            
                                            <div className="space-y-4">
                                                <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Dữ liệu huấn luyện thủ công</label>
                                                <textarea 
                                                    value={formData.knowledgeData || ''} 
                                                    onChange={e => setFormData({...formData, knowledgeData: e.target.value})}
                                                    className="w-full p-6 bg-gray-50 border border-gray-100 rounded-[2rem] text-sm font-medium text-gray-900 focus:bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none h-96 resize-none transition-all leading-relaxed"
                                                    placeholder="Dán các quy định, thông báo, câu hỏi thường gặp (FAQ) tại đây..."
                                                />
                                                <div className="p-5 bg-purple-50 rounded-3xl border border-purple-100">
                                                    <div className="flex gap-4 items-start">
                                                        <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-purple-600 shadow-sm shrink-0">
                                                            <ICONS.Search />
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="text-xs font-black text-purple-900 uppercase tracking-tight">Mẹo tối ưu tri thức</p>
                                                            <p className="text-[11px] text-purple-700 leading-relaxed">
                                                                Hãy trình bày dữ liệu theo dạng <b>Hỏi - Đáp</b> hoặc <b>Danh mục</b> rõ ràng. AI sẽ ưu tiên dữ liệu này để trả lời trước khi tìm kiếm thông tin chung.
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                            </div>
                        </div>
                    </>
                </div>
            ) : (
                // Dashboard / Grid View
                <div className="flex-1 flex flex-col p-6 max-w-7xl mx-auto w-full animate-in fade-in duration-500 z-10 relative">
                    {/* Header & Toolbar */}
                    <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-6 mb-8 mt-4 relative z-20">
                        <div className="w-full md:w-auto flex items-center gap-5">
                            <div className="w-16 h-16 rounded-[1.25rem] bg-gradient-to-br from-[#C41E3A] to-[#8B0000] text-white flex items-center justify-center shadow-lg shadow-red-900/20 shrink-0">
                                <ICONS.Brain />
                            </div>
                            <div>
                                <h2 className="text-3xl font-black text-gray-900 tracking-tight leading-none mb-1">Thiết lập Vệ tinh</h2>
                                <p className="text-[11px] font-bold text-gray-500 uppercase tracking-widest bg-white inline-block px-2 py-0.5 rounded-md border border-gray-100 shadow-sm">Hệ thống Hub & Spoke</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 w-full md:w-auto">
                            <div className="relative flex-1 md:w-80 group">
                                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-gray-400"><div className="w-4 h-4"><ICONS.Search /></div></div>
                                <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Tìm theo tên, từ khóa..." className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-[1rem] text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm" />
                            </div>
                            <button onClick={handleCreateNew} className="shrink-0 px-6 py-3 bg-[#C41E3A] text-white rounded-[1rem] font-black text-sm hover:bg-[#8B0000] transition-all shadow-md flex items-center gap-2"><ICONS.Plus /> TẠO MỚI</button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-20 relative z-10">
                        {filteredUnits.length === 0 ? (
                            <div className="col-span-full flex flex-col items-center justify-center p-12 text-center bg-white rounded-3xl border border-dashed border-gray-200 shadow-sm min-h-[300px]">
                                <div className="w-16 h-16 text-gray-300 mb-4 opacity-50"><ICONS.Search /></div>
                                <h3 className="text-lg font-black text-gray-900 mb-2">Không tìm thấy Vệ tinh</h3>
                                <p className="text-sm font-medium text-gray-500 max-w-sm">Hãy thử từ khóa khác hoặc tạo mới vệ tinh.</p>
                            </div>
                        ) : (
                            filteredUnits.map((unit, index) => (
                                <div 
                                    key={unit.id}
                                    style={{ animationDelay: `${Math.min(index * 50, 500)}ms` }}
                                    className="group animate-in fade-in slide-in-from-bottom-4 duration-500 bg-white rounded-3xl border border-gray-100 p-6 flex flex-col hover:border-[#C41E3A]/50 hover:shadow-xl hover:shadow-red-900/5 transition-all cursor-pointer relative overflow-hidden"
                                    onClick={() => handleEdit(unit)}
                                >
                                    <div className="flex items-start justify-between relative z-10 mb-5">
                                        <div className="w-16 h-16 rounded-2xl bg-gray-50 shadow-inner border border-gray-100 flex items-center justify-center overflow-hidden shrink-0 group-hover:scale-105 group-hover:bg-white transition-all duration-300">
                                            {unit.logoUrl ? <img src={unit.logoUrl} alt={unit.name} className="w-full h-full object-contain p-2" /> : <div className="text-gray-300 w-8 h-8"><ICONS.Brain /></div>}
                                        </div>
                                        <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={(e) => { e.stopPropagation(); handlePreview(unit); }} className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-600 hover:text-white transition-colors" title="Xem thử"><div className="w-3.5 h-3.5"><ICONS.Link /></div></button>
                                            <button onClick={(e) => { e.stopPropagation(); handleGetEmbedCode(unit); }} className="w-8 h-8 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center hover:bg-orange-600 hover:text-white transition-colors" title="Mã nhúng"><div className="w-3.5 h-3.5"><ICONS.Code /></div></button>
                                            <button onClick={(e) => { e.stopPropagation(); handleDelete(unit.id); }} className="w-8 h-8 rounded-full bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors" title="Xóa"><div className="w-3.5 h-3.5"><ICONS.Trash /></div></button>
                                        </div>
                                    </div>
                                    <div className="relative z-10 flex-1 flex flex-col">
                                        <h3 className="text-xl font-black text-gray-900 tracking-tight leading-snug mb-1 group-hover:text-[#C41E3A] transition-colors line-clamp-2">{unit.name}</h3>
                                        <p className="text-[10px] font-mono font-bold text-gray-400 bg-gray-50 border border-gray-100 self-start px-2 py-0.5 rounded-lg mb-4 truncate max-w-full">{unit.id}</p>
                                        <div className="mt-auto pt-4 border-t border-gray-50 flex flex-wrap gap-1.5">
                                            {(unit.keywords || []).slice(0, 4).map(kw => <span key={kw} className="text-[10px] bg-white border border-gray-200 text-gray-600 px-2 py-1 rounded-md font-bold shadow-sm max-w-[100px] truncate">{kw}</span>)}
                                            {(unit.keywords?.length || 0) > 4 && <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-1 rounded-md font-black">+{unit.keywords.length - 4}</span>}
                                            {(!unit.keywords || unit.keywords.length === 0) && <span className="text-[10px] text-orange-500 bg-orange-50 px-2 py-1 rounded-md font-bold border border-orange-100">Chưa cấu hình từ khóa</span>}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Embed Code Modal - Rendered via Portal to ensure true full-screen */}            {/* Embed Code Modal - Rendered via Portal to ensure true full-screen */}
            {showEmbedModal && createPortal(
                <div className="fixed inset-0 bg-white z-[999999] flex flex-col animate-in fade-in zoom-in-95 duration-300">
                    {/* Header */}
                    <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-white px-8 shrink-0">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-[#C41E3A]/10 flex items-center justify-center text-[#C41E3A] shadow-inner">
                                <ICONS.Code />
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-gray-900 tracking-tight">Thiết lập & Nhúng Chatbot: {formData.name}</h3>
                                <p className="text-xs text-gray-500 font-medium">Cấu hình hiển thị và lấy mã tích hợp cho website đơn vị.</p>
                            </div>
                        </div>
                        <button 
                            onClick={() => {
                                setShowEmbedModal(false);
                                setIsPreviewOpen(false);
                            }} 
                            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gray-100 text-gray-700 hover:bg-red-600 hover:text-white transition-all font-black text-sm shadow-sm hover:shadow-red-200 active:scale-95"
                        >
                            <ICONS.Close /> THOÁT TRẢI NGHIỆM
                        </button>
                    </div>
                    
                    <div className="flex flex-1 overflow-hidden">
                        {/* Left Column: Configuration & Code (25%) */}
                        <div className="flex-[2.5] p-10 overflow-y-auto bg-white flex flex-col gap-10 border-r border-gray-100">
                            {/* Preview State Toggle */}
                            <div className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-4 bg-orange-500 rounded-full"></div>
                                    <label className="text-sm font-bold text-gray-800">Trạng thái xem thử</label>
                                </div>
                                <div className="flex bg-gray-100 p-1.5 rounded-2xl">
                                    <button 
                                        onClick={() => setIsPreviewOpen(false)}
                                        className={`flex-1 py-3 text-xs font-bold rounded-xl transition-all ${!isPreviewOpen ? 'bg-white text-[#C41E3A] shadow-md' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        Bong bóng
                                    </button>
                                    <button 
                                        onClick={() => setIsPreviewOpen(true)}
                                        className={`flex-1 py-3 text-xs font-bold rounded-xl transition-all ${isPreviewOpen ? 'bg-white text-[#C41E3A] shadow-md' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        Cửa sổ Chat
                                    </button>
                                </div>
                            </div>

                            {/* Size Selector */}
                            <div className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-4 bg-blue-600 rounded-full"></div>
                                    <label className="text-sm font-bold text-gray-800">Kích thước cửa sổ</label>
                                </div>
                                <div className="grid grid-cols-1 gap-3">
                                    {(Object.entries(EMBED_SIZES) as [typeof embedSize, typeof EMBED_SIZES[typeof embedSize]][]).map(([key, val]) => (
                                        <button
                                            key={key}
                                            onClick={() => {
                                                setEmbedSize(key);
                                                setEmbedCode(generateEmbedCode(formData as UnitConfig, key));
                                                setIsPreviewOpen(true);
                                            }}
                                            className={`p-4 rounded-2xl border text-left transition-all group ${
                                                embedSize === key
                                                    ? 'border-blue-500 bg-blue-50 ring-4 ring-blue-50'
                                                    : 'border-gray-100 bg-gray-50 hover:border-blue-200 hover:bg-white'
                                            }`}
                                        >
                                            <div className="flex justify-between items-start mb-1">
                                                <p className={`text-sm font-bold ${embedSize === key ? 'text-blue-700' : 'text-gray-700'}`}>{val.label}</p>
                                                <span className="text-[10px] font-mono text-gray-400 bg-white px-2 py-0.5 rounded-full border border-gray-100">{val.w}x{val.h}</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 leading-relaxed">{val.desc}</p>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Direct Link */}
                            <div className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-4 bg-emerald-500 rounded-full"></div>
                                    <label className="text-sm font-bold text-gray-800">Link trực tiếp</label>
                                </div>
                                <div className="flex gap-2">
                                    <input 
                                        type="text" 
                                        readOnly 
                                        value={`${BASE_URL}?unit=${formData.id}`} 
                                        className="flex-1 p-3.5 bg-gray-50 border border-gray-100 rounded-xl text-xs text-gray-600 outline-none focus:bg-white focus:border-blue-300 transition-all font-mono"
                                    />
                                    <button 
                                        onClick={() => {
                                            navigator.clipboard.writeText(`${BASE_URL}?unit=${formData.id}`);
                                            showToast('Đã sao chép link trực tiếp');
                                        }}
                                        className="w-12 h-12 flex items-center justify-center bg-white border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 transition-all shadow-sm active:scale-90"
                                        title="Copy Link"
                                    >
                                        <ICONS.Copy />
                                    </button>
                                </div>
                            </div>

                            {/* Embed Code */}
                            <div className="space-y-4 flex-1 flex flex-col">
                                <div className="flex items-center gap-2">
                                    <div className="w-1.5 h-4 bg-purple-500 rounded-full"></div>
                                    <label className="text-sm font-bold text-gray-800">Mã nhúng (Embed Code)</label>
                                </div>
                                <div className="relative flex-1 min-h-[250px] group">
                                    <textarea 
                                        readOnly 
                                        value={embedCode} 
                                        className="w-full h-full p-6 bg-gray-900 text-emerald-400 font-mono text-[10px] rounded-[1.5rem] outline-none resize-none shadow-2xl leading-relaxed border border-white/5"
                                    />
                                    <button 
                                        onClick={() => {
                                            navigator.clipboard.writeText(embedCode);
                                            showToast('Đã sao chép mã nhúng vào bộ nhớ tạm');
                                        }}
                                        className="absolute top-5 right-5 bg-white/10 hover:bg-white/20 text-white px-5 py-2 rounded-xl text-[10px] font-bold transition-all backdrop-blur-md border border-white/10 active:scale-95"
                                    >
                                        Sao chép mã
                                    </button>
                                </div>
                                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100">
                                    <p className="text-[10px] text-blue-700 leading-relaxed">
                                        <span className="font-bold">Hướng dẫn:</span> Copy đoạn mã trên và dán vào trước thẻ đóng <code>&lt;/body&gt;</code> trong mã nguồn website của bạn.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Full-screen Realistic Website Preview (75%) */}
                        <div className="flex-[7.5] bg-[#f8fafc] p-8 overflow-hidden flex flex-col relative">
                            <div className="flex items-center justify-between mb-4 px-2">
                                <div className="flex items-center gap-3">
                                    <div className="flex gap-2">
                                        <div className="w-3.5 h-3.5 rounded-full bg-[#ff5f56] shadow-inner"></div>
                                        <div className="w-3.5 h-3.5 rounded-full bg-[#ffbd2e] shadow-inner"></div>
                                        <div className="w-3.5 h-3.5 rounded-full bg-[#27c93f] shadow-inner"></div>
                                    </div>
                                    <span className="ml-4 text-[11px] font-black text-gray-400 uppercase tracking-[0.3em]">Mô phỏng website thực tế</span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="text-[11px] text-[#C41E3A] font-bold italic bg-white px-5 py-2 rounded-full border border-[#C41E3A]/10 shadow-sm flex items-center gap-2">
                                        <span className="w-2 h-2 bg-[#C41E3A] rounded-full animate-ping"></span>
                                        Bạn có thể click trực tiếp vào Chatbot để tương tác thử
                                    </div>
                                </div>
                            </div>

                            {/* Mock Website Container */}
                            <div className="flex-1 bg-white rounded-2xl shadow-[0_30px_100px_rgba(0,0,0,0.15)] border border-gray-200 overflow-hidden relative flex flex-col">
                                {/* Mock Browser Header */}
                                <div className="h-10 bg-gray-50 border-b border-gray-200 flex items-center px-4 gap-4 shrink-0">
                                    <div className="flex-1 h-6 bg-white border border-gray-200 rounded-md flex items-center px-3">
                                        <div className="w-3 h-3 text-gray-300 mr-2"><ICONS.Link /></div>
                                        <div className="text-[9px] text-gray-400 truncate">https://ftu.edu.vn/don-vi/{formData.id?.toLowerCase()}</div>
                                    </div>
                                    <div className="flex gap-3">
                                        {[1,2,3].map(i => <div key={i} className="w-3 h-3 rounded-full bg-gray-200"></div>)}
                                    </div>
                                </div>

                                {/* Mock Website Viewport (Fixed container for chatbot) */}
                                <div className="flex-1 relative overflow-hidden">
                                    {/* Mock Website Content (Scrollable) */}
                                    <div className="absolute inset-0 overflow-y-auto bg-white p-0 scroll-smooth">
                                        {/* Mock Navbar */}
                                        <div className="h-20 bg-white/90 backdrop-blur-md border-b border-gray-100 flex items-center justify-between px-12 sticky top-0 z-20 shadow-sm">
                                            <div className="flex items-center gap-4">
                                                <img src="https://upload.wikimedia.org/wikipedia/vi/4/47/FTU_logo_2020.svg" alt="FTU" className="h-12" />
                                                <div className="h-5 w-40 bg-gray-100 rounded-full"></div>
                                            </div>
                                            <div className="flex gap-8">
                                                {[1,2,3,4,5].map(i => <div key={i} className="w-20 h-3 bg-gray-100 rounded-full"></div>)}
                                            </div>
                                        </div>

                                        {/* Mock Hero Section */}
                                        <div className="min-h-[400px] bg-gradient-to-br from-[#C41E3A] via-[#A01830] to-[#8B0000] p-20 flex flex-col justify-center relative overflow-hidden">
                                            <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
                                            <div className="relative z-10 space-y-6">
                                                <div className="w-3/4 h-16 bg-white/20 rounded-2xl backdrop-blur-md"></div>
                                                <div className="w-1/2 h-6 bg-white/10 rounded-xl backdrop-blur-sm"></div>
                                                <div className="flex gap-4 pt-4">
                                                    <div className="w-40 h-12 bg-white rounded-xl shadow-lg"></div>
                                                    <div className="w-40 h-12 bg-white/10 border border-white/20 rounded-xl backdrop-blur-md"></div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Mock Content Blocks */}
                                        <div className="p-20 max-w-7xl mx-auto w-full">
                                            <div className="grid grid-cols-3 gap-12">
                                                {[1,2,3,4,5,6,7,8,9,10,11,12].map(i => (
                                                    <div key={i} className="group cursor-pointer">
                                                        <div className="aspect-[16/10] bg-gray-50 rounded-[2rem] mb-6 border border-gray-100 overflow-hidden relative">
                                                            <div className="absolute inset-0 bg-gradient-to-t from-gray-900/5 to-transparent"></div>
                                                        </div>
                                                        <div className="w-full h-5 bg-gray-100 rounded-lg mb-3"></div>
                                                        <div className="w-2/3 h-4 bg-gray-50 rounded-lg"></div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* REALISTIC CHATBOT PREVIEW OVERLAY (Fixed relative to viewport) */}
                                    <div className="absolute inset-0 pointer-events-none z-50">
                                        {/* The Chatbot Widget positioned at bottom-right */}
                                        <div className="absolute bottom-10 right-10 flex flex-col items-end pointer-events-auto">
                                            {/* Tooltip */}
                                            {!isPreviewOpen && (
                                                <div 
                                                    className="bg-white p-4 px-6 rounded-[1.5rem] shadow-[0_15px_50px_rgba(0,0,0,0.15)] border text-sm font-bold mb-5 animate-bounce whitespace-nowrap relative"
                                                    style={{ 
                                                        color: formData.bubbleColor || '#C41E3A',
                                                        borderColor: `${formData.bubbleColor || '#C41E3A'}1a`
                                                    }}
                                                >
                                                    {formData.welcomeMessage || 'Hỗ trợ trực tuyến 24/7'}
                                                    <div 
                                                        className="absolute -bottom-2 right-8 w-4 h-4 bg-white border-b border-r rotate-45"
                                                        style={{ borderColor: `${formData.bubbleColor || '#C41E3A'}1a` }}
                                                    ></div>
                                                </div>
                                            )}

                                            {/* Chat Window (Scaled properly) - Use absolute to not push tooltip */}
                                            <div 
                                                className={`absolute bottom-24 right-0 bg-white shadow-[0_30px_100px_rgba(0,0,0,0.4)] rounded-[2.5rem] overflow-hidden border border-gray-100 transition-all duration-500 origin-bottom-right ${isPreviewOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-90 translate-y-10 pointer-events-none'}`}
                                                style={{ 
                                                    width: EMBED_SIZES[embedSize].w, 
                                                    height: EMBED_SIZES[embedSize].h,
                                                    maxHeight: 'calc(100vh - 250px)'
                                                }}
                                            >
                                                <iframe 
                                                    src={`${BASE_URL}/?unit=${formData.id}&sidebar=${EMBED_SIZES[embedSize].sidebar ? '1' : '0'}&embedSize=${embedSize}`}
                                                    className="w-full h-full border-none"
                                                    title="Chatbot Preview"
                                                />
                                            </div>

                                            {/* Toggle Button */}
                                            <button 
                                                onClick={() => setIsPreviewOpen(!isPreviewOpen)}
                                                className={`w-20 h-20 rounded-full bg-white border-2 flex items-center justify-center overflow-hidden p-2 hover:scale-110 transition-transform active:scale-95 group relative ${formData.hasPulse !== false ? 'animate-[ftu-ripple-glow_2s_infinite]' : ''}`}
                                                style={{ 
                                                    borderColor: formData.bubbleColor || '#C41E3A',
                                                    boxShadow: formData.hasShadow !== false ? `0 15px 40px ${(formData.bubbleColor || '#C41E3A')}40` : 'none'
                                                }}
                                            >
                                                {isPreviewOpen ? (
                                                    <div style={{ color: formData.bubbleColor || '#C41E3A' }} className="w-8 h-8"><ICONS.Close /></div>
                                                ) : (
                                                    <>
                                                        {(formData.bubbleType || 'logo') === 'icon' ? (
                                                            <div style={{ color: formData.bubbleColor || '#C41E3A' }} className="w-10 h-10">
                                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/></svg>
                                                            </div>
                                                        ) : (
                                                            <img 
                                                                src={formData.bubbleType === 'custom' ? (formData.bubbleCustomUrl || formData.logoUrl) : (formData.logoUrl || 'https://upload.wikimedia.org/wikipedia/vi/4/47/FTU_logo_2020.svg')} 
                                                                alt="Logo" 
                                                                className="w-full h-full object-contain rounded-full"
                                                            />
                                                        )}
                                                    </>
                                                )}
                                                <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            , document.body)}
            {/* Toast Notification */}
            {toast && (
                <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 px-8 py-4 rounded-2xl shadow-2xl z-[1000001] flex items-center gap-3 animate-in slide-in-from-bottom-10 duration-500 ${
                    toast.type === 'success' ? 'bg-gray-900 text-emerald-400 border border-emerald-500/20' : 'bg-red-900 text-white border border-red-500/20'
                }`}>
                    <div className="w-5 h-5">
                        {toast.type === 'success' ? <ICONS.Save /> : <ICONS.Trash />}
                    </div>
                    <span className="text-sm font-black tracking-tight">{toast.message}</span>
                </div>
            )}
        </div>
    );
};

export default UnitManager;
