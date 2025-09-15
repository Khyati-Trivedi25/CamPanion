import { useState, useEffect, useRef } from 'react'
import './App.css'
import ColorDetector from './components/ColorDetector'

function App() {
  const [isListening, setIsListening] = useState(false)
  const [showColorDetector, setShowColorDetector] = useState(false);
  const colorDetectorRef = useRef(null);
  const [message, setMessage] = useState('Touch anywhere to activate voice assistant')
  const [isInitialized, setIsInitialized] = useState(false)
  const [isDescribing, setIsDescribing] = useState(false)
  const [lastDescription, setLastDescription] = useState('')
  
  const recognitionRef = useRef(null)
  const synthRef = useRef(null)

  useEffect(() => {
    // Initialize speech synthesis
    if ('speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis
    }

    // Initialize speech recognition
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
      recognitionRef.current = new SpeechRecognition()
      recognitionRef.current.continuous = false
      recognitionRef.current.interimResults = false
      recognitionRef.current.lang = 'en-US'

      recognitionRef.current.onresult = (event) => {
        const command = event.results[0][0].transcript.toLowerCase()
        processVoiceCommand(command)
      }

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error)
        setIsListening(false)
        speak('Sorry, I didn\'t catch that. Please try again.')
      }

      recognitionRef.current.onend = () => {
        setIsListening(false)
      }
    }
  }, [])

  const speak = (text) => {
    if (synthRef.current) {
      synthRef.current.cancel() // Cancel any ongoing speech
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.8
      utterance.pitch = 1
      utterance.volume = 1
      synthRef.current.speak(utterance)
    }
  }

  const startListening = () => {
    if (recognitionRef.current && !isListening) {
      setIsListening(true)
      setMessage('Listening... Say "open camera" or "close camera"')
      recognitionRef.current.start()
    }
  }

  const processVoiceCommand = async (command) => {
    const lowerCommand = command.toLowerCase();
    
    // Handle camera control commands
    if (lowerCommand.includes('open camera') || lowerCommand.includes('start camera')) {
      setShowColorDetector(true);
      speak('Camera is ready. You can say capture, read text, or detect color.');
      return;
    } 
    
    if (lowerCommand.includes('close camera') || lowerCommand.includes('turn off camera')) {
      setShowColorDetector(false);
      speak('Closing camera');
      return;
    }
    
    // If camera is not open, only process open command
    if (!showColorDetector) {
      speak('Please say open camera first');
      return;
    }
    
    // Process camera-related commands
    if (colorDetectorRef.current) {
      if (lowerCommand.includes('capture') || lowerCommand.includes('take picture')) {
        await colorDetectorRef.current.capture();
      } else if (lowerCommand.includes('read text')) {
        await colorDetectorRef.current.readText();
      } else if (lowerCommand.includes('detect color') || lowerCommand.includes('what color')) {
        await colorDetectorRef.current.detectColor();
      } else if (lowerCommand.includes('help') || lowerCommand.includes('what can you do')) {
        speak('You can say: capture, read text, detect color, or close camera');
      } else if (!['read text', 'detect color', 'capture', 'close'].some(cmd => 
        lowerCommand.includes(cmd)
      )) {
        speak('I heard: ' + command + '. Please say capture, read text, or detect color.');
      }
    }
  };

  const handleScreenTouch = () => {
    if (!isInitialized) {
      setIsInitialized(true)
      speak('Good morning! You can say "open camera" to start. Then try "capture", "read text", or "detect color".')
      setMessage('Voice assistant activated. Available commands: "open camera", "close camera", "describe what you see"')
    }
    startListening()
  }

  return (
    <div 
      className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 cursor-pointer select-none"
      onClick={handleScreenTouch}
      onTouchStart={handleScreenTouch}
      role="main"
      aria-label="Voice controlled camera app. Touch anywhere to activate voice commands."
      tabIndex={0}
    >
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-4" aria-live="polite">
          CamPanion
        </h1>
        <p className="text-xl text-gray-300" aria-live="polite">
          Voice Controlled Camera Assistant
        </p>
      </div>

      {/* Status Message */}
      <div className="text-center mb-8">
        <p 
          className="text-2xl font-semibold bg-gray-800 p-6 rounded-lg border-2 border-gray-600"
          aria-live="assertive"
          role="status"
        >
          {message}
        </p>
      </div>

      {/* Microphone Indicator */}
      {isListening && (
        <div className="mb-8 flex items-center justify-center">
          <div className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center animate-pulse">
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" />
            </svg>
          </div>
          <span className="ml-4 text-xl font-semibold text-red-400">
            Listening...
          </span>
        </div>
      )}

      {/* Color Detector Component */}
      {showColorDetector && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Color Detector</h2>
              <button 
                onClick={() => setShowColorDetector(false)}
                className="text-gray-500 hover:text-gray-700"
                aria-label="Close color detector"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <ColorDetector 
              ref={colorDetectorRef}
              onCommand={(text) => speak(text)}
            />
          </div>
        </div>
      )}

      {/* Last Description */}
      {lastDescription && (
        <div className="mt-8 max-w-4xl">
          <div className="bg-blue-900 border-2 border-blue-500 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-blue-300 mb-2">Last Scene Description:</h3>
            <p className="text-white text-lg" aria-live="polite">
              {lastDescription}
            </p>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="mt-8 text-center max-w-2xl">
        <h2 className="text-xl font-semibold mb-4">Voice Commands:</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-800 p-4 rounded-lg border border-gray-600">
            <p className="font-semibold text-green-400">"Open Camera"</p>
            <p className="text-sm text-gray-400">Starts the camera</p>
          </div>
          <div className="bg-gray-800 p-4 rounded-lg border border-gray-600">
            <p className="font-semibold text-red-400">"Close Camera"</p>
            <p className="text-sm text-gray-400">Stops the camera</p>
          </div>
          <div className="bg-gray-800 p-4 rounded-lg border border-gray-600">
            <p className="font-semibold text-blue-400">"Describe What You See"</p>
            <p className="text-sm text-gray-400">Describes the camera view</p>
          </div>
        </div>
        <p className="text-sm text-gray-400 mt-4">
          Touch anywhere on the screen to activate voice commands
        </p>
      </div>
    </div>
  )
}

export default App