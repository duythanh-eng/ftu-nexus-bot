import { useToast } from './Toast';
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ICONS, THEME_PRESETS, DEFAULT_CONFIG, FONT_OPTIONS } from '../constants';
import { Account, AccountRole, ChatbotConfig, SidebarLink, StarterPrompt, NotificationItem, UnitConfig } from '../types';
import Tooltip from './Tooltip';
import BotSettings from './BotSettings';
import KnowledgeBase from './KnowledgeBase';
import ChatHistory from './ChatHistory';
import TrainingCenter from './TrainingCenter';
import StatisticsPanel from './StatisticsPanel';
import ChatbotDemoWidget from './ChatbotDemoWidget';
import UnitManager from './UnitManager';
import DeveloperTools from './DeveloperTools';
import { UnitService } from '../services/unitService';

interface AdminPanelProps {
  currentUser: Account;
  accounts: Account[];
  onAddAccount: (acc: Account, password?: string) => void;
  onUpdateAccount: (id: string, data: Partial<Account>) => void;
  onToggleLock: (id: string) => void;
  onResetPassword: (id: string, newPassword?: string) => void;
  onUpdatePermissions: (id: string, permissions: string[]) => void;
  onDeleteAccount: (id: string) => void;
  config: ChatbotConfig;
  onUpdateConfig: (config: ChatbotConfig) => void;
  onSaveConfig: () => void;
  onBack: () => void;
  onClose?: () => void;
  isUnitMode?: boolean;
  unitId?: string | null;
}

type AdminMenu = 'logs' | 'stats' | 'training' | 'ui' | 'users' | 'links' | 'prompts' | 'notifications' | 'ai_data' | 'live_agent' | 'developer' | 'units';

const PERMISSIONS: { id: AdminMenu | string; label: string }[] = [
  { id: 'logs', label: 'Lịch sử hội thoại' },
  { id: 'stats', label: 'Xem Báo cáo số liệu' },
  { id: 'live_agent', label: 'Tư vấn trực tuyến (Live Chat)' },
  { id: 'training', label: 'Huấn luyện & Phản hồi' },
  { id: 'ui', label: 'Cấu hình Giao diện' },
  { id: 'ai_data', label: 'Quản lý AI & Dữ liệu' },
  { id: 'units', label: 'Quản lý Vệ tinh (Sub-bots)' },
  { id: 'users', label: 'Quản lý Tài khoản' },
  { id: 'notifications', label: 'Quản lý Thông báo' },
  { id: 'links', label: 'Menu Tiện ích' },
  { id: 'prompts', label: 'Câu hỏi gợi ý' },
  { id: 'developer', label: 'Developer Console' },
];

type AdminGroup = { id: string; label: string; items: AdminMenu[]; icon: React.ReactNode };

const MENU_GROUPS: AdminGroup[] = [
  { id: 'group_monitoring', label: 'GIÁM SÁT & PHÂN TÍCH', items: ['stats', 'logs', 'live_agent'], icon: <ICONS.ChartBar /> },
  { id: 'group_training', label: 'HUẤN LUYỆN CHATBOT', items: ['training', 'ai_data', 'units'], icon: <ICONS.Brain /> },
  { id: 'group_operations', label: 'VẬN HÀNH & CẤU HÌNH', items: ['ui', 'users', 'notifications', 'links', 'prompts', 'developer'], icon: <ICONS.Sliders /> },
];

const NOTIFICATION_ICONS_OPTIONS = [
  { id: 'bell', label: 'Chuông', component: <ICONS.Bell /> },
  { id: 'megaphone', label: 'Loa', component: <ICONS.Megaphone /> },
  { id: 'bolt', label: 'Sét', component: <ICONS.Bolt /> },
  { id: 'star', label: 'Sao', component: <ICONS.Star /> },
  { id: 'info', label: 'Tin tức', component: <ICONS.InfoSolid /> },
];

const ICON_LIBRARY: Record<string, string[]> = {
  'Giáo dục & Trường học': ['🏫', '🎓', '📚', '🎒', '✏️', '📝', '📖', '🔬', '🧪', '🧬', '📐', '🎨', '🏆', '🥇', '📜', '👨‍🎓', '👩‍🎓'],
  'Công nghệ & IT': ['💻', '🖥️', '⌨️', '🖱️', '📱', '📡', '📶', '🌐', '☁️', '🔒', '🔑', '⚙️', '🔧', '📧', '💾', '🤖', '🔋'],
  'Tài chính & Hành chính': ['💰', '💸', '💳', '🏦', '💲', '🧾', '📂', '📁', '🗂️', '📊', '📈', '📋', '📅', '📆', '📌', '📎', '🏢'],
  'Liên hệ & Xã hội': ['📞', '☎️', '📠', '💬', '🗨️', '📢', '🔔', '👍', '❤️', '👥', '🤝', '🌍', '🌎', '📍', '🗺️', '🏠', '🚌'],
  'Đời sống & Tiện ích': ['⚽', '🏀', '🎵', '🎤', '🎬', '💊', '🚑', '🍽️', '☕', '🎁', '🛒', '💡', '⏰', '🕶️', '👕', '🚲', '🚀'],
};

const suggestIconFromLabel = (label: string): string | null => {
  const lower = label.toLowerCase();
  const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const norm = normalize(label);

  const mapping: Record<string, string> = {
    'học': '📚', 'thi': '✍️', 'đào tạo': '🎓', 'dao tao': '🎓',
    'tuyển sinh': '📢', 'tuyen sinh': '📢',
    'điểm': '💯', 'diem': '💯',
    'tín chỉ': '📝', 'tin chi': '📝',
    'tốt nghiệp': '🎓', 'tot nghiep': '🎓',
    'bằng': '📜', 'bang cap': '📜',
    'thư viện': '📖', 'thu vien': '📖',
    'khảo thí': '📝', 'khao thi': '📝',
    'lịch': '📅', 'lich hoc': '📅', 'lich thi': '📅',
    'phòng': '🏢', 'phong': '🏢',
    'khoa': '🏫', 'viện': '🏛️', 'vien': '🏛️',
    'trường': '🏫', 'truong': '🏫',
    'sinh viên': '👨‍🎓', 'sinh vien': '👨‍🎓',
    'giảng viên': '👨‍🏫', 'giang vien': '👨‍🏫',
    'chương trình': '📋', 'chuong trinh': '📋',
    'môn học': '📗', 'mon hoc': '📗',
    'kết quả': '📊', 'ket qua': '📊',
    'web': '🌐', 'website': '🌐', 'portal': '🌐', 'cổng': '🚪',
    'mạng': '📶', 'mang': '📶',
    'wifi': '📶', 'internet': '🌐',
    'email': '📧', 'mail': '📧', 'gmail': '📧',
    'app': '📱', 'ứng dụng': '📱', 'ung dung': '📱',
    'tài khoản': '🆔', 'tai khoan': '🆔',
    'mật khẩu': '🔒', 'mat khau': '🔒', 'password': '🔒',
    'hệ thống': '⚙️', 'he thong': '⚙️',
    'phần mềm': '💻', 'phan mem': '💻',
    'elearning': '💻', 'e-learning': '💻',
    'lms': '💻', 'teams': '👥', 'zoom': '📹',
    'online': '🌐', 'trực tuyến': '🌐', 'truc tuyen': '🌐',
    'cntt': '💻', 'it ': '💻', 'công nghệ': '💻', 'cong nghe': '💻',
    'server': '🖥️', 'máy chủ': '🖥️', 'may chu': '🖥️',
    'bảo mật': '🔐', 'bao mat': '🔐',
    'phí': '💰', 'phi': '💰',
    'tiền': '💸', 'tien': '💸',
    'nộp': '💳', 'nop': '💳',
    'ngân hàng': '🏦', 'ngan hang': '🏦',
    'tài chính': '💰', 'tai chinh': '💰',
    'học phí': '💳', 'hoc phi': '💳',
    'học bổng': '🏆', 'hoc bong': '🏆',
    'lương': '💵', 'luong': '💵',
    'kế toán': '🧾', 'ke toan': '🧾',
    'thanh toán': '💳', 'thanh toan': '💳',
    'hóa đơn': '🧾', 'hoa don': '🧾',
    'liên hệ': '📞', 'lien he': '📞',
    'hotline': '☎️', 'điện thoại': '📱', 'dien thoai': '📱',
    'địa chỉ': '📍', 'dia chi': '📍',
    'map': '🗺️', 'bản đồ': '🗺️', 'ban do': '🗺️',
    'facebook': '📘', 'fanpage': '👍', 'fb': '📘',
    'youtube': '▶️', 'tiktok': '🎵',
    'zalo': '💬', 'telegram': '✈️',
    'group': '👥', 'nhóm': '👥', 'nhom': '👥',
    'văn phòng': '🏢', 'van phong': '🏢',
    'hành chính': '📋', 'hanh chinh': '📋',
    'đăng ký': '📝', 'dang ky': '📝',
    'hồ sơ': '📂', 'ho so': '📂',
    'giấy tờ': '📄', 'giay to': '📄',
    'thủ tục': '📋', 'thu tuc': '📋',
    'biểu mẫu': '📋', 'bieu mau': '📋',
    'quy định': '📜', 'quy dinh': '📜',
    'xe': '🚌', 'bus': '🚌',
    'ký túc': '🏠', 'ky tuc': '🏠', 'ký túc xá': '🏠', 'ky tuc xa': '🏠',
    'y tế': '💊', 'y te': '💊', 'sức khỏe': '🩺', 'suc khoe': '🩺',
    'thể thao': '⚽', 'the thao': '⚽',
    'clb': '🎯', 'câu lạc bộ': '🎯', 'cau lac bo': '🎯',
    'đoàn': '🚩', 'doan': '🚩',
    'hội sinh viên': '🤝', 'hoi sinh vien': '🤝',
    'hội': '🤝', 'hoi': '🤝',
    'căng tin': '🍽️', 'cang tin': '🍽️',
    'tin tức': '📰', 'tin tuc': '📰',
    'thông báo': '🔔', 'thong bao': '🔔',
    'sự kiện': '🎉', 'su kien': '🎉', 'event': '🎉',
    'tuyển dụng': '💼', 'tuyen dung': '💼', 'việc làm': '💼', 'viec lam': '💼',
    'nghiên cứu': '🔬', 'nghien cuu': '🔬',
    'hỗ trợ': '🆘', 'ho tro': '🆘', 'support': '🆘',
    'hướng dẫn': '📖', 'huong dan': '📖', 'faq': '❓',
    'liên kết': '🔗', 'lien ket': '🔗',
    'download': '⬇️', 'tải': '⬇️', 'tai ve': '⬇️',
    'báo cáo': '📊', 'bao cao': '📊',
    'thống kê': '📈', 'thong ke': '📈',
  };

  for (const key in mapping) {
    if (lower.includes(key)) return mapping[key];
  }
  for (const key in mapping) {
    const normKey = normalize(key);
    if (norm.includes(normKey)) return mapping[key];
  }

  if (norm.includes('face')) return '📘';
  if (norm.includes('insta')) return '📸';
  if (norm.includes('tube')) return '▶️';
  if (norm.includes('zalo')) return '💬';
  return null;
};

const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser, accounts, onAddAccount, onUpdateAccount, onToggleLock, onResetPassword,
  onUpdatePermissions, onDeleteAccount, config, onUpdateConfig, onSaveConfig,
  onBack, onClose, isUnitMode, unitId
}) => {

  const findGroupId = (tab: string) => {
    const group = MENU_GROUPS.find(g => g.items.includes(tab as AdminMenu));
    return group ? group.id : 'group_monitoring';
  };

  const getInitialTab = () => {
    if (currentUser.role === 'Quản trị viên') return 'stats';
    const userPerms = currentUser.permissions || [];
    if (userPerms.length > 0) return userPerms[0] as AdminMenu;
    return 'ui';
  };

  const initialTab = getInitialTab() as AdminMenu;
  const [activeMenu, setActiveMenu] = useState<AdminMenu>(initialTab);
  const [openGroups, setOpenGroups] = useState<string[]>([findGroupId(initialTab)]);

  // ── Units list cho ScopeSelector ──
  const [unitsList, setUnitsList] = useState<UnitConfig[]>([]);

  useEffect(() => {
    if (!isUnitMode) {
      UnitService.getAll().then(setUnitsList).catch(() => {});
    }
  }, [isUnitMode]);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const sidebarLogoInputRef = useRef<HTMLInputElement>(null);
  const [userForm, setUserForm] = useState({ username: '', password: '', fullName: '', email: '', role: 'Nhân viên' as AccountRole });
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedPermUser, setExpandedPermUser] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: keyof Account; direction: 'asc' | 'desc' }>({ key: 'fullName', direction: 'asc' });

  const [linkForm, setLinkForm] = useState({ label: '', url: '', icon: '🔗', subtitle: '', logoUrl: '' });
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [activeIconCategory, setActiveIconCategory] = useState<string>(Object.keys(ICON_LIBRARY)[0]);

  const [promptForm, setPromptForm] = useState({ text: '', icon: '💡' });
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [notifForm, setNotifForm] = useState<Partial<NotificationItem>>({
    content: '',
    startTime: new Date().toISOString().slice(0, 16),
    endTime: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
    isActive: true
  });
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);
  const [resetTargetUser, setResetTargetUser] = useState<Account | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'user' | 'link' | 'prompt' | 'notification'; id: string; title: string; message: string } | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    const newTab = getInitialTab() as AdminMenu;
    setActiveMenu(newTab);
    setOpenGroups([findGroupId(newTab)]);
  }, [currentUser]);

  const updateConfig = (updates: Partial<ChatbotConfig>) => onUpdateConfig({ ...config, ...updates });
  const toggleGroup = (groupId: string) => setOpenGroups(prev => prev.includes(groupId) ? [] : [groupId]);
  const handleMenuClick = (itemId: AdminMenu, groupId: string) => {
    setActiveMenu(itemId);
    if (!openGroups.includes(groupId)) setOpenGroups([groupId]);
  };

  const executeDelete = () => {
    if (!deleteConfirm) return;
    const { type, id } = deleteConfirm;
    if (type === 'notification') updateConfig({ notifications: (config.notifications || []).filter(n => n.id !== id) });
    else if (type === 'link') updateConfig({ sidebarLinks: config.sidebarLinks.filter(l => l.id !== id) });
    else if (type === 'prompt') updateConfig({ starterPrompts: config.starterPrompts.filter(p => p.id !== id) });
    else if (type === 'user') onDeleteAccount(id);
    setDeleteConfirm(null);
  };

  const handleSaveNotif = () => {
    if (!notifForm.content) return;
    const notifications = config.notifications || [];
    if (editingNotifId) {
      updateConfig({ notifications: notifications.map(n => n.id === editingNotifId ? { ...n, ...notifForm } as NotificationItem : n) });
      setEditingNotifId(null);
    } else {
      updateConfig({
        notifications: [...notifications, {
          id: Date.now().toString(),
          content: notifForm.content || '',
          startTime: notifForm.startTime || new Date().toISOString(),
          endTime: notifForm.endTime || new Date().toISOString(),
          isActive: notifForm.isActive ?? true
        }]
      });
    }
    setNotifForm({ content: '', startTime: new Date().toISOString().slice(0, 16), endTime: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16), isActive: true });
  };

  const handleEditNotif = (item: NotificationItem) => { setEditingNotifId(item.id); setNotifForm({ ...item }); };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, field: 'botAvatar' | 'widgetIcon') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => updateConfig({ [field]: reader.result as string });
      reader.readAsDataURL(file);
    }
  };

  const handleSidebarLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => updateConfig({ sidebarLogoUrl: reader.result as string });
      reader.readAsDataURL(file);
    }
  };

  const handleEditLink = (link: SidebarLink) => {
    setEditingLinkId(link.id);
    setLinkForm({ label: link.label, url: link.url, icon: link.icon, subtitle: link.subtitle || '', logoUrl: link.logoUrl || '' });
    setShowIconPicker(false);
  };

  const handleSaveLink = () => {
    if (!linkForm.label || !linkForm.url) return;
    if (editingLinkId) {
      updateConfig({ sidebarLinks: config.sidebarLinks.map(l => l.id === editingLinkId ? { ...l, ...linkForm } : l) });
      setEditingLinkId(null);
    } else {
      updateConfig({ sidebarLinks: [...config.sidebarLinks, { ...linkForm, id: Date.now().toString() }] });
    }
    setLinkForm({ label: '', url: '', icon: '🔗', subtitle: '', logoUrl: '' });
    setShowIconPicker(false);
  };

  const handleLinkLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    const suggested = suggestIconFromLabel(text);
    setLinkForm(prev => ({ ...prev, label: text, icon: suggested || prev.icon }));
  };

  const handleCancelEdit = () => {
    setEditingLinkId(null);
    setLinkForm({ label: '', url: '', icon: '🔗', subtitle: '', logoUrl: '' });
    setShowIconPicker(false);
  };

  const handleEditPrompt = (prompt: StarterPrompt) => { setEditingPromptId(prompt.id); setPromptForm({ text: prompt.text, icon: prompt.icon }); };
  const handleCancelPromptEdit = () => { setEditingPromptId(null); setPromptForm({ text: '', icon: '💡' }); };

  const handleSavePrompt = () => {
    if (!promptForm.text) return;
    if (editingPromptId) {
      updateConfig({ starterPrompts: config.starterPrompts.map(p => p.id === editingPromptId ? { ...p, ...promptForm } : p) });
      setEditingPromptId(null);
    } else {
      updateConfig({ starterPrompts: [...config.starterPrompts, { ...promptForm, id: Date.now().toString() }] });
    }
    setPromptForm({ text: '', icon: '💡' });
  };

  const handleAddUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount && userForm.password.length < 6) { showToast('Mật khẩu phải >= 6 ký tự.', 'warning'); return; }
    if (editingAccount && userForm.password && userForm.password.length < 6) { showToast('Mật khẩu mới phải >= 6 ký tự.', 'warning'); return; }
    const perms = userForm.role === 'Quản trị viên' ? [] : selectedPermissions;
    if (editingAccount) {
      const updates: Partial<Account> = { username: userForm.username, fullName: userForm.fullName, email: userForm.email, role: userForm.role, permissions: perms };
      if (userForm.password) updates.password = userForm.password;
      onUpdateAccount(editingAccount.id, updates);
    } else {
      onAddAccount({ id: Date.now().toString(), ...userForm, isLocked: false, permissions: perms }, userForm.password);
    }
    setUserForm({ username: '', password: '', fullName: '', email: '', role: 'Nhân viên' });
    setSelectedPermissions([]);
    setIsAddUserModalOpen(false);
    setEditingAccount(null);
  };

  const handlePermissionCheckbox = (permId: string) => {
    setSelectedPermissions(prev => prev.includes(permId) ? prev.filter(p => p !== permId) : [...prev, permId]);
  };

  const handleEditUserClick = (acc: Account) => {
    setEditingAccount(acc);
    setUserForm({ username: acc.username, password: '', fullName: acc.fullName, email: acc.email, role: acc.role });
    setSelectedPermissions(acc.permissions || []);
    setIsAddUserModalOpen(true);
  };

  const handleSort = (key: keyof Account) => {
    setSortConfig(prev => ({ key, direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc' }));
  };

  const hasPermission = (itemId: string) => {
    if (isUnitMode && (itemId === 'units' || itemId === 'developer')) return false;
    if (currentUser.role === 'Quản trị viên') return true;
    if (itemId === 'developer') return currentUser.permissions?.includes('developer');
    return currentUser.permissions?.includes(itemId);
  };

  const SortIcon = ({ columnKey }: { columnKey: keyof Account }) => {
    if (sortConfig.key !== columnKey) return <span className="opacity-20 text-[9px] ml-1">▼</span>;
    return <span className="text-blue-600 text-[9px] ml-1">{sortConfig.direction === 'asc' ? '▲' : '▼'}</span>;
  };

  const getRoleBadgeStyle = (role: AccountRole) => {
    switch (role) {
      case 'Quản trị viên': return 'bg-red-50 text-red-700 ring-1 ring-red-200';
      case 'Kỹ thuật viên': return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200';
      default: return 'bg-gray-50 text-gray-600 ring-1 ring-gray-200';
    }
  };

  const renderPermissionsList = (acc: Account) => {
    if (acc.role === 'Quản trị viên') return <span className="text-gray-400 text-xs italic block mt-1">Toàn quyền hệ thống</span>;
    if (!acc.permissions || acc.permissions.length === 0) return <span className="text-gray-400 text-xs italic block mt-1">Chưa cấp quyền</span>;
    const labels = acc.permissions.map(p => PERMISSIONS.find(i => i.id === p)?.label || p).join(', ');
    const isExpanded = expandedPermUser === acc.id;
    return (
      <div className="text-xs text-gray-500 mt-1 cursor-pointer hover:text-blue-600 transition-colors flex items-start gap-1" onClick={() => setExpandedPermUser(isExpanded ? null : acc.id)}>
        <span className="shrink-0 pt-0.5 opacity-50"><ICONS.Key /></span>
        {isExpanded ? (
          <span className="whitespace-normal leading-relaxed">{labels}</span>
        ) : (
          <div className="flex items-center overflow-hidden w-full">
            <span className="truncate max-w-[180px]">{labels}</span>
            {labels.length > 25 && <span className="text-[10px] ml-1 shrink-0 opacity-70">(Xem thêm)</span>}
          </div>
        )}
      </div>
    );
  };

  const UserAvatar = ({ name }: { name: string }) => {
    const getInitials = (n: string) => {
      const parts = n.trim().split(' ');
      if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      return n.substring(0, 2).toUpperCase();
    };
    const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-orange-500', 'bg-teal-500', 'bg-pink-500'];
    return <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-bold ${colors[name.length % colors.length]} shadow-sm`}>{getInitials(name)}</div>;
  };

  const filteredAccounts = accounts.filter(acc =>
    acc.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    acc.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    acc.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedAccounts = [...filteredAccounts].sort((a, b) => {
    const aVal = a[sortConfig.key];
    const bVal = b[sortConfig.key];
    if (aVal === undefined || bVal === undefined) return 0;
    if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
    return 0;
  });

  const menuItems = [
    { id: 'stats', label: 'Báo cáo số liệu' },
    { id: 'logs', label: 'Lịch sử hội thoại' },
    { id: 'live_agent', label: 'Tư vấn viên' },
    { id: 'training', label: 'Huấn luyện & Phản hồi' },
    { id: 'ai_data', label: 'Quản lý AI & Dữ liệu' },
    { id: 'units', label: 'Quản lý Vệ tinh (Sub-bots)' },
    { id: 'ui', label: 'Cấu hình Giao diện' },
    { id: 'users', label: 'Quản lý Tài khoản' },
    { id: 'notifications', label: 'Quản lý Thông báo' },
    { id: 'links', label: 'Menu Tiện ích' },
    { id: 'prompts', label: 'Câu hỏi gợi ý' },
    { id: 'developer', label: 'Developer Console' },
  ];

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-[#F8F9FA] relative font-['Inter']">

      {/* Modal: Xác nhận xóa */}
      {deleteConfirm && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-xl w-full max-w-sm shadow-2xl p-6 border border-gray-200">
            <div className="flex items-center space-x-3 mb-4 text-[#B71C1C]">
              <div className="p-2 bg-red-50 rounded-full border border-red-100"><ICONS.Trash /></div>
              <h3 className="font-bold text-lg text-gray-900">{deleteConfirm.title}</h3>
            </div>
            <p className="text-gray-600 text-sm mb-6 leading-relaxed">{deleteConfirm.message}</p>
            <div className="flex justify-end space-x-3">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 rounded-md bg-white border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50">Hủy bỏ</button>
              <button onClick={executeDelete} className="px-4 py-2 rounded-md bg-[#B71C1C] text-white text-sm font-medium hover:bg-[#991b1b] shadow-sm">Xác nhận Xóa</button>
            </div>
          </div>
        </div>, document.body
      )}

      {/* Modal: Đặt lại mật khẩu */}
      {resetTargetUser && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-xl w-full max-w-sm shadow-2xl p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg text-gray-900">Đặt lại mật khẩu</h3>
              <button onClick={() => { setResetTargetUser(null); setNewPasswordInput(''); }} className="text-gray-400 hover:text-gray-900"><ICONS.Close /></button>
            </div>
            <p className="text-sm text-gray-500 mb-2">Tạo mật khẩu mới cho tài khoản <span className="font-bold text-gray-800">{resetTargetUser.username}</span>.</p>
            <input type="text" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none mb-4" placeholder="Nhập mật khẩu mới..." value={newPasswordInput} onChange={(e) => setNewPasswordInput(e.target.value)} />
            <div className="flex justify-end space-x-3">
              <button onClick={() => { setResetTargetUser(null); setNewPasswordInput(''); }} className="px-4 py-2 rounded-md bg-white border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50">Hủy</button>
              <button onClick={() => {
                if (newPasswordInput.length < 6) { showToast('Mật khẩu phải có ít nhất 6 ký tự', 'warning'); return; }
                onResetPassword(resetTargetUser.id, newPasswordInput);
                setResetTargetUser(null);
                setNewPasswordInput('');
              }} className="px-4 py-2 rounded-md bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 shadow-sm">Lưu mật khẩu</button>
            </div>
          </div>
        </div>, document.body
      )}

      {/* Modal: Thêm/Sửa tài khoản */}
      {isAddUserModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden border border-gray-200">
            <div className="p-5 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-gray-900 font-bold text-lg">{editingAccount ? 'Cập nhật thông tin' : 'Thêm nhân sự mới'}</h3>
              <button onClick={() => { setIsAddUserModalOpen(false); setEditingAccount(null); }} className="text-gray-500 hover:text-gray-900"><ICONS.Close /></button>
            </div>
            <form onSubmit={handleAddUserSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1">Tên đăng nhập *</label>
                  <input type="text" required className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={userForm.username} onChange={e => setUserForm({ ...userForm, username: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1">Mật khẩu</label>
                  <input type="text" required={!editingAccount} className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={userForm.password} onChange={e => setUserForm({ ...userForm, password: e.target.value })} placeholder={editingAccount ? 'Giữ nguyên' : ''} />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1">Họ và tên</label>
                <input type="text" required className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={userForm.fullName} onChange={e => setUserForm({ ...userForm, fullName: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1">Email</label>
                <input type="email" required className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={userForm.email} onChange={e => setUserForm({ ...userForm, email: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1">Vai trò</label>
                <select className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={userForm.role} onChange={e => setUserForm({ ...userForm, role: e.target.value as AccountRole })}>
                  <option value="Nhân viên">Nhân viên</option>
                  <option value="Kỹ thuật viên">Kỹ thuật viên</option>
                  <option value="Quản trị viên">Quản trị viên</option>
                </select>
              </div>
              {userForm.role !== 'Quản trị viên' && (
                <div className="pt-2">
                  <label className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-2">Phân quyền</label>
                  <div className="grid grid-cols-2 gap-2">
                    {PERMISSIONS.filter(p => p.id !== 'developer').map(p => (
                      <label key={p.id} className="flex items-center space-x-2 text-sm text-gray-700 cursor-pointer hover:bg-gray-50 p-1 rounded">
                        <input type="checkbox" checked={selectedPermissions.includes(p.id)} onChange={() => handlePermissionCheckbox(p.id)} className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                        <span>{p.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="pt-4 flex justify-end space-x-3 border-t border-gray-100 mt-4">
                <button type="button" onClick={() => { setIsAddUserModalOpen(false); setEditingAccount(null); }} className="px-4 py-2 rounded-md bg-white border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50">Hủy</button>
                <button type="submit" className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shadow-sm">{editingAccount ? 'Lưu thay đổi' : 'Tạo tài khoản'}</button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}

      {/* SIDEBAR ADMIN */}
      <div className="w-full md:w-64 flex md:flex-col bg-[#1A202C] shrink-0 border-r border-gray-800 z-30 relative shadow-2xl">
        <div className="p-6 hidden md:flex items-center gap-3 border-b border-gray-800/50">
          <div className="h-9 w-9 bg-[#B71C1C] rounded-lg flex items-center justify-center text-white shadow-lg shadow-red-900/50">
            <div className="scale-75"><ICONS.Shield /></div>
          </div>
          <div className="flex flex-col">
            <h3 className="text-white text-sm font-bold tracking-wide uppercase">Admin Console</h3>
            <span className="text-[10px] text-gray-400 font-medium">FTU IT SUPPORT</span>
          </div>
        </div>

        <nav className="flex-1 py-4 flex md:flex-col overflow-y-auto custom-scrollbar-dark">
          {MENU_GROUPS.map(group => {
            const visibleItems = group.items.filter(itemId => hasPermission(itemId));
            if (visibleItems.length === 0) return null;
            const isOpen = openGroups.includes(group.id);
            return (
              <div key={group.id} className="mb-0 border-b border-gray-800/30 last:border-0">
                <button onClick={() => toggleGroup(group.id)} className={`w-full flex items-center justify-between px-6 py-4 transition-all duration-200 group outline-none ${isOpen ? 'bg-[#2D3748] text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
                  <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider">
                    <span className={`w-5 h-5 flex items-center justify-center shrink-0 ${isOpen ? 'text-white' : 'text-gray-500 group-hover:text-gray-300'}`}>{group.icon}</span>
                    <span>{group.label}</span>
                  </div>
                  <span className={`transform transition-transform duration-300 text-[10px] ${isOpen ? 'rotate-90 text-white' : 'text-gray-600'}`}><ICONS.ChevronRight /></span>
                </button>
                <div className={`overflow-hidden transition-[max-height] duration-300 ease-in-out bg-[#171923] ${isOpen ? 'max-h-[500px]' : 'max-h-0'}`}>
                  <div className="py-2">
                    {visibleItems.map(itemId => {
                      const item = menuItems.find(i => i.id === itemId);
                      if (!item) return null;
                      const isActive = activeMenu === itemId;
                      return (
                        <button key={itemId} onClick={() => handleMenuClick(itemId as AdminMenu, group.id)} className={`w-full flex items-center px-6 py-3 text-sm font-medium transition-all duration-200 relative border-l-4 ${isActive ? 'border-[#B71C1C] bg-white/5 text-white' : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'}`}>
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-4 mt-auto border-t border-gray-800 space-y-2 hidden md:block bg-[#1A202C]">
          {onClose && (
            <button onClick={onClose} className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition-all text-xs font-bold uppercase tracking-wide shadow-sm border border-gray-700">
              <span className="rotate-180"><ICONS.ChevronRight /></span>
              <span>Quay lại Chat</span>
            </button>
          )}
          {activeMenu !== 'ai_data' && activeMenu !== 'logs' && activeMenu !== 'training' && activeMenu !== 'stats' && activeMenu !== 'live_agent' && activeMenu !== 'developer' && activeMenu !== 'units' && (
            <button onClick={onSaveConfig} className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all text-xs font-bold uppercase tracking-wide shadow-sm">
              <ICONS.Save /><span>Lưu Cấu Hình</span>
            </button>
          )}
          <button onClick={onBack} className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 text-red-400 hover:text-white hover:bg-red-900/30 rounded-lg transition-all text-xs font-bold uppercase tracking-wide">
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#F8F9FA] relative">
        {activeMenu === 'logs' && <ChatHistory currentUser={currentUser} viewMode="monitor" unitId={unitId} units={unitsList} />}
        {activeMenu === 'live_agent' && <ChatHistory currentUser={currentUser} viewMode="support" unitId={unitId} units={unitsList} />}
        {activeMenu === 'stats' && <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in h-full flex flex-col"><StatisticsPanel unitId={unitId} units={unitsList} /></div>}
        {activeMenu === 'training' && <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in h-full flex flex-col"><TrainingCenter currentUser={currentUser} /></div>}
        {activeMenu === 'ai_data' && <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in"><BotSettings unitId={unitId} /><div className="border-t border-gray-200 my-6"></div><KnowledgeBase unitId={unitId} /></div>}
        {activeMenu === 'units' && <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in h-full flex flex-col"><UnitManager /></div>}
        {activeMenu === 'developer' && <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in"><DeveloperTools /></div>}

        {/* THÔNG BÁO */}
        {activeMenu === 'notifications' && (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in">
            <div className="max-w-6xl mx-auto h-full flex flex-col lg:flex-row gap-6 pb-10">
              <div className="flex-1 space-y-6">
                <header>
                  <h2 className="text-gray-900 font-bold text-2xl tracking-tight">Thông báo Banner</h2>
                  <p className="text-gray-500 text-sm mt-1">Quản lý dòng chữ chạy phía trên khung chat.</p>
                </header>
                <div className="space-y-3">
                  {(config.notifications || []).map((notif) => (
                    <div key={notif.id} className="p-4 bg-white rounded-xl border border-gray-200/60 shadow-sm flex items-center justify-between hover:border-blue-300 transition-colors">
                      <div className="flex-1 pr-4">
                        <div className={`font-semibold text-sm mb-1 ${notif.isActive ? 'text-gray-900' : 'text-gray-400 line-through'}`}>{notif.content}</div>
                        <div className="text-xs text-gray-500 font-medium">{new Date(notif.startTime).toLocaleDateString()} - {new Date(notif.endTime).toLocaleDateString()}</div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button onClick={() => updateConfig({ notifications: (config.notifications || []).map(n => n.id === notif.id ? { ...n, isActive: !n.isActive } : n) })} className={`w-8 h-4 rounded-full relative transition-colors ${notif.isActive ? 'bg-green-500' : 'bg-gray-300'}`}>
                          <div className={`w-3 h-3 bg-white rounded-full absolute top-0.5 transition-all shadow-sm ${notif.isActive ? 'left-[18px]' : 'left-[2px]'}`}></div>
                        </button>
                        <button onClick={() => handleEditNotif(notif)} className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"><ICONS.Edit /></button>
                        <button onClick={() => setDeleteConfirm({ type: 'notification', id: notif.id, title: 'Xóa Thông Báo', message: 'Bạn có chắc chắn muốn xóa thông báo này không?' })} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"><ICONS.Trash /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="w-full lg:w-80 shrink-0">
                <div className="bg-white rounded-xl p-5 border border-gray-200/60 shadow-sm sticky top-0">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-xs uppercase font-bold text-gray-900 tracking-wider">{editingNotifId ? 'Sửa thông báo' : 'Thêm mới'}</span>
                    {editingNotifId && (
                      <button onClick={() => { setEditingNotifId(null); setNotifForm({ content: '', startTime: new Date().toISOString().slice(0, 16), endTime: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16), isActive: true }); }} className="text-xs font-bold text-gray-500 hover:text-gray-900">Hủy</button>
                    )}
                  </div>
                  <div className="space-y-3">
                    <textarea className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none resize-none h-24" value={notifForm.content} onChange={e => setNotifForm({ ...notifForm, content: e.target.value })} placeholder="Nội dung thông báo..." />
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Bắt đầu</label>
                      <input type="datetime-local" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-xs focus:border-blue-500 outline-none" value={notifForm.startTime} onChange={e => setNotifForm({ ...notifForm, startTime: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Kết thúc</label>
                      <input type="datetime-local" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-xs focus:border-blue-500 outline-none" value={notifForm.endTime} onChange={e => setNotifForm({ ...notifForm, endTime: e.target.value })} />
                    </div>
                    <button onClick={handleSaveNotif} disabled={!notifForm.content} className="w-full py-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wide shadow-sm disabled:opacity-50 mt-2">
                      {editingNotifId ? 'Cập nhật' : 'Thêm ngay'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TÀI KHOẢN */}
        {activeMenu === 'users' && (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in">
            <div className="max-w-6xl mx-auto space-y-6 pb-10">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-gray-200 pb-6">
                <div>
                  <h2 className="text-gray-900 font-extrabold text-2xl tracking-tight">Quản trị Thành viên</h2>
                  <p className="text-gray-500 text-sm mt-1 font-medium">Danh sách & Phân quyền nhân sự hệ thống.</p>
                </div>
                <button onClick={() => { setEditingAccount(null); setUserForm({ username: '', password: '', fullName: '', email: '', role: 'Nhân viên' }); setSelectedPermissions([]); setIsAddUserModalOpen(true); }} className="flex items-center justify-center space-x-2 px-6 py-3 bg-[#B71C1C] hover:bg-[#991b1b] text-white rounded-lg transition-all text-xs font-bold uppercase tracking-wide shadow-md hover:shadow-lg active:scale-95">
                  <ICONS.Plus /><span>Thêm nhân sự mới</span>
                </button>
              </div>
              <div className="bg-white rounded-xl border border-gray-200/80 shadow-sm overflow-hidden flex flex-col">
                <div className="p-5 border-b border-gray-100 bg-white flex items-center justify-between">
                  <div className="relative w-full max-w-md group">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-blue-600"><ICONS.FileText /></div>
                    <input type="text" placeholder="Tìm kiếm theo tên, email hoặc tài khoản..." className="w-full bg-gray-50 border border-gray-200 rounded-lg pl-10 pr-4 py-2.5 text-gray-900 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none placeholder-gray-400" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                  </div>
                  <div className="text-xs text-gray-400 font-medium">Tổng số: <span className="text-gray-900 font-bold">{filteredAccounts.length}</span> nhân sự</div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-gray-50/50 border-b border-gray-200">
                        <th className="p-5 text-xs font-bold text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100" onClick={() => handleSort('fullName')}><div className="flex items-center gap-1">Thông tin nhân sự <SortIcon columnKey="fullName" /></div></th>
                        <th className="p-5 text-xs font-bold text-gray-500 uppercase tracking-wider">Vai trò & Quyền hạn</th>
                        <th className="p-5 text-xs font-bold text-gray-500 uppercase tracking-wider">Trạng thái</th>
                        <th className="p-5 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {sortedAccounts.map(acc => (
                        <tr key={acc.id} className="hover:bg-gray-50 transition-colors">
                          <td className="p-5">
                            <div className="flex items-start gap-4">
                              <UserAvatar name={acc.fullName} />
                              <div>
                                <div className="font-bold text-gray-900 text-sm">{acc.fullName}</div>
                                <div className="text-xs text-gray-500 mt-0.5 font-medium">{acc.email}</div>
                                <div className="text-[10px] text-gray-400 mt-0.5 font-mono">@{acc.username}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-5 align-top">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm mb-2 ${getRoleBadgeStyle(acc.role)}`}>{acc.role}</span>
                            {renderPermissionsList(acc)}
                          </td>
                          <td className="p-5 align-top">
                            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-bold ${acc.isLocked ? 'bg-red-50 border-red-100 text-red-700' : 'bg-green-50 border-green-100 text-green-700'}`}>
                              <span className={`w-2 h-2 rounded-full ${acc.isLocked ? 'bg-red-500' : 'bg-green-500'}`}></span>
                              {acc.isLocked ? 'Đang khóa' : 'Hoạt động'}
                            </div>
                          </td>
                          <td className="p-5 text-right align-middle">
                            <div className="flex justify-end gap-2">
                              <Tooltip content="Chỉnh sửa thông tin"><button onClick={() => handleEditUserClick(acc)} className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-100"><ICONS.Edit /></button></Tooltip>
                              <Tooltip content="Đặt lại mật khẩu"><button onClick={() => setResetTargetUser(acc)} className="p-2 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-100"><ICONS.Key /></button></Tooltip>
                              <Tooltip content={acc.isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}><button onClick={() => onToggleLock(acc.id)} className={`p-2 rounded-lg border ${acc.isLocked ? 'text-purple-600 bg-purple-50 hover:bg-purple-100 border-purple-100' : 'text-gray-500 bg-gray-50 hover:bg-gray-100 border-gray-200'}`}>{acc.isLocked ? <ICONS.Unlock /> : <ICONS.Lock />}</button></Tooltip>
                              <Tooltip content="Xóa vĩnh viễn"><button onClick={() => setDeleteConfirm({ type: 'user', id: acc.id, title: 'Xóa Tài Khoản', message: `CẢNH BÁO: Bạn sắp xóa tài khoản "${acc.username}". Hành động này không thể hoàn tác.` })} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-100"><ICONS.Trash /></button></Tooltip>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {sortedAccounts.length === 0 && (
                        <tr><td colSpan={4} className="p-10 text-center text-gray-400"><div className="flex flex-col items-center"><span className="scale-150 opacity-20 mb-2"><ICONS.FileText /></span><span className="text-sm">Không tìm thấy nhân sự nào.</span></div></td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MENU TIỆN ÍCH */}
        {activeMenu === 'links' && (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in">
            <div className="max-w-6xl mx-auto h-full flex flex-col lg:flex-row gap-6 pb-10">
              <div className="flex-1 space-y-6">
                <header>
                  <h2 className="text-gray-900 font-bold text-2xl tracking-tight">Menu Tiện ích</h2>
                  <p className="text-gray-500 text-sm mt-1">Các liên kết hiển thị trong sidebar chatbot.</p>
                </header>

                {/* Sidebar Header Customization */}
                <div className="bg-white rounded-xl border border-gray-200/60 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 border border-blue-100">
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h8m-8 6h16" /></svg>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Tùy chỉnh phần đầu Sidebar</h3>
                      <p className="text-xs text-gray-500 mt-0.5">Logo, tên và mô tả hiển thị trên cùng của sidebar</p>
                    </div>
                  </div>
                  <div className="p-5 space-y-5">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide block">Logo Sidebar</label>
                      <div className="flex items-start gap-4">
                        <div className="w-16 h-16 rounded-full bg-gray-100 border-2 border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {config.sidebarLogoUrl ? (
                            <img src={config.sidebarLogoUrl} alt="logo" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          ) : config.botAvatar ? (
                            <img src={config.botAvatar} alt="avatar" className="w-full h-full object-cover" />
                          ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          )}
                        </div>
                        <div className="flex-1 space-y-2">
                          <button onClick={() => sidebarLogoInputRef.current?.click()} className="flex items-center gap-2 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-colors w-full justify-center">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                            Tải lên từ máy
                          </button>
                          <input ref={sidebarLogoInputRef} type="file" className="hidden" accept="image/*" onChange={handleSidebarLogoUpload} />
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-px bg-gray-200"></div>
                            <span className="text-[10px] text-gray-400 font-medium">hoặc dán URL</span>
                            <div className="flex-1 h-px bg-gray-200"></div>
                          </div>
                          <input type="text" className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none" placeholder="https://..." value={config.sidebarLogoUrl && !config.sidebarLogoUrl.startsWith('data:') ? config.sidebarLogoUrl : ''} onChange={e => updateConfig({ sidebarLogoUrl: e.target.value || undefined })} />
                          {config.sidebarLogoUrl && (
                            <button onClick={() => updateConfig({ sidebarLogoUrl: undefined })} className="text-[10px] text-red-500 hover:text-red-700 font-medium flex items-center gap-1">
                              <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                              Xóa logo, dùng Avatar bot
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide block">Tên hiển thị</label>
                        <input type="text" className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none font-semibold" placeholder={config.botName || 'FTU NEXUS'} value={config.sidebarTitle || ''} onChange={e => updateConfig({ sidebarTitle: e.target.value || undefined })} />
                        <p className="text-[10px] text-gray-400">Để trống dùng tên Bot</p>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide block">Mô tả (Subtitle)</label>
                        <input type="text" className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none" placeholder="VD: CNTT FTU..." value={config.sidebarSubtitle || ''} onChange={e => updateConfig({ sidebarSubtitle: e.target.value || undefined })} />
                        <p className="text-[10px] text-gray-400">Để trống tự động theo loại bot</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3">
                  {config.sidebarLinks.map(link => (
                    <div key={link.id} className="p-4 bg-white rounded-xl border border-gray-200/60 shadow-sm flex items-center justify-between hover:border-blue-300 transition-colors">
                      <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center text-xl border border-gray-100 overflow-hidden shrink-0">
                          {link.logoUrl ? (<img src={link.logoUrl} alt={link.label} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />) : link.icon}
                        </div>
                        <div>
                          <div className="text-gray-900 font-bold text-sm">{link.label}</div>
                          <div className="text-gray-500 text-xs mt-0.5">{link.subtitle || 'Chưa có mô tả'}</div>
                          <div className="text-blue-600 text-[10px] mt-1 font-medium bg-blue-50 px-2 py-0.5 rounded w-fit">{link.url}</div>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button onClick={() => handleEditLink(link)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded"><ICONS.Edit /></button>
                        <button onClick={() => setDeleteConfirm({ type: 'link', id: link.id, title: 'Xóa Liên Kết', message: 'Bạn có chắc chắn muốn xóa liên kết này khỏi menu không?' })} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"><ICONS.Trash /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="w-full lg:w-96 shrink-0">
                <div className="bg-white rounded-xl p-5 border border-gray-200/60 shadow-sm sticky top-0">
                  <div className="mb-4 text-gray-900 font-bold text-xs uppercase tracking-wider">{editingLinkId ? 'Sửa liên kết' : 'Thêm liên kết'}</div>
                  <div className="space-y-3">
                    <input type="text" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none font-bold" placeholder="Tiêu đề (VD: Phòng Đào tạo...)" value={linkForm.label} onChange={handleLinkLabelChange} />
                    <div className="relative">
                      <div className="flex gap-2">
                        <div className="w-12 h-10 flex items-center justify-center bg-gray-50 border border-gray-300 rounded-md text-xl overflow-hidden">
                          {linkForm.logoUrl ? <img src={linkForm.logoUrl} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} /> : linkForm.icon}
                        </div>
                        <button onClick={() => setShowIconPicker(!showIconPicker)} className="flex-1 bg-white hover:bg-blue-50 border border-gray-300 text-gray-600 hover:text-blue-600 hover:border-blue-300 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-2">
                          {showIconPicker ? 'Đóng kho icon' : 'Chọn Icon Emoji'} <span className="text-[10px]">▼</span>
                        </button>
                      </div>
                      {showIconPicker && (
                        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 shadow-xl rounded-lg z-50 animate-fade-in-up overflow-hidden">
                          <div className="flex overflow-x-auto border-b border-gray-100 bg-gray-50 p-1 custom-scrollbar">
                            {Object.keys(ICON_LIBRARY).map(cat => (
                              <button key={cat} onClick={() => setActiveIconCategory(cat)} className={`px-3 py-1.5 text-[10px] font-bold whitespace-nowrap rounded-md transition-all ${activeIconCategory === cat ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>{cat}</button>
                            ))}
                          </div>
                          <div className="p-2 grid grid-cols-6 gap-1.5 max-h-48 overflow-y-auto custom-scrollbar bg-white">
                            {ICON_LIBRARY[activeIconCategory].map((icon, idx) => (
                              <button key={idx} onClick={() => { setLinkForm({ ...linkForm, icon }); setShowIconPicker(false); }} className="aspect-square flex items-center justify-center rounded hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-all text-xl">{icon}</button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <input type="text" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none" placeholder="Mô tả ngắn (VD: Tín chỉ, Lịch thi...)" value={linkForm.subtitle} onChange={e => setLinkForm({ ...linkForm, subtitle: e.target.value })} />
                    <input type="text" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none" placeholder="Đường dẫn URL" value={linkForm.url} onChange={e => setLinkForm({ ...linkForm, url: e.target.value })} />
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wide">Logo URL (tùy chọn)</label>
                      <input type="text" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none" placeholder="https://... (ảnh logo thay thế icon emoji)" value={linkForm.logoUrl} onChange={e => setLinkForm({ ...linkForm, logoUrl: e.target.value })} />
                      {linkForm.logoUrl && (
                        <div className="flex items-center gap-2 mt-1">
                          <img src={linkForm.logoUrl} alt="preview" className="w-8 h-8 rounded object-cover border border-gray-200" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          <span className="text-[10px] text-gray-400">Preview logo</span>
                        </div>
                      )}
                    </div>
                    <div className="flex space-x-2 mt-2">
                      {editingLinkId && <button onClick={handleCancelEdit} className="flex-1 py-2 bg-white border border-gray-300 text-gray-600 rounded-md text-xs font-bold hover:bg-gray-50">Hủy</button>}
                      <button onClick={handleSaveLink} className="flex-1 py-2 bg-blue-600 text-white rounded-md text-xs font-bold hover:bg-blue-700 shadow-sm">Lưu</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CÂU HỎI GỢI Ý */}
        {activeMenu === 'prompts' && (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-hide animate-fade-in">
            <div className="max-w-6xl mx-auto h-full flex flex-col lg:flex-row gap-6 pb-10">
              <div className="flex-1 space-y-6">
                <header><h2 className="text-gray-900 font-bold text-2xl">Câu hỏi gợi ý</h2></header>
                <div className="grid gap-3">
                  {config.starterPrompts.map((p) => (
                    <div key={p.id} className="p-4 bg-white rounded-xl border border-gray-200/60 shadow-sm flex items-center justify-between hover:border-blue-300 transition-colors">
                      <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 rounded bg-gray-50 flex items-center justify-center text-xl border border-gray-100">{p.icon}</div>
                        <div className="text-gray-900 font-bold text-sm">{p.text}</div>
                      </div>
                      <div className="flex space-x-2">
                        <button onClick={() => handleEditPrompt(p)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded"><ICONS.Edit /></button>
                        <button onClick={() => setDeleteConfirm({ type: 'prompt', id: p.id, title: 'Xóa Câu Hỏi Gợi Ý', message: 'Bạn có chắc chắn muốn xóa gợi ý này không?' })} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"><ICONS.Trash /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="w-full lg:w-80 shrink-0">
                <div className="bg-white rounded-xl p-5 border border-gray-200/60 shadow-sm sticky top-0">
                  <div className="mb-4 text-gray-900 font-bold text-xs uppercase tracking-wider">{editingPromptId ? 'Sửa gợi ý' : 'Thêm gợi ý'}</div>
                  <div className="space-y-3">
                    <input type="text" className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm focus:border-blue-500 outline-none" placeholder="Icon" value={promptForm.icon} onChange={e => setPromptForm({ ...promptForm, icon: e.target.value })} />
                    <textarea className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 text-sm h-24 resize-none focus:border-blue-500 outline-none" placeholder="Nội dung" value={promptForm.text} onChange={e => setPromptForm({ ...promptForm, text: e.target.value })} />
                    <div className="flex space-x-2 mt-2">
                      {editingPromptId && <button onClick={handleCancelPromptEdit} className="flex-1 py-2 bg-white border border-gray-300 text-gray-600 rounded-md text-xs font-bold hover:bg-gray-50">Hủy</button>}
                      <button onClick={handleSavePrompt} className="flex-1 py-2 bg-blue-600 text-white rounded-md text-xs font-bold hover:bg-blue-700 shadow-sm">Lưu</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CẤU HÌNH GIAO DIỆN */}
        {activeMenu === 'ui' && (
          <div className="flex flex-col xl:flex-row h-full w-full overflow-hidden animate-fade-in bg-[#F8F9FA]">
            <div className="w-full xl:w-[450px] shrink-0 border-r border-gray-200/60 bg-white/50 overflow-y-auto custom-scrollbar p-6 space-y-8 pb-20 pt-10">
              <header className="mb-4">
                <h2 className="text-gray-900 font-bold text-2xl tracking-tight">Cấu hình Giao diện</h2>
                <p className="text-gray-500 text-sm mt-1">
                  {isUnitMode ? 'Tùy chỉnh giao diện riêng cho bot vệ tinh này.' : 'Tùy chỉnh màu sắc và hiển thị phía người dùng.'}
                </p>
              </header>

              {/* Thương hiệu */}
              <section className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Thương hiệu & Định danh</h3>
                <div className="bg-white p-5 rounded-xl border border-gray-200/80 shadow-sm flex flex-col gap-5">
                  <div className="flex items-center gap-4">
                    <div className="relative group cursor-pointer shrink-0" onClick={() => avatarInputRef.current?.click()}>
                      <div className="w-16 h-16 rounded-full border-2 border-gray-100 overflow-hidden bg-white shadow-sm group-hover:border-blue-200 group-hover:shadow-md">
                        {config.botAvatar ? <img src={config.botAvatar} className="w-full h-full object-cover" alt="Bot Avatar" /> : <div className="w-full h-full flex items-center justify-center text-gray-300 bg-gray-50"><ICONS.Gear /></div>}
                      </div>
                      <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-white text-[10px] font-bold uppercase">Sửa</span>
                      </div>
                      <input type="file" ref={avatarInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'botAvatar')} />
                    </div>
                    <div className="flex-1 space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Tên hiển thị</label>
                      <input type="text" className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-900 text-sm font-semibold focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={config.botName} onChange={e => updateConfig({ botName: e.target.value })} placeholder="Ví dụ: Trợ lý ảo FTU" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Câu chào mừng (Portal)</label>
                    <textarea className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-900 text-sm font-medium focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none h-20 resize-none" value={config.welcomeGreeting || ''} onChange={e => updateConfig({ welcomeGreeting: e.target.value })} placeholder="Câu chào xuất hiện đầu tiên khi người dùng mở Chatbot tổng..." />
                  </div>
                </div>
              </section>

              {/* Theme Presets */}
              <section className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Kho giao diện (Themes)</h3>
                <div className="grid grid-cols-2 gap-3">
                  {THEME_PRESETS.map((theme) => {
                    const isActive = config.headerBackground === theme.background;
                    return (
                      <button key={theme.id} onClick={() => updateConfig({
                        primaryColor: theme.primary, secondaryColor: theme.secondary,
                        headerBackground: theme.background, sidebarBackground: theme.sidebarBackground,
                        bodyBackground: theme.bodyBackground, sidebarTextColor: theme.sidebarTextColor,
                        sidebarFontFamily: theme.fontFamily, chatFontFamily: theme.fontFamily,
                        headerFontFamily: theme.headerFontFamily || theme.fontFamily,
                        notificationStyle: { ...config.notificationStyle, backgroundColor: theme.primary }
                      })} className={`group relative p-3 rounded-xl border text-left transition-all overflow-hidden ${isActive ? 'bg-white border-blue-500 ring-1 ring-blue-500 shadow-md' : 'bg-white border-gray-200 hover:border-blue-300 hover:shadow-sm'}`}>
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-8 h-8 rounded-full shadow-sm" style={{ background: theme.background }}></div>
                          <span className={`text-xs font-bold ${isActive ? 'text-gray-900' : 'text-gray-600'}`}>{theme.name}</span>
                        </div>
                        <div className="flex gap-1">
                          <div className="h-1.5 flex-1 rounded-full" style={{ background: theme.primary }}></div>
                          <div className="h-1.5 flex-1 rounded-full" style={{ background: theme.secondary }}></div>
                        </div>
                        {isActive && <div className="absolute top-2 right-2 text-blue-500"><svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg></div>}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Màu sắc thủ công */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Tùy chỉnh màu sắc thủ công</h3>
                  <button onClick={() => { if (window.confirm('Khôi phục màu mặc định?')) updateConfig({ primaryColor: DEFAULT_CONFIG.primaryColor, secondaryColor: DEFAULT_CONFIG.secondaryColor, headerBackground: DEFAULT_CONFIG.headerBackground, sidebarBackground: DEFAULT_CONFIG.sidebarBackground, bodyBackground: DEFAULT_CONFIG.bodyBackground, sidebarTextColor: DEFAULT_CONFIG.sidebarTextColor }); }} className="text-[10px] text-gray-400 hover:text-blue-600 font-bold underline">Reset</button>
                </div>
                <div className="bg-white p-5 rounded-xl border border-gray-200/80 shadow-sm space-y-4">
                  {[
                    { label: 'Màu chủ đạo (Primary)', key: 'primaryColor' as const, value: config.primaryColor },
                    { label: 'Màu phụ (Secondary)', key: 'secondaryColor' as const, value: config.secondaryColor },
                    { label: 'Màu nền khung chat', key: 'bodyBackground' as const, value: config.bodyBackground || '#FFFFFF' },
                    { label: 'Màu chữ Sidebar', key: 'sidebarTextColor' as const, value: config.sidebarTextColor },
                  ].map((item, idx) => (
                    <div key={item.key} className={`flex items-center justify-between group ${idx > 0 ? 'pt-3 border-t border-gray-100' : ''}`}>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-gray-700">{item.label}</span>
                        <span className="text-[10px] text-gray-400 font-mono">{item.value}</span>
                      </div>
                      <div className="h-8 w-14 rounded-lg border border-gray-200 p-1 flex items-center justify-center cursor-pointer relative overflow-hidden bg-gray-50 hover:border-blue-300">
                        <div className="h-full w-full rounded" style={{ backgroundColor: item.value }}></div>
                        <input type="color" className="absolute inset-0 opacity-0 cursor-pointer" value={item.value} onChange={e => updateConfig({ [item.key]: e.target.value })} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Typography */}
              <section className="space-y-4">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Kiểu chữ (Typography)</h3>
                <div className="bg-white p-5 rounded-xl border border-gray-200/80 shadow-sm space-y-4">
                  {[
                    { label: 'Font Header', key: 'headerFontFamily' as const, value: config.headerFontFamily },
                    { label: 'Font Sidebar', key: 'sidebarFontFamily' as const, value: config.sidebarFontFamily },
                    { label: 'Font Khung Chat', key: 'chatFontFamily' as const, value: config.chatFontFamily },
                  ].map(item => (
                    <div key={item.key} className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">{item.label}</label>
                      <select className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={item.value} onChange={e => updateConfig({ [item.key]: e.target.value })}>
                        {FONT_OPTIONS.map(font => <option key={font} value={font}>{font}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </section>

              {/* Notification Style */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Kiểu hiển thị thông báo</h3>
                  <button onClick={() => { if (window.confirm('Khôi phục kiểu thông báo mặc định?')) updateConfig({ notificationStyle: DEFAULT_CONFIG.notificationStyle }); }} className="text-[10px] text-gray-400 hover:text-blue-600 font-bold underline">Reset</button>
                </div>
                <div className="bg-white p-5 rounded-xl border border-gray-200/80 shadow-sm space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Biểu tượng (Icon)</label>
                    <div className="grid grid-cols-5 gap-2">
                      {NOTIFICATION_ICONS_OPTIONS.map((item) => {
                        const isSelected = config.notificationStyle?.icon === item.id || (!config.notificationStyle?.icon && item.id === 'bell');
                        return (
                          <button key={item.id} onClick={() => updateConfig({ notificationStyle: { ...config.notificationStyle, icon: item.id } })} className={`aspect-square flex items-center justify-center rounded-lg border transition-all ${isSelected ? 'bg-blue-50 border-blue-500 text-blue-600 ring-2 ring-blue-200' : 'bg-white border-gray-200 text-gray-400 hover:border-blue-300 hover:text-gray-600'}`} title={item.label}>
                            {item.component}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {[
                    { label: 'Màu nền', key: 'backgroundColor' as const, value: config.notificationStyle?.backgroundColor },
                    { label: 'Màu chữ', key: 'textColor' as const, value: config.notificationStyle?.textColor },
                  ].map((item, idx) => (
                    <div key={item.key} className={`flex items-center justify-between group pt-3 border-t border-gray-100 ${idx === 0 ? 'mt-2' : ''}`}>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-gray-700">{item.label}</span>
                        <span className="text-[10px] text-gray-400 font-mono">{item.value}</span>
                      </div>
                      <div className="h-8 w-14 rounded-lg border border-gray-200 p-1 flex items-center justify-center cursor-pointer relative overflow-hidden bg-gray-50 hover:border-blue-300">
                        <div className="h-full w-full rounded" style={{ backgroundColor: item.value }}></div>
                        <input type="color" className="absolute inset-0 opacity-0 cursor-pointer" value={item.value} onChange={e => updateConfig({ notificationStyle: { ...config.notificationStyle, [item.key]: e.target.value } })} />
                      </div>
                    </div>
                  ))}
                  <div className="space-y-1 pt-3 border-t border-gray-100">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Kích thước chữ</label>
                    <input type="text" className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-900 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none" value={config.notificationStyle?.fontSize} onChange={e => updateConfig({ notificationStyle: { ...config.notificationStyle, fontSize: e.target.value } })} placeholder="e.g., 11px, 0.8rem" />
                  </div>
                </div>
              </section>
            </div>

            {/* Live Preview */}
            <div className="flex-1 bg-gray-100/50 p-6 md:p-10 flex flex-col items-center justify-center relative min-h-[600px] xl:min-h-auto overflow-hidden">
              <div className="absolute inset-0 pattern-grid opacity-10 pointer-events-none"></div>
              <div className="flex items-center gap-2 mb-6 text-gray-400 font-bold uppercase text-xs tracking-widest animate-fade-in-up">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>Live Preview
              </div>
              <ChatbotDemoWidget config={config} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;
