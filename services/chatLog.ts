
import { db } from './firebase';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, orderBy, query, limit, onSnapshot, where } from "firebase/firestore";
import { ChatSession, ChatStatus, Message } from '../types';
import { TrainingService } from './training';

const LOGS_COLLECTION = "ftu_chat_logs";

const logErrorSafe = (prefix: string, error: any) => {
    try {
        const msg = error?.message || (typeof error === 'string' ? error : 'Unknown Error');
        console.error(`${prefix} ${msg}`);
    } catch (e) {
        console.error(prefix + " (Unprintable circular error)");
    }
};

export const ChatLogService = {
  saveLog: async (session: ChatSession): Promise<void> => {
    try {
      const docRef = doc(db, LOGS_COLLECTION, session.id);
      
      const safeMessages = session.messages.map(m => ({
        role: m.role,
        content: m.content,
        timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
        feedback: m.feedback || null,
        senderName: m.senderName || null,
        avatar: m.avatar || null
      }));

      const dataToSave: any = {
          id: session.id,
          startTime: session.startTime,
          lastActivity: session.lastActivity,
          preview: session.preview,
          messages: safeMessages,
          status: session.status,
          deviceInfo: session.deviceInfo || 'Desktop',
          note: session.note || null,
          rootUnitId: session.rootUnitId !== undefined ? session.rootUnitId : null,
          involvedUnitIds: session.involvedUnitIds || []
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
            status: statusToSave,
            unitId: session.unitId || null,
            rootUnitId: session.rootUnitId !== undefined ? session.rootUnitId : (currentData.rootUnitId || null),
            involvedUnitIds: session.involvedUnitIds || currentData.involvedUnitIds || []
          });
      } else {
          await setDoc(docRef, dataToSave);
      }
    } catch (error) {
      logErrorSafe("Error saving chat log:", error);
    }
  },

  sendFeedback: async (sessionId: string, messageIndex: number, feedback: 'like' | 'dislike', messages: Message[]): Promise<void> => {
      try {
          const updatedMessages = [...messages];
          if (updatedMessages[messageIndex]) {
              updatedMessages[messageIndex].feedback = feedback;
          }

          const docRef = doc(db, LOGS_COLLECTION, sessionId);
          const safeMessages = updatedMessages.map(m => ({
            role: m.role,
            content: m.content,
            timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
            feedback: m.feedback || null,
            senderName: m.senderName || null,
            avatar: m.avatar || null
          }));
          
          await updateDoc(docRef, { messages: safeMessages });

          if (feedback === 'dislike') {
              const badAnswer = updatedMessages[messageIndex];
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
            feedback: null,
            senderName: m.senderName || null,
            avatar: m.avatar || null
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

  getLogs: async (limitCount = 50, unitId?: string | null, includeAllUnits = false): Promise<ChatSession[]> => {
    try {
      const q = query(
        collection(db, LOGS_COLLECTION), 
        orderBy("lastActivity", "desc"), 
        limit(limitCount * 5)
      );
      
      const querySnapshot = await getDocs(q);
      const logs: ChatSession[] = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data() as ChatSession;
        if (unitId) {
            // Unit Admin: CHỈ lấy bản ghi của unit này
            // Bao gồm: phiên trực tiếp + slice từ Portal
            if (data.unitId === unitId) {
                logs.push(data);
            }
        } else if (includeAllUnits) {
            logs.push(data);
        } else {
            // [SỬA] Portal Admin: CHỈ lấy bản ghi không có unitId
            // Tức là phiên bắt đầu từ Portal Bot, không phải từ bot vệ tinh độc lập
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

  getLogsByDateRange: async (startDate: string, endDate: string, unitId?: string | null): Promise<ChatSession[]> => {
    try {
      const q = query(
          collection(db, LOGS_COLLECTION),
          where("startTime", ">=", startDate),
          where("startTime", "<=", endDate)
      );
      
      const querySnapshot = await getDocs(q);
      const logs: ChatSession[] = [];
      querySnapshot.forEach((doc) => {
         const data = doc.data() as ChatSession;
         
         if (unitId) {
             // Unit Admin: CHỈ lấy bản ghi của unit này
             if (data.unitId !== unitId) return;
         } else {
             // [SỬA] Portal Admin: CHỈ lấy bản ghi không có unitId
             if (data.unitId) return;
         }
         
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
