import React, { useState, useRef, useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Droplets,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Thermometer,
  UploadCloud,
  X
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { PageTransition } from '../components/MotionPrimitives';
import './Scanner.css';

const Scanner = () => {
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [error, setError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const imgUrl = URL.createObjectURL(file);
      setSelectedImage(imgUrl);
      setSelectedFileName(file.name);
      setResult(null);
      setError('');
      setSaveMessage('');
    }
  };

  const startCamera = async (e) => {
    e.stopPropagation();
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setIsCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setError('Could not access camera. Please ensure browser camera permission is granted.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const captureImage = (e) => {
    e.stopPropagation();
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imgDataUrl = canvas.toDataURL('image/jpeg');
      setSelectedImage(imgDataUrl);
      setSelectedFileName('camera-capture.jpg');
      setResult(null);
      setSaveMessage('');
      stopCamera();
    }
  };

  const resetSample = (e) => {
    if (e) e.stopPropagation();
    setSelectedImage(null);
    setSelectedFileName('');
    setResult(null);
    setError('');
    setSaveMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleScan = async () => {
    if (!selectedImage) return;
    setIsScanning(true);
    setError('');
    setSaveMessage('');

    try {
      let fileToSend = null;

      if (selectedImage.startsWith('data:image')) {
        const res = await fetch(selectedImage);
        const blob = await res.blob();
        fileToSend = new File([blob], 'camera-capture.jpg', { type: 'image/jpeg' });
      } else {
        fileToSend = fileInputRef.current?.files?.[0] || null;
      }

      if (!fileToSend) {
        throw new Error('No valid image file found. Please re-select an image.');
      }

      const formData = new FormData();
      formData.append('image', fileToSend);

      const data = await apiRequest('/api/analysis/scan', {
        method: 'POST',
        body: formData
      });

      setResult(data);
    } catch (err) {
      setError(err.message || 'Error communicating with AI analysis engine.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSaveToInventory = async () => {
    if (!result) return;
    setIsSaving(true);
    setError('');
    setSaveMessage('');

    try {
      await apiRequest('/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          name: result.foodName || 'Food Item',
          category: result.recommendation?.type === 'Disposal Guide' ? 'Spoiled' : 'Produce',
          score: result.score,
          status: result.status,
          shelfLife: result.recommendation?.shelfLife || 'N/A',
          recommendation:
            result.recommendation?.action || result.recommendation?.tips || 'N/A'
        })
      });
      setSaveMessage('Batch saved to inventory ledger.');
    } catch (err) {
      setError(err.message || 'Failed to save item to inventory.');
    } finally {
      setIsSaving(false);
    }
  };

  // Preserved Computer Vision Defect Highlighting Logic for Spoiled items
  useEffect(() => {
    if (result && result.status && result.status.toLowerCase() === 'spoiled' && selectedImage) {
      const timer = setTimeout(() => {
        const img = document.getElementById('scanned-image');
        const canvas = document.getElementById('highlight-canvas');
        if (!img || !canvas) return;

        const ctx = canvas.getContext('2d');
        canvas.width = img.clientWidth;
        canvas.height = img.clientHeight;

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = img.naturalWidth;
        tempCanvas.height = img.naturalHeight;
        const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
        tempCtx.drawImage(img, 0, 0);

        try {
          const cols = 15;
          const rows = 15;
          const cellW = tempCanvas.width / cols;
          const cellH = tempCanvas.height / rows;
          let darkestCell = null;
          let minBrightness = 255;
          const defectiveCells = [];

          for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
              const cellData = tempCtx.getImageData(col * cellW, row * cellH, cellW, cellH).data;
              let totalBrightness = 0;
              let validPixels = 0;

              for (let i = 0; i < cellData.length; i += 4) {
                const brightness = (cellData[i] + cellData[i + 1] + cellData[i + 2]) / 3;
                if (brightness > 20 && brightness < 240) {
                  totalBrightness += brightness;
                  validPixels++;
                }
              }

              if (validPixels > (cellData.length / 4) * 0.2) {
                const avgBrightness = totalBrightness / validPixels;
                if (avgBrightness < 80) {
                  defectiveCells.push({ row, col });
                }
                if (avgBrightness < minBrightness) {
                  minBrightness = avgBrightness;
                  darkestCell = { row, col };
                }
              }
            }
          }

          const targetCells =
            defectiveCells.length > 0 ? defectiveCells : darkestCell ? [darkestCell] : [];

          if (targetCells.length > 0) {
            const scaleX = canvas.width / tempCanvas.width;
            const scaleY = canvas.height / tempCanvas.height;

            let minCol = cols;
            let maxCol = 0;
            let minRow = rows;
            let maxRow = 0;

            targetCells.forEach((cell) => {
              if (cell.col < minCol) minCol = cell.col;
              if (cell.col > maxCol) maxCol = cell.col;
              if (cell.row < minRow) minRow = cell.row;
              if (cell.row > maxRow) maxRow = cell.row;
            });

            const startX = Math.max(0, minCol - 1) * cellW;
            const startY = Math.max(0, minRow - 1) * cellH;
            const endX = Math.min(cols, maxCol + 2) * cellW;
            const endY = Math.min(rows, maxRow + 2) * cellH;

            const finalX = startX * scaleX;
            const finalY = startY * scaleY;
            const finalW = (endX - startX) * scaleX;
            const finalH = (endY - startY) * scaleY;

            ctx.strokeStyle = '#b63327';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(finalX, finalY, finalW, finalH);

            ctx.fillStyle = 'rgba(182, 51, 39, 0.16)';
            ctx.fillRect(finalX, finalY, finalW, finalH);

            ctx.fillStyle = '#b63327';
            ctx.font = '700 11px Plus Jakarta Sans, sans-serif';
            ctx.fillText('DEFECT REGION', finalX, Math.max(14, finalY - 6));
          }
        } catch {
          // Ignore canvas read errors on restricted images
        }
      }, 280);

      return () => clearTimeout(timer);
    }
  }, [result, selectedImage]);

  const normalizedConfidence =
    result?.confidence != null
      ? result.confidence > 1
        ? Number(result.confidence)
        : Number(result.confidence) * 100
      : 0;

  const statusKey = (result?.status || 'fresh').toLowerCase().replace(/\s+/g, '-');

  return (
    <PageTransition className="scanner-wrap">
      <div className={`scanner-grid ${result ? 'has-result' : ''}`}>
        {/* Upload & Capture Panel */}
        <section className="surface-card scanner-upload-panel">
          <div className="scanner-panel-head">
            <div>
              <h2>Sample Input</h2>
              <p>Upload a produce photo (JPG, PNG, WEBP) or capture directly with your camera.</p>
            </div>
            {selectedFileName && (
              <span className="font-mono file-chip">{selectedFileName}</span>
            )}
          </div>

          <div
            className={`dropzone-box ${selectedImage || isCameraActive ? 'active-media' : ''}`}
            onClick={() => !selectedImage && !isCameraActive && fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageUpload}
              style={{ display: 'none' }}
              accept="image/*"
            />

            {isCameraActive ? (
              <div className="camera-stage">
                <video ref={videoRef} autoPlay playsInline className="camera-feed" />
                <canvas ref={canvasRef} style={{ display: 'none' }} />
                <div className="camera-bar">
                  <button type="button" className="btn btn-primary" onClick={captureImage}>
                    <Camera size={17} /> Capture Frame
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={(e) => {
                      e.stopPropagation();
                      stopCamera();
                    }}
                    aria-label="Close camera"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>
            ) : selectedImage ? (
              <div className="preview-stage">
                <img
                  src={selectedImage}
                  alt="Selected produce sample"
                  className="preview-img"
                  id="scanned-image"
                  crossOrigin="anonymous"
                />
                {result && result.status?.toLowerCase() === 'spoiled' && (
                  <canvas id="highlight-canvas" className="defect-overlay" />
                )}
                <button type="button" className="btn btn-secondary change-img-btn" onClick={resetSample}>
                  <RefreshCw size={15} /> Replace Image
                </button>
              </div>
            ) : (
              <div className="dropzone-empty">
                <div className="dropzone-icon-circle">
                  <UploadCloud size={28} />
                </div>
                <h3>Select or drop an image</h3>
                <p>Click anywhere in this frame to browse files</p>
                <div className="dropzone-or">or</div>
                <button type="button" className="btn btn-secondary" onClick={startCamera}>
                  <Camera size={17} /> Open Camera
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {saveMessage && (
            <div className="alert-banner alert-success" role="status">
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              <span>{saveMessage}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary w-full btn-lg"
            onClick={handleScan}
            disabled={!selectedImage || isScanning}
          >
            <Sparkles size={18} />
            {isScanning ? 'Analyzing Produce Sample...' : 'Analyze Freshness'}
          </button>
        </section>

        {/* Prediction Results Panel */}
        {result && (
          <section className="surface-card scanner-result-panel">
            <div className="result-top">
              <div>
                <span className="result-kicker">Classification Result</span>
                <h2>{result.foodName || 'Food Item'}</h2>
              </div>
              <span className={`status-badge status-${statusKey}`}>
                {result.status}
              </span>
            </div>

            <div className="metrics-row">
              <div className="metric-box">
                <span className="metric-label">Freshness Score</span>
                <strong
                  className={`metric-val font-mono ${
                    result.score > 70
                      ? 'text-fresh'
                      : result.score > 30
                      ? 'text-warning'
                      : 'text-spoiled'
                  }`}
                >
                  {result.score}%
                </strong>
              </div>
              <div className="metric-box">
                <span className="metric-label">Model Confidence</span>
                <strong className="metric-val font-mono">
                  {normalizedConfidence.toFixed(1)}%
                </strong>
              </div>
            </div>

            {result.details?.model_type && (
              <div className="model-tag">
                <ShieldCheck size={15} />
                <span>Engine: {result.details.model_type}</span>
              </div>
            )}

            {result.historySaved === false && (
              <div className="alert-banner alert-warning" role="status">
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  {result.historyWarning || 'AI prediction completed, but scan history could not be saved.'}
                </span>
              </div>
            )}

            {result.recommendation && (
              <div className={`guidance-box guidance-${statusKey}`}>
                <h3>{result.recommendation.type || 'Storage Guidance'}</h3>

                <div className="guidance-grid">
                  {result.recommendation.temperature && (
                    <div className="guidance-item">
                      <span className="g-label">
                        <Thermometer size={14} /> Temperature
                      </span>
                      <strong>{result.recommendation.temperature}</strong>
                    </div>
                  )}
                  {result.recommendation.humidity && (
                    <div className="guidance-item">
                      <span className="g-label">
                        <Droplets size={14} /> Humidity
                      </span>
                      <strong>{result.recommendation.humidity}</strong>
                    </div>
                  )}
                  {result.recommendation.area && (
                    <div className="guidance-item">
                      <span className="g-label">Storage Area</span>
                      <strong>{result.recommendation.area}</strong>
                    </div>
                  )}
                  {result.recommendation.packaging && (
                    <div className="guidance-item">
                      <span className="g-label">Packaging</span>
                      <strong>{result.recommendation.packaging}</strong>
                    </div>
                  )}
                  {result.recommendation.consumeWithin && (
                    <div className="guidance-item">
                      <span className="g-label">Consume Within</span>
                      <strong>{result.recommendation.consumeWithin}</strong>
                    </div>
                  )}
                  {result.recommendation.shelfLife && (
                    <div className="guidance-item">
                      <span className="g-label">Est. Shelf Life</span>
                      <strong>{result.recommendation.shelfLife}</strong>
                    </div>
                  )}
                </div>

                {(result.recommendation.tips || result.recommendation.action || result.recommendation.reason) && (
                  <div className="guidance-notes">
                    {result.recommendation.tips && <p>{result.recommendation.tips}</p>}
                    {result.recommendation.action && (
                      <p>
                        <strong>Recommended Action:</strong> {result.recommendation.action}
                      </p>
                    )}
                    {result.recommendation.reason && (
                      <p className="guidance-reason">{result.recommendation.reason}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="btn btn-accent w-full btn-lg"
              onClick={handleSaveToInventory}
              disabled={isSaving}
            >
              <Package size={18} />
              {isSaving ? 'Saving to Inventory...' : 'Save Batch to Inventory'}
            </button>
          </section>
        )}
      </div>
    </PageTransition>
  );
};

export default Scanner;
