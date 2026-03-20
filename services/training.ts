
import { db } from './firebase';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, deleteDoc, where, onSnapshot } from "firebase/firestore";
import { TrainingQueueItem } from '../types';

const QUEUE_COLLECTION = "ftu_training_queue";

export const TrainingService = {
  // Thêm vào hàng đợi khi người dùng Dislike
  addToQueue: async (item: Omit<TrainingQueueItem, 'id' | 'status'>): Promise<void> => {
    try {
      const newId = Date.now().toString();
      const docRef = doc(db, QUEUE_COLLECTION, newId);
      const data: TrainingQueueItem = {
        ...item,
        id: newId,
        status: 'pending'
      };
      await setDoc(docRef, data);
    } catch (error) {
      console.error("Error adding to training queue:", error);
    }
  },

  // Lấy danh sách cần duyệt (Legacy)
  getPendingItems: async (): Promise<TrainingQueueItem[]> => {
    try {
      const q = query(collection(db, QUEUE_COLLECTION), where("status", "==", "pending"));
      const querySnapshot = await getDocs(q);
      const items: TrainingQueueItem[] = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({ ...data, id: docSnap.id } as TrainingQueueItem);
      });
      return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } catch (error) {
      console.error("Error fetching training items:", error);
      return [];
    }
  },

  // [NEW] Lắng nghe dữ liệu thực (Realtime)
  subscribeToPendingItems: (callback: (items: TrainingQueueItem[]) => void) => {
    const q = query(collection(db, QUEUE_COLLECTION), where("status", "==", "pending"));
    
    return onSnapshot(q, (snapshot) => {
      const items: TrainingQueueItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({ ...data, id: docSnap.id } as TrainingQueueItem);
      });
      const sortedItems = items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      callback(sortedItems);
    });
  },

  // Đánh dấu đã xử lý
  resolveItem: async (id: string, correction: string, adminName: string): Promise<boolean> => {
    if (!id) return false;
    try {
      const docRef = doc(db, QUEUE_COLLECTION, id);
      await updateDoc(docRef, {
        status: 'resolved',
        correction: correction,
        resolvedBy: adminName,
        resolvedAt: new Date().toISOString()
      });
      return true;
    } catch (error) {
      console.error("Error resolving item:", error);
      return false;
    }
  },

  // Xóa vĩnh viễn (Hard Delete) - FIX TRIỆT ĐỂ LỖI KHÔNG XÓA ĐƯỢC
  ignoreItem: async (id: string): Promise<boolean> => {
    if (!id) return false;
    const docRef = doc(db, QUEUE_COLLECTION, id);
    try {
      // Xóa vật lý document khỏi Firestore
      await deleteDoc(docRef); 
      return true;
    } catch (error) {
      console.error("Error ignoring item (Hard delete failed):", error);
      return false;
    }
  }
};
