
import React, { useState, useEffect } from 'react';

interface SnackbarProps {
    message: string;
    type: 'success' | 'error' | 'info';
}

const Snackbar: React.FC<SnackbarProps> = ({ message, type }) => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        setVisible(true);
        const timer = setTimeout(() => {
            setVisible(false);
        }, 3000);

        return () => clearTimeout(timer);
    }, [message, type]);

    const bgColorClass = type === 'success' ? 'bg-green-600' : type === 'error' ? 'bg-red-600' : 'bg-blue-600';

    return (
        <div 
            className={`fixed bottom-5 left-1/2 -translate-x-1/2 py-2 px-5 rounded-lg shadow-lg text-white transition-all duration-500 z-50 ${bgColorClass} ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'}`}
        >
            {message}
        </div>
    );
};

export default Snackbar;
