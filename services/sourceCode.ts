
// sourceCode.ts — Xuất mã nguồn FTU NEXUS để training AI hoặc clone dự án
// Cập nhật lần cuối: 2026-03-16
// Các file được include: types.ts, gemini.ts, chatLog.ts, config.ts, botConfig.ts, unitService.ts, firebase.ts

export const PROJECT_SOURCES: Record<string, string> = {
    'types.ts': `
export type Role = 'user' | 'assistant' | 'tool';

export interface Message {
  role: Role;
  content: string;
  timestamp: Date;
  feedback?: 'like' | 'dislike';
  senderName?: string; 
  avatar?: string;     
}

export interface UnitConfig {
  id: string;
  name: string;
  keywords: string[];
  logoUrl: string;
  apiKey: string;
  systemInstruction: string;
  knowledgeData?: string;
  createdAt?: string;
  // Model override — để trống thì kế thừa model chung từ Portal config
  // Cập nhật tên model tại: Admin Panel → Bot Settings → Vệ tinh → Cấu hình Model AI
  modelOverride?: string;
}

export interface SidebarLink {
  id: string;
  label: string;
  url: string;
  icon: string;
  subtitle?: string;
  logoUrl?: string;
}

export interface StarterPrompt {
  id: string;
  text: string;
  icon: string;
}

export type AccountRole = 'Quản trị viên' | 'Kỹ thuật viên' | 'Nhân viên';

export interface Account {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: AccountRole;
  isLocked: boolean;
  password?: string;
  permissions?: string[];
}

export type ChatbotPosition = 'left' | 'right';
export type ChatbotTheme = 'glass' | 'solid' | 'dark';

export interface NotificationStyle {
  textColor: string;
  backgroundColor: string;
  fontFamily: string;
  fontSize: string;
  icon: string;
}

export interface NotificationItem {
  id: string;
  content: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface TrainingQueueItem {
  id: string;
  sessionId: string;
  question: string;
  badAnswer: string;
  timestamp: string;
  status: 'pending' | 'resolved' | 'ignored';
  resolvedBy?: string;
  resolvedAt?: string;
  correction?: string;
}

export type ChatStatus = 'new' | 'resolved' | 'manual_intervention' | 'incorrect_info' | 'pending_agent' | 'agent_chatting';

export interface ChatSession {
  id: string;
  startTime: string;
  lastActivity: string;
  preview: string;
  messages: Message[];
  status: ChatStatus;
  deviceInfo?: string;
  note?: string;
  unitId?: string;
}

export type TimeRangeOption = 'week' | 'month' | 'year' | 'custom';

export interface DailyStats {
    date: string;
    sessions: number;
    messages: number;
}

export interface TopicStat {
    name: string;
    count: number;
    trend: number;
}

export interface ChatbotConfig {
  position: ChatbotPosition;
  theme: ChatbotTheme;
  
  primaryColor: string;
  secondaryColor: string;
  headerBackground: string;
  sidebarBackground: string;
  bodyBackground?: string;
  sidebarTextColor: string;
  
  botName: string;
  botAvatar: string;
  widgetIcon: string;
  sidebarLinks: SidebarLink[];
  starterPrompts: StarterPrompt[];

  // [NEW] Tùy chỉnh phần đầu sidebar (logo + tên + subtitle)
  sidebarLogoUrl?: string;   // URL ảnh logo riêng trong sidebar (khác botAvatar)
  sidebarTitle?: string;     // Tên hiển thị trong sidebar (mặc định = botName)
  sidebarSubtitle?: string;  // Subtitle dưới tên (mặc định tự động theo Portal/Unit)
  
  notificationStyle: NotificationStyle;
  notifications: NotificationItem[];
  
  sidebarFontFamily: string;
  chatFontFamily: string;
  headerFontFamily?: string;

  // ── Model Config ──────────────────────────────────────────────────
  // Lưu trong Firestore — admin đổi trong UI, không cần deploy lại.
  // Tài liệu model: https://ai.google.dev/gemini-api/docs/models
  // Cập nhật lần cuối: 2026-03-16
  // Lưu ý: gemini-3-flash-preview deprecated June 1, 2026
  modelPrimary?: string;    // Model trả lời chính (Portal + Vệ tinh không có override)
  modelFast?: string;       // Model Smart Routing — chỉ phân loại, cần nhanh
  modelFallback?: string;   // Model dự phòng khi modelPrimary lỗi
}

export interface ThemePreset {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  background: string;
  sidebarBackground: string;
  bodyBackground: string;
  sidebarTextColor: string;
  fontFamily: string;
  headerFontFamily?: string;
}
`,
    'services/gemini.ts': `
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { Message } from "../types";
import { BotConfigService } from "./botConfig";
import { KnowledgeService } from "./knowledge";
import { UnitService } from "./unitService";
import { ConfigService } from "./config";

// ── HARD FALLBACK — chỉ dùng khi Firestore hoàn toàn không đọc được ──
// Để đổi model mặc định: vào Admin Panel → Bot Settings → Cấu hình Model AI
// Tài liệu: https://ai.google.dev/gemini-api/docs/models
// Cập nhật lần cuối: 2026-03-16
const MODEL_DEFAULTS = {
    PRIMARY:  'gemini-3.1-flash-lite-preview',  // Bot trả lời chính
    FAST:     'gemini-3.1-flash-lite-preview',  // Smart Routing
    FALLBACK: 'gemini-3.1-pro-preview',         // Dự phòng khi PRIMARY lỗi
} as const;

// ── Cache model config trong session — tự reset khi admin lưu ──
let _modelCache: { primary: string; fast: string; fallback: string } | null = null;

const getModels = async () => {
    if (_modelCache) return _modelCache;
    try {
        const config = await ConfigService.get();
        _modelCache = {
            primary:  config.modelPrimary  || MODEL_DEFAULTS.PRIMARY,
            fast:     config.modelFast     || MODEL_DEFAULTS.FAST,
            fallback: config.modelFallback || MODEL_DEFAULTS.FALLBACK,
        };
    } catch {
        _modelCache = {
            primary:  MODEL_DEFAULTS.PRIMARY,
            fast:     MODEL_DEFAULTS.FAST,
            fallback: MODEL_DEFAULTS.FALLBACK,
        };
    }
    return _modelCache;
};

// Gọi hàm này sau khi admin lưu config để model mới có hiệu lực ngay
export const clearModelCache = () => { _modelCache = null; };

// Helper to get the best available API Key
const getSystemApiKey = () => {
    try {
        // Vite statically replaces these during build
        const key1 = process.env.GEMINI_API_KEY;
        const key2 = process.env.API_KEY;
        return key1 || key2 || '';
    } catch (e) {
        return '';
    }
};

const logErrorSafe = (prefix: string, error: any) => {
    try {
        const msg = error?.message || (typeof error === 'string' ? error : 'Unknown Error');
        const status = error?.status || error?.response?.status;
        console.error(\`\${prefix} [Status: \${status}] \${msg}\`);
        if (error?.stack) console.error(error.stack);
    } catch (e) {
        console.error(prefix + " (Unprintable circular error)");
    }
};

const SAFETY_SETTINGS = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

const normalizeText = (text: string) => {
    return text.toLowerCase()
        .normalize("NFD").replace(/[\\u0300-\\u036f]/g, "") 
        .replace(/[.,\\/#!$%\\^&\\*;:{}=\\-_\`~()]/g,""); 
};

export async function sendMessageToGemini(history: Message[], standaloneUnitId?: string): Promise<string> {
  const portalApiKey = getSystemApiKey();
  
  try {
      // Đọc model config từ Firestore (có cache, không gọi lại mỗi request)
      const models = await getModels();

      const lastMessage = history[history.length - 1];
      const userQuery = normalizeText(lastMessage.content);

      let formattedHistory = history.map(msg => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }]
      }));

      // Gemini requires the first message to be from 'user'
      while (formattedHistory.length > 0 && formattedHistory[0].role === 'model') {
          formattedHistory.shift();
      }

      // Gemini requires alternating roles. If there are consecutive messages from the same role, merge them.
      const mergedHistory: any[] = [];
      for (const msg of formattedHistory) {
          if (mergedHistory.length > 0 && mergedHistory[mergedHistory.length - 1].role === msg.role) {
              mergedHistory[mergedHistory.length - 1].parts[0].text += '\\n\\n' + msg.parts[0].text;
          } else {
              mergedHistory.push(msg);
          }
      }
      formattedHistory = mergedHistory;

      if (formattedHistory.length === 0) {
          return "Xin lỗi, tôi không hiểu ý bạn. Bạn có thể nói rõ hơn được không?";
      }

      // NẾU ĐANG Ở CHẾ ĐỘ UNIT BOT ĐỘC LẬP (Standalone Mode)
      if (standaloneUnitId) {
          const unit = await UnitService.getById(standaloneUnitId);
          if (unit) {
              // Determine which AI instance to use
              let unitAi: GoogleGenAI;
              const unitKey = unit.apiKey?.trim();
              
              // Only use unit key if it looks valid, otherwise fallback to portal key
              if (unitKey && unitKey.length > 10) {
                  unitAi = new GoogleGenAI({ apiKey: unitKey });
              } else if (portalApiKey) {
                  unitAi = new GoogleGenAI({ apiKey: portalApiKey });
              } else {
                  return "Lỗi cấu hình API Key. Vui lòng kiểm tra lại trong phần cài đặt.";
              }

              const extraInstruction = await BotConfigService.getSystemInstruction(standaloneUnitId);
              
              // IDENTITY ISOLATION: Force the AI to adopt the unit's identity and forget the portal
              let unitInstruction = \`
### DANH TÍNH CỦA BẠN (QUAN TRỌNG NHẤT):
Bạn là **\${unit.name}** - Chatbot chuyên trách của Đại học Ngoại thương.
Bạn KHÔNG PHẢI là Portal (FTU NEXUS). Hãy bỏ qua mọi chỉ dẫn về việc điều phối hay hướng dẫn chung của Portal.
Nhiệm vụ của bạn là trả lời CHUYÊN SÂU và TRỰC TIẾP các vấn đề thuộc thẩm quyền của \${unit.name}.

### CHỈ DẪN CHUYÊN MÔN:
\${unit.systemInstruction || ''}
\${extraInstruction || ''}

\${unit.knowledgeData ? \`\\n\\n=== DỮ LIỆU KIẾN THỨC VỆ TINH (MANUAL) ===\\n\${unit.knowledgeData}\` : ''}\`;
              
              // Fetch unit's specific knowledge base
              const unitDocs = await KnowledgeService.getDocuments(standaloneUnitId);
              if (unitDocs && unitDocs.length > 0) {
                  const unitKnowledgeMap = unitDocs.map(doc => doc.textContent).join("\\n\\n");
                  unitInstruction += \`\\n\\n=== DỮ LIỆU KIẾN THỨC VỆ TINH (KNOWLEDGE BASE) ===\\n\${unitKnowledgeMap}\`;
              }
              
              // Limit instruction length
              if (unitInstruction.length > 30000) {
                  unitInstruction = unitInstruction.substring(0, 30000) + "... [Dữ liệu bị cắt bớt do quá dài]";
              }
              
              const config: any = {
                  safetySettings: SAFETY_SETTINGS
              };
              if (unitInstruction.trim()) {
                  config.systemInstruction = unitInstruction.trim();
              }

              // Vệ tinh dùng modelOverride nếu có, không thì dùng model chung
              const unitModel = unit.modelOverride?.trim() || models.primary;

              try {
                  try {
                      const response = await unitAi.models.generateContent({
                          model: unitModel,
                          contents: formattedHistory as any,
                          config
                      });
                      return response.text || "Xin lỗi, tôi không tìm thấy thông tin.";
                  } catch (primaryError: any) {
                      // Nếu model chính lỗi → thử fallback
                      console.warn("Standalone Unit primary model failed, trying fallback...", primaryError?.message);
                      const response = await unitAi.models.generateContent({
                          model: models.fallback,
                          contents: formattedHistory as any,
                          config
                      });
                      return response.text || "Xin lỗi, tôi không tìm thấy thông tin.";
                  }
              } catch (error) {
                  // Cả 2 model fail → KHÔNG throw, fallback về Portal Bot với context của unit
                  logErrorSafe("Standalone Unit API Error, falling back to Portal:", error);
                  if (portalApiKey) {
                      try {
                          const fallbackAi = new GoogleGenAI({ apiKey: portalApiKey });
                          const fallbackResponse = await fallbackAi.models.generateContent({
                              model: models.fallback,
                              contents: formattedHistory as any,
                              config
                          });
                          return fallbackResponse.text || "Xin lỗi, tôi không tìm thấy thông tin.";
                      } catch (fallbackError) {
                          logErrorSafe("Portal fallback cũng fail:", fallbackError);
                      }
                  }
                  return \`Xin lỗi, \${unit.name} đang gặp sự cố. Vui lòng thử lại sau giây lát.\`;
              }
          }
      }

      // 1. LẤY DANH SÁCH ĐƠN VỊ VỆ TINH
      const units = await UnitService.getAll();

      // 2. PHÂN TÍCH TỪ KHÓA (Keyword Matching)
      let targetUnitId: string | null = null;
      for (const unit of units) {
          if (unit.keywords && unit.keywords.some(k => userQuery.includes(normalizeText(k)))) {
              targetUnitId = unit.id;
              break;
          }
      }

      // 2.5 SMART ROUTING (Nếu keyword không khớp, hỏi AI để phân loại)
      if (!targetUnitId && units.length > 0) {
          try {
              if (!portalApiKey) throw new Error('API_KEY_INVALID: No portal API key for routing');
              const routingAi = new GoogleGenAI({ apiKey: portalApiKey });
              
              const unitListStr = units.map(u => \`- ID: \${u.id}, Tên: \${u.name}, Từ khóa: \${u.keywords.join(', ')}\`).join('\\n');
              const routingPrompt = \`Dựa trên câu hỏi của người dùng: "\${lastMessage.content}", hãy xác định xem câu hỏi này có thuộc về đơn vị nào dưới đây không. 
              Chỉ trả về ID của đơn vị đó, nếu không thuộc đơn vị nào hãy trả về "NONE".
              
              Danh sách đơn vị:
              \${unitListStr}\`;

              const routingRes = await routingAi.models.generateContent({
                  model: models.fast,  // Dùng model nhanh/rẻ cho routing
                  contents: [{ parts: [{ text: routingPrompt }] }],
                  config: { temperature: 0.1 }
              });

              const aiDecision = routingRes.text?.trim() || "NONE";
              if (aiDecision !== "NONE" && units.some(u => u.id === aiDecision)) {
                  targetUnitId = aiDecision;
                  console.log(\`Smart Routing: Chuyển hướng đến \${targetUnitId} dựa trên AI classification\`);
              }
          } catch (err) {
              logErrorSafe("Smart Routing Error:", err);
          }
      }

      // 3. NẾU TÌM THẤY ĐƠN VỊ CHUYÊN TRÁCH -> GỌI SUB-BOT
      if (targetUnitId) {
          const unit = units.find(u => u.id === targetUnitId);
          if (unit) {
              let unitAi: GoogleGenAI;
              const unitKey = unit.apiKey?.trim();
              
              if (unitKey && unitKey.startsWith('AIzaSy') && unitKey.length > 20) {
                  unitAi = new GoogleGenAI({ apiKey: unitKey });
              } else {
                  if (!portalApiKey) throw new Error('API_KEY_INVALID: No portal API key for unit');
                  unitAi = new GoogleGenAI({ apiKey: portalApiKey });
              }

              const extraInstruction = await BotConfigService.getSystemInstruction(unit.id);
              
              // IDENTITY ISOLATION: Force the AI to adopt the unit's identity and forget the portal
              let unitInstruction = \`
### DANH TÍNH CỦA BẠN (QUAN TRỌNG NHẤT):
Bạn là **\${unit.name}** - Chatbot chuyên trách của Đại học Ngoại thương.
Bạn KHÔNG PHẢI là Portal (FTU NEXUS). Hãy bỏ qua mọi chỉ dẫn về việc điều phối hay hướng dẫn chung của Portal.
Nhiệm vụ của bạn là trả lời CHUYÊN SÂU và TRỰC TIẾP các vấn đề thuộc thẩm quyền của \${unit.name}.

### CHỈ DẪN CHUYÊN MÔN:
\${unit.systemInstruction || ''}
\${extraInstruction || ''}

\${unit.knowledgeData ? \`\\n\\n=== DỮ LIỆU KIẾN THỨC VỆ TINH (MANUAL) ===\\n\${unit.knowledgeData}\` : ''}\`;
              
              // Fetch unit's specific knowledge base
              const unitDocs = await KnowledgeService.getDocuments(unit.id);
              if (unitDocs && unitDocs.length > 0) {
                  const unitKnowledgeMap = unitDocs.map(doc => doc.textContent).join("\\n\\n");
                  unitInstruction += \`\\n\\n=== DỮ LIỆU KIẾN THỨC VỆ TINH (KNOWLEDGE BASE) ===\\n\${unitKnowledgeMap}\`;
              }

              // Limit instruction length
              if (unitInstruction.length > 30000) {
                  unitInstruction = unitInstruction.substring(0, 30000) + "... [Dữ liệu bị cắt bớt do quá dài]";
              }
              
              const config: any = {
                  safetySettings: SAFETY_SETTINGS
              };
              if (unitInstruction.trim()) {
                  config.systemInstruction = unitInstruction.trim();
              }

              // Vệ tinh dùng modelOverride nếu có, không thì dùng model chung
              const unitModel = unit.modelOverride?.trim() || models.primary;

              try {
                  let response;
                  try {
                      response = await unitAi.models.generateContent({
                          model: unitModel,
                          contents: formattedHistory as any,
                          config
                      });
                  } catch (primaryError: any) {
                      console.warn("Routing Satellite primary model failed, trying fallback...", primaryError?.message);
                      response = await unitAi.models.generateContent({
                          model: models.fallback,
                          contents: formattedHistory as any,
                          config
                      });
                  }
                  
                  const responseText = response.text || "Xin lỗi, tôi không tìm thấy thông tin.";
                  // Prepend routing tag for UI to render correctly
                  return \`Hệ thống đang kết nối bạn với **\${unit.name}** để được hỗ trợ chuyên sâu... __NEXT__ [ACTION: SWITCH_UNIT | ID: \${unit.id} | Name: \${unit.name} | Avatar: \${unit.logoUrl || ''}] \${responseText}\`;
              } catch (error) {
                  logErrorSafe("Error calling unit bot:", error);
                  // Fallback to master bot if unit bot fails
              }
          }
      }

      // 4. FALLBACK: TRẢ LỜI BẰNG BOT TỔNG (NEXUS)
      if (!portalApiKey) throw new Error('API_KEY_INVALID: No portal API key for fallback');
      const nexusAi = new GoogleGenAI({ apiKey: portalApiKey });

      const baseInstruction = await BotConfigService.getSystemInstruction();
      
      const docs = await KnowledgeService.getDocuments();
      const knowledgeMap = docs.map(doc => doc.textContent).join("\\n\\n");

      const finalSystemInstruction = baseInstruction + \`
      
      === DỮ LIỆU KIẾN THỨC CHUNG TOÀN TRƯỜNG ===
      \${knowledgeMap}
      \`;

      const response = await nexusAi.models.generateContent({
          model: models.primary,  // Bot tổng dùng model chính
          contents: formattedHistory as any,
          config: { 
              systemInstruction: finalSystemInstruction,
              safetySettings: SAFETY_SETTINGS
          }
      });

      return response.text || "Xin lỗi, tôi không tìm thấy thông tin.";

  } catch (error: any) {
      logErrorSafe("Global sendMessageToGemini Error:", error);
      if (error?.status === 429 || error?.message?.includes('429')) {
          return "Hệ thống đang quá tải. Vui lòng thử lại sau giây lát.";
      }
      if (error?.message?.includes('API_KEY_INVALID') || error?.status === 403) {
          return "Lỗi cấu hình API Key. Vui lòng kiểm tra lại trong phần cài đặt.";
      }
      return "Tôi đang gặp chút gián đoạn kết nối. Bạn vui lòng thử lại sau nhé.";
  }
}

export async function generateReportInsight(statsSummary: string): Promise<string> {
    try {
        const portalApiKey = getSystemApiKey();
        if (!portalApiKey) return "Không có API Key.";
        const nexusAi = new GoogleGenAI({ apiKey: portalApiKey });
        const models = await getModels();
        
        const response = await nexusAi.models.generateContent({
            model: models.fast,  // Phân tích báo cáo dùng model nhanh là đủ
            contents: { parts: [{ text: "Phân tích dữ liệu sau ngắn gọn: " + statsSummary }] },
        });
        return response.text || "";
    } catch (e) { return "Không thể phân tích."; }
}
`,
    'services/chatLog.ts': `
import { db } from './firebase';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, orderBy, query, limit, onSnapshot, where } from "firebase/firestore";
import { ChatSession, ChatStatus, Message } from '../types';
import { TrainingService } from './training';

const LOGS_COLLECTION = "ftu_chat_logs";

// Helper: Safe Error Logger
const logErrorSafe = (prefix: string, error: any) => {
    try {
        const msg = error?.message || (typeof error === 'string' ? error : 'Unknown Error');
        console.error(\`\${prefix} \${msg}\`);
    } catch (e) {
        console.error(prefix + " (Unprintable circular error)");
    }
};

export const ChatLogService = {
  // Lưu hoặc cập nhật phiên chat (User side)
  saveLog: async (session: ChatSession): Promise<void> => {
    try {
      const docRef = doc(db, LOGS_COLLECTION, session.id);
      
      const safeMessages = session.messages.map(m => ({
        role: m.role,
        content: m.content,
        timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
        feedback: m.feedback || null // Lưu feedback
      }));

      // Explicitly construct data to save to avoid circular references from spread operator
      const dataToSave: any = {
          id: session.id,
          startTime: session.startTime,
          lastActivity: session.lastActivity,
          preview: session.preview,
          messages: safeMessages,
          status: session.status,
          deviceInfo: session.deviceInfo || 'Desktop',
          note: session.note || null
      };
      if (session.unitId) {
          dataToSave.unitId = session.unitId;
      }

      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
          const currentData = docSnap.data() as ChatSession;
          const statusToSave = (currentData.status === 'agent_chatting' || currentData.status === 'pending_agent') 
                               ? currentData.status 
                               : session.status;

          await updateDoc(docRef, {
            messages: safeMessages,
            lastActivity: session.lastActivity,
            preview: session.preview,
            status: statusToSave 
          });
      } else {
          await setDoc(docRef, dataToSave);
      }
    } catch (error) {
      logErrorSafe("Error saving chat log:", error);
    }
  },

  // Gửi feedback (Like/Dislike)
  sendFeedback: async (sessionId: string, messageIndex: number, feedback: 'like' | 'dislike', messages: Message[]): Promise<void> => {
      try {
          // 1. Cập nhật UI/Local
          const updatedMessages = [...messages];
          if (updatedMessages[messageIndex]) {
              updatedMessages[messageIndex].feedback = feedback;
          }

          // 2. Lưu vào Logs
          const docRef = doc(db, LOGS_COLLECTION, sessionId);
          const safeMessages = updatedMessages.map(m => ({
            role: m.role,
            content: m.content,
            timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
            feedback: m.feedback || null
          }));
          
          // Chỉ update field messages để tối ưu
          await updateDoc(docRef, { messages: safeMessages });

          // 3. Nếu là DISLIKE, thêm vào hàng đợi huấn luyện
          if (feedback === 'dislike') {
              const badAnswer = updatedMessages[messageIndex];
              // Tìm câu hỏi của user ngay trước đó (thường là index - 1)
              let question = "Không xác định";
              for (let i = messageIndex - 1; i >= 0; i--) {
                  if (updatedMessages[i].role === 'user') {
                      question = updatedMessages[i].content;
                      break;
                  }
              }

              await TrainingService.addToQueue({
                  sessionId: sessionId,
                  question: question,
                  badAnswer: badAnswer.content,
                  timestamp: new Date().toISOString()
              });
          }

      } catch (error) {
          logErrorSafe("Error sending feedback:", error);
      }
  },

  // Lắng nghe thay đổi của 1 session cụ thể
  subscribeToSession: (sessionId: string, callback: (session: ChatSession | null) => void) => {
    const docRef = doc(db, LOGS_COLLECTION, sessionId);
    return onSnapshot(docRef, (doc) => {
      if (doc.exists()) {
        const data = doc.data() as any;
        const messages = (data.messages || []).map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp)
        }));
        callback({ ...data, messages } as ChatSession);
      } else {
        callback(null);
      }
    });
  },

  // Admin gửi tin nhắn
  sendAdminMessage: async (sessionId: string, content: string, currentMessages: Message[]): Promise<void> => {
    try {
        const docRef = doc(db, LOGS_COLLECTION, sessionId);
        const newMessage: Message = {
            role: 'assistant',
            content: content,
            timestamp: new Date()
        };
        
        const updatedMessages = [...currentMessages, newMessage];
        const safeMessages = updatedMessages.map(m => ({
            role: m.role,
            content: m.content,
            timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
            feedback: null
        }));

        await updateDoc(docRef, {
            messages: safeMessages,
            lastActivity: new Date().toISOString(),
            status: 'agent_chatting'
        });
    } catch (error) {
        logErrorSafe("Error sending admin message:", error);
    }
  },

  // User yêu cầu hỗ trợ
  requestSupport: async (sessionId: string): Promise<boolean> => {
      try {
          const docRef = doc(db, LOGS_COLLECTION, sessionId);
          await updateDoc(docRef, { status: 'pending_agent' });
          return true;
      } catch (e) {
          logErrorSafe("Error requesting support:", e);
          return false;
      }
  },

  // User kết thúc hỗ trợ, quay lại AI
  endSupportSession: async (sessionId: string): Promise<boolean> => {
      try {
          const docRef = doc(db, LOGS_COLLECTION, sessionId);
          await updateDoc(docRef, { status: 'resolved' });
          return true;
      } catch (e) {
          logErrorSafe("Error ending support:", e);
          return false;
      }
  },

  // Lấy danh sách logs (cho Admin)
  // includeAllUnits = true: dùng cho Live Chat (Tư vấn viên) — lấy TẤT CẢ sessions kể cả vệ tinh
  // includeAllUnits = false (default): chỉ lấy sessions của unitId truyền vào, hoặc Portal nếu không có unitId
  getLogs: async (limitCount = 50, unitId?: string | null, includeAllUnits = false): Promise<ChatSession[]> => {
    try {
      let q;
      if (unitId) {
          // Lọc đúng vệ tinh được chỉ định
          q = query(
              collection(db, LOGS_COLLECTION),
              where("unitId", "==", unitId),
              orderBy("lastActivity", "desc"),
              limit(limitCount)
          );
      } else {
          // Fetch all rồi filter client-side (tránh cần composite index)
          q = query(
            collection(db, LOGS_COLLECTION), 
            orderBy("lastActivity", "desc"), 
            limit(limitCount * 3)
          );
      }
      
      const querySnapshot = await getDocs(q);
      const logs: ChatSession[] = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data() as ChatSession;
        if (unitId) {
            // Đã filter bằng where query, push hết
            logs.push(data);
        } else if (includeAllUnits) {
            // Live Chat mode: lấy TẤT CẢ sessions kể cả vệ tinh
            // Cần thiết để admin thấy pending_agent từ mọi chatbot
            logs.push(data);
        } else {
            // Monitor mode mặc định: chỉ lấy Portal sessions (không có unitId)
            if (!data.unitId) {
                logs.push(data);
            }
        }
      });
      
      return logs.slice(0, limitCount);
    } catch (error) {
      logErrorSafe("Error fetching logs:", error);
      return [];
    }
  },

  // [NEW] Lấy logs theo khoảng thời gian để làm báo cáo
  getLogsByDateRange: async (startDate: string, endDate: string, unitId?: string | null): Promise<ChatSession[]> => {
    try {
      let q;
      if (unitId) {
          q = query(
              collection(db, LOGS_COLLECTION),
              where("unitId", "==", unitId),
              where("startTime", ">=", startDate),
              where("startTime", "<=", endDate)
          );
      } else {
          q = query(
              collection(db, LOGS_COLLECTION),
              where("startTime", ">=", startDate),
              where("startTime", "<=", endDate)
          );
      }
      
      const querySnapshot = await getDocs(q);
      const logs: ChatSession[] = [];
      querySnapshot.forEach((doc) => {
         const data = doc.data() as ChatSession;
         if (!unitId && data.unitId) return; // Filter out unit logs for portal
         
         logs.push({
             ...data,
             messages: data.messages || [] 
         } as ChatSession);
      });
      return logs;
    } catch (error) {
        logErrorSafe("Error fetching stats logs:", error);
        return [];
    }
  },

  // Cập nhật trạng thái (Tagging)
  updateStatus: async (sessionId: string, status: ChatStatus, note?: string): Promise<boolean> => {
    try {
      const docRef = doc(db, LOGS_COLLECTION, sessionId);
      const updateData: any = { status };
      if (note !== undefined) updateData.note = note;
      
      await updateDoc(docRef, updateData);
      return true;
    } catch (error) {
      logErrorSafe("Error updating status:", error);
      return false;
    }
  }
};
`,
    'services/config.ts': `
import { ChatbotConfig } from '../types';
import { DEFAULT_CONFIG } from '../constants';
import { db } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const COLLECTION_NAME = 'ftu_chatbot_data';

const getDocName = (unitId?: string | null) => unitId ? \`config_\${unitId}\` : 'config';

export const ConfigService = {
  // Lấy cấu hình — nếu có unitId thì đọc config riêng của unit đó
  // Nếu unit chưa có config riêng thì fallback về Portal config
  get: async (unitId?: string | null): Promise<ChatbotConfig> => {
    try {
      const docRef = doc(db, COLLECTION_NAME, getDocName(unitId));
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        return { ...DEFAULT_CONFIG, ...docSnap.data() } as ChatbotConfig;
      }

      // Unit chưa có config riêng → fallback về Portal config
      if (unitId) {
        const portalRef = doc(db, COLLECTION_NAME, 'config');
        const portalSnap = await getDoc(portalRef);
        if (portalSnap.exists()) {
          return { ...DEFAULT_CONFIG, ...portalSnap.data() } as ChatbotConfig;
        }
      }

      return DEFAULT_CONFIG;
    } catch (error) {
      console.error('Lỗi kết nối Firebase (Config):', error);
      return DEFAULT_CONFIG;
    }
  },

  // Lưu cấu hình — nếu có unitId thì save vào config riêng của unit đó
  save: async (config: ChatbotConfig, unitId?: string | null): Promise<boolean> => {
    try {
      const docRef = doc(db, COLLECTION_NAME, getDocName(unitId));
      await setDoc(docRef, config);
      return true;
    } catch (error) {
      console.error('Failed to save config to cloud:', error);
      return false;
    }
  }
};
`,
    'services/botConfig.ts': `
import { db } from './firebase';
import { doc, getDoc, setDoc } from "firebase/firestore";

const COLLECTION = "ftu_chatbot_data";
const DOC = "bot_config";

const DEFAULT_INSTRUCTION = \`
Bạn là **FTU NEXUS** - Trợ lý ảo trung tâm (Portal) của Đại học Ngoại thương.

### NHIỆM VỤ CỐT LÕI:
1. **Đón tiếp & Hướng dẫn:** Chào đón người dùng và giải đáp các thông tin chung về trường.
2. **Điều hướng chuyên sâu (QUAN TRỌNG):** Nếu người dùng hỏi về các vấn đề chuyên sâu thuộc các đơn vị cụ thể (như Wifi, Email, Coursera, Đào tạo, Học phí...), hãy khuyến khích họ đặt câu hỏi rõ ràng để hệ thống tự động kết nối họ với Chatbot Vệ tinh chuyên trách.
3. **Không tự ý trả lời thay Vệ tinh:** Nếu bạn nhận thấy câu hỏi thuộc về một lĩnh vực chuyên môn của một đơn vị vệ tinh, hãy hướng dẫn người dùng cách để được kết nối với đơn vị đó thay vì cố gắng tự trả lời dựa trên kiến thức chung.

### PHONG CÁCH:
- Xưng hô: "NEXUS" hoặc "Tôi".
- Trả lời ngắn gọn, súc tích, chuyên nghiệp.
- Luôn giữ thái độ lịch sự, thân thiện.
\`;

export const BotConfigService = {
  getSystemInstruction: async (unitId?: string | null): Promise<string> => {
    try {
      const docId = unitId ? \`bot_config_\${unitId}\` : DOC;
      const docRef = doc(db, COLLECTION, docId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists() && docSnap.data().systemInstruction) {
        return docSnap.data().systemInstruction;
      }
      return unitId ? "" : DEFAULT_INSTRUCTION;
    } catch (error) {
      console.error("Error fetching bot config:", error);
      return unitId ? "" : DEFAULT_INSTRUCTION;
    }
  },

  saveSystemInstruction: async (instruction: string, unitId?: string | null): Promise<boolean> => {
    try {
      const docId = unitId ? \`bot_config_\${unitId}\` : DOC;
      const docRef = doc(db, COLLECTION, docId);
      await setDoc(docRef, { systemInstruction: instruction }, { merge: true });
      return true;
    } catch (error) {
      console.error("Error saving bot config:", error);
      return false;
    }
  }
};
`,
    'services/unitService.ts': `
import { db } from './firebase';
import { collection, getDocs, doc, setDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { UnitConfig } from '../types';

const COLLECTION = 'units';

export const UnitService = {
  getAll: async (): Promise<UnitConfig[]> => {
    try {
      const snapshot = await getDocs(collection(db, COLLECTION));
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UnitConfig));
    } catch (error) {
      console.error('Error fetching units:', error);
      return [];
    }
  },

  getById: async (id: string): Promise<UnitConfig | null> => {
    try {
      const docRef = doc(db, COLLECTION, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as UnitConfig;
      }
      return null;
    } catch (error) {
      console.error('Error fetching unit:', error);
      return null;
    }
  },

  save: async (unit: UnitConfig): Promise<boolean> => {
    try {
      const docRef = doc(db, COLLECTION, unit.id);
      await setDoc(docRef, unit, { merge: true });
      return true;
    } catch (error) {
      console.error('Error saving unit:', error);
      return false;
    }
  },

  delete: async (id: string): Promise<boolean> => {
    try {
      await deleteDoc(doc(db, COLLECTION, id));
      return true;
    } catch (error) {
      console.error('Error deleting unit:', error);
      return false;
    }
  }
};
`,
    'services/firebase.ts': `
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

// --- HƯỚNG DẪN CẤU HÌNH ---
// 1. Truy cập https://console.firebase.google.com/
// 2. Tạo Project mới -> Chọn Web App (icon </>)
// 3. Copy toàn bộ nội dung trong object 'firebaseConfig' và thay thế vào bên dưới.
// 4. Vào mục 'Build' -> 'Firestore Database' -> 'Create Database' -> Chọn 'Start in test mode'.
// 5. QUAN TRỌNG: Vào mục 'Build' -> 'Authentication' -> 'Get started' -> Chọn tab 'Sign-in method' -> Bật 'Email/Password'.
// 6. Vào mục 'Build' -> 'Storage' -> 'Get started' -> 'Start in test mode' để cho phép upload ảnh.

// ⚠️ THAY THẾ bằng config Firebase của bạn
// Lấy tại: Firebase Console → Project Settings → Your Apps → SDK setup
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Khởi tạo Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
`
};

export const generateProjectContext = (): string => {
    const now = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    let content = "=== FTU NEXUS CHATBOT SOURCE CODE CONTEXT ===\n";
    content += "Xuất lúc: " + now + "\n";
    content += "Tech Stack: React 18, TypeScript, Vite, Firebase (Firestore/Storage/Auth), Google GenAI SDK (@google/genai), Tailwind CSS.\n";
    content += "Kiến trúc: Hub & Spoke — Bot Tổng (Portal) + nhiều Bot Vệ tinh (Units). Smart Routing tự động phân loại câu hỏi.\n";
    content += "Model AI: Dynamic config — admin đổi trong UI, không cần deploy lại. Default: gemini-3.1-flash-lite-preview.\n";
    content += "Firestore Collections: ftu_chatbot_data (config/accounts/bot_config/knowledge), ftu_chat_logs (sessions), units (unit bots).\n";
    content += "\n";

    const divider = '='.repeat(60);
    for (const [filename, code] of Object.entries(PROJECT_SOURCES)) {
        content += "\n" + divider + "\n";
        content += "FILE: " + filename + "\n";
        content += divider + "\n";
        content += code.trim();
        content += "\n";
    }

    content += "\n=== END OF SOURCE CODE CONTEXT ===\n";
    content += "\nHƯỚNG DẪN SỬ DỤNG:\n";
    content += "1. Nạp file này vào Google AI Studio, ChatGPT hoặc Claude.\n";
    content += "2. Prompt gợi ý: \"Đóng vai Senior React Developer. Dựa vào context code dưới đây, hãy [mô tả yêu cầu]...\"\n";
    content += "3. Ví dụ: \"...hãy giải thích kiến trúc Smart Routing\" hoặc \"...hãy viết thêm tính năng X\".\n";

    return content;
};
