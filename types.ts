export type Role = 'user' | 'assistant' | 'tool';

export interface Message {
  role: Role;
  content: string;
  timestamp: Date;
  feedback?: 'like' | 'dislike';
  senderName?: string; 
  avatar?: string;
  unitId?: string; // Thêm dòng này để lưu vết Bot nào đang xử lý     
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
  modelOverride?: string;
  
  bubbleType?: 'logo' | 'custom' | 'icon';
  bubbleCustomUrl?: string;
  bubbleColor?: string;
  welcomeMessage?: string;
  unitFocus?: string;
  customGreeting?: string;
  hasPulse?: boolean;
  hasShadow?: boolean;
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
  rootUnitId?: string | null;
  involvedUnitIds?: string[];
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

export interface AutoSyncConfig {
  enabled: boolean;
  sourceUrl: string;
  lastSyncedAt: string | null;
  status: 'idle' | 'syncing' | 'success' | 'error';
  error?: string;
}

// ── API Key với tên gợi nhớ ──
export interface ApiKeyItem {
  label: string;  // "FTU NEXUS", "FTU NEXUS 1"...
  key: string;    // "AIzaSy..."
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
  welcomeGreeting?: string;
  sidebarLinks: SidebarLink[];
  starterPrompts: StarterPrompt[];

  sidebarLogoUrl?: string;
  sidebarTitle?: string;
  sidebarSubtitle?: string;
  
  notificationStyle: NotificationStyle;
  notifications: NotificationItem[];
  
  sidebarFontFamily: string;
  chatFontFamily: string;
  headerFontFamily?: string;

  // ── Gemini API Keys ────────────────────────────────────────────────
  geminiApiKey?: string;          // [LEGACY] backward compatible
  geminiApiKeys?: string[];       // [LEGACY] backward compatible
  geminiKeyPool?: ApiKeyItem[];   // [NEW] Key pool với tên

  // ── Model Config ──────────────────────────────────────────────────
  modelPrimary?: string;
  modelFast?: string;
  modelFallback?: string;
  
  autoSync?: AutoSyncConfig;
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

export type EmbedSize = 'compact' | 'standard' | 'large' | null;
