
import React, { useState, useEffect } from 'react';
import { ICONS } from '../constants';
import { TrainingService } from '../services/training';
import { BotConfigService } from '../services/botConfig';
import { TrainingQueueItem, Account } from '../types';

interface TrainingCenterProps {
    currentUser: Account;
}

const TrainingCenter: React.FC<TrainingCenterProps> = ({ currentUser }) => {
    const [queue, setQueue] = useState<TrainingQueueItem[]>([]);
    const [selectedItem, setSelectedItem] = useState<TrainingQueueItem | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [correction, setCorrection] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

    useEffect(() => {
        const unsubscribe = TrainingService.subscribeToPendingItems((data) => {
            setQueue(data);
            setIsLoading(false);
            if (selectedItem && !data.find(i => i.id === selectedItem.id)) {
                setSelectedItem(null);
                setCorrection('');
            }
        });
        return () => unsubscribe();
    }, [selectedItem?.id]); 

    const handleSelectItem = (item: TrainingQueueItem) => {
        setSelectedItem(item);
        setCorrection(`**Q: ${item.question}**\nA: [Nhập câu trả lời đúng tại đây]`);
    };

    const handleResolve = async () => {
        if (!selectedItem || !correction) return;
        setIsSaving(true);
        
        const currentInstruction = await BotConfigService.getSystemInstruction();
        const feedbackHeader = "\n\n[HỌC TỪ PHẢN HỒI]:";
        let newInstruction = "";

        if (currentInstruction.includes("[HỌC TỪ PHẢN HỒI]:")) {
            newInstruction = `${currentInstruction}\n---\n${correction}`;
        } else {
            newInstruction = `${currentInstruction}${feedbackHeader}\n${correction}`;
        }
        
        await BotConfigService.saveSystemInstruction(newInstruction);
        const success = await TrainingService.resolveItem(selectedItem.id, correction, currentUser.username);
        
        if (success) {
            setSelectedItem(null);
            setCorrection('');
            alert("Đã cập nhật kiến thức cho AI thành công!");
        } else {
            alert("Lỗi khi xử lý.");
        }
        setIsSaving(false);
    };

    const handleIgnoreClick = (e: React.MouseEvent, id: string) => {
        e.preventDefault(); 
        e.stopPropagation();
        setDeleteConfirmId(id);
    };

    const executeIgnore = async () => {
        if (!deleteConfirmId) return;
        const id = deleteConfirmId;
        setDeleteConfirmId(null);
        setProcessingId(id);

        try {
            await TrainingService.ignoreItem(id);
        } catch (err) {
            console.error(err);
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div className="h-full flex flex-col animate-fade-in pb-4 relative">
            {deleteConfirmId && (
                <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white rounded-lg w-full max-w-sm shadow-2xl p-6 transform scale-100 transition-all border border-gray-200">
                        <div className="flex items-center space-x-3 mb-4 text-red-600">
                            <div className="p-2 bg-red-50 rounded-full border border-red-100"><ICONS.Trash /></div>
                            <h3 className="font-bold text-lg text-gray-900">Xóa Phản Hồi</h3>
                        </div>
                        <p className="text-gray-600 text-sm mb-6 leading-relaxed">
                            Bạn có chắc chắn muốn xóa mục này khỏi hàng đợi không?
                        </p>
                        <div className="flex justify-end space-x-3">
                            <button 
                                onClick={() => setDeleteConfirmId(null)} 
                                className="px-4 py-2 rounded-md bg-white border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
                            >
                                Hủy bỏ
                            </button>
                            <button 
                                onClick={executeIgnore} 
                                className="px-4 py-2 rounded-md bg-[#B71C1C] text-white text-sm font-medium hover:bg-[#991b1b] shadow-sm transition-all"
                            >
                                Xác nhận Xóa
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <header className="mb-6 shrink-0 flex items-center justify-between">
                <div>
                    <h2 className="text-gray-900 font-bold text-2xl tracking-tight">Huấn luyện & Phản hồi</h2>
                    <p className="text-gray-500 text-sm mt-1">Duyệt các câu trả lời bị người dùng đánh giá thấp và dạy lại AI.</p>
                </div>
                <div className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-full shadow-sm border border-gray-200">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                    </span>
                    <span className="text-xs text-green-700 font-bold uppercase tracking-wider">Live Sync</span>
                </div>
            </header>

            <div className="flex-1 flex gap-6 min-h-0">
                {/* LEFT LIST */}
                <div className="w-1/3 bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Hàng đợi ({queue.length})</span>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar bg-white">
                        {isLoading ? (
                            <div className="flex justify-center p-8 text-gray-400"><ICONS.Gear /></div>
                        ) : queue.length === 0 ? (
                            <div className="p-10 text-center text-gray-400 text-sm flex flex-col items-center">
                                <span className="mb-3 scale-150 opacity-20"><ICONS.Shield /></span>
                                Chưa có phản hồi cần xử lý.
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {queue.map(item => (
                                    <div 
                                        key={item.id}
                                        className={`relative group border-l-4 transition-all ${selectedItem?.id === item.id ? 'bg-blue-50 border-blue-600' : 'bg-white border-transparent hover:bg-gray-50'}`}
                                    >
                                        <div className="absolute top-3 right-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button 
                                                type="button"
                                                onClick={(e) => handleIgnoreClick(e, item.id)}
                                                disabled={processingId === item.id}
                                                className="p-1.5 bg-white text-gray-400 hover:text-red-600 border border-gray-200 rounded shadow-sm hover:shadow-md transition-all"
                                            >
                                                {processingId === item.id ? (
                                                    <div className="w-3 h-3 border-2 border-red-200 border-t-red-600 rounded-full animate-spin"></div>
                                                ) : (
                                                    <div className="scale-90"><ICONS.Trash /></div>
                                                )}
                                            </button>
                                        </div>

                                        <div onClick={() => handleSelectItem(item)} className="p-4 cursor-pointer pr-10">
                                            <div className="flex justify-between items-start mb-1">
                                                <span className="text-[10px] text-gray-400 font-mono">{new Date(item.timestamp).toLocaleDateString()}</span>
                                            </div>
                                            <div className="text-sm font-bold text-gray-900 line-clamp-1 mb-1">{item.question || '(Không rõ câu hỏi)'}</div>
                                            <div className="text-xs text-red-600 line-clamp-2 italic bg-red-50 px-2 py-1 rounded inline-block max-w-full border border-red-100">"{item.badAnswer}"</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT EDITOR */}
                <div className="flex-1 bg-white rounded-lg shadow-sm border border-gray-200 p-6 flex flex-col">
                    {selectedItem ? (
                        <>
                            <div className="mb-6 space-y-4 overflow-y-auto custom-scrollbar max-h-[40%] pr-2">
                                <div className="p-4 rounded-lg bg-blue-50 border border-blue-100">
                                    <div className="text-xs text-blue-700 font-bold uppercase mb-1">Câu hỏi của User</div>
                                    <div className="text-gray-900 text-sm font-medium">{selectedItem.question}</div>
                                </div>
                                <div className="p-4 rounded-lg bg-red-50 border border-red-100">
                                    <div className="text-xs text-red-700 font-bold uppercase mb-1">Câu trả lời AI (Bị Dislike)</div>
                                    <div className="text-gray-700 text-sm">{selectedItem.badAnswer}</div>
                                </div>
                            </div>
                            
                            <div className="flex-1 flex flex-col">
                                <label className="text-xs text-gray-900 font-bold uppercase tracking-wider mb-2 flex items-center">
                                    <span className="mr-2 text-blue-600"><ICONS.Brain /></span>
                                    Dạy lại Bot (Correction)
                                </label>
                                <textarea 
                                    className="flex-1 w-full bg-gray-50 border border-gray-300 rounded-lg p-4 text-gray-900 text-sm font-mono focus:bg-white focus:border-green-500 focus:ring-1 focus:ring-green-500 outline-none resize-none shadow-inner"
                                    value={correction}
                                    onChange={(e) => setCorrection(e.target.value)}
                                    placeholder="Nhập kiến thức đúng để dạy Bot..."
                                />
                                <div className="text-xs text-gray-500 mt-2 italic">* Nội dung này sẽ được thêm vào System Instruction.</div>
                            </div>

                            <div className="mt-6 flex justify-end space-x-3 pt-4 border-t border-gray-100">
                                <button 
                                    onClick={() => setSelectedItem(null)}
                                    className="px-5 py-2.5 rounded-md bg-white border border-gray-300 text-gray-700 text-xs font-bold uppercase hover:bg-gray-50 transition-colors"
                                >
                                    Hủy
                                </button>
                                <button 
                                    onClick={handleResolve}
                                    disabled={isSaving || !correction.trim()}
                                    className="px-5 py-2.5 rounded-md bg-green-600 hover:bg-green-700 text-white text-xs font-bold uppercase shadow-sm disabled:opacity-50 flex items-center space-x-2 transition-all"
                                >
                                    {isSaving ? <span>Đang lưu...</span> : <><span>Duyệt & Dạy Bot</span><ICONS.Save /></>}
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 space-y-4">
                            <div className="scale-150 opacity-20"><ICONS.Edit /></div>
                            <p className="text-sm font-medium">Chọn một mục từ hàng đợi để xử lý.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default TrainingCenter;
