
import React from 'react';

interface ConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    body: string;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({ isOpen, onClose, onConfirm, title, body }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
            <div className="card w-11/12 max-w-sm p-5 rounded-lg shadow-xl text-center" onClick={(e) => e.stopPropagation()}>
                <h3 className="text-xl font-semibold mb-4">{title}</h3>
                <p className="mb-6">{body}</p>
                <div className="flex justify-center gap-3">
                    <button onClick={onClose} className="btn btn-secondary font-semibold py-2 px-5 rounded-lg">إلغاء</button>
                    <button onClick={onConfirm} className="btn btn-danger font-semibold py-2 px-5 rounded-lg">تأكيد</button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmModal;
