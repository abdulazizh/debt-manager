import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CapacitorBarcodeScanner, CapacitorBarcodeScannerTypeHint, CapacitorBarcodeScannerCameraDirection } from '@capacitor/barcode-scanner';
import { Capacitor } from '@capacitor/core';
import { QRData } from '../types';
import { decodeQR } from '../utils/qrUtils';

interface QRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'display' | 'scan';
  qrData?: string;
  onScan?: (data: QRData) => void;
  title?: string;
}

const QRCodeModal: React.FC<QRCodeModalProps> = ({ isOpen, onClose, mode, qrData, onScan, title }) => {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');

  if (!isOpen) return null;

  const handleScan = async () => {
    setScanning(true);
    setError(null);
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await CapacitorBarcodeScanner.scanBarcode({
          hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
          scanInstructions: 'وجه الكاميرا نحو رمز QR',
          scanButton: false,
          cameraDirection: CapacitorBarcodeScannerCameraDirection.BACK,
        });
        const decoded = decodeQR(result.ScanResult);
        if (decoded && onScan) {
          onScan(decoded);
          onClose();
        } else {
          setError('رمز QR غير صالح');
        }
      } else {
        const { Html5Qrcode } = await import('html5-qrcode');
        const scanner = new Html5Qrcode('qr-reader');
        try {
          const result = await scanner.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 250, height: 250 } },
            async (decodedText: string) => {
              await scanner.stop();
              const decoded = decodeQR(decodedText);
              if (decoded && onScan) {
                onScan(decoded);
                onClose();
              } else {
                setError('رمز QR غير صالح');
                setScanning(false);
              }
            },
            () => {}
          );
        } catch (scanErr: any) {
          if (scanErr?.toString?.().includes('NotFoundException')) {
            scanner.stop();
          }
          setError(scanErr?.message || 'خطأ في المسح');
          setScanning(false);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'خطأ في فتح الكاميرا');
      setScanning(false);
    }
  };

  const handleManualSubmit = () => {
    const decoded = decodeQR(manualInput);
    if (decoded && onScan) {
      onScan(decoded);
      onClose();
    } else {
      setError('البيانات غير صالحة. تأكد من لصق محتوى رمز QR الصحيح.');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="card w-11/12 max-w-sm p-5 rounded-lg shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold mb-4 text-center">{title || (mode === 'display' ? 'رمز QR' : 'مسح رمز QR')}</h3>

        {mode === 'display' && qrData && (
          <div className="flex flex-col items-center gap-4">
            <div className="bg-white p-4 rounded-lg">
              <QRCodeSVG value={qrData} size={220} level="M" />
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
              اطلب من الطرف الآخر مسح هذا الرمز باستخدام التطبيق
            </p>
          </div>
        )}

        {mode === 'scan' && (
          <div className="flex flex-col items-center gap-4">
            {!scanning ? (
              <button onClick={handleScan} className="btn btn-primary w-full font-semibold py-3 px-4 rounded-lg">
                فتح الكاميرا
              </button>
            ) : (
              <div className="w-full">
                <div id="qr-reader" className="w-full max-w-xs mx-auto rounded-lg overflow-hidden" />
                <p className="text-sm text-center mt-2">وجه الكاميرا نحو رمز QR...</p>
                <button onClick={() => { setScanning(false); }} className="btn btn-secondary w-full mt-2 font-semibold py-2 px-4 rounded-lg">
                  إلغاء المسح
                </button>
              </div>
            )}
            <div className="w-full border-t border-gray-200 dark:border-gray-700 pt-3 mt-2">
              <p className="text-xs text-gray-600 dark:text-gray-400 mb-2 text-center">أو أدخل البيانات يدوياً:</p>
              <input type="text" value={manualInput} onChange={(e) => setManualInput(e.target.value)} placeholder="الصق محتوى رمز QR هنا..." className="form-input w-full p-2 rounded-md text-sm mb-2" />
              <button onClick={handleManualSubmit} disabled={!manualInput} className="btn btn-secondary w-full font-semibold py-2 px-4 rounded-lg disabled:opacity-50">
                تأكيد
              </button>
            </div>
          </div>
        )}

        {error && <p className="text-sm text-red-600 dark:text-red-400 text-center mt-3">{error}</p>}

        <button onClick={onClose} className="btn btn-secondary w-full mt-4 font-semibold py-2 px-4 rounded-lg">
          إغلاق
        </button>
      </div>
    </div>
  );
};

export default QRCodeModal;
