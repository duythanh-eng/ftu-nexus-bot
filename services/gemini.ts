
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { Message, UnitConfig, ApiKeyItem } from "../types";
import { BotConfigService } from "./botConfig";
import { KnowledgeService } from "./knowledge";
import { UnitService } from "./unitService";
import { ConfigService } from "./config";
import { CacheService } from "./cache";

const MODEL_DEFAULTS = {
    PRIMARY:  'gemini-3.1-flash-lite-preview',
    FAST:     'gemini-3.1-flash-lite-preview',
    FALLBACK: 'gemini-3.1-pro-preview',
} as const;

const CACHE_KEYS = {
    MODELS: 'models', API_KEYS: 'apiKeys', UNITS: 'units:all',
    PORTAL_INSTRUCTION: 'instruction:portal', PORTAL_CONFIG: 'config:portal',
    PORTAL_KNOWLEDGE: 'knowledge:portal', PORTAL_AUTOSYNC: 'autosync:portal',
    unitInstruction: (id: string) => `instruction:${id}`,
    unitConfig: (id: string) => `config:${id}`,
    unitKnowledge: (id: string) => `knowledge:${id}`,
    unitAutoSync: (id: string) => `autosync:${id}`,
    unitById: (id: string) => `unit:${id}`,
} as const;

let _currentKeyIndex = (() => {
    try {
        const saved = localStorage.getItem('nexus_gemini_key_index');
        return saved ? parseInt(saved, 10) : 0;
    } catch { return 0; }
})();
let _failedKeys = new Set<string>();

const saveKeyIndex = (idx: number) => {
    _currentKeyIndex = idx;
    try { localStorage.setItem('nexus_gemini_key_index', idx.toString()); } catch {}
};

export type KeyStatus = 'active' | 'failed' | 'standby';
export let _keyStatuses = new Map<string, KeyStatus>();
export const getKeyStatuses = (): Map<string, KeyStatus> => _keyStatuses;

const getModels = async () => CacheService.getOrFetch(CACHE_KEYS.MODELS, async () => {
    try { const c = await ConfigService.get(); return { primary: c.modelPrimary||MODEL_DEFAULTS.PRIMARY, fast: c.modelFast||MODEL_DEFAULTS.FAST, fallback: c.modelFallback||MODEL_DEFAULTS.FALLBACK }; }
    catch { return { primary: MODEL_DEFAULTS.PRIMARY, fast: MODEL_DEFAULTS.FAST, fallback: MODEL_DEFAULTS.FALLBACK }; }
});

export const clearModelCache = () => { CacheService.clearAll(); _currentKeyIndex=0; _failedKeys.clear(); _keyStatuses.clear(); };

const isValidGeminiKey = (key: string|undefined|null): key is string => {
    if (!key||typeof key!=='string') return false;
    return key.trim().startsWith('AIzaSy')&&key.trim().length>20;
};

const getApiKeyPool = async (): Promise<ApiKeyItem[]> => CacheService.getOrFetch(CACHE_KEYS.API_KEYS, async () => {
    const pool: ApiKeyItem[] = []; const seen = new Set<string>();
    try { const e = process.env.GEMINI_API_KEY||process.env.API_KEY||''; if (isValidGeminiKey(e)&&!seen.has(e.trim())) { seen.add(e.trim()); pool.push({label:'System Default',key:e.trim()}); } } catch {}
    try {
        const envs = import.meta.env;
        for (let i = 1; i <= 10; i++) {
            const k = envs[`VITE_GEMINI_KEY_${i}`];
            if (isValidGeminiKey(k) && !seen.has(k.trim())) { seen.add(k.trim()); pool.push({ label: `VITE Key ${i}`, key: k.trim() }); }
        }
    } catch (e) { console.warn('[NEXUS] VITE keys scan error:', e); }
    try {
        const c = await ConfigService.get();
        if (c.geminiKeyPool&&Array.isArray(c.geminiKeyPool)) c.geminiKeyPool.forEach((item: ApiKeyItem)=>{ const k=item.key?.trim(); if (isValidGeminiKey(k)&&!seen.has(k!)){seen.add(k!);pool.push({label:item.label||'Unnamed',key:k!});} });
        if (c.geminiApiKeys&&Array.isArray(c.geminiApiKeys)) c.geminiApiKeys.forEach((k:string,i:number)=>{ const t=k?.trim(); if(isValidGeminiKey(t)&&!seen.has(t!)){seen.add(t!);pool.push({label:`Pool Key ${i+1}`,key:t!});} });
        if (c.geminiApiKey) { const t=c.geminiApiKey.trim(); if(isValidGeminiKey(t)&&!seen.has(t)){seen.add(t);pool.push({label:'Legacy Key',key:t});} }
    } catch (e) { console.warn('[NEXUS] Firestore keys read error:', e); }
    pool.forEach((item,i)=>{ if(!_keyStatuses.has(item.key)) _keyStatuses.set(item.key, i===_currentKeyIndex?'active':'standby'); });
    if (pool.length>0) console.log(`[NEXUS] 🔑 Key Pool: ${pool.map(p=>p.label).join(', ')} (${pool.length})`);
    else console.error('[NEXUS] ⚠️ No valid API keys!');
    return pool;
}, 10*60*1000);

const getSystemApiKey = async (): Promise<string> => {
    const pool = await getApiKeyPool(); if (pool.length===0) return '';
    for (let i=0;i<pool.length;i++){const idx=(_currentKeyIndex+i)%pool.length;if(!_failedKeys.has(pool[idx].key)){saveKeyIndex(idx);_keyStatuses.set(pool[idx].key,'active');return pool[idx].key;}}
    _failedKeys.clear(); pool.forEach(p=>_keyStatuses.set(p.key,'standby')); saveKeyIndex(0); _keyStatuses.set(pool[0].key,'active'); return pool[0].key;
};

const markKeyFailed = async (fk: string): Promise<string|null> => {
    _failedKeys.add(fk); _keyStatuses.set(fk,'failed');
    const pool = await getApiKeyPool();
    const fi = pool.find(p=>p.key===fk); if(fi) console.warn(`[NEXUS] ❌ "${fi.label}" fail`);
    await new Promise(r => setTimeout(r, 500));
    for (let i=0;i<pool.length;i++){const idx=(_currentKeyIndex+1+i)%pool.length;if(!_failedKeys.has(pool[idx].key)){saveKeyIndex(idx);_keyStatuses.set(pool[idx].key,'active');console.log(`[NEXUS] 🔄 → "${pool[idx].label}"`);return pool[idx].key;}}
    return null;
};

const logErrorSafe = (prefix: string, error: any) => { try { console.error(`${prefix} [${error?.status}] ${error?.message||error}`); } catch { console.error(prefix); } };

const SAFETY_SETTINGS = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

const normalizeText = (t: string) => t.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "");

const isKeyRelatedError = (e: any) => { 
    const s = e?.status; const m = e?.message || ''; 
    return s === 429 || s === 403 || s === 400 || m.includes('429') || m.includes('quota') || m.includes('API_KEY') || m.includes('RESOURCE_EXHAUSTED') || m.includes('PERMISSION_DENIED'); 
};

const isTransientError = (e: any) => {
    const s = e?.status; const m = e?.message || '';
    return s === 503 || s === 504 || s === 502 || s === 500 || m.includes('503') || m.includes('504') || m.includes('502') || m.includes('500') || m.includes('Visibility check') || m.includes('UNAVAILABLE') || m.includes('deadline exceeded');
};

// ── Non-streaming call with key rotation ──
async function callGeminiWithKeyRotation(model: string, contents: any, config: any, maxRetries=3): Promise<string> {
    let lastError: any=null;
    for (let a=0;a<maxRetries;a++){
        const apiKey=await getSystemApiKey(); if(!apiKey)break;
        try { 
            const ai=new GoogleGenAI({apiKey}); 
            const r=await ai.models.generateContent({model,contents,config}); 
            return r.text||""; 
        }
        catch(e:any){ 
            lastError=e; 
            logErrorSafe(`[NEXUS] Attempt ${a+1}/${maxRetries}:`,e); 
            if(isKeyRelatedError(e)){ const nk=await markKeyFailed(apiKey); if(nk) continue; }
            if (isTransientError(e)) { await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, a))); continue; }
            break; 
        }
    }
    throw lastError||new Error('All keys exhausted');
}

// ── STREAMING call with key rotation ──
async function callGeminiStream(
    model: string, contents: any, config: any, onChunk: (text: string) => void, maxRetries=3
): Promise<string> {
    let lastError: any = null;
    for (let a = 0; a < maxRetries; a++) {
        const apiKey = await getSystemApiKey();
        if (!apiKey) break;
        try {
            const ai = new GoogleGenAI({ apiKey });
            const response = await ai.models.generateContentStream({ model, contents, config });
            let fullText = '';
            for await (const chunk of response) {
                const text = chunk.text || '';
                if (text) {
                    const chars = Array.from(text);
                    const step = 3; const delay = 30;
                    for (let i = 0; i < chars.length; i += step) {
                        fullText += chars.slice(i, i + step).join('');
                        onChunk(fullText);
                        await new Promise(resolve => setTimeout(resolve, delay));
                    }
                }
            }
            return fullText || "";
        } catch (e: any) {
            lastError = e;
            logErrorSafe(`[NEXUS] Stream attempt ${a+1}/${maxRetries}:`, e);
            if (isKeyRelatedError(e)) { const nk = await markKeyFailed(apiKey); if (nk) continue; }
            if (isTransientError(e)) { await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, a))); continue; }
            break;
        }
    }
    throw lastError || new Error('All keys exhausted');
}

// ── Styling Guidelines ──
const STYLING_GUIDELINES = `
### YÊU CẦU VỀ FORMAT PHẢN HỒI (STYLING GUIDELINES):
1. **TÔ ĐẬM THỰC THỂ & NỘI DUNG QUAN TRỌNG**:
   - Luôn tô đậm tên các **Đơn vị, Phòng, Ban, Khoa, Viện** khi nhắc đến (ví dụ: **Phòng Đào tạo**, **TT CNTT**, **Phòng Kế hoạch Tài chính**).
   - Tô đậm các **từ khóa then chốt**, **thời hạn (deadline)**, hoặc **số điện thoại hotline**.
2. **CẤU TRÚC SCANNABLE (DỄ QUÉT THÔNG TIN)**:
   - Sử dụng **Bullet points (-)** cho các danh sách hoặc quy trình.
   - Sử dụng **Heading (## hoặc ###)** nếu câu trả lời dài và cần chia đoạn.
   - Mỗi ý chính nên tách dòng rõ ràng, tránh viết thành một khối văn bản (wall of text).
3. **PHONG CÁCH NGÔN NGỮ**: Chuyên nghiệp, tin cậy, nhưng vẫn thân thiện và hỗ trợ.
`;

// ── Build Unit Instruction (cached) ──
// Inject boundary cứng lên đầu để bot vệ tinh KHÔNG trả lời ngoài lĩnh vực
// và KHÔNG biết đến sự tồn tại của hệ thống khác
async function buildUnitInstruction(unit: UnitConfig, unitId: string): Promise<string> {
    const extra = await CacheService.getOrFetch(CACHE_KEYS.unitInstruction(unitId), ()=>BotConfigService.getSystemInstruction(unitId));
    const uc = await CacheService.getOrFetch(CACHE_KEYS.unitConfig(unitId), ()=>ConfigService.get(unitId));
    const scopeLabel = unit.unitFocus || unit.name;

    // Boundary block đặt TRÊN CÙNG — ưu tiên cao nhất, không thể bị ghi đè
    const boundaryBlock = `### GIỚI HẠN PHẠM VI (BẮT BUỘC TUÂN THỦ TUYỆT ĐỐI - KHÔNG ĐƯỢC BỎ QUA):
Bạn CHỈ được trả lời các câu hỏi thuộc lĩnh vực: ${scopeLabel}.
Nếu câu hỏi nằm ngoài phạm vi này, hãy trả lời đúng một câu duy nhất: "Xin lỗi, tôi chỉ có thể hỗ trợ các vấn đề về ${scopeLabel}. Câu hỏi này nằm ngoài phạm vi hỗ trợ của tôi."
TUYỆT ĐỐI KHÔNG đề cập đến bất kỳ bộ phận nào khác, hệ thống nào khác, hoặc gợi ý người dùng liên hệ nơi khác.
TUYỆT ĐỐI KHÔNG tự bịa thông tin ngoài lĩnh vực của bạn.
TUYỆT ĐỐI KHÔNG nhắc đến việc có các chatbot hay hệ thống hỗ trợ khác.\n\n`;

    let inst = boundaryBlock + `### DANH TÍNH CỦA BẠN:\nBạn là **${unit.name}** - Chatbot chuyên trách của Đại học Ngoại thương.\nNhiệm vụ: trả lời CHUYÊN SÂU các vấn đề thuộc ${scopeLabel}.\n\n${STYLING_GUIDELINES}\n\n### CHỈ DẪN CHUYÊN MÔN:\n${unit.systemInstruction||''}\n${extra||''}\n${unit.knowledgeData?`\n\n=== DỮ LIỆU VỆ TINH (MANUAL) ===\n${unit.knowledgeData}`:''}`;
    if (uc.autoSync?.enabled) { const asc=await CacheService.getOrFetch(CACHE_KEYS.unitAutoSync(unitId),()=>KnowledgeService.getAutoSyncContent(unitId)); if(asc) inst+=`\n\n=== AUTO-SYNC ===\n${asc}`; }
    const docs=await CacheService.getOrFetch(CACHE_KEYS.unitKnowledge(unitId),()=>KnowledgeService.getDocuments(unitId));
    if(docs?.length>0) inst+=`\n\n=== KNOWLEDGE BASE ===\n${docs.map(d=>d.textContent).join("\n\n")}`;
    if(inst.length>30000) inst=inst.substring(0,30000)+"... [Cắt bớt]";
    return inst;
}

// ── Format history for Gemini ──
function formatHistory(history: Message[]) {
    let fh = history.map(m => ({ role: m.role==='assistant'?'model':'user', parts: [{text:m.content}] }));
    if (fh.length > 0 && fh[0].role === 'model') { fh.unshift({ role: 'user', parts: [{ text: 'Bắt đầu trò chuyện' }] }); }
    const merged: any[] = [];
    for (const m of fh) { if(merged.length>0&&merged[merged.length-1].role===m.role) merged[merged.length-1].parts[0].text+='\n\n'+m.parts[0].text; else merged.push(m); }
    return merged;
}

// ── Build Portal instruction (cached) ──
async function buildPortalInstruction(): Promise<string> {
    const base = await CacheService.getOrFetch(CACHE_KEYS.PORTAL_INSTRUCTION, ()=>BotConfigService.getSystemInstruction());
    const pc = await CacheService.getOrFetch(CACHE_KEYS.PORTAL_CONFIG, ()=>ConfigService.get());
    const docs = await CacheService.getOrFetch(CACHE_KEYS.PORTAL_KNOWLEDGE, ()=>KnowledgeService.getDocuments());
    let inst = base + `\n\n${STYLING_GUIDELINES}\n\n=== DỮ LIỆU KIẾN THỨC ===\n${docs.map(d=>d.textContent).join("\n\n")}`;
    if (pc.autoSync?.enabled) { const asc=await CacheService.getOrFetch(CACHE_KEYS.PORTAL_AUTOSYNC,()=>KnowledgeService.getAutoSyncContent()); if(asc) inst+=`\n\n=== AUTO-SYNC ===\n${asc}`; }
    return inst;
}

// ── Generate câu bàn giao của unit hiện tại khi Portal chuẩn bị chuyển sang unit khác ──
// AI của unit hiện tại tự generate dựa trên ngữ cảnh, KHÔNG biết tên unit sắp được chuyển đến
async function generateHandoffMessage(unit: UnitConfig, unitId: string, history: Message[], models: any): Promise<string> {
    // Sử dụng câu bàn giao chuẩn theo yêu cầu của người dùng
    return `Rất tiếc là vấn đề này nằm ngoài phạm vi hỗ trợ trực tiếp của tôi. Bạn vui lòng đợi một chút, Hệ thống sẽ chuyển yêu cầu của bạn đến bộ phận phù hợp để có câu trả lời chính xác nhất.`;
}

// ── Routing logic (keyword + smart routing) — returns unitId or null ──
// Hàm này CHỈ được gọi từ Portal Bot, KHÔNG gọi từ bot vệ tinh độc lập
async function routeToUnit(history: Message[], models: any, currentUnitId?: string): Promise<string|null> {
    const units = await CacheService.getOrFetch(CACHE_KEYS.UNITS, ()=>UnitService.getAll());
    if (units.length===0) return null;

    const userMessages = history.filter(m => m.role === 'user');
    if (userMessages.length === 0) return null;
    const lastUserMsg = userMessages[userMessages.length - 1];
    const userQuery = normalizeText(lastUserMsg.content);
    console.log(`[NEXUS] 🔍 Routing Check | Query: "${userQuery}" | Units Count: ${units.length}`);

    // Keyword match
    for (const u of units) {
        if (u.keywords?.length>0) {
            for (const k of u.keywords) { 
                const nk=normalizeText(k); 
                if(nk && userQuery.includes(nk)){
                    console.log(`[NEXUS] ✅ Keyword Match: "${k}" (normalized: "${nk}") in "${userQuery}" → ${u.name} (${u.id})`);
                    return u.id;
                } 
            }
        }
    }

    // Smart routing
    try {
        const unitListStr = units.map(u=>`- ID: ${u.id}, Tên: ${u.name}, Từ khóa: ${u.keywords.join(', ')}`).join('\n');
        const recentHistory = history.map(m => `${m.role === 'user' ? 'Người dùng' : 'Bot'}: ${m.content}`).join('\n');
        const currentUnitName = currentUnitId ? units.find(u => u.id === currentUnitId)?.name || 'Không rõ' : 'Không có (Đang ở Portal)';

        const prompt = `Bạn là chuyên gia điều phối của FTU NEXUS.
Nhiệm vụ: Phân tích LỊCH SỬ TRÒ CHUYỆN và CÂU HỎI MỚI NHẤT của người dùng để chọn ID của đơn vị (Bot Vệ tinh) phù hợp nhất để trả lời.

DANH SÁCH ĐƠN VỊ:
${unitListStr}

NGỮ CẢNH HIỆN TẠI:
Người dùng đang trò chuyện với: ${currentUnitName} (ID: ${currentUnitId || 'PORTAL'})

LỊCH SỬ TRÒ CHUYỆN GẦN ĐÂY:
${recentHistory}

QUY TẮC ĐIỀU PHỐI QUAN TRỌNG:
1. Nếu câu hỏi mới nhất rõ ràng thuộc chuyên môn của một đơn vị trong danh sách, hãy trả về CHỈ DUY NHẤT ID của đơn vị đó.
2. Nếu câu hỏi mới nhất là câu hỏi tiếp nối (follow-up) của câu chuyện đang nói với đơn vị hiện tại (ví dụ: "vậy còn năm sau?", "cho tôi ví dụ"), hãy trả về ID của đơn vị hiện tại: ${currentUnitId || 'NONE'}.
3. Nếu câu hỏi hỏi về thông tin chung của toàn trường, danh sách các phòng ban, hoặc yêu cầu điều phối chung, hãy trả về "NONE" để Portal xử lý.
4. Nếu câu hỏi là chào hỏi xã giao, cảm ơn, hoặc các câu hỏi chung chung không thuộc chuyên môn của bất kỳ đơn vị nào:
   - Nếu đang trò chuyện với một đơn vị (ID khác PORTAL), hãy trả về ID của đơn vị hiện tại: ${currentUnitId || 'NONE'} để đơn vị đó tự trả lời.
   - Nếu đang ở PORTAL, hãy trả về "NONE".
5. KHÔNG giải thích gì thêm, chỉ in ra ID hoặc "NONE".

ID PHÙ HỢP NHẤT:`;

        const decision = (await callGeminiWithKeyRotation(models.fast, [{parts:[{text: prompt}]}], {temperature:0.1})).trim();
        console.log(`[NEXUS] 🤖 Smart Routing Decision: "${decision}"`);
        
        const cleanDecision = decision.split('\n')[0].replace(/ID:/i, '').replace(/[*#\[\]]/g, '').trim();
            
        if (cleanDecision === "NONE") { console.log(`[NEXUS] ❌ Smart Routing decided NONE.`); return null; }
        if (units.some(u=>u.id===cleanDecision)) { console.log(`[NEXUS] ✅ Smart Routed to: ${cleanDecision}`); return cleanDecision; }
    } catch(e) { logErrorSafe("[NEXUS] Smart Routing Error:", e); }
    
    console.log(`[NEXUS] ❌ No unit matched. Falling back to Portal.`);
    return null;
}

// ══════════════════════════════════════════════════════════════════════
// PUBLIC: sendMessageToGemini (non-streaming, backward compatible)
// ══════════════════════════════════════════════════════════════════════
export async function sendMessageToGemini(history: Message[], standaloneUnitId?: string): Promise<string> {
    const key = await getSystemApiKey();
    if (!key) return "Xin lỗi, hệ thống đang bảo trì. Vui lòng thử lại sau giây lát.";
    try {
        const models = await getModels();
        const fh = formatHistory(history);
        if (fh.length===0) return "Xin lỗi, tôi không hiểu. Bạn nói rõ hơn được không?";

        // Bot vệ tinh độc lập: KHÔNG routing, trả lời thẳng trong lĩnh vực của mình
        if (standaloneUnitId) {
            const unit = await CacheService.getOrFetch(CACHE_KEYS.unitById(standaloneUnitId),()=>UnitService.getById(standaloneUnitId));
            if (unit) {
                const inst = await buildUnitInstruction(unit, standaloneUnitId);
                const cfg: any = {safetySettings:SAFETY_SETTINGS}; if(inst.trim())cfg.systemInstruction=inst.trim();
                try { return await callGeminiWithKeyRotation(unit.modelOverride?.trim()||models.primary, fh, cfg)||"Xin lỗi, không tìm thấy thông tin."; }
                catch { try{return await callGeminiWithKeyRotation(models.fallback,fh,cfg)||"Xin lỗi.";}catch{} return `Xin lỗi, ${unit.name} đang gặp sự cố.`; }
            }
            return "Xin lỗi, không thể kết nối. Vui lòng thử lại sau.";
        }

        // Portal routing
        const targetId = await routeToUnit(history, models, standaloneUnitId);
        if (targetId) {
            const units = await CacheService.getOrFetch(CACHE_KEYS.UNITS,()=>UnitService.getAll());
            const unit = units.find(u=>u.id===targetId);
            if (unit) {
                const unitConfig = await ConfigService.get(unit.id);
                const avatar = unit.logoUrl || unitConfig.sidebarLogoUrl || unitConfig.botAvatar || '';
                const inst = await buildUnitInstruction(unit, unit.id);
                const cfg: any = {safetySettings:SAFETY_SETTINGS}; if(inst.trim())cfg.systemInstruction=inst.trim();
                try {
                    let text: string;
                    try{text=await callGeminiWithKeyRotation(unit.modelOverride?.trim()||models.primary,fh,cfg);}catch{text=await callGeminiWithKeyRotation(models.fallback,fh,cfg);}
                    return `Hệ thống đang kết nối bạn với **${unit.name}**... __NEXT__ [ACTION: SWITCH_UNIT | ID: ${unit.id} | Name: ${unit.name} | Avatar: ${avatar}] ${text||"Xin lỗi."}`;
                } catch(e) { logErrorSafe("[NEXUS] Unit fail:", e); }
            }
        }

        // Portal fallback
        const portalInst = await buildPortalInstruction();
        return await callGeminiWithKeyRotation(models.primary, fh, {systemInstruction:portalInst,safetySettings:SAFETY_SETTINGS})||"Xin lỗi, không tìm thấy thông tin.";
    } catch(e:any) {
        logErrorSafe("Global Error:", e);
        if (e?.message?.includes('429')) return "Hệ thống đang quá tải. Vui lòng thử lại sau.";
        return "Tôi đang gặp gián đoạn kết nối. Vui lòng thử lại sau nhé.";
    }
}

// ══════════════════════════════════════════════════════════════════════
// PUBLIC: sendMessageToGeminiStream (STREAMING)
//
// Tham số mới: isStandaloneUnit
//   - true  = user đang dùng trực tiếp bot vệ tinh (?unit=xxx)
//             → bypass routing hoàn toàn, bot chỉ trả lời trong lĩnh vực
//   - false/undefined = user đang dùng Portal
//             → chạy routing bình thường
//             → currentUnitId = unit đang active trong Portal (nếu có)
// ══════════════════════════════════════════════════════════════════════
export async function sendMessageToGeminiStream(
    history: Message[], 
    onChunk: (text: string) => void,
    currentUnitId?: string,
    isStandaloneUnit?: boolean,
    skipRouting?: boolean
): Promise<string> {
    const key = await getSystemApiKey();
    if (!key) return "Xin lỗi, hệ thống đang bảo trì. Vui lòng thử lại sau giây lát.";
    
    try {
        const models = await getModels();
        const fh = formatHistory(history);
        if (fh.length===0) return "Xin lỗi, tôi không hiểu. Bạn nói rõ hơn được không?";

        // ══════════════════════════════════════════════════════════════
        // CASE 1: Bot vệ tinh độc lập (isStandaloneUnit = true)
        // Bypass hoàn toàn routing — chỉ trả lời trong lĩnh vực của mình
        // ══════════════════════════════════════════════════════════════
        if (isStandaloneUnit && currentUnitId) {
            console.log(`[NEXUS] 🛰️ Standalone Unit Mode: ${currentUnitId} — Bypass routing`);
            const unit = await CacheService.getOrFetch(CACHE_KEYS.unitById(currentUnitId), ()=>UnitService.getById(currentUnitId));
            if (unit) {
                const inst = await buildUnitInstruction(unit, currentUnitId);
                const cfg: any = {safetySettings: SAFETY_SETTINGS};
                if (inst.trim()) cfg.systemInstruction = inst.trim();
                
                // Lọc lịch sử: Chỉ giữ lại User, Portal và chính Unit này
                const filteredHistory = history.filter(m => 
                    m.role === 'user' || 
                    m.unitId === 'portal' || 
                    m.unitId === currentUnitId
                );
                const unitFh = formatHistory(filteredHistory);

                try {
                    return await callGeminiStream(unit.modelOverride?.trim()||models.primary, unitFh, cfg, onChunk);
                } catch {
                    try { return await callGeminiStream(models.fallback, unitFh, cfg, onChunk); }
                    catch { return `Xin lỗi, ${unit.name} đang gặp sự cố. Vui lòng thử lại sau.`; }
                }
            }
            return "Xin lỗi, không thể kết nối. Vui lòng thử lại sau.";
        }

        // ══════════════════════════════════════════════════════════════
        // CASE 2: Portal Bot — chạy routing hoặc dùng unit hiện tại
        // ══════════════════════════════════════════════════════════════
        
        console.log(`[NEXUS] sendMessageToGeminiStream: currentUnitId=${currentUnitId}, skipRouting=${skipRouting}, isStandaloneUnit=${isStandaloneUnit}`);

        let targetId: string | null = null;
        if (skipRouting && currentUnitId) {
            console.log(`[NEXUS] ⚡ Skip Routing (Handoff mode) → Using currentUnitId: ${currentUnitId}`);
            targetId = currentUnitId;
        } else {
            // Khi ở Portal, chỉ dùng lịch sử của User + Portal để routing cho sạch
            const routingHistory = history.filter(m => m.role === 'user' || m.unitId === 'portal');
            targetId = await routeToUnit(routingHistory, models, currentUnitId);
            console.log(`[NEXUS] 🎯 Portal Routing: ${currentUnitId || 'Portal'} → ${targetId || 'null (fallback)'}`);
        }

        if (targetId) {
            console.log(`[NEXUS] targetId found: ${targetId}`);
            const units = await CacheService.getOrFetch(CACHE_KEYS.UNITS,()=>UnitService.getAll());
            const targetUnit = units.find(u=>u.id===targetId);

            if (targetUnit) {
                console.log(`[NEXUS] targetUnit found: ${targetUnit.name}`);
                const unitConfig = await ConfigService.get(targetUnit.id);
                const avatar = targetUnit.logoUrl || unitConfig.sidebarLogoUrl || unitConfig.botAvatar || '';
                const inst = await buildUnitInstruction(targetUnit, targetUnit.id);
                const cfg: any = {safetySettings:SAFETY_SETTINGS}; if(inst.trim())cfg.systemInstruction=inst.trim();

                // Lọc lịch sử cho Unit Bot: User + Portal + Chính nó
                const filteredHistory = history.filter(m => 
                    m.role === 'user' || 
                    m.unitId === 'portal' || 
                    m.unitId === targetId
                );
                const unitFh = formatHistory(filteredHistory);

                // ── Đang ở unit A, routing sang unit B (khác nhau) ──
                // Thêm câu bàn giao của unit A trước khi chuyển sang unit B
                if (currentUnitId && targetId !== currentUnitId) {
                    console.log(`[NEXUS] 🔀 Handoff: ${currentUnitId} → ${targetId}`);
                    const currentUnit = units.find(u => u.id === currentUnitId);
                    if (currentUnit) {
                        // Bước 1: AI của unit hiện tại generate câu bàn giao
                        const handoffMsg = await generateHandoffMessage(currentUnit, currentUnitId, history, models);

                        // Bước 2: Build routing prefix cho unit mới
                        const routingPrefix = `Hệ thống đang kết nối bạn với **${targetUnit.name}**... __NEXT__ [ACTION: SWITCH_UNIT | ID: ${targetUnit.id} | Name: ${targetUnit.name} | Avatar: ${avatar}] `;

                        // Bước 3: Ghép với separator __HANDOFF__
                        // Format: [câu bàn giao unit A] __HANDOFF__ [Portal prefix] __NEXT__ [ACTION...]
                        // Dừng lại ở đây để Frontend tự động gọi tiếp Unit B (Sequential Handoff)
                        const fullPrefix = `${handoffMsg} __HANDOFF__ ${routingPrefix}`;
                        onChunk(fullPrefix);
                        return fullPrefix;
                    }
                }

                // ── Đang ở Portal thuần (không có currentUnitId) hoặc routing về chính unit hiện tại ──
                if (currentUnitId && targetId === currentUnitId) {
                    console.log(`[NEXUS] Routing to SAME unit or from Portal to Unit: ${targetId}`);
                    const inst = await buildUnitInstruction(targetUnit, targetUnit.id);
                    const cfg: any = { safetySettings: SAFETY_SETTINGS };
                    if (inst.trim()) cfg.systemInstruction = inst.trim();
                    try {
                        return await callGeminiStream(targetUnit.modelOverride?.trim() || models.primary, unitFh, cfg, onChunk);
                    } catch {
                        try { return await callGeminiStream(models.fallback, unitFh, cfg, onChunk); }
                        catch { return `Xin lỗi, ${targetUnit.name} đang gặp sự cố. Vui lòng thử lại sau.`; }
                    }
                }

                // Chuyển từ Portal sang Unit mới (hoặc trường hợp hy hữu khác)
                console.log(`[NEXUS] Routing from Portal to NEW Unit: ${targetId}`);
                try {
                    const routingPrefix = `Hệ thống đang kết nối bạn với **${targetUnit.name}**... __NEXT__ [ACTION: SWITCH_UNIT | ID: ${targetUnit.id} | Name: ${targetUnit.name} | Avatar: ${avatar}] `;
                    onChunk(routingPrefix);
                    let text: string;
                    try {
                        text = await callGeminiStream(targetUnit.modelOverride?.trim() || models.primary, unitFh, cfg, (chunk) => onChunk(routingPrefix + chunk));
                    } catch {
                        text = await callGeminiStream(models.fallback, unitFh, cfg, (chunk) => onChunk(routingPrefix + chunk));
                    }
                    return routingPrefix + (text || "Xin lỗi.");
                } catch (e) { logErrorSafe("[NEXUS] Unit fail:", e); }
            }
        }

        // ── Routing trả về null ──
        // Nếu đang ở một unit → unit đó tiếp tục xử lý (câu hỏi mơ hồ, có thể vẫn liên quan)
        // Nếu đang ở Portal thuần → Portal tự trả lời
        if (currentUnitId) {
            console.log(`[NEXUS] 🔁 Routing null — current unit ${currentUnitId} handles ambiguous query`);
            const units = await CacheService.getOrFetch(CACHE_KEYS.UNITS,()=>UnitService.getAll());
            const currentUnit = units.find(u => u.id === currentUnitId);
            if (currentUnit) {
                const inst = await buildUnitInstruction(currentUnit, currentUnitId);
                const cfg: any = {safetySettings: SAFETY_SETTINGS};
                if (inst.trim()) cfg.systemInstruction = inst.trim();

                // Lọc lịch sử cho Unit hiện tại: User + Portal + Chính nó
                const filteredHistory = history.filter(m => 
                    m.role === 'user' || 
                    m.unitId === 'portal' || 
                    m.unitId === currentUnitId
                );
                const unitFh = formatHistory(filteredHistory);

                try {
                    return await callGeminiStream(currentUnit.modelOverride?.trim()||models.primary, unitFh, cfg, onChunk);
                } catch {
                    try { return await callGeminiStream(models.fallback, unitFh, cfg, onChunk); }
                    catch { return `Xin lỗi, ${currentUnit.name} đang gặp sự cố. Vui lòng thử lại sau.`; }
                }
            }
        }

        // Portal tự trả lời
        const portalInst = await buildPortalInstruction();
        const cfg: any = {safetySettings:SAFETY_SETTINGS}; if(portalInst.trim())cfg.systemInstruction=portalInst.trim();
        
        // Lọc lịch sử cho Portal: Chỉ giữ lại User và Portal
        const portalFilteredHistory = history.filter(m => m.role === 'user' || m.unitId === 'portal');
        const portalFh = formatHistory(portalFilteredHistory);

        return await callGeminiStream(models.primary, portalFh, cfg, onChunk)||"Xin lỗi.";

    } catch(e:any) {
        logErrorSafe("Stream Error:", e);
        if (e?.message?.includes('429')) return "Hệ thống đang quá tải. Vui lòng thử lại sau.";
        return "Tôi đang gặp gián đoạn kết nối. Vui lòng thử lại sau nhé.";
    }
}

export async function generateReportInsight(statsSummary: string): Promise<string> {
    try { const m=await getModels(); return await callGeminiWithKeyRotation(m.fast,{parts:[{text:"Phân tích ngắn gọn: "+statsSummary}]},{})||""; } catch{return "Không thể phân tích.";}
}
