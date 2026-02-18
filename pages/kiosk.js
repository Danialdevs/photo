import { useState, useRef, useEffect, useCallback } from 'react';

const API_URL = '/api';

export default function Kiosk() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    let stream = null;
    async function initCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current.play();
            setIsCameraReady(true);
          };
        }
      } catch (err) {
        setError('Camera access denied');
      }
    }
    initCamera();
    return () => stream?.getTracks().forEach((track) => track.stop());
  }, []);

  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return null;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    // Квадратный кроп 1:1 из центра
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const size = Math.min(vw, vh);
    const sx = (vw - size) / 2;
    const sy = (vh - size) / 2;
    
    canvas.width = size;
    canvas.height = size;
    
    // Зеркалим и рисуем квадрат
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    
    return canvas.toDataURL('image/jpeg', 0.85);
  }, []);

  const handleCapture = useCallback(async () => {
    if (!isCameraReady || isProcessing) return;

    for (let i = 3; i > 0; i -= 1) {
      setCountdown(i);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdown(null);

    setFlash(true);
    setTimeout(() => setFlash(false), 200);

    const imageData = capturePhoto();
    if (!imageData) return;

    setIsProcessing(true);
    setStatus('SENDING TO SERVER...');

    try {
      const response = await fetch(`${API_URL}/photo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_image: imageData,
          style: 'random',
          style_icon: '🎲'
        })
      });

      const result = await response.json();

      if (result.success) {
        setStatus('✓ SENT! AI GENERATING...');
        setTimeout(() => {
          setIsProcessing(false);
          setStatus('');
        }, 2000);
      } else {
        throw new Error(result.error);
      }
    } catch (err) {
      setStatus(`ERROR: ${err.message}`);
      setTimeout(() => {
        setIsProcessing(false);
        setStatus('');
      }, 3000);
    }
  }, [isCameraReady, isProcessing, capturePhoto]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.code === 'Space' && !countdown && !isProcessing) {
        e.preventDefault();
        handleCapture();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleCapture, countdown, isProcessing]);

  return (
    <div className="kiosk minimal-kiosk">
      <div className={`flash-overlay ${flash ? 'active' : ''}`} />

      <main className="kiosk-main minimal-main">
        <div className="camera-container">
          {error ? (
            <div className="error-state">
              <div className="error-icon">⚠️</div>
              <p>{error}</p>
            </div>
          ) : (
            <>
              <video ref={videoRef} autoPlay playsInline muted className="camera-feed" />
              <canvas ref={canvasRef} style={{ display: 'none' }} />

              {countdown && (
                <div className="countdown">
                  <span>{countdown}</span>
                </div>
              )}

              {!isCameraReady && !error && (
                <div className="loading-camera">
                  <div className="spinner" />
                </div>
              )}
            </>
          )}
        </div>

        <button
          className="capture-btn minimal-capture"
          onClick={handleCapture}
          disabled={!isCameraReady || countdown !== null || isProcessing}
        >
          {isProcessing ? '...' : 'СФОТАТЬ'}
        </button>
      </main>
    </div>
  );
}
