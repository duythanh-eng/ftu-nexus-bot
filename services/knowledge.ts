
import { db, storage, auth } from './firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { signInAnonymously } from "firebase/auth";
// @ts-ignore
import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore
import { Readability } from '@mozilla/readability';
// @ts-ignore
import readXlsxFile from 'read-excel-file';

// --- PDFJS WORKER CONFIGURATION ---
const pdfjs = (pdfjsLib as any).default || pdfjsLib;
const PDFJS_VERSION = '3.11.174';
if (pdfjs.GlobalWorkerOptions) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;
}

const COLLECTION = "ftu_chatbot_data";
const DOC = "knowledge";

// --- BỎ QUA CÁC FILE RÁC (GIỮ PDF/DOC/XLS) ---
const IGNORED_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg', '.webp', '.ico',
  '.mp4', '.mp3', '.wav', '.avi', '.mov', '.zip', '.rar', '.7z', '.exe', '.css', '.js', '.json',
  '.ppt', '.pptx' 
];

export interface KnowledgeDocument {
  id: string;
  name: string;
  url: string; 
  storagePath?: string; 
  uploadedAt: string;
  type: string;
  size: number;
  textContent?: string;
  sourceType?: 'JINA_READER' | 'PROXY_HTML' | 'PDF_ENGINE' | 'FILE' | 'PDF_LINK_ONLY';
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const KnowledgeService = {
  getDocuments: async (unitId?: string | null): Promise<KnowledgeDocument[]> => {
    try {
      const docId = unitId ? `knowledge_${unitId}` : DOC;
      const docRef = doc(db, COLLECTION, docId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists() && docSnap.data().documents) {
        return docSnap.data().documents as KnowledgeDocument[];
      }
      return [];
    } catch (error) {
      return [];
    }
  },

  // --- ENGINE 1: JINA AI READER (Content) ---
  fetchWithJina: async (url: string): Promise<{ markdown: string, title: string } | null> => {
      try {
          const response = await fetch(`https://r.jina.ai/${url}`, {
              method: 'GET',
              headers: { 'X-No-Cache': 'true' }
          });
          if (!response.ok) return null;
          const text = await response.text();
          if (text.includes("Access Denied") || text.length < 50) return null;

          const lines = text.split('\n');
          let title = lines[0].replace(/^#\s+/, '').trim();
          if (title.startsWith("Title:")) title = title.replace("Title:", "").trim();
          
          return { markdown: text, title };
      } catch (e) { return null; }
  },

  // --- ENGINE 2: ROBUST LINK EXTRACTOR (Proxy Rotation) ---
  fetchLinksFromRawHtml: async (url: string): Promise<string[]> => {
      // Danh sách Proxy mạnh mẽ hơn để lấy Raw HTML
      const proxies = [
          // Ưu tiên 1: CorsProxy.io (Trả về Raw HTML trực tiếp, ít bị chặn)
          (u: string) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
          // Ưu tiên 2: CodeTabs (Backup)
          (u: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
          // Ưu tiên 3: AllOrigins (JSON wrap - xử lý khác)
          (u: string) => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`
      ];

      for (const proxyGen of proxies) {
          try {
              const proxyUrl = proxyGen(url);
              const response = await fetch(proxyUrl);
              if (!response.ok) continue;

              let html = "";
              if (proxyUrl.includes("allorigins")) {
                  const data = await response.json();
                  html = data.contents;
              } else {
                  html = await response.text();
              }

              if (!html || html.length < 100) continue;

              const parser = new DOMParser();
              const doc = parser.parseFromString(html, "text/html");
              const anchors = doc.querySelectorAll('a');
              const links: string[] = [];
              
              anchors.forEach(a => {
                  const href = a.getAttribute('href');
                  if (href && (href.startsWith('http') || href.startsWith('/'))) {
                      try {
                          const absoluteUrl = new URL(href, url).href;
                          // Chỉ lấy link thuộc domain FTU
                          if (absoluteUrl.includes('ftu.edu.vn') || absoluteUrl.includes('google.com/file')) {
                              const lower = absoluteUrl.toLowerCase().split('?')[0];
                              const isIgnored = IGNORED_EXTENSIONS.some(ext => lower.endsWith(ext));
                              if (!isIgnored) {
                                  links.push(absoluteUrl);
                              }
                          }
                      } catch (e) {}
                  }
              });
              
              // Nếu tìm thấy link, trả về ngay (không cần thử proxy khác)
              if (links.length > 0) return [...new Set(links)];

          } catch (e) {
              // Thử proxy tiếp theo
          }
      }
      return [];
  },

  // Helper: Extract links from Markdown if HTML fails
  extractLinksFromMarkdown: (markdown: string, baseUrl: string): string[] => {
      const links: string[] = [];
      const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g;
      let match;
      while ((match = linkRegex.exec(markdown)) !== null) {
           const foundUrl = match[2];
           if ((foundUrl.includes('ftu.edu.vn') || foundUrl.includes('google.com/file')) && 
               !IGNORED_EXTENSIONS.some(ext => foundUrl.toLowerCase().endsWith(ext))) {
               links.push(foundUrl);
           }
      }
      return links;
  },

  // --- ENGINE 3: PROXY FALLBACK CONTENT ---
  fetchWithProxyReadability: async (url: string): Promise<{ markdown: string, title: string } | null> => {
       try {
          const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
          const response = await fetch(proxyUrl);
          const data = await response.json();
          const html = data.contents;
          if (!html) return null;

          const parser = new DOMParser();
          const doc = parser.parseFromString(html, "text/html");
          const reader = new Readability(doc);
          const article = reader.parse();

          if (!article) return null;
          let content = article.textContent || "";
          content = content.replace(/\n\s*\n/g, '\n\n').trim();

          return {
              markdown: `>>> PROXY CONTENT\nTitle: ${article.title}\n\n${content}`,
              title: article.title || "No Title"
          };
      } catch (e) { return null; }
  },

  // --- ENGINE 4: PDF PROCESSOR ---
  processPdf: async (url: string): Promise<string | null> => {
      const proxies = [
          (u: string) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
          (u: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
      ];
      
      let buffer: ArrayBuffer | null = null;
      for (const p of proxies) {
          try {
              const res = await fetch(p(url));
              if (res.ok) {
                  buffer = await res.arrayBuffer();
                  if (buffer.byteLength > 500) break; 
              }
          } catch (e) { }
      }

      if (!buffer) return null;

      try {
          const loadingTask = pdfjs.getDocument({ 
              data: buffer,
              cMapUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/cmaps/`,
              cMapPacked: true
          });
          const pdf = await loadingTask.promise;
          let fullText = "";
          const maxPages = Math.min(pdf.numPages, 10);
          for (let i = 1; i <= maxPages; i++) {
              const page = await pdf.getPage(i);
              const textContent = await page.getTextContent();
              const strings = textContent.items.map((item: any) => item.str);
              fullText += strings.join(" ") + "\n\n";
          }
          return fullText;
      } catch (e) { return null; }
  },

  // --- MAIN CRAWLER LOOP ---
  crawlWebsite: async (
      startUrl: string, 
      maxDepth: number = 2, 
      onProgress?: (log: string) => void,
      unitId?: string | null
  ): Promise<void> => {
      const visited = new Set<string>();
      const queue: { url: string, depth: number }[] = [{ url: startUrl, depth: 0 }];
      const maxPages = 20;
      let pagesProcessed = 0;
      const newlyDiscoveredDocs: KnowledgeDocument[] = [];

      while (queue.length > 0 && pagesProcessed < maxPages) {
          const { url, depth } = queue.shift()!;
          let normalizedUrl = url.split('#')[0].replace(/\/$/, "");
          
          if (visited.has(normalizedUrl)) continue;
          visited.add(normalizedUrl);

          const lower = normalizedUrl.toLowerCase().split('?')[0];
          if (IGNORED_EXTENSIONS.some(ext => lower.endsWith(ext))) continue;

          pagesProcessed++;
          onProgress?.(`[${pagesProcessed}/${maxPages}] Đang xử lý: ${url}`);
          await sleep(800);

          const isPdf = lower.endsWith('.pdf') || url.includes('/download/') || url.includes('format=pdf');
          
          let content = "";
          let title = "";
          let discoveredLinks: string[] = [];
          let type: any = 'JINA_READER';

          try {
              if (isPdf) {
                  onProgress?.(`   📄 Đang tải tài liệu PDF...`);
                  title = url.split('/').pop() || "Tài liệu PDF";
                  const pdfText = await KnowledgeService.processPdf(url);
                  
                  if (pdfText && pdfText.length > 50) {
                      content = `>>> PDF CONTENT\nSOURCE: ${url}\n\n${pdfText}`;
                      type = 'PDF_ENGINE';
                      onProgress?.(`   ✅ Đã đọc xong PDF (${pdfText.length} ký tự).`);
                  } else {
                      content = `>>> PDF LINK ONLY\nTITLE: ${title}\nURL: ${url}`;
                      type = 'PDF_LINK_ONLY';
                      onProgress?.(`   ⚠️ PDF bảo mật. Đã lưu link.`);
                  }
              } else {
                  // 1. Tải nội dung bằng Jina
                  const jinaResult = await KnowledgeService.fetchWithJina(url);
                  let rawLinks: string[] = [];

                  // 2. Cố gắng lấy link bằng Proxy (Mạnh hơn)
                  try {
                      rawLinks = await KnowledgeService.fetchLinksFromRawHtml(url);
                  } catch (e) { console.error(e); }

                  if (jinaResult) {
                      content = jinaResult.markdown;
                      title = jinaResult.title;
                      type = 'JINA_READER';
                      
                      // 3. Nếu Proxy không lấy được link (0 link), fallback sang lấy từ Markdown của Jina
                      if (rawLinks.length === 0) {
                          const markdownLinks = KnowledgeService.extractLinksFromMarkdown(content, url);
                          if (markdownLinks.length > 0) {
                              rawLinks = markdownLinks;
                              onProgress?.(`   ℹ️ Proxy bị chặn, đã trích xuất ${rawLinks.length} link từ nội dung bài viết.`);
                          }
                      }
                  } else {
                      // Fallback: Nếu Jina lỗi, dùng Proxy lấy nội dung
                      const proxyResult = await KnowledgeService.fetchWithProxyReadability(url);
                      if (proxyResult) {
                          content = proxyResult.markdown;
                          title = proxyResult.title;
                          type = 'PROXY_HTML';
                      }
                  }

                  discoveredLinks = rawLinks;
                  
                  if (content) {
                      onProgress?.(`   ✅ Đã tải nội dung. Tìm thấy ${discoveredLinks.length} liên kết.`);
                  } else {
                      onProgress?.(`   ❌ Không thể truy cập.`);
                  }
              }

              if (content && content.length > 50) {
                  newlyDiscoveredDocs.push({
                      id: Date.now().toString() + Math.random().toString().substr(2, 5),
                      name: `[${type}] ${title.substring(0, 50)}...`,
                      url: url,
                      uploadedAt: new Date().toISOString(),
                      type: isPdf ? 'PDF' : 'WEB',
                      size: content.length,
                      textContent: content,
                      sourceType: type
                  });

                  if (depth < maxDepth && discoveredLinks.length > 0) {
                      const uniqueLinks = discoveredLinks.filter(l => !visited.has(l.split('#')[0].replace(/\/$/, "")));
                      let pdfCount = 0;
                      for (const link of uniqueLinks) {
                          const linkLower = link.toLowerCase();
                          if (linkLower.includes('.pdf') || linkLower.includes('download')) {
                              queue.unshift({ url: link, depth: depth + 1 });
                              pdfCount++;
                          } else {
                              queue.push({ url: link, depth: depth + 1 });
                          }
                      }
                      if(pdfCount > 0) onProgress?.(`   ↳ Ưu tiên thêm ${pdfCount} PDF vào hàng đợi.`);
                  }
              }

          } catch (err: any) {
              onProgress?.(`   ❌ Lỗi: ${err.message}`);
          }
      }

      if (newlyDiscoveredDocs.length > 0) {
          onProgress?.(`💾 Đang lưu ${newlyDiscoveredDocs.length} tài liệu...`);
          const currentDocs = await KnowledgeService.getDocuments(unitId);
          
          const finalDocs = [...currentDocs];
          for (const newDoc of newlyDiscoveredDocs) {
              const idx = finalDocs.findIndex(d => d.url === newDoc.url);
              if (idx > -1) finalDocs[idx] = newDoc;
              else finalDocs.unshift(newDoc);
          }

          const docIdName = unitId ? `knowledge_${unitId}` : DOC;
          const docRef = doc(db, COLLECTION, docIdName);
          await setDoc(docRef, { documents: finalDocs }, { merge: true });
          onProgress?.(`✅ QUY TRÌNH HOÀN TẤT!`);
      } else {
          onProgress?.(`⚠️ Không tìm thấy dữ liệu mới.`);
      }
  },

  // --- UPLOAD THỦ CÔNG ---
  uploadDocument: async (file: File, unitId?: string | null): Promise<KnowledgeDocument | null> => {
    try {
      // 1. Ensure Auth (Fix for permission issues if rules require auth)
      if (!auth.currentUser) {
          try {
              console.log("Attempting anonymous auth before upload...");
              await signInAnonymously(auth);
          } catch (authErr) {
              console.warn("Auth failed, proceeding anyway:", authErr);
          }
      }

      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
      const storagePath = `knowledge/${unitId || 'portal'}/${timestamp}_${safeName}`;
      const storageRef = ref(storage, storagePath);
      
      // Upload file lên Firebase Storage
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      
      let extractedContent = "";
      
      // 1. Handle PDF
      if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
          const arrayBuffer = await file.arrayBuffer();
          const loadingTask = pdfjs.getDocument({ 
              data: arrayBuffer,
              cMapUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/cmaps/`,
              cMapPacked: true,
          });
          const pdf = await loadingTask.promise;
          const maxPages = Math.min(pdf.numPages, 10); 
          for (let i = 1; i <= maxPages; i++) {
              const page = await pdf.getPage(i);
              const textContent = await page.getTextContent();
              extractedContent += textContent.items.map((item: any) => item.str).join(' ') + "\n";
          }
      } 
      // 2. Handle EXCEL
      else if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
          try {
              const rows = await readXlsxFile(file);
              // Convert rows to markdown-like table string
              if (rows && rows.length > 0) {
                  extractedContent = rows.map((row: any) => 
                      row.map((cell: any) => (cell === null || cell === undefined) ? '' : cell.toString()).join(' | ')
                  ).join('\n');
                  extractedContent = ">>> EXCEL DATA START <<<\n" + extractedContent + "\n>>> EXCEL DATA END <<<";
              }
          } catch (e) {
              console.warn("Lỗi đọc file Excel:", e);
              extractedContent = "(File Excel này không thể đọc nội dung tự động. Vui lòng kiểm tra định dạng.)";
          }
      }

      const newDoc: KnowledgeDocument = {
        id: timestamp.toString(),
        name: file.name,
        url: downloadURL,
        storagePath: storagePath,
        uploadedAt: new Date().toISOString(),
        type: file.name.split('.').pop()?.toUpperCase() || 'FILE',
        size: file.size,
        textContent: `>>> UPLOADED FILE\nNAME: ${file.name}\nLINK: ${downloadURL}\n\n${extractedContent}`,
        sourceType: 'FILE'
      };

      const currentDocs = await KnowledgeService.getDocuments(unitId);
      const docId = unitId ? `knowledge_${unitId}` : DOC;
      const docRef = doc(db, COLLECTION, docId);
      await setDoc(docRef, { documents: [newDoc, ...currentDocs] }, { merge: true });
      return newDoc;
    } catch (error: any) { 
        console.error("Upload Error:", error);
        if (error.code === 'storage/unauthorized') {
            console.error("LỖI QUYỀN TRUY CẬP (403 UNAUTHORIZED)!\n\nLý do: Firebase Storage chặn upload từ người dùng chưa xác thực hoặc rules chưa mở.\n\nGIẢI PHÁP:\n1. Vào Firebase Console -> Build -> Storage -> Rules.\n2. Sửa thành: allow read, write: if true;\n3. Hoặc vào Authentication -> Sign-in method -> Bật 'Anonymous'.");
        }
        return null; 
    }
  },

  updateDocumentContent: async (docId: string, newContent: string, unitId?: string | null): Promise<boolean> => {
      try {
          const currentDocs = await KnowledgeService.getDocuments(unitId);
          const updatedDocs = currentDocs.map(d => d.id === docId ? { ...d, textContent: newContent } : d);
          const docIdName = unitId ? `knowledge_${unitId}` : DOC;
          const docRef = doc(db, COLLECTION, docIdName);
          await setDoc(docRef, { documents: updatedDocs }, { merge: true });
          return true;
      } catch (error) { return false; }
  },

  deleteDocument: async (docId: string, storagePath?: string, unitId?: string | null): Promise<boolean> => {
    if (storagePath) {
        try { await deleteObject(ref(storage, storagePath)); } catch (e) {}
    }
    try {
        const docIdName = unitId ? `knowledge_${unitId}` : DOC;
        const docRef = doc(db, COLLECTION, docIdName);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            const data = docSnap.data();
            const updatedDocs = (data.documents as KnowledgeDocument[]).filter(d => d.id !== docId);
            await setDoc(docRef, { documents: updatedDocs }, { merge: true });
        }
        return true; 
    } catch (dbError) { return false; }
  },
  
  learnFromWebsite: async (url: string) => { return { doc: null, discoveredLinks: [] }; },

  // --- AUTO SYNC ENGINE ---
  syncFromGoogleDoc: async (url: string): Promise<string | null> => {
    // Chuyển đổi link Google Docs sang link Export Text nếu cần
    let targetUrl = url;
    if (url.includes('docs.google.com/document/d/')) {
      const docIdMatch = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
      if (docIdMatch && docIdMatch[1]) {
        targetUrl = `https://docs.google.com/document/d/${docIdMatch[1]}/export?format=txt`;
      }
    }

    const proxies = [
      (u: string) => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`,
      (u: string) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
      (u: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`
    ];

    for (const proxyGen of proxies) {
      try {
        const proxyUrl = proxyGen(targetUrl);
        const response = await fetch(proxyUrl);
        if (!response.ok) continue;

        let text = "";
        if (proxyUrl.includes("allorigins")) {
          const data = await response.json();
          text = data.contents;
        } else {
          text = await response.text();
        }

        if (text && text.length > 10) {
          // Làm sạch nội dung (loại bỏ các ký tự điều khiển rác nếu có)
          return text.trim();
        }
      } catch (e) {
        console.warn("Proxy failed for sync:", e);
      }
    }
    return null;
  },

  saveAutoSyncContent: async (content: string, unitId?: string | null): Promise<void> => {
    try {
      const docId = unitId ? `auto_sync_data_${unitId}` : "auto_sync_data";
      const docRef = doc(db, COLLECTION, docId);
      await setDoc(docRef, { 
        content, 
        updatedAt: new Date().toISOString(),
        size: content.length
      }, { merge: true });
    } catch (error) {
      console.error("Error saving auto sync content:", error);
    }
  },

  getAutoSyncContent: async (unitId?: string | null): Promise<string | null> => {
    try {
      const docId = unitId ? `auto_sync_data_${unitId}` : "auto_sync_data";
      const docRef = doc(db, COLLECTION, docId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data().content || null;
      }
      return null;
    } catch (error) {
      console.error("Error getting auto sync content:", error);
      return null;
    }
  }
};
