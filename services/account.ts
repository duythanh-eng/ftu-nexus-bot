import { Account } from '../types';
import { db, auth } from './firebase'; 
import { doc, getDoc, setDoc } from "firebase/firestore";
import { createUserWithEmailAndPassword } from "firebase/auth";

const COLLECTION_NAME = "ftu_chatbot_data";

// ── Tạo document ID riêng cho từng bot ──────────────────────────────
// Bot Tổng:    "accounts"
// Bot Vệ tinh: "accounts_{unitId}"
const getDocName = (unitId?: string | null) =>
  unitId ? `accounts_${unitId}` : 'accounts';

// ── Tạo email mặc định theo quy tắc ─────────────────────────────────
// Bot Tổng:    admin@ftu.edu.vn
// Bot Vệ tinh: admin@{unitId}.ftu.edu.vn
// Ví dụ:       admin@ttcntt.ftu.edu.vn
const buildDefaultEmail = (username: string, unitId?: string | null): string => {
  const domain = unitId
    ? `${unitId.toLowerCase().replace(/[^a-z0-9]/g, '')}.ftu.edu.vn`
    : 'ftu.edu.vn';
  return `${username}@${domain}`;
};

// ── Tạo danh sách tài khoản mặc định cho từng bot ───────────────────
const buildDefaultAccounts = (unitId?: string | null): Account[] => [
  {
    id: '1',
    username: 'admin',
    fullName: 'Hệ thống Admin',
    email: buildDefaultEmail('admin', unitId),
    role: 'Quản trị viên',
    isLocked: false,
    password: 'ftu@123',
  },
];

export const AccountService = {
  // ── Lấy danh sách tài khoản theo bot (unitId) ──────────────────────
  get: async (unitId?: string | null): Promise<Account[]> => {
    try {
      const docRef = doc(db, COLLECTION_NAME, getDocName(unitId));
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        return data.list as Account[];
      } else {
        // Lần đầu — tạo tài khoản mặc định riêng cho bot này
        const defaults = buildDefaultAccounts(unitId);
        await setDoc(docRef, { list: defaults });
        return defaults;
      }
    } catch (error) {
      console.error("Lỗi kết nối Firebase (Accounts):", error);
      return buildDefaultAccounts(unitId);
    }
  },

  // ── Lưu danh sách tài khoản theo bot (unitId) ──────────────────────
  save: async (accounts: Account[], unitId?: string | null): Promise<boolean> => {
    try {
      const docRef = doc(db, COLLECTION_NAME, getDocName(unitId));
      await setDoc(docRef, { list: accounts });

      // Đồng bộ tài khoản mới nhất lên Firebase Auth
      const latestAccount = accounts[accounts.length - 1];
      if (latestAccount?.email && latestAccount?.password) {
        try {
          await createUserWithEmailAndPassword(auth, latestAccount.email, latestAccount.password);
          console.log("Đã tạo Firebase Auth cho:", latestAccount.email);
        } catch (authError: any) {
          if (authError.code !== 'auth/email-already-in-use') {
            console.error("Lỗi tạo Auth:", authError.message);
          }
        }
      }

      return true;
    } catch (error) {
      console.error('Failed to save accounts:', error);
      return false;
    }
  }
};