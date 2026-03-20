import { useToast } from '../components/Toast';
import React, { useState, useEffect } from 'react';
import { ICONS, DEFAULT_CONFIG } from '../constants';
import { BotConfigService } from '../services/botConfig';
import { ConfigService } from '../services/config';
import { UnitService } from '../services/unitService';
import { KnowledgeService, KnowledgeDocument } from '../services/knowledge';
import { ChatLogService } from '../services/chatLog';
import { clearModelCache, getKeyStatuses, KeyStatus, _keyStatuses } from '../services/gemini';
import { GoogleGenAI } from "@google/genai";
import { AutoSyncConfig, ChatSession, ApiKeyItem } from '../types';

interface BotSettingsProps { unitId?: string | null; }

const SUGGESTED_MODELS = [
    { value: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite — Rẻ nhất, nhanh nhất' },
    { value: 'gemini-3-flash-preview',        label: 'Gemini 3 Flash — Cân bằng  ⚠️ deprecated 1/6/2026' },
    { value: 'gemini-3.1-pro-preview',        label: 'Gemini 3.1 Pro — Mạnh nhất, đắt nhất' },
];

const BotSettings: React.FC<BotSettingsProps> = ({ unitId }) => {
  const [instruction, setInstruction] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [modelPrimary, setModelPrimary] = useState('');
  const [modelFast, setModelFast] = useState('');
  const [modelFallback, setModelFallback] = useState('');
  const [keyPool, setKeyPool] = useState<ApiKeyItem[]>([]);
  const [showKeyManager, setShowKeyManager] = useState(false);
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [newKeyValue, setNewKeyValue] = useState('');
  const [showKeys, setShowKeys] = useState(false);
  const [modelOverride, setModelOverride] = useState('');
  const [portalModelHint, setPortalModelHint] = useState('');
  const [autoSync, setAutoSync] = useState<AutoSyncConfig>({ enabled: false, sourceUrl: '', lastSyncedAt: null, status: 'idle' });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncLog, setSyncLog] = useState<string[]>([]);
  const [stats, setStats] = useState({ tokenUsage: '0', latency: '0s', contextUsage: 0, totalSessions: 0, totalMessages: 0, knowledgeDocs: 0, knowledgeChars: 0, instructionLen: 0 });
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const { showToast } = useToast();
  const isUnit = !!unitId;
  const getStatus = (key: string): KeyStatus => getKeyStatuses().get(key) || 'standby';

  const handleTestKey = async (key: string, label: string) => {
    setTestingKey(key);
    try {
      const ai = new GoogleGenAI({ apiKey: key });
      const result = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-preview",
        contents: "Hi"
      });
      if (result.text) {
        showToast(`Key "${label}" hoạt động tốt!`, "success");
        _keyStatuses.set(key, 'active');
      }
    } catch (e: any) {
      console.error('Test Key Error:', e);
      showToast(`Key "${label}" lỗi: ${e.message || 'Không xác định'}`, "error");
      _keyStatuses.set(key, 'failed');
    } finally {
      setTestingKey(null);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const data = await BotConfigService.getSystemInstruction(unitId);
        setInstruction(data);
        if (isUnit) {
          const [unit, portalConfig, unitConfig] = await Promise.all([UnitService.getById(unitId!), ConfigService.get(), ConfigService.get(unitId)]);
          setModelOverride(unit?.modelOverride || '');
          setPortalModelHint(portalConfig.modelPrimary || DEFAULT_CONFIG.modelPrimary || 'gemini-3.1-flash-lite-preview');
          if (unitConfig.autoSync) setAutoSync(unitConfig.autoSync);
        } else {
          const config = await ConfigService.get();
          setModelPrimary(config.modelPrimary || DEFAULT_CONFIG.modelPrimary || 'gemini-3.1-flash-lite-preview');
          setModelFast(config.modelFast || DEFAULT_CONFIG.modelFast || 'gemini-3.1-flash-lite-preview');
          setModelFallback(config.modelFallback || DEFAULT_CONFIG.modelFallback || 'gemini-3.1-pro-preview');
          const pool: ApiKeyItem[] = [];
          if (config.geminiKeyPool && Array.isArray(config.geminiKeyPool)) pool.push(...config.geminiKeyPool);
          else if (config.geminiApiKeys && Array.isArray(config.geminiApiKeys)) config.geminiApiKeys.forEach((k: string, i: number) => { if (k?.trim()) pool.push({ label: `Key ${i+1}`, key: k.trim() }); });
          else if (config.geminiApiKey) pool.push({ label: 'Key chính', key: config.geminiApiKey.trim() });
          setKeyPool(pool.filter(p => p.key?.trim().length > 0));
          if (config.autoSync) setAutoSync(config.autoSync);
        }
      } catch (e) { console.error('fetchData:', e); }
      setIsLoading(false);
    };
    fetchData();
  }, [unitId]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const docs = await KnowledgeService.getDocuments(unitId);
        const asc = await KnowledgeService.getAutoSyncContent(unitId);
        const now = new Date(); const ago = new Date(now.getTime() - 30*24*60*60*1000);
        const logs = await ChatLogService.getLogsByDateRange(ago.toISOString(), now.toISOString(), unitId);
        let tc = 0, tm = 0;
        logs.forEach(s => (s.messages||[]).forEach(m => { tc += (m.content||'').length; tm++; }));
        const tok = tc/3.5; let ts = '0';
        if (tok > 1e6) ts = (tok/1e6).toFixed(1)+'M'; else if (tok > 1e3) ts = (tok/1e3).toFixed(1)+'K'; else ts = Math.round(tok).toString();
        let tl = 0, lc = 0;
        logs.forEach(s => { const m = s.messages||[]; for (let i=0;i<m.length-1;i++) { if (m[i].role==='user'&&m[i+1].role==='assistant') { const d = new Date(m[i+1].timestamp).getTime()-new Date(m[i].timestamp).getTime(); if (d>0&&d<20000){tl+=d;lc++;} } } });
        let kc = 0; docs.forEach(d => kc += d.textContent?.length||0);
        let cc = instruction.length + (asc?.length||0) + kc;
        setStats({ tokenUsage: ts, latency: (lc>0?(tl/lc/1000).toFixed(1):'1.2')+'s', contextUsage: Math.min(Math.round(cc/3.5/1e6*100),100), totalSessions: logs.length, totalMessages: tm, knowledgeDocs: docs.length, knowledgeChars: kc+(asc?.length||0), instructionLen: instruction.length });
      } catch (e) { console.error('stats:', e); }
    };
    if (!isLoading) fetchStats();
  }, [unitId, isLoading, instruction]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const ok1 = await BotConfigService.saveSystemInstruction(instruction, unitId);
      let ok2 = true;
      try {
        if (isUnit) {
          const u = await UnitService.getById(unitId!); if (u) await UnitService.save({...u, modelOverride: modelOverride.trim()});
          const cc = await ConfigService.get(unitId); await ConfigService.save({...cc, autoSync}, unitId);
        } else {
          const cc = await ConfigService.get();
          ok2 = await ConfigService.save({...cc, modelPrimary: modelPrimary.trim()||DEFAULT_CONFIG.modelPrimary!, modelFast: modelFast.trim()||DEFAULT_CONFIG.modelFast!, modelFallback: modelFallback.trim()||DEFAULT_CONFIG.modelFallback!, geminiKeyPool: keyPool.filter(p=>p.key?.trim().startsWith('AIzaSy')), autoSync});
        }
      } catch (e) { console.error('save:', e); ok2 = false; }
      clearModelCache();
      if (ok1 && ok2) showToast("Đã lưu cấu hình thành công!", "success"); else showToast("Có lỗi xảy ra.", "error");
    } catch (e) { showToast("Lỗi: "+(e instanceof Error?e.message:String(e)), "error"); }
    finally { setIsSaving(false); }
  };

  const handleSyncNow = async () => {
    if (!autoSync.sourceUrl) { showToast("Nhập URL nguồn!", "warning"); return; }
    setIsSyncing(true); setSyncLog(["Bắt đầu..."]); setAutoSync(p=>({...p, status:'syncing'}));
    try {
      setSyncLog(p=>[...p, `Kết nối: ${autoSync.sourceUrl}`]);
      const content = await KnowledgeService.syncFromGoogleDoc(autoSync.sourceUrl);
      if (content) {
        setSyncLog(p=>[...p, `✅ ${content.length} ký tự`]);
        await KnowledgeService.saveAutoSyncContent(content, unitId);
        const now = new Date().toISOString();
        const ns: AutoSyncConfig = {...autoSync, lastSyncedAt:now, status:'success', error:undefined};
        setAutoSync(ns); const cc = await ConfigService.get(unitId); await ConfigService.save({...cc, autoSync:ns}, unitId);
        setSyncLog(p=>[...p, `🎉 Xong lúc ${new Date(now).toLocaleString()}`]);
      } else throw new Error("Không lấy được nội dung.");
    } catch (e: any) { setSyncLog(p=>[...p, `❌ ${e.message}`]); setAutoSync(p=>({...p, status:'error', error:e.message})); }
    finally { setIsSyncing(false); }
  };

  const handleAddKey = () => {
    const k = newKeyValue.trim(), l = newKeyLabel.trim()||`Key ${keyPool.length+1}`;
    if (!k.startsWith('AIzaSy')||k.length<20) { showToast("Key không hợp lệ.", "warning"); return; }
    if (keyPool.some(p=>p.key===k)) { showToast("Key đã tồn tại.", "warning"); return; }
    setKeyPool(p=>[...p, {label:l, key:k}]); setNewKeyLabel(''); setNewKeyValue('');
    showToast(`Đã thêm "${l}". Nhớ Lưu.`, "success");
  };

  if (isLoading) return <div className="flex items-center justify-center h-full text-gray-400"><div className="animate-spin"><ICONS.Gear /></div></div>;

  const statusDot = (s: KeyStatus) => s==='active'?<span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"/>:s==='failed'?<span className="w-2 h-2 rounded-full bg-red-500 shrink-0"/>:<span className="w-2 h-2 rounded-full bg-gray-300 shrink-0"/>;
  const statusBadge = (s: KeyStatus, i: number) => s==='active'?<span className="text-[8px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">{i===0?'Chính':'OK'}</span>:s==='failed'?<span className="text-[8px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">Quota</span>:<span className="text-[8px] font-bold text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded">Chờ</span>;
  const maskKey = (k: string) => k.length>12?`AIzaSy...${k.slice(-6)}`:k;
  const formatChars = (n: number) => n>1e6?(n/1e6).toFixed(1)+'M':n>1e3?(n/1e3).toFixed(1)+'K':n.toString();

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in pb-10 font-['Inter']">
      {/* HEADER */}
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-gray-900 font-bold text-2xl tracking-tight">Quản lý AI & Dữ liệu</h2>
          <p className="text-gray-500 text-sm mt-1">Thiết lập bộ não cho {isUnit?'Bot Vệ tinh':'Bot Tổng'}.</p>
        </div>
        <button onClick={handleSave} disabled={isSaving} className={`flex items-center space-x-2 px-6 py-2.5 bg-[#C41E3A] hover:bg-[#8B0000] text-white rounded-xl transition-all text-xs font-bold uppercase tracking-widest shadow-lg shadow-red-900/20 active:scale-95 ${isSaving?'opacity-70 cursor-wait':''}`}>
          {isSaving?<><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"/><span>Đang lưu...</span></>:<><ICONS.Save/><span>Lưu tất cả</span></>}
        </button>
      </header>

      {/* ═══ ROW 1: Auto-Sync (left) | API Keys (right) ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          {/* AUTO SYNC */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 overflow-hidden relative group h-full">
            <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none group-hover:scale-110 transition-transform duration-700"><div className="scale-[4]"><ICONS.Refresh/></div></div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600"><ICONS.Refresh/></div>
                <div><h3 className="text-gray-900 font-bold text-base">Auto-Sync Hub</h3><p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Đồng bộ kiến thức tự động</p></div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={autoSync.enabled} onChange={e=>setAutoSync(p=>({...p,enabled:e.target.checked}))} className="sr-only peer"/>
                <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"/>
              </label>
            </div>
            <div className={`space-y-4 transition-all duration-300 ${autoSync.enabled?'opacity-100':'opacity-40 pointer-events-none grayscale'}`}>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-700 flex items-center space-x-2"><span>URL Nguồn</span><span className="text-[10px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">Google Docs / Raw</span></label>
                <div className="flex gap-2">
                  <input type="text" value={autoSync.sourceUrl} onChange={e=>setAutoSync(p=>({...p,sourceUrl:e.target.value}))} placeholder="https://docs.google.com/document/d/..." className="flex-1 bg-gray-50 border border-gray-200 rounded-xl py-3 px-4 text-sm focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all"/>
                  <button onClick={handleSyncNow} disabled={isSyncing||!autoSync.sourceUrl} className="px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-900/10">
                    {isSyncing?<div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"/>:<ICONS.Refresh/>}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gray-50 rounded-2xl p-3 border border-gray-100"><p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Trạng thái</p><div className="flex items-center space-x-2"><div className={`w-2 h-2 rounded-full ${autoSync.status==='success'?'bg-emerald-500 animate-pulse':autoSync.status==='error'?'bg-red-500':autoSync.status==='syncing'?'bg-blue-500 animate-bounce':'bg-gray-300'}`}/><span className="text-xs font-bold text-gray-700">{autoSync.status==='success'?'Sẵn sàng':autoSync.status==='error'?'Lỗi':autoSync.status==='syncing'?'Đang tải...':'Chưa kích hoạt'}</span></div></div>
                <div className="bg-gray-50 rounded-2xl p-3 border border-gray-100"><p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Cập nhật cuối</p><span className="text-xs font-bold text-gray-700">{autoSync.lastSyncedAt?new Date(autoSync.lastSyncedAt).toLocaleTimeString():'--:--'}</span></div>
              </div>
              {syncLog.length>0&&<div className="bg-gray-900 rounded-2xl p-4 font-mono text-[10px] text-emerald-400 space-y-1 max-h-32 overflow-y-auto border border-gray-800 shadow-inner">{syncLog.map((l,i)=><div key={i} className="flex gap-2"><span className="opacity-30">[{i+1}]</span><span>{l}</span></div>)}</div>}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          {/* API KEY POOL */}
          {!isUnit && (
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden h-full flex flex-col group relative">
              <div className="absolute top-0 right-0 p-6 opacity-[0.03] pointer-events-none group-hover:scale-110 transition-transform duration-700"><div className="scale-[3]"><ICONS.Key/></div></div>
              <div className="px-6 py-5 flex items-center justify-between border-b border-gray-50 bg-gradient-to-r from-amber-50/30 to-transparent">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-600 shadow-inner"><ICONS.Key/></div>
                  <div>
                    <h3 className="text-gray-900 font-bold text-base">Hệ thống API Keys</h3>
                    <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Xoay vòng tự động (Rotation)</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-sm ${keyPool.length > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
                    {keyPool.length} Keys
                  </span>
                </div>
              </div>
              
              <div className="flex-1 max-h-[220px] overflow-y-auto px-5 py-4 space-y-3 scrollbar-hide">
                {keyPool.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-8 text-gray-400 space-y-2">
                    <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center"><ICONS.Key/></div>
                    <p className="text-xs font-medium">Chưa có API Key nào được cấu hình.</p>
                  </div>
                )}
                {keyPool.map((item, i) => {
                  const s = getStatus(item.key);
                  return (
                    <div key={i} className={`group/item flex items-center gap-3 px-4 py-3 rounded-2xl border transition-all duration-300 hover:shadow-md ${s === 'active' ? 'bg-emerald-50/40 border-emerald-100 hover:border-emerald-300' : s === 'failed' ? 'bg-red-50/40 border-red-100 hover:border-red-300' : 'bg-gray-50/40 border-gray-100 hover:border-gray-200'}`}>
                      <div className="relative">
                        {statusDot(s)}
                        {s === 'active' && <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-20"/>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-800 truncate">{item.label}</span>
                          {i === 0 && <span className="text-[8px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 uppercase tracking-tighter">Master</span>}
                        </div>
                        <div className="text-[10px] font-mono text-gray-400 truncate mt-0.5">{showKeys ? item.key : maskKey(item.key)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {statusBadge(s, i)}
                        <button 
                          onClick={() => handleTestKey(item.key, item.label)}
                          disabled={testingKey === item.key}
                          className="p-1.5 rounded-lg bg-white border border-gray-100 text-gray-400 hover:text-blue-500 hover:border-blue-200 transition-all shadow-sm active:scale-90 disabled:opacity-50"
                          title="Kiểm tra Key"
                        >
                          {testingKey === item.key ? <div className="w-3 h-3 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"/> : <ICONS.Zap />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              <div className="px-5 py-4 border-t border-gray-50 bg-gray-50/30 flex gap-3 mt-auto">
                <button type="button" onClick={() => setShowKeyManager(true)} className="flex-1 py-2.5 rounded-xl border border-dashed border-gray-300 text-[11px] font-bold text-gray-500 hover:text-[#C41E3A] hover:border-[#C41E3A]/30 hover:bg-white transition-all active:scale-95 flex items-center justify-center gap-2">
                  <ICONS.Gear />
                  Quản lý danh sách
                </button>
                <button type="button" onClick={() => setShowKeyManager(true)} className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition-all active:scale-95 shadow-lg shadow-amber-900/10 flex items-center gap-2">
                  <ICONS.Plus />
                  Thêm mới
                </button>
              </div>
            </div>
          )}
          {isUnit&&(
            <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3 h-full">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600"><ICONS.Bolt/></div>
                <div><h3 className="text-gray-900 font-bold text-sm">Model AI Vệ tinh</h3></div>
              </div>
              <div className="p-3 bg-orange-50/50 rounded-xl border border-orange-100 space-y-2">
                <label className="text-[10px] font-bold text-gray-600">Model riêng</label>
                <select value={modelOverride} onChange={e=>setModelOverride(e.target.value)} className="w-full bg-white border border-gray-200 rounded-lg py-2 px-3 text-xs text-gray-800 focus:ring-2 focus:ring-orange-500/20 outline-none transition-all">
                  <option value="">(Dùng model Portal: {portalModelHint})</option>
                  {SUGGESTED_MODELS.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ═══ ROW 2: Chỉ dẫn hệ thống (left) | Giám sát AI (right) — BẰNG NHAU ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" style={{ alignItems: 'stretch' }}>
        {/* SYSTEM INSTRUCTION */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-4 flex flex-col h-full" style={{ minHeight: '560px' }}>
            <div className="flex items-center justify-between border-b border-gray-50 pb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600"><ICONS.Brain/></div>
                <div><h3 className="text-gray-900 font-bold text-base">Chỉ dẫn hệ thống</h3><p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">System Prompt — Nhân cách AI</p></div>
              </div>
              <div className="flex items-center space-x-3">
                <span className="text-[10px] font-bold text-gray-400">{instruction.length.toLocaleString()} ký tự</span>
                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md ${instruction.length>20000?'bg-red-50 text-red-600':instruction.length>10000?'bg-amber-50 text-amber-600':'bg-emerald-50 text-emerald-600'}`}>
                  {instruction.length>20000?'⚠️ Gần giới hạn':instruction.length>10000?'Đầy đủ':'Cơ bản'}
                </span>
              </div>
            </div>
            <div className="flex-1 relative">
              <textarea value={instruction} onChange={e=>setInstruction(e.target.value)} className="w-full h-full bg-gray-50 border-none rounded-2xl p-6 text-gray-800 text-sm font-mono leading-relaxed focus:bg-white focus:ring-2 focus:ring-blue-500/10 outline-none resize-none transition-all shadow-inner" placeholder="Nhập vai trò, nhiệm vụ, phong cách trả lời..." spellCheck={false}/>
            </div>
          </div>
        </div>

        {/* GIÁM SÁT AI ENGINE */}
        <div className="lg:col-span-5">
          <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-3xl overflow-hidden shadow-xl border border-slate-700/50 h-full flex flex-col" style={{ minHeight: '560px' }}>
            {/* Header */}
            <div className="px-5 pt-5 pb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
                </div>
                <div><h3 className="text-white font-bold text-sm">Giám sát AI Engine</h3><p className="text-[9px] text-slate-400 font-medium uppercase tracking-wider">Real-time · 30 ngày</p></div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono text-slate-500">LIVE</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] animate-pulse"/>
              </div>
            </div>

            {/* 3 Main Metrics */}
            <div className="px-5 grid grid-cols-3 gap-3">
              <div className="bg-white/[0.06] rounded-2xl p-4 border border-white/[0.08] text-center">
                <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mb-2">Tokens</p>
                <p className="text-2xl font-mono font-bold text-white tracking-tight">{stats.tokenUsage}</p>
                <p className="text-[9px] text-slate-500 mt-1">ước tính / 30 ngày</p>
              </div>
              <div className="bg-white/[0.06] rounded-2xl p-4 border border-white/[0.08] text-center">
                <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mb-2">Phản hồi</p>
                <p className="text-2xl font-mono font-bold text-emerald-400 tracking-tight">{stats.latency}</p>
                <p className="text-[9px] text-slate-500 mt-1">avg response</p>
              </div>
              <div className="bg-white/[0.06] rounded-2xl p-4 border border-white/[0.08] text-center">
                <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mb-2">Context</p>
                <p className={`text-2xl font-mono font-bold tracking-tight ${stats.contextUsage>80?'text-red-400':stats.contextUsage>50?'text-amber-400':'text-sky-400'}`}>{stats.contextUsage}%</p>
                <p className="text-[9px] text-slate-500 mt-1">of 1M tokens</p>
              </div>
            </div>

            {/* Context Bar */}
            <div className="px-5 mt-4">
              <div className="flex justify-between text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1.5"><span>Context Window</span><span>{stats.contextUsage}% / 1M</span></div>
              <div className="h-2 w-full bg-white/[0.06] rounded-full overflow-hidden"><div className={`h-full rounded-full transition-all duration-1000 ${stats.contextUsage>80?'bg-gradient-to-r from-red-500 to-red-400':stats.contextUsage>50?'bg-gradient-to-r from-amber-500 to-amber-400':'bg-gradient-to-r from-sky-500 to-emerald-400'}`} style={{width:`${Math.max(stats.contextUsage,2)}%`}}/></div>
            </div>

            <div className="mx-5 mt-5 mb-4 border-t border-white/[0.06]"/>

            {/* Detail Stats */}
            <div className="px-5 flex-1 space-y-3">
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Chi tiết kỹ thuật</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white/[0.04] rounded-xl px-3.5 py-3 border border-white/[0.06]">
                  <div className="flex items-center gap-2 mb-1"><span className="text-[10px]">📄</span><span className="text-[9px] font-bold text-slate-400 uppercase">System Prompt</span></div>
                  <p className="text-sm font-mono font-bold text-white">{formatChars(stats.instructionLen)}</p>
                  <p className="text-[9px] text-slate-600 mt-0.5">ký tự / giới hạn 30K</p>
                  <div className="mt-2 h-1 bg-white/[0.06] rounded-full overflow-hidden"><div className={`h-full rounded-full ${stats.instructionLen>25000?'bg-red-500':stats.instructionLen>15000?'bg-amber-500':'bg-sky-500'}`} style={{width:`${Math.min(stats.instructionLen/30000*100,100)}%`}}/></div>
                </div>
                <div className="bg-white/[0.04] rounded-xl px-3.5 py-3 border border-white/[0.06]">
                  <div className="flex items-center gap-2 mb-1"><span className="text-[10px]">📚</span><span className="text-[9px] font-bold text-slate-400 uppercase">Knowledge Base</span></div>
                  <p className="text-sm font-mono font-bold text-white">{stats.knowledgeDocs} <span className="text-[10px] text-slate-500">docs</span></p>
                  <p className="text-[9px] text-slate-600 mt-0.5">{formatChars(stats.knowledgeChars)} ký tự</p>
                </div>
                <div className="bg-white/[0.04] rounded-xl px-3.5 py-3 border border-white/[0.06]">
                  <div className="flex items-center gap-2 mb-1"><span className="text-[10px]">💬</span><span className="text-[9px] font-bold text-slate-400 uppercase">Phiên chat</span></div>
                  <p className="text-sm font-mono font-bold text-white">{stats.totalSessions}</p>
                  <p className="text-[9px] text-slate-600 mt-0.5">sessions / 30 ngày</p>
                </div>
                <div className="bg-white/[0.04] rounded-xl px-3.5 py-3 border border-white/[0.06]">
                  <div className="flex items-center gap-2 mb-1"><span className="text-[10px]">🔑</span><span className="text-[9px] font-bold text-slate-400 uppercase">API Keys</span></div>
                  <p className="text-sm font-mono font-bold text-white">{keyPool.length} <span className="text-[10px] text-slate-500">keys</span></p>
                  <p className="text-[9px] text-slate-600 mt-0.5">{keyPool.filter(k=>getStatus(k.key)==='active').length} active · {keyPool.filter(k=>getStatus(k.key)==='failed').length} failed</p>
                </div>
              </div>

              {/* Active Models */}
              <div className="bg-white/[0.04] rounded-xl px-3.5 py-3 border border-white/[0.06]">
                <div className="flex items-center gap-2 mb-2"><span className="text-[10px]">⚡</span><span className="text-[9px] font-bold text-slate-400 uppercase">Active Models</span></div>
                <div className="space-y-1.5">
                  {!isUnit&&[{label:'Primary',model:modelPrimary},{label:'Router',model:modelFast},{label:'Fallback',model:modelFallback}].map(({label,model})=>(
                    <div key={label} className="flex items-center justify-between"><span className="text-[9px] font-bold text-slate-500">{label}</span><span className="text-[10px] font-mono text-slate-300 bg-white/[0.06] px-2 py-0.5 rounded">{(model||'').split('-').slice(0,3).join('-')}</span></div>
                  ))}
                  {isUnit&&<div className="flex items-center justify-between"><span className="text-[9px] font-bold text-slate-500">Override</span><span className="text-[10px] font-mono text-slate-300 bg-white/[0.06] px-2 py-0.5 rounded">{modelOverride||'Portal default'}</span></div>}
                </div>
              </div>
            </div>

            <div className="p-5 pt-0"/>
          </div>
        </div>
      </div>

      {/* ═══ ROW 3: Model AI (left) | Hướng dẫn tối ưu (right) — BẰNG NHAU ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" style={{ alignItems: 'stretch' }}>
        {/* MODEL CONFIG */}
        {!isUnit&&(
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-5 h-full">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-50 flex items-center justify-center text-orange-600"><ICONS.Bolt/></div>
              <div><h3 className="text-gray-900 font-bold text-base">Cấu hình Model AI</h3><p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Chọn engine xử lý cho từng tác vụ</p></div>
            </div>
            <div className="space-y-4">
              {[
                {label:'Model chính',icon:'✨',value:modelPrimary,setter:setModelPrimary,desc:'Xử lý câu hỏi từ người dùng, trả lời trực tiếp trong chat.'},
                {label:'Model định tuyến',icon:'🚀',value:modelFast,setter:setModelFast,desc:'Phân loại câu hỏi và điều hướng đến Bot Vệ tinh phù hợp.'},
                {label:'Model dự phòng',icon:'🛡️',value:modelFallback,setter:setModelFallback,desc:'Tự động thay thế khi model chính gặp lỗi hoặc quá tải.'},
              ].map(({label,icon,value,setter,desc})=>(
                <div key={label} className="bg-gray-50/80 rounded-2xl p-4 border border-gray-100 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{icon}</span>
                    <span className="text-xs font-bold text-gray-800">{label}</span>
                  </div>
                  <p className="text-[10px] text-gray-500 leading-relaxed">{desc}</p>
                  <select value={value} onChange={e=>setter(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl py-2.5 px-4 text-xs text-gray-800 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all">
                    {SUGGESTED_MODELS.map(m=><option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* HƯỚNG DẪN TỐI ƯU */}
        <div className={`bg-gradient-to-br from-[#C41E3A] via-[#A01830] to-[#8B0000] rounded-3xl p-6 shadow-lg shadow-red-900/10 relative overflow-hidden h-full ${isUnit?'lg:col-span-2':''}`}>
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/5 rounded-full blur-2xl"/>
          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-white/5 rounded-full blur-2xl"/>
          <div className="relative z-10 h-full flex flex-col">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center"><ICONS.Lightbulb/></div>
              <div><h4 className="text-white font-bold text-base">Hướng dẫn tối ưu hệ thống AI</h4><p className="text-[10px] text-white/40 font-medium uppercase tracking-wider">Best Practices</p></div>
            </div>
            <div className="flex-1 space-y-3">
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-sm border border-white/10">
                <div className="text-white font-bold text-xs mb-2">🔑 API Keys — Xoay vòng tự động</div>
                <p className="text-white/60 text-[11px] leading-relaxed">Thêm nhiều key để hệ thống tự chuyển khi key hết quota. Key đầu tiên là key chính, các key còn lại tự động kích hoạt khi key trước gặp lỗi 429/403.</p>
              </div>
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-sm border border-white/10">
                <div className="text-white font-bold text-xs mb-2">⚡ Model AI — Chọn đúng engine</div>
                <p className="text-white/60 text-[11px] leading-relaxed">Flash Lite phù hợp 90% tác vụ với chi phí thấp nhất. Pro chỉ dùng cho phân tích phức tạp. Model Router nên dùng loại nhanh để không làm chậm routing.</p>
              </div>
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-sm border border-white/10">
                <div className="text-white font-bold text-xs mb-2">🧠 System Prompt — Nhân cách AI</div>
                <p className="text-white/60 text-[11px] leading-relaxed">Mô tả rõ: vai trò, cách xưng hô, phạm vi kiến thức, giới hạn trả lời. Giữ dưới 30,000 ký tự. Instruction quá dài sẽ bị cắt và giảm chất lượng.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ KEY MANAGER MODAL ═══ */}
      {showKeyManager&&(
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4" onClick={()=>setShowKeyManager(false)}>
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[80vh] overflow-hidden shadow-2xl" onClick={e=>e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div><h3 className="text-gray-900 font-bold text-base">Quản lý API Keys</h3><p className="text-[10px] text-gray-400 mt-0.5">Sửa, xóa, thêm key. Nhớ bấm "Lưu tất cả" sau khi thay đổi.</p></div>
              <button onClick={()=>setShowKeyManager(false)} className="w-8 h-8 rounded-xl flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="px-6 py-4 max-h-[50vh] overflow-y-auto space-y-4 scrollbar-hide">
              {keyPool.map((item, i) => {
                const s = getStatus(item.key);
                return (
                  <div key={i} className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3 group relative hover:border-amber-200 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        {statusDot(s)}
                        {s === 'active' && <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-20"/>}
                      </div>
                      <input 
                        type="text" 
                        value={item.label} 
                        onChange={e => setKeyPool(p => p.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} 
                        className="flex-1 bg-transparent text-sm font-bold text-gray-800 outline-none border-b border-transparent focus:border-amber-400 transition-colors" 
                        placeholder="Tên gợi nhớ..."
                      />
                      <div className="flex items-center gap-2">
                        {statusBadge(s, i)}
                        <button 
                          onClick={() => handleTestKey(item.key, item.label)}
                          disabled={testingKey === item.key}
                          className="p-1.5 rounded-lg bg-white border border-gray-100 text-gray-400 hover:text-blue-500 hover:border-blue-200 transition-all shadow-sm active:scale-90 disabled:opacity-50"
                        >
                          {testingKey === item.key ? <div className="w-3 h-3 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"/> : <ICONS.Zap />}
                        </button>
                        <button 
                          type="button" 
                          onClick={() => { const r = keyPool[i]; setKeyPool(p => p.filter((_, j) => j !== i)); showToast(`Đã xóa "${r.label}". Nhớ bấm Lưu.`, "warning"); }} 
                          className="text-red-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-all"
                        >
                          <ICONS.Trash />
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <input 
                        type={showKeys ? 'text' : 'password'} 
                        value={item.key} 
                        onChange={e => setKeyPool(p => p.map((x, j) => j === i ? { ...x, key: e.target.value } : x))} 
                        className="w-full bg-white border border-gray-200 rounded-xl py-2.5 px-4 font-mono text-xs text-gray-600 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all pr-10" 
                        placeholder="AIzaSy..."
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-300 font-mono">
                        {item.key.length} chars
                      </div>
                    </div>
                  </div>
                );
              })}
              
              <div className="bg-amber-50/40 rounded-3xl p-6 border border-dashed border-amber-200 space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600"><ICONS.Plus /></div>
                  <p className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">Thêm Key mới vào hệ thống</p>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <input 
                    type="text" 
                    value={newKeyLabel} 
                    onChange={e => setNewKeyLabel(e.target.value)} 
                    placeholder="Tên gợi nhớ (VD: FTU NEXUS Backup 1)" 
                    className="w-full bg-white border border-gray-200 rounded-xl py-2.5 px-4 text-sm text-gray-800 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all"
                  />
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={newKeyValue} 
                      onChange={e => setNewKeyValue(e.target.value)} 
                      placeholder="Nhập API Key (AIzaSy...)" 
                      className="flex-1 bg-white border border-gray-200 rounded-xl py-2.5 px-4 text-sm font-mono text-gray-800 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all" 
                      onKeyDown={e => { if (e.key === 'Enter') handleAddKey(); }}
                    />
                    <button 
                      type="button" 
                      onClick={handleAddKey} 
                      disabled={!newKeyValue.trim().startsWith('AIzaSy')} 
                      className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-200 disabled:cursor-not-allowed text-white rounded-xl transition-all text-sm font-bold active:scale-95 shadow-lg shadow-amber-900/10"
                    >
                      Thêm
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
              <button type="button" onClick={()=>setShowKeys(!showKeys)} className="text-xs font-bold text-gray-400 hover:text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors">{showKeys?'🙈 Ẩn keys':'👁️ Hiện keys'}</button>
              <button type="button" onClick={()=>setShowKeyManager(false)} className="px-5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold transition-all active:scale-95">Xong</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BotSettings;
