import React from 'react';
import { SidebarLink, StarterPrompt, ThemePreset, ChatbotConfig } from './types';

export const COLORS = {
  techBlue: '#1E3A8A',
  ftuRed: '#C41E3A',
};

export const UI_CONFIG_VERSION = '3.3.0'; 

export const FONT_OPTIONS = [
  'Inter, sans-serif',
  'Roboto, sans-serif',
  'Open Sans, sans-serif',
  'Lato, sans-serif',
  'Montserrat, sans-serif',
  'Source Sans Pro, sans-serif',
  'Arial, sans-serif',
  'Times New Roman, serif',
];

export const THEME_PRESETS: ThemePreset[] = [

  // ── NHÓM 1: FTU PORTAL ──────────────────────────────────────────
  {
    id: 'ftu_official',
    name: '🔴 FTU Official',
    primary: '#C41E3A',
    secondary: '#8B0000',
    background: 'linear-gradient(135deg, #B71C1C 0%, #C41E3A 100%)',
    sidebarBackground: 'linear-gradient(180deg, #8B0000 0%, #B71C1C 100%)',
    bodyBackground: '#FDFBF7',
    sidebarTextColor: '#FFFFFF',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'nexus_tech',
    name: '⚫ NEXUS Tech',
    primary: '#0F172A',
    secondary: '#1E293B',
    background: 'linear-gradient(135deg, #0F172A 0%, #334155 100%)',
    sidebarBackground: '#0F172A',
    bodyBackground: '#F8FAFC',
    sidebarTextColor: '#E2E8F0',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'golden_hour',
    name: '🟡 FTU Gold',
    primary: '#B45309',
    secondary: '#78350F',
    background: 'linear-gradient(135deg, #B45309 0%, #D97706 100%)',
    sidebarBackground: 'linear-gradient(135deg, #78350F 0%, #B45309 100%)',
    bodyBackground: '#FFFBEB',
    sidebarTextColor: '#FFF7ED',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'tet_holiday',
    name: '🎆 Tết An Khang',
    primary: '#D70018',
    secondary: '#FACC15',
    background: 'linear-gradient(90deg, #ED1C24 0%, #C40016 100%)',
    sidebarBackground: 'linear-gradient(180deg, #C40016 0%, #90000E 100%)',
    bodyBackground: '#FFFCEB',
    sidebarTextColor: '#FFFFFF',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },

  // ── NHÓM 2: CÔNG NGHỆ THÔNG TIN ─────────────────────────────────
  {
    id: 'cntt_blue',
    name: '🔵 CNTT - Xanh Dương',
    primary: '#1D4ED8',
    secondary: '#1E3A8A',
    background: 'linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 100%)',
    sidebarBackground: 'linear-gradient(180deg, #1E3A8A 0%, #1D4ED8 100%)',
    bodyBackground: '#EFF6FF',
    sidebarTextColor: '#FFFFFF',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'tech_cyan',
    name: '🩵 Hệ thống - Cyan',
    primary: '#0E7490',
    secondary: '#164E63',
    background: 'linear-gradient(135deg, #164E63 0%, #0E7490 100%)',
    sidebarBackground: 'linear-gradient(180deg, #164E63 0%, #0891B2 100%)',
    bodyBackground: '#ECFEFF',
    sidebarTextColor: '#FFFFFF',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'tech_indigo',
    name: '🔷 Kỹ thuật số - Indigo',
    primary: '#4338CA',
    secondary: '#312E81',
    background: 'linear-gradient(135deg, #312E81 0%, #4338CA 100%)',
    sidebarBackground: 'linear-gradient(180deg, #312E81 0%, #4338CA 100%)',
    bodyBackground: '#EEF2FF',
    sidebarTextColor: '#FFFFFF',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },

  // ── NHÓM 3: ĐÀO TẠO & HỌC THUẬT ────────────────────────────────
  {
    id: 'education_green',
    name: '🟢 Đào tạo - Xanh Lá',
    primary: '#15803D',
    secondary: '#14532D',
    background: 'linear-gradient(135deg, #14532D 0%, #15803D 100%)',
    sidebarBackground: 'linear-gradient(180deg, #14532D 0%, #16A34A 100%)',
    bodyBackground: '#F0FDF4',
    sidebarTextColor: '#FFFFFF',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'academic_teal',
    name: '🌿 Học thuật - Teal',
    primary: '#0F766E',
    secondary: '#134E4A',
    background: 'linear-gradient(135deg, #134E4A 0%, #0F766E 100%)',
    sidebarBackground: 'linear-gradient(180deg, #134E4A 0%, #0F766E 100%)',
    bodyBackground: '#F0FDFA',
    sidebarTextColor: '#CCFBF1',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'research_purple',
    name: '🔬 Nghiên cứu - Tím',
    primary: '#7C3AED',
    secondary: '#4C1D95',
    background: 'linear-gradient(135deg, #4C1D95 0%, #7C3AED 100%)',
    sidebarBackground: 'linear-gradient(180deg, #4C1D95 0%, #6D28D9 100%)',
    bodyBackground: '#F5F3FF',
    sidebarTextColor: '#EDE9FE',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },

  // ── NHÓM 4: TÀI CHÍNH & HÀNH CHÍNH ─────────────────────────────
  {
    id: 'finance_amber',
    name: '🟠 Tài chính - Hổ phách',
    primary: '#D97706',
    secondary: '#92400E',
    background: 'linear-gradient(135deg, #92400E 0%, #D97706 100%)',
    sidebarBackground: 'linear-gradient(180deg, #92400E 0%, #D97706 100%)',
    bodyBackground: '#FFFBEB',
    sidebarTextColor: '#FEF3C7',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'admin_slate',
    name: '🔘 Hành chính - Slate',
    primary: '#475569',
    secondary: '#1E293B',
    background: 'linear-gradient(135deg, #1E293B 0%, #475569 100%)',
    sidebarBackground: 'linear-gradient(180deg, #1E293B 0%, #334155 100%)',
    bodyBackground: '#F8FAFC',
    sidebarTextColor: '#E2E8F0',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },

  // ── NHÓM 5: CÔNG TÁC SINH VIÊN & ĐOÀN THỂ ──────────────────────
  {
    id: 'student_orange',
    name: '🟧 Sinh viên - Cam',
    primary: '#EA580C',
    secondary: '#7C2D12',
    background: 'linear-gradient(135deg, #9A3412 0%, #EA580C 100%)',
    sidebarBackground: 'linear-gradient(180deg, #7C2D12 0%, #C2410C 100%)',
    bodyBackground: '#FFF7ED',
    sidebarTextColor: '#FFEDD5',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'youth_pink',
    name: '🩷 Đoàn thể - Hồng',
    primary: '#BE185D',
    secondary: '#831843',
    background: 'linear-gradient(135deg, #831843 0%, #BE185D 100%)',
    sidebarBackground: 'linear-gradient(180deg, #831843 0%, #BE185D 100%)',
    bodyBackground: '#FDF2F8',
    sidebarTextColor: '#FCE7F3',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },

  // ── NHÓM 6: HỢP TÁC QUỐC TẾ & ĐỐI NGOẠI ───────────────────────
  {
    id: 'international_blue',
    name: '🌐 Hợp tác Quốc tế - Xanh',
    primary: '#0369A1',
    secondary: '#0C4A6E',
    background: 'linear-gradient(135deg, #0C4A6E 0%, #0369A1 100%)',
    sidebarBackground: 'linear-gradient(180deg, #0C4A6E 0%, #0284C7 100%)',
    bodyBackground: '#F0F9FF',
    sidebarTextColor: '#E0F2FE',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'diplomacy_navy',
    name: '🏛️ Đối ngoại - Navy',
    primary: '#1E3A5F',
    secondary: '#0F2340',
    background: 'linear-gradient(135deg, #0F2340 0%, #1E3A5F 100%)',
    sidebarBackground: 'linear-gradient(180deg, #0F2340 0%, #1E3A5F 100%)',
    bodyBackground: '#F0F4F8',
    sidebarTextColor: '#CBD5E1',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },

  // ── NHÓM 7: CÁC ĐƠN VỊ KHÁC ─────────────────────────────────────
  {
    id: 'library_brown',
    name: '📚 Thư viện - Nâu',
    primary: '#92400E',
    secondary: '#451A03',
    background: 'linear-gradient(135deg, #451A03 0%, #92400E 100%)',
    sidebarBackground: 'linear-gradient(180deg, #451A03 0%, #78350F 100%)',
    bodyBackground: '#FEFCE8',
    sidebarTextColor: '#FEF9C3',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'health_green',
    name: '🏥 Y tế - Xanh Mint',
    primary: '#059669',
    secondary: '#064E3B',
    background: 'linear-gradient(135deg, #064E3B 0%, #059669 100%)',
    sidebarBackground: 'linear-gradient(180deg, #064E3B 0%, #047857 100%)',
    bodyBackground: '#ECFDF5',
    sidebarTextColor: '#D1FAE5',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
  {
    id: 'sport_lime',
    name: '⚽ Thể thao - Lime',
    primary: '#4D7C0F',
    secondary: '#1A2E05',
    background: 'linear-gradient(135deg, #1A2E05 0%, #4D7C0F 100%)',
    sidebarBackground: 'linear-gradient(180deg, #1A2E05 0%, #3F6212 100%)',
    bodyBackground: '#F7FEE7',
    sidebarTextColor: '#ECFCCB',
    fontFamily: 'Inter, sans-serif',
    headerFontFamily: 'Inter, sans-serif',
  },
];

export const SIDEBAR_LINKS: SidebarLink[] = [
  { id: 'qldt', label: 'Phòng Quản lý Đào tạo', url: 'https://qldt.ftu.edu.vn', icon: '🏫', subtitle: 'Tín chỉ, Lịch thi, Điểm' },
  { id: 'ctsv', label: 'Công tác Sinh viên', url: 'https://ctsv.ftu.edu.vn', icon: 'users', subtitle: 'Rèn luyện & Học bổng' },
  { id: 'tuyensinh', label: 'Cổng Tuyển sinh', url: 'https://tuyensinh.ftu.edu.vn', icon: '🎓', subtitle: 'Đại học & Sau ĐH' },
  { id: 'elearning', label: 'Hệ thống E-learning', url: 'https://elearning.ftu.edu.vn', icon: '💻', subtitle: 'LMS & Học liệu số' },
  { id: 'contact', label: 'Danh bạ Đơn vị', url: 'https://ftu.edu.vn/lien-he', icon: '📞', subtitle: 'Các Khoa/Viện/Phòng' },
];

export const STARTER_PROMPTS: StarterPrompt[] = [
  { id: 'email', text: 'Quên mật khẩu Email sinh viên', icon: '📧' },
  { id: 'wifi', text: 'Hướng dẫn kết nối Wifi FTU', icon: '📶' },
  { id: 'hocphi', text: 'Hạn đóng học phí kỳ này', icon: '💰' },
  { id: 'lichthi', text: 'Xem lịch thi ở đâu?', icon: '📅' },
];

export const DEFAULT_CONFIG: ChatbotConfig = {
  position: 'right',
  theme: 'glass',
  primaryColor: '#C41E3A', 
  secondaryColor: '#8B0000',
  headerBackground: 'linear-gradient(135deg, #B71C1C 0%, #C41E3A 100%)', 
  sidebarBackground: 'linear-gradient(180deg, #8B0000 0%, #B71C1C 100%)',
  bodyBackground: '#FDFBF7',
  sidebarTextColor: '#FFFFFF',
  botName: 'FTU NEXUS Portal', 
  botAvatar: '', 
  widgetIcon: 'ftu_logo', 
  sidebarLinks: SIDEBAR_LINKS.map((l, i) => ({ ...l, id: i.toString() })),
  starterPrompts: STARTER_PROMPTS,
  sidebarFontFamily: 'Inter, sans-serif',
  chatFontFamily: 'Inter, sans-serif',
  headerFontFamily: 'Inter, sans-serif',
  notificationStyle: {
    textColor: '#ffffff',
    backgroundColor: '#8B0000',
    fontFamily: 'Inter, sans-serif',
    fontSize: '11px',
    icon: 'megaphone', 
  },
  notifications: [
    {
      id: '1',
      content: 'FTU NEXUS Portal: Hệ thống hỗ trợ & Điều phối thông tin tập trung.',
      startTime: new Date().toISOString().slice(0, 16),
      endTime: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16),
      isActive: true
    }
  ],
  // ── Model mặc định — admin có thể đổi trong Admin Panel → Bot Settings ──
  // Khi Firestore chưa có config hoặc field bị thiếu, các giá trị này được dùng
  // Tài liệu: https://ai.google.dev/gemini-api/docs/models
  // Cập nhật lần cuối: 2026-03-16
  modelPrimary:  'gemini-3.1-flash-lite-preview',  // Bot trả lời chính
  modelFast:     'gemini-3.1-flash-lite-preview',  // Smart Routing (phân loại câu hỏi)
  modelFallback: 'gemini-3.1-pro-preview',         // Dự phòng khi modelPrimary lỗi
};

export const ICONS = {
  Gear: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 animate-spin-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ animationDuration: '8s' }}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  ),
  Shield: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
  Chat: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  ),
  Support: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M5.636 5.636l3.536 3.536m0 5.656l-3.536 3.536M9.172 9.172a4 4 0 115.656 5.656 4 4 0 01-5.656-5.656z" />
    </svg>
  ),
  Send: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
      <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
    </svg>
  ),
  Menu: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  ),
  Close: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
  ChevronLeft: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
    </svg>
  ),
  ChevronRight: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
    </svg>
  ),
  Lock: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  ),
  Unlock: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
    </svg>
  ),
  Key: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
    </svg>
  ),
  Trash: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  ),
  Edit: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  ),
  Bell: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path fillRule="evenodd" clipRule="evenodd" d="M5.26517 11C5.26517 7.53469 7.95713 4.69494 11.3631 4.51274C11.3838 4.22384 11.6247 4 11.9168 4C12.209 4 12.4499 4.22384 12.4706 4.51274C15.8765 4.69494 18.5685 7.53469 18.5685 11V13.8415C18.5685 14.242 18.7276 14.626 19.0108 14.9092L19.5685 15.4669V16.25H4.26517V15.4669L4.82283 14.9092C5.10606 14.626 5.26517 14.242 5.26517 13.8415V11ZM11.9168 19.25C13.1595 19.25 14.1668 18.2426 14.1668 17H9.66684C9.66684 18.2426 10.6742 19.25 11.9168 19.25Z" fill="currentColor"/>
    </svg>
  ),
  Megaphone: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C10.3431 2 9 3.34315 9 5C9 6.65685 10.3431 8 12 8V2Z" />
      <path d="M14 2C15.6569 2 17 3.34315 17 5C17 6.65685 15.6569 8 14 8V2Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M12 10.5C14.195 10.5 16.1437 11.238 17.6534 12.4571C17.8732 12.6346 18 12.9069 18 13.1903V17.0764C18 17.797 17.1897 18.2163 16.6033 17.8009C15.3411 16.9069 13.7663 16.3323 12.0493 16.223L12 22L10 21V16.126C6.42571 15.8239 3.51866 13.2355 2.61251 9.8739C2.4789 9.37817 2.8533 8.87817 3.3667 8.87817H6.55086C7.03923 8.87817 7.44738 9.25438 7.48777 9.7423C7.57551 10.8021 8.24831 11.7011 9.17772 12.1276C9.32393 10.3721 10.3732 8.85526 11.8394 8.08373C11.1398 8.02867 10.4287 8 9.70711 8H16.2929C15.5713 8 14.8602 8.02867 14.1606 8.08373C15.6268 8.85526 16.6761 10.3721 16.8223 12.1276C17.7517 11.7011 18.4245 10.8021 18.5122 9.7423C18.5526 9.25438 18.9608 8.87817 19.4491 8.87817H22.6333C23.1467 8.87817 23.5211 9.37817 23.3875 9.8739C22.4813 13.2355 19.5743 15.8239 16 16.126V21L14 22L13.9507 16.223C13.313 16.2635 12.6646 16.3562 12.0162 16.4952L12 16.5C11.9946 16.5 11.9892 16.5 11.9838 16.5C11.3354 16.3611 10.687 16.2683 10.0493 16.2279L10 16.126V10.5H12Z" />
    </svg>
  ),
  Bolt: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" clipRule="evenodd" d="M14.6154 3H9.61538C9.12265 3 8.7054 3.35698 8.62536 3.84439L7.12536 12.8444C7.04231 13.3427 7.42767 13.8077 7.93308 13.8077H11.5385V20.3077C11.5385 20.9493 12.2965 21.2882 12.7723 20.8587L18.7723 15.3587C19.1837 14.9815 18.9157 14.3077 18.3592 14.3077H14.3846V4.5C14.3846 3.67157 13.713 3 12.8846 3H14.6154Z" />
    </svg>
  ),
  Star: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
    </svg>
  ),
  InfoSolid: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12ZM12 17.75C12.4142 17.75 12.75 17.4142 12.75 17V11C12.75 10.5858 12.4142 10.25 12 10.25C11.5858 10.25 11.25 10.5858 11.25 11V17C11.25 17.4142 11.5858 17.75 12 17.75ZM12 7C12.5523 7 13 7.44772 13 8C13 8.55228 12.5523 9 12 9C11.4477 9 11 8.55228 11 8C11 7.44772 11.4477 7 12 7Z" />
    </svg>
  ),
  Palette: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
    </svg>
  ),
  Save: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
    </svg>
  ),
  Brain: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
    </svg>
  ),
  Database: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
    </svg>
  ),
  CloudUpload: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
    </svg>
  ),
  FileText: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  Lightbulb: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
        <path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464A1 1 0 106.464 5.05l-.707-.707a1 1 0 00-1.414 1.414l.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1h4v1a2 2 0 11-4 0zM12 14c.015-.34.208-.646.477-.859a4 4 0 10-4.954 0c.27.213.462.519.476.859h4.002z" />
    </svg>
  ),
  Plus: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  ),
  ChartBar: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  Sliders: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
    </svg>
  ),
  Layers: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  ),
  Globe: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
    </svg>
  ),
  Link: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  ),
  Code: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  ),
  Refresh: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  ),
  Chart: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  ),
  Copy: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  ),
  Search: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  ),
  Zap: () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  ),
};
