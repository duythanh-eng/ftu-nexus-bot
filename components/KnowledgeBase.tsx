import { useToast } from '../components/Toast';
import React, { useState, useEffect, useRef } from 'react';
import { ICONS } from '../constants';
import { KnowledgeService, KnowledgeDocument } from '../services/knowledge';

interface KnowledgeBaseProps {
    unitId?: string | null;
}

const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ unitId }) => {
  const { showToast } = useToast();
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Scraper State
  const [crawlUrl, setCrawlUrl] = useState('');
  const [isCrawling, setIsCrawling] = useState(false);
  const [isDeepCrawl, setIsDeepCrawl] = useState(false);
  const [scrapeLogs, setScrapeLogs] = useState<string[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const [editingDoc, setEditingDoc] = useState<KnowledgeDocument | null>(null);
  const [editContent, setEditContent] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ doc: KnowledgeDocument, isDeleting: boolean } | null>(null);

  useEffect(() => { loadDocuments(); }, [unitId]);

  // Auto scroll logs
  useEffect(() => {
      if (logsEndRef.current) {
          logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
      }
  }, [scrapeLogs]);

  const loadDocuments = async () => {
    setIsLoading(true);
    const docs = await KnowledgeService.getDocuments(unitId);
    setDocuments(docs);
    setIsLoading(false);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 10 * 1024 * 1024) {
        showToast("File quá lớn! Vui lòng chọn file dưới 10MB.", "warning");
        return;
      }
      setIsUploading(true);
      const newDoc = await KnowledgeService.uploadDocument(file, unitId);
      if (newDoc) {
        setDocuments(prev => [newDoc, ...prev]);
        setEditingDoc(newDoc);
        setEditContent(newDoc.textContent || '');
      } else {
        showToast("Có lỗi xảy ra khi tải lên.", "error");
      }
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const addLog = (msg: string) => {
      setScrapeLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  const handleScrape = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!crawlUrl || !crawlUrl.startsWith('http')) {
          showToast("Vui lòng nhập URL hợp lệ.", "warning");
          return;
      }
      
      setIsCrawling(true);
      setScrapeLogs([]); // Clear old logs
      addLog(`🚀 Bắt đầu tiến trình quét cho: ${crawlUrl}`);
      addLog(`⚙️ Chế độ: ${isDeepCrawl ? 'Quét sâu (Recursive - Depth 3)' : 'Trang đơn'}`);
      
      try {
          const depth = isDeepCrawl ? 3 : 0;
          await KnowledgeService.crawlWebsite(crawlUrl, depth, (msg) => {
              addLog(msg);
          }, unitId);
          
          addLog("✅ Đã hoàn tất toàn bộ quy trình. Đang làm mới dữ liệu...");
          await loadDocuments();
      } catch (error) {
          console.error(error);
          addLog(`❌ Lỗi nghiêm trọng: ${error}`);
      }
      setIsCrawling(false);
  };

  // ... (Delete and Edit handlers remain same)
  const handleDeleteClick = (e: React.MouseEvent, doc: KnowledgeDocument) => {
    e.preventDefault(); e.stopPropagation();
    setDeleteConfirm({ doc, isDeleting: false });
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    setDeleteConfirm(prev => prev ? { ...prev, isDeleting: true } : null);
    const { doc } = deleteConfirm;
    const success = await KnowledgeService.deleteDocument(doc.id, doc.storagePath, unitId);
    if (success) {
      setDocuments(prev => prev.filter(d => d.id !== doc.id));
      setDeleteConfirm(null);
    } else {
      showToast("Lỗi xóa dữ liệu.", "error");
      setDeleteConfirm(null);
    }
  };

  const handleEditClick = (doc: KnowledgeDocument) => {
      setEditingDoc(doc);
      setEditContent(doc.textContent || '');
  };

  const handleSaveContent = async () => {
      if (!editingDoc) return;
      const success = await KnowledgeService.updateDocumentContent(editingDoc.id, editContent, unitId);
      if (success) {
          setDocuments(prev => prev.map(d => d.id === editingDoc.id ? { ...d, textContent: editContent } : d));
          setEditingDoc(null);
          showToast("Đã cập nhật dữ liệu.", "success");
      } else {
          showToast("Lỗi khi lưu.", "error");
      }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in pb-10 relative font-['Inter']">
      
      {/* DELETE CONFIRM */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[160] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
           <div className="bg-white rounded-lg w-full max-w-sm shadow-2xl p-6 border border-gray-200">
              <div className="flex items-center space-x-3 mb-4 text-[#B71C1C]">
                  <div className="p-2 bg-red-50 rounded-full border border-red-100"><ICONS.Trash /></div>
                  <h3 className="font-bold text-lg text-gray-900">Xóa Dữ liệu</h3>
              </div>
              <p className="text-gray-600 text-sm mb-6">Dữ liệu này sẽ bị xóa vĩnh viễn.</p>
              <div className="flex justify-end space-x-3">
                  <button onClick={() => setDeleteConfirm(null)} disabled={deleteConfirm.isDeleting} className="px-4 py-2 rounded-md bg-white border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50">Hủy</button>
                  <button onClick={executeDelete} disabled={deleteConfirm.isDeleting} className="px-4 py-2 rounded-md bg-[#B71C1C] text-white text-sm font-medium hover:bg-[#991b1b] shadow-sm">Xóa</button>
              </div>
           </div>
        </div>
      )}

      {/* EDIT CONTENT MODAL */}
      {editingDoc && (
          <div className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-white rounded-lg w-full max-w-5xl shadow-2xl flex flex-col h-[90vh] border border-gray-200">
                  <div className="p-5 border-b border-gray-200 flex justify-between items-center bg-gray-50">
                      <div>
                          <h3 className="text-gray-900 font-bold text-lg">Chi tiết Dữ liệu</h3>
                          <p className="text-gray-500 text-xs mt-1">
                              {editingDoc.type} - {editingDoc.sourceType}
                          </p>
                      </div>
                      <button onClick={() => setEditingDoc(null)} className="text-gray-400 hover:text-gray-900"><ICONS.Close /></button>
                  </div>
                  <div className="p-0 flex-1 overflow-hidden flex flex-col bg-white relative">
                      <textarea 
                          className="flex-1 w-full bg-white p-6 text-gray-900 text-sm font-mono leading-relaxed focus:outline-none resize-none custom-scrollbar"
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          spellCheck={false}
                      />
                  </div>
                  <div className="p-5 border-t border-gray-200 flex justify-end space-x-3 bg-gray-50 rounded-b-lg">
                      <button onClick={() => setEditingDoc(null)} className="px-4 py-2 rounded-md bg-white border border-gray-300 text-gray-700 text-sm font-bold hover:bg-gray-100">Hủy</button>
                      <button onClick={handleSaveContent} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm flex items-center gap-2">
                          <ICONS.Save /> Lưu Thay Đổi
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* HEADER & INPUT AREA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* FILE UPLOAD CARD */}
          <div className="p-6 rounded-lg bg-white shadow-sm border border-gray-200 hover:border-blue-300 transition-colors flex flex-col justify-between group h-full">
               <div>
                  <h2 className="text-gray-900 font-extrabold text-lg flex items-center gap-2">
                      <span className="text-blue-600 bg-blue-50 p-1.5 rounded-lg"><ICONS.CloudUpload /></span> 
                      File Indexing
                  </h2>
                  <p className="text-gray-500 text-xs mt-2 leading-relaxed">
                      Hỗ trợ PDF, DOCX, XLSX, TXT. Hệ thống sẽ tự động đọc nội dung file.
                  </p>
               </div>
               <button onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="mt-6 w-full py-3 bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300 rounded-lg transition-all text-xs font-bold uppercase tracking-widest shadow-sm active:scale-95 flex items-center justify-center gap-2">
                    {isUploading ? (
                        <><div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div> Đang xử lý...</>
                    ) : (
                        'Chọn File Tài Liệu'
                    )}
                </button>
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} accept=".pdf,.doc,.docx,.txt,.xls,.xlsx" />
          </div>

          {/* SMART SCRAPER CARD */}
          <div className="p-6 rounded-lg bg-gradient-to-br from-white to-purple-50/50 shadow-sm border border-gray-200 hover:border-purple-300 transition-all group h-full relative overflow-hidden flex flex-col">
               <div>
                  <div className="flex items-center gap-3 mb-1">
                      <span className="text-purple-600 bg-purple-50 p-2 rounded-lg"><ICONS.Globe /></span> 
                      <div>
                          <h2 className="text-gray-900 font-extrabold text-lg leading-none">Recursive Web Crawler</h2>
                          <span className="text-[10px] font-bold text-purple-500 uppercase tracking-widest">Internet Scraper Module</span>
                      </div>
                  </div>
                  
                  <p className="text-gray-500 text-xs mt-2 leading-relaxed">
                      Quét toàn bộ website (bao gồm file PDF) để học kiến thức.
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                      <span className="text-[9px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-100">PDF Engine</span>
                      <span className="text-[9px] font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded border border-green-100">Readability</span>
                      <span className="text-[9px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">Recursive BFS</span>
                  </div>
               </div>
               
               <form onSubmit={handleScrape} className="mt-5 flex flex-col gap-3 relative z-10">
                   <div className="flex gap-2">
                        <input 
                            type="text" 
                            placeholder="Nhập URL (VD: https://ftu.edu.vn)" 
                            value={crawlUrl} 
                            onChange={(e) => setCrawlUrl(e.target.value)} 
                            className="flex-1 bg-white border border-gray-300 rounded-lg px-3.5 text-gray-900 text-xs outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all font-medium shadow-sm" 
                        />
                        <button 
                            type="submit" 
                            disabled={isCrawling || !crawlUrl} 
                            className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-all text-xs font-bold uppercase shadow-md hover:shadow-lg active:scale-95 whitespace-nowrap flex items-center gap-2"
                        >
                            {isCrawling ? (
                                <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Stop</>
                            ) : (
                                'Start Scan'
                            )}
                        </button>
                   </div>
                   
                   <label className="flex items-center gap-2 cursor-pointer select-none">
                       <input 
                            type="checkbox" 
                            checked={isDeepCrawl} 
                            onChange={(e) => setIsDeepCrawl(e.target.checked)} 
                            className="w-4 h-4 text-purple-600 bg-gray-100 border-gray-300 rounded focus:ring-purple-500"
                       />
                       <span className="text-xs font-semibold text-gray-700">Chế độ quét sâu (Recursive Mode - Depth 3)</span>
                   </label>
               </form>
          </div>
      </div>

      {/* TERMINAL LOGS (SHOW WHEN CRAWLING OR HAS LOGS) */}
      {(isCrawling || scrapeLogs.length > 0) && (
          <div className="bg-gray-900 rounded-lg p-4 font-mono text-xs text-green-400 h-48 overflow-y-auto custom-scrollbar shadow-inner border border-gray-800">
              {scrapeLogs.map((log, i) => (
                  <div key={i} className="mb-1 break-words border-b border-gray-800/50 pb-1 last:border-0">{log}</div>
              ))}
              <div ref={logsEndRef} />
          </div>
      )}

      {/* DATA TABLE */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden min-h-[400px]">
        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
            <h3 className="font-bold text-gray-700 text-sm">Kho Dữ liệu ({documents.length})</h3>
        </div>
        
        {isLoading ? (
            <div className="flex items-center justify-center h-[350px] text-gray-400"><ICONS.Gear /></div>
        ) : documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[350px] text-gray-400 space-y-4">
                <div className="opacity-20 scale-150"><ICONS.Database /></div>
                <p className="text-sm">Chưa có dữ liệu nào.</p>
            </div>
        ) : (
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-gray-200 bg-gray-50 text-gray-500">
                            <th className="p-4 text-[10px] font-bold uppercase tracking-wider pl-6">Nguồn</th>
                            <th className="p-4 text-[10px] font-bold uppercase tracking-wider">URL</th>
                            <th className="p-4 text-[10px] font-bold uppercase tracking-wider">Loại</th>
                            <th className="p-4 text-[10px] font-bold uppercase tracking-wider text-right pr-6">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {documents.map((doc) => (
                            <tr key={doc.id} className="group hover:bg-blue-50/30 transition-colors">
                                <td className="p-4 pl-6">
                                    <div className="font-bold text-gray-900 text-xs truncate max-w-[300px]" title={doc.name}>{doc.name}</div>
                                    <div className="text-[10px] text-gray-400 font-mono mt-0.5">{new Date(doc.uploadedAt).toLocaleString()}</div>
                                </td>
                                <td className="p-4">
                                    <a href={doc.url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline font-medium truncate max-w-[250px] block" title={doc.url}>
                                        {doc.url}
                                    </a>
                                </td>
                                <td className="p-4">
                                    <span className={`text-[9px] px-2 py-0.5 rounded font-bold border ${doc.type === 'PDF' ? 'bg-red-50 text-red-700 border-red-100' : 'bg-blue-50 text-blue-700 border-blue-100'}`}>
                                        {doc.type}
                                    </span>
                                </td>
                                <td className="p-4 text-right pr-6">
                                    <div className="flex items-center justify-end space-x-2">
                                        <button onClick={() => handleEditClick(doc)} className="text-gray-500 hover:text-blue-600"><ICONS.Edit /></button>
                                        <button onClick={(e) => handleDeleteClick(e, doc)} className="text-gray-500 hover:text-red-600"><ICONS.Trash /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )}
      </div>
    </div>
  );
};

export default KnowledgeBase;
