import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import Tesseract from 'tesseract.js';

const ColorDetector = ({ onCommand }) => {
  const captureRef = useRef(null);
  const [lastCommand, setLastCommand] = useState('');
  
  // Expose functions to parent
  useImperativeHandle(captureRef, () => ({
    capture: captureImage,
    readText: readTextFromImage,
    detectColor: detectAndSpeakColor,
    getLastCommand: () => lastCommand
  }));
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('off');
  const [color, setColor] = useState({ rgb: '0, 0, 0', name: 'Black' });
  const [capturedImage, setCapturedImage] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrText, setOcrText] = useState('');

  const colorNames = [
    { name: "Black", rgb: [0, 0, 0] },
    { name: "White", rgb: [255, 255, 255] },
    { name: "Red", rgb: [255, 0, 0] },
    { name: "Green", rgb: [0, 255, 0] },
    { name: "Blue", rgb: [0, 0, 255] },
    { name: "Yellow", rgb: [255, 255, 0] },
    { name: "Cyan", rgb: [0, 255, 255] },
    { name: "Magenta", rgb: [255, 0, 255] },
    { name: "Gray", rgb: [128, 128, 128] },
    { name: "Orange", rgb: [255, 165, 0] },
    { name: "Pink", rgb: [255, 192, 203] },
    { name: "Purple", rgb: [128, 0, 128] }
  ];

  const findClosestColor = (r, g, b) => {
    let minDist = Infinity;
    let name = "Unknown";
    colorNames.forEach(c => {
      const dist = Math.sqrt(
        Math.pow(r - c.rgb[0], 2) +
        Math.pow(g - c.rgb[1], 2) +
        Math.pow(b - c.rgb[2], 2)
      );
      if (dist < minDist) {
        minDist = dist;
        name = c.name;
      }
    });
    return name;
  };

  const startCamera = async () => {
    try {
      setError('');
      setStatus('starting');

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment'
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStatus('on');
        getDominantColor();
      }
    } catch (err) {
      console.error('Camera error:', err);
      setError(
        err.name === 'NotAllowedError'
          ? 'Camera access was denied. Please allow camera access and try again.'
          : 'Failed to access camera. Please check your camera connection.'
      );
      setStatus('error');
    }
  };

  const getDominantColor = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // Set canvas size to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw video frame to canvas
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Get image data
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    // Calculate average color
    let r = 0, g = 0, b = 0;
    const blockSize = 5;
    let count = 0;

    for (let i = 0; i < data.length; i += blockSize * 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }

    // Calculate average color
    r = Math.floor(r / count);
    g = Math.floor(g / count);
    b = Math.floor(b / count);

    // Find closest color name
    const closestColor = findClosestColor(r, g, b);
    
    // Update state
    setColor({
      rgb: `${r}, ${g}, ${b}`,
      name: closestColor
    });

    // Continue the loop
    requestAnimationFrame(getDominantColor);
  };

  useEffect(() => {
    // Clean up function to stop camera when component unmounts
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const statusColors = {
    off: 'bg-gray-500',
    starting: 'bg-yellow-500',
    on: 'bg-green-500',
    error: 'bg-red-500'
  };

  const statusText = {
    off: 'Camera Off',
    starting: 'Starting...',
    on: 'Camera On',
    error: 'Error'
  };

  const speak = (text) => {
    if (onCommand) {
      onCommand(text);
      return;
    }
  };

  const captureImage = async (speakConfirmation = true) => {
    if (!videoRef.current) return null;
    
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    
    const imageUrl = canvas.toDataURL('image/png');
    setCapturedImage(imageUrl);
    
    if (speakConfirmation) {
      speak('Image captured. Say read text or detect color.');
    }
    
    return imageUrl;
  };
  
  const readTextFromImage = async (image = null) => {
    setLastCommand('read');
    const imageToProcess = image || capturedImage || await captureImage(false);
    
    if (!imageToProcess) return;
    
    try {
      setIsProcessing(true);
      const { data: { text } } = await Tesseract.recognize(
        imageToProcess,
        'eng',
        { logger: m => console.log(m) }
      );
      
      setOcrText(text);
      const message = text.trim() ? `I found this text: ${text}` : 'No text was detected in the image.';
      speak(message);
      
      return text;
    } catch (err) {
      console.error('OCR Error:', err);
      setError('Failed to read text. Please try again.');
      speak('Sorry, I had trouble reading the text. Please try again.');
      return null;
    } finally {
      setIsProcessing(false);
    }
  };
  
  const detectAndSpeakColor = async () => {
    setLastCommand('color');
    if (!capturedImage) {
      await captureImage(false);
    }
    
    if (color && color.name) {
      const message = `The dominant color is ${color.name}.`;
      speak(message);
      return color.name;
    } else {
      speak('I could not detect any dominant color. Please try again.');
      return null;
    }
  };

  return (
    <div className="max-w-md mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4 text-center">Camera View</h1>
      
      <div className="relative border-2 border-gray-300 rounded-lg overflow-hidden mb-4">
        <div className="relative">
          <video
            ref={videoRef}
            className="w-full h-auto"
            playsInline
            autoPlay
            muted
          />
          <div 
            className={`absolute top-2 left-2 px-2 py-1 rounded text-white text-sm ${
              statusColors[status] || 'bg-gray-500'
            }`}
          >
            {statusText[status] || 'Unknown'}
          </div>
          <button
            onClick={captureImage}
            disabled={isProcessing}
            className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white rounded-full p-3 shadow-lg hover:bg-gray-100 focus:outline-none"
            aria-label="Capture image"
          >
            <div className="w-8 h-8 bg-red-500 rounded-full border-2 border-white"></div>
          </button>
        </div>
        <canvas ref={canvasRef} className="hidden" />
      </div>

      {isProcessing && (
        <div className="text-center my-4">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <p className="mt-2">Processing image...</p>
        </div>
      )}

      {capturedImage && (
        <div className="mt-4">
          <h3 className="font-semibold mb-2">Captured Image:</h3>
          <img 
            src={capturedImage} 
            alt="Captured" 
            className="w-full h-auto border border-gray-300 rounded" 
          />
          {ocrText && (
            <div className="mt-4 p-3 bg-gray-100 rounded">
              <h4 className="font-semibold mb-2">Detected Text:</h4>
              <p className="whitespace-pre-line">{ocrText}</p>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mb-4 p-2 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}

      <div className="flex items-center justify-center space-x-4">
        <div 
          className="w-16 h-16 rounded border border-gray-300"
          style={{ backgroundColor: `rgb(${color.rgb})` }}
        />
        <div>
          <div className="text-lg font-semibold">{color.name}</div>
          <div className="text-sm text-gray-600">RGB: {color.rgb}</div>
        </div>
      </div>

      <div className="mt-6 text-center">
        <button
          onClick={startCamera}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
          disabled={status === 'starting'}
        >
          {status === 'on' ? 'Restart Camera' : 'Start Camera'}
        </button>
      </div>
    </div>
  );
};

export default forwardRef(ColorDetector);
