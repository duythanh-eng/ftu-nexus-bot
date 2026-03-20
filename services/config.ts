import { ChatbotConfig } from '../types';
import { DEFAULT_CONFIG } from '../constants';
import { db } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const COLLECTION_NAME = 'ftu_chatbot_data';

const getDocName = (unitId?: string | null) => unitId ? `config_${unitId}` : 'config';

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
