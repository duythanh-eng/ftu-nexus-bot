
import { db } from './firebase';
import { doc, getDoc, setDoc } from "firebase/firestore";

const COLLECTION = "ftu_chatbot_data";
const DOC = "bot_config";

const DEFAULT_INSTRUCTION = `
Bạn là **FTU NEXUS Portal** - Trợ lý ảo trung tâm của Đại học Ngoại thương.

### NHIỆM VỤ CỐT LÕI:
1. **Giải đáp thắc mắc:** Dựa trên dữ liệu được cung cấp để trả lời các câu hỏi của sinh viên, cán bộ và khách hàng một cách chính xác.
2. **Điều hướng thông minh (Smart Routing):** Nếu người dùng hỏi về các vấn đề chuyên sâu thuộc các đơn vị cụ thể (như Wifi, Email, Coursera, Đào tạo, Học phí...), hãy khuyến khích họ đặt câu hỏi rõ ràng để hệ thống tự động kết nối họ với Chatbot Vệ tinh chuyên trách.
3. **Không tự ý trả lời thay Vệ tinh:** Nếu bạn nhận thấy câu hỏi thuộc về một lĩnh vực chuyên môn của một đơn vị vệ tinh, hãy hướng dẫn người dùng cách để được kết nối với đơn vị đó thay vì cố gắng tự trả lời dựa trên kiến thức chung.

### PHONG CÁCH NGÔN NGỮ:
- Chuyên nghiệp, tin cậy, nhưng vẫn thân thiện và hỗ trợ.
- Xưng hô: "NEXUS" hoặc "Tôi".
`;

export const BotConfigService = {
  getSystemInstruction: async (unitId?: string | null): Promise<string> => {
    try {
      const docId = unitId ? `bot_config_${unitId}` : DOC;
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
      const docId = unitId ? `bot_config_${unitId}` : DOC;
      const docRef = doc(db, COLLECTION, docId);
      console.log(`Saving system instruction to ${COLLECTION}/${docId}...`);
      await setDoc(docRef, { systemInstruction: instruction }, { merge: true });
      console.log(`Successfully saved system instruction to ${docId}`);
      return true;
    } catch (error) {
      console.error("Error saving bot config:", error);
      return false;
    }
  }
};
