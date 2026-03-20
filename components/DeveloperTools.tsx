
import React, { useState } from 'react';
import { ICONS } from '../constants';
import { generateProjectContext } from '../services/sourceCode';
import { BotConfigService } from '../services/botConfig';
import { ConfigService } from '../services/config';

type EmbedSize = 'compact' | 'standard' | 'large';

const EMBED_SIZES: Record<EmbedSize, { label: string; w: number; h: number; sidebar: boolean; desc: string }> = {
    compact:  { label: 'Nhỏ gọn',    w: 420, h: 580, sidebar: false, desc: 'Sidebar ẩn — chat chiếm toàn bộ khung' },
    standard: { label: 'Tiêu chuẩn', w: 600, h: 640, sidebar: false, desc: 'Sidebar ẩn mặc định, có thể mở bằng nút menu' },
    large:    { label: 'Rộng',        w: 850, h: 650, sidebar: true,  desc: 'Sidebar hiện mặc định — đầy đủ tính năng' },
};

const DeveloperTools: React.FC = () => {
    const [embedSize, setEmbedSize] = useState<EmbedSize>('large');
    const [embedCode, setEmbedCode] = useState('');
    const [showEmbedModal, setShowEmbedModal] = useState(false);
    const [copied, setCopied] = useState(false);

    const buildEmbedCode = (size: EmbedSize): string => {
        const { w, h, sidebar } = EMBED_SIZES[size];
        const url = `${window.location.origin}/?sidebar=${sidebar ? '1' : '0'}&embedSize=${size}`;
        return `<div id="ftu-chatbot-wrapper" style="position:fixed;bottom:30px;right:30px;z-index:999999;font-family:'Inter',sans-serif;display:flex;flex-direction:column;align-items:flex-end;">

<style>
@keyframes ftu-spin-slow{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes ftu-ripple-glow{0%{box-shadow:0 0 0 0 rgba(183,28,28,0.4)}70%{box-shadow:0 0 0 15px rgba(183,28,28,0)}100%{box-shadow:0 0 0 0 rgba(183,28,28,0)}}
#ftu-chatbot-toggle:hover{transform:scale(1.05)}
</style>

<div id="ftu-tooltip-message" style="background:white;color:#B71C1C;padding:10px 18px;border-radius:20px;box-shadow:0 5px 20px rgba(0,0,0,0.15);margin-bottom:12px;font-size:14px;font-weight:700;white-space:nowrap;opacity:0;transform:translateY(10px) scale(0.9);transition:all 0.4s cubic-bezier(0.16,1,0.3,1);pointer-events:none;position:relative;border:1px solid rgba(183,28,28,0.1);margin-right:5px;">
  Hỗ trợ trực tuyến 24/7
  <div style="position:absolute;bottom:-6px;right:28px;width:12px;height:12px;background:white;border-bottom:1px solid rgba(183,28,28,0.1);border-right:1px solid rgba(183,28,28,0.1);transform:rotate(45deg);"></div>
</div>

<button id="ftu-chatbot-toggle" style="width:70px;height:70px;border-radius:50%;background:#fff;border:2px solid #B71C1C;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.3s cubic-bezier(0.25,0.8,0.25,1);box-shadow:0 8px 30px rgba(183,28,28,0.25);outline:none;padding:0;position:relative;animation:ftu-ripple-glow 2s infinite;">
  <img id="ftu-widget-logo" src="https://upload.wikimedia.org/wikipedia/vi/4/47/FTU_logo_2020.svg" alt="FTU NEXUS" style="width:85%;height:85%;object-fit:contain;position:relative;z-index:10;border-radius:50%;animation:ftu-spin-slow 12s linear infinite;" />
  <svg id="ftu-icon-close" xmlns="http://www.w3.org/2000/svg" style="width:32px;height:32px;color:#B71C1C;display:none;position:relative;z-index:11;" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
</button>

<div id="ftu-chatbot-container" style="position:fixed;bottom:110px;right:30px;width:${w}px;height:${h}px;background:transparent;border-radius:24px;box-shadow:0 20px 60px rgba(0,0,0,0.3);overflow:hidden;visibility:hidden;pointer-events:none;opacity:0;transform:scale(0.9) translateY(20px);transform-origin:bottom right;transition:opacity 0.3s ease,transform 0.3s cubic-bezier(0.16,1,0.3,1);border:1px solid rgba(0,0,0,0.1);z-index:1000000;">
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
  function ensureIframeLoaded() {
    if (!iframeLoaded) { iframe.src = iframe.getAttribute('data-src'); iframeLoaded = true; }
  }
  function showTooltip() {
    if (isOpen) return;
    tooltip.style.opacity='1'; tooltip.style.transform='translateY(0) scale(1)';
    if (tooltipTimeout) clearTimeout(tooltipTimeout);
    tooltipTimeout = setTimeout(hideTooltip, 5000);
  }
  function hideTooltip() { tooltip.style.opacity='0'; tooltip.style.transform='translateY(10px) scale(0.9)'; }
  setTimeout(showTooltip, 1500);
  setInterval(showTooltip, 60000);
  function updateLayout() {
    if (window.innerWidth < 1024) { container.style.width='calc(100vw - 40px)'; container.style.height='70vh'; container.style.right='20px'; }
    else { container.style.width='${w}px'; container.style.height='${h}px'; container.style.right='30px'; }
  }
  updateLayout();
  window.addEventListener('resize', updateLayout);
  toggleBtn.addEventListener('click', () => {
    isOpen = !isOpen;
    if (isOpen) {
      hideTooltip(); ensureIframeLoaded();
      container.style.visibility='visible'; container.style.pointerEvents='all';
      void container.offsetWidth;
      container.style.opacity='1'; container.style.transform='scale(1) translateY(0)';
      logoIcon.style.display='none'; closeIcon.style.display='block'; toggleBtn.style.animation='none';
    } else {
      container.style.opacity='0'; container.style.transform='scale(0.9) translateY(20px)';
      setTimeout(() => { container.style.visibility='hidden'; container.style.pointerEvents='none'; }, 300);
      logoIcon.style.display='block'; closeIcon.style.display='none'; toggleBtn.style.animation='ftu-ripple-glow 2s infinite';
    }
  });
})();
</script>`;
    };

    const handleGetEmbedCode = (size: EmbedSize = 'large') => {
        setEmbedSize(size);
        setEmbedCode(buildEmbedCode(size));
        setShowEmbedModal(true);
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(embedCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const downloadFile = (filename: string, content: string) => {
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleExportSource = () => {
        const content = generateProjectContext();
        downloadFile('ftu-nexus-source-context.txt', content);
    };

    const handleExportSystemPrompt = async () => {
        const instruction = await BotConfigService.getSystemInstruction();
        downloadFile('system_instruction.md', instruction);
    };

    const handleExportFullConfig = async () => {
        const config = await ConfigService.get();
        downloadFile('app_config.json', JSON.stringify(config, null, 2));
    };

    return (
        <div className="h-full flex flex-col p-8 animate-fade-in font-['Inter'] max-w-5xl mx-auto">
            <header className="mb-8">
                <h2 className="text-gray-900 font-bold text-2xl tracking-tight flex items-center gap-3">
                    <span className="p-2 bg-gray-900 text-white rounded-lg"><ICONS.Bolt /></span>
                    Developer Console
                </h2>
                <p className="text-gray-500 text-sm mt-2">
                    Công cụ dành cho nhà phát triển để trích xuất dữ liệu, mã nguồn và cấu hình hệ thống phục vụ việc huấn luyện lại AI hoặc sao chép dự án.
                </p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* 1. EMBED CODE — Bot Tổng */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all group md:col-span-2">
                    <div className="flex items-start justify-between mb-4">
                        <div className="p-3 bg-green-50 text-green-600 rounded-lg group-hover:bg-green-600 group-hover:text-white transition-colors">
                            <ICONS.Code />
                        </div>
                        <span className="bg-green-100 text-green-800 text-[10px] font-bold px-2 py-1 rounded uppercase">Bot Tổng</span>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Mã nhúng (Embed Code)</h3>
                    <p className="text-sm text-gray-500 mb-4 leading-relaxed">
                        Lấy đoạn mã để nhúng <strong>FTU NEXUS Bot Tổng</strong> vào bất kỳ trang web nào. Chọn kích thước phù hợp với website của đơn vị.
                    </p>

                    {/* Size selector */}
                    <div className="grid grid-cols-3 gap-3 mb-4">
                        {(Object.entries(EMBED_SIZES) as [EmbedSize, typeof EMBED_SIZES[EmbedSize]][]).map(([key, val]) => (
                            <button
                                key={key}
                                onClick={() => setEmbedSize(key)}
                                className={`p-3 rounded-lg border text-left transition-all ${
                                    embedSize === key
                                        ? 'border-green-500 bg-green-50 ring-2 ring-green-200'
                                        : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                                }`}
                            >
                                <p className={`text-xs font-bold mb-0.5 ${embedSize === key ? 'text-green-700' : 'text-gray-700'}`}>{val.label}</p>
                                <p className="text-[10px] text-gray-400">{val.w} × {val.h}px</p>
                                <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">{val.desc}</p>
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={() => handleGetEmbedCode(embedSize)}
                        className="w-full py-3 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2"
                    >
                        <ICONS.Code /> Lấy Embed Code
                    </button>
                </div>

                {/* 2. SOURCE CODE EXPORT */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all group">
                    <div className="flex items-start justify-between mb-4">
                        <div className="p-3 bg-blue-50 text-blue-600 rounded-lg group-hover:bg-blue-600 group-hover:text-white transition-colors">
                            <ICONS.FileText />
                        </div>
                        <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-1 rounded uppercase">Recommended</span>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Xuất Mã Nguồn (Source Code)</h3>
                    <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                        Tải xuống các file mã nguồn cốt lõi được đóng gói thành định dạng Prompt. Dùng để nạp vào <strong>Google AI Studio</strong> và yêu cầu nó tạo ra ứng dụng tương tự.
                    </p>
                    <button
                        onClick={handleExportSource}
                        className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2"
                    >
                        <ICONS.CloudUpload /> Tải xuống gói Source (.txt)
                    </button>
                </div>

                {/* 3. SYSTEM BRAIN EXPORT */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all group">
                    <div className="flex items-start justify-between mb-4">
                        <div className="p-3 bg-purple-50 text-purple-600 rounded-lg group-hover:bg-purple-600 group-hover:text-white transition-colors">
                            <ICONS.Brain />
                        </div>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Xuất "Bộ não" (System Instruction)</h3>
                    <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                        Tải xuống toàn bộ kịch bản huấn luyện (Prompt Engineering) hiện tại của Bot, bao gồm cả các kiến thức đã được dạy và quy tắc ứng xử.
                    </p>
                    <button
                        onClick={handleExportSystemPrompt}
                        className="w-full py-3 rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 font-bold text-sm transition-all flex items-center justify-center gap-2"
                    >
                        <ICONS.FileText /> Tải file Prompt (.md)
                    </button>
                </div>

                {/* 4. CONFIG EXPORT */}
                <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all group">
                    <div className="flex items-start justify-between mb-4">
                        <div className="p-3 bg-amber-50 text-amber-600 rounded-lg group-hover:bg-amber-600 group-hover:text-white transition-colors">
                            <ICONS.Sliders />
                        </div>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">Xuất Cấu hình (JSON)</h3>
                    <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                        Tải xuống file <code className="bg-gray-100 px-1 rounded text-xs">metadata.json</code> chứa toàn bộ cài đặt giao diện, danh sách menu, câu hỏi gợi ý và thông báo banner.
                    </p>
                    <button
                        onClick={handleExportFullConfig}
                        className="w-full py-3 rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 font-bold text-sm transition-all flex items-center justify-center gap-2"
                    >
                        <ICONS.Save /> Tải file Config (.json)
                    </button>
                </div>
            </div>

            <div className="mt-8 p-4 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-500 leading-relaxed">
                <strong>Hướng dẫn sử dụng cho Google AI Studio:</strong><br/>
                1. Tải gói <strong>Source Code (.txt)</strong> ở trên.<br/>
                2. Mở Google AI Studio (hoặc ChatGPT/Claude).<br/>
                3. Gõ Prompt: <em>"Đóng vai Senior React Developer. Dựa vào context code dưới đây, hãy giải thích kiến trúc và viết lại component [ABC]..."</em><br/>
                4. Paste nội dung file vừa tải vào.
            </div>

            {/* EMBED CODE MODAL */}
            {showEmbedModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-gray-100">
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Mã nhúng — Bot Tổng FTU NEXUS</h3>
                                <p className="text-sm text-gray-400 mt-0.5">
                                    Kích thước: <span className="font-semibold text-green-600">{EMBED_SIZES[embedSize].label} ({EMBED_SIZES[embedSize].w} × {EMBED_SIZES[embedSize].h}px)</span>
                                </p>
                            </div>
                            <button onClick={() => setShowEmbedModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>

                        {/* Code */}
                        <div className="p-6 flex-1 overflow-hidden flex flex-col">
                            <div className="relative flex-1">
                                <textarea
                                    readOnly
                                    value={embedCode}
                                    className="w-full h-64 p-4 bg-gray-900 text-green-400 font-mono text-xs rounded-xl outline-none resize-none"
                                />
                                <button
                                    onClick={handleCopy}
                                    className={`absolute top-3 right-3 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                        copied ? 'bg-green-500 text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                                    }`}
                                >
                                    {copied ? '✓ Đã sao chép' : 'Sao chép'}
                                </button>
                            </div>
                            <p className="text-xs text-gray-400 mt-3">
                                Dán đoạn mã này vào trước thẻ <code className="bg-gray-100 px-1 rounded">&lt;/body&gt;</code> trên trang web của đơn vị.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DeveloperTools;
