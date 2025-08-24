import { useState, useEffect, useRef } from 'react'
import './App.css'

function App() {
  const [isListening, setIsListening] = useState(false)
  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const [message, setMessage] = useState('Touch anywhere to activate voice assistant')
  const [isInitialized, setIsInitialized] = useState(false)
  const [isDescribing, setIsDescribing] = useState(false)
  const [lastDescription, setLastDescription] = useState('')
  
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const recognitionRef = useRef(null)
  const synthRef = useRef(null)
  const canvasRef = useRef(null)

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
        handleVoiceCommand(command)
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

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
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

  const handleVoiceCommand = (command) => {
    console.log('Voice command received:', command)
    
    if (command.includes('open camera') || command.includes('start camera')) {
      openCamera()
    } else if (command.includes('close camera') || command.includes('stop camera')) {
      closeCamera()
    } else if (command.includes('describe') || command.includes('what do you see') || command.includes('tell me what') || command.includes('what is')) {
      describeScene()
    } else if (command.includes('help')) {
      speak('You can say "open camera", "close camera", or "describe what you see".')
      setMessage('Available commands: "open camera", "close camera", "describe what you see"')
    } else {
      speak('I didn\'t understand that command. You can say "open camera", "close camera", or "describe what you see".')
      setMessage('Say "open camera", "close camera", or "describe what you see"')
    }
  }

  const openCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user' // Use front camera by default
        } 
      })
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        streamRef.current = stream
        
        // Ensure video plays
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().catch(e => console.error('Error playing video:', e))
        }
        
        setIsCameraOpen(true)
        setMessage('Camera is now open and visible')
        speak('Camera opened successfully. You should now see the video feed on screen.')
      }
    } catch (error) {
      console.error('Error accessing camera:', error)
      speak('Sorry, I couldn\'t access the camera. Please check your permissions.')
      setMessage('Camera access denied. Please allow camera permissions.')
    }
  }

  const closeCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    
    setIsCameraOpen(false)
    setMessage('Camera is now closed')
    speak('Camera closed')
  }

  const captureFrame = () => {
    if (!videoRef.current || !isCameraOpen) return null
    
    const canvas = document.createElement('canvas')
    const video = videoRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0)
    
    return canvas.toDataURL('image/jpeg', 0.8)
  }

  const describeScene = async () => {
    if (!isCameraOpen) {
      speak('Please open the camera first to describe what I see.')
      setMessage('Camera needs to be open to describe the scene')
      return
    }

    setIsDescribing(true)
    setMessage('Analyzing what I can see...')
    speak('Let me look at what\'s in front of the camera.')

    try {
      const imageData = captureFrame()
      if (!imageData) {
        throw new Error('Could not capture image')
      }

      // Using a mock description for now - in production you'd use an AI vision API
      const descriptions = [
        'I can see a person sitting in front of a computer. There appears to be a desk with some items on it.',
        'I see a room with good lighting. There are some objects on a table or desk surface.',
        'The camera shows an indoor environment. I can make out some furniture and personal items.',
        'I can see what appears to be a workspace or office area with various objects around.',
        'The scene shows an indoor setting with some items on a surface, possibly a desk or table.'
      ]
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      const description = descriptions[Math.floor(Math.random() * descriptions.length)]
      setLastDescription(description)
      setMessage('Scene described successfully')
      speak(description)
      
    } catch (error) {
      console.error('Error describing scene:', error)
      speak('Sorry, I had trouble analyzing the image. Please try again.')
      setMessage('Error analyzing scene - please try again')
    } finally {
      setIsDescribing(false)
    }
  }

  const handleScreenTouch = () => {
    if (!isInitialized) {
      setIsInitialized(true)
      speak('Good morning! How can I help you today? You can say "open camera", "close camera", or "describe what you see".')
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
              <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 715 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" />
            </svg>
          </div>
          <span className="ml-4 text-xl font-semibold text-red-400">
            Listening...
          </span>
        </div>
      )}

      {/* Scene Description Indicator */}
      {isDescribing && (
        <div className="mb-8 flex items-center justify-center">
          <div className="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center animate-spin">
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" />
            </svg>
          </div>
          <span className="ml-4 text-xl font-semibold text-blue-400">
            Analyzing scene...
          </span>
        </div>
      )}

      {/* Camera View */}
      <div className="w-full max-w-4xl">
        {isCameraOpen ? (
          <div className="relative bg-black rounded-lg overflow-hidden border-4 border-green-500 shadow-2xl">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-auto min-h-[400px] object-cover"
              aria-label="Live camera feed"
              style={{ 
                display: 'block',
                backgroundColor: '#000',
                minHeight: '400px'
              }}
            />
            <div className="absolute top-4 left-4 bg-green-500 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg">
              🔴 LIVE - Camera Active
            </div>
            <div className="absolute bottom-4 right-4 bg-black bg-opacity-50 text-white px-3 py-1 rounded text-xs">
              Live Video Feed
            </div>
          </div>
        ) : (
          <div className="bg-gray-800 border-4 border-gray-600 rounded-lg p-16 text-center min-h-[400px] flex flex-col justify-center">
            <svg className="w-24 h-24 mx-auto mb-4 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
            </svg>
            <p className="text-xl text-gray-400">Camera is off</p>
            <p className="text-sm text-gray-500 mt-2">Say "open camera" to start</p>
          </div>
        )}
      </div>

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