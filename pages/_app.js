import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from '../components/Navbar';
import LoginScreen from '../components/LoginScreen';
import FloatingClocks from '../components/FloatingClocks';
import 'react-image-crop/dist/ReactCrop.css';
import { ChatProvider } from '../components/ChatContext'; 
import NProgress from 'nprogress';
import { Toaster, toast } from 'sonner';
import 'nprogress/nprogress.css';
import '../styles/globals.css';

NProgress.configure({ showSpinner: false, speed: 400, minimum: 0.15 });

const routeOrder = [
  '/', '/load', '/drivers', '/drivers2', '/delivery', '/notes', '/signature', '/profile', '/chat'
];

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();
  const [direction, setDirection] = useState(1);
  const prevPath = useRef(router.pathname);
  const [isDark, setIsDark] = useState(false);

  // Core Auth & User State
  const [isMounted, setIsMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  
  // Dynamic Profile States
  const [userName, setUserName] = useState("");
  const [terminalId, setTerminalId] = useState("");
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [showLogoutPrompt, setShowLogoutPrompt] = useState(false);
  const [nameInput, setNameInput] = useState("");

  // Function to load all local preferences
  const loadPreferences = () => {
    setUserName(localStorage.getItem('dispatcher_name') || '');
    setTerminalId(localStorage.getItem('dispatch_terminal') || 'Main Hub');
    
    // Apply theme
    const isDarkMode = localStorage.getItem('app_theme') === 'dark';
    setIsDark(isDarkMode);
    if(isDarkMode) {
        document.body.classList.add('dark');
        document.documentElement.classList.add('dark');
    } else {
        document.body.classList.remove('dark');
        document.documentElement.classList.remove('dark');
    }
  };

  // 1. AUTHENTICATION CHECK (Only runs once on initial load)
  useEffect(() => {
    setIsMounted(true);
    
    fetch('/api/check')
        .then(res => {
            if (res.ok) {
                loadPreferences();
                setIsAuthenticated(true);
            }
        })
        .catch(() => setIsAuthenticated(false))
        .finally(() => setIsLoading(false));

    // Listen for live updates from Profile Settings
    window.addEventListener('preferencesUpdated', loadPreferences);

    return () => {
      window.removeEventListener('preferencesUpdated', loadPreferences);
    };
  }, []); 

  // 2. ROUTER & ANIMATION LOGIC (Runs on page changes)
  useEffect(() => {
    const handleStart = (url) => {
      NProgress.start();
      const currentPath = prevPath.current.split('?')[0];
      const nextPath = url.split('?')[0];
      const currentIndex = routeOrder.indexOf(currentPath);
      const nextIndex = routeOrder.indexOf(nextPath);
      setDirection((currentIndex !== -1 && nextIndex !== -1) ? (nextIndex > currentIndex ? 1 : -1) : 1);
      prevPath.current = nextPath;
    };

    const handleStop = () => NProgress.done();

    router.events.on('routeChangeStart', handleStart);
    router.events.on('routeChangeComplete', handleStop);
    router.events.on('routeChangeError', handleStop);

    return () => {
      router.events.off('routeChangeStart', handleStart);
      router.events.off('routeChangeComplete', handleStop);
      router.events.off('routeChangeError', handleStop);
    };
  }, [router]);

  // Handle PIN Unlock + Custom Landing Page & Welcome Message
  const tryUnlock = async () => {
    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: passwordInput })
        });

        if (res.ok) {
            const storedName = localStorage.getItem("dispatcher_name");
            
            // Exact custom welcome message or fallback
            const customWelcome = localStorage.getItem("dispatch_welcome");
            const finalMessage = customWelcome && customWelcome.trim() !== "" 
                ? customWelcome 
                : "Welcome to Dispatch Pro";
                
            const defaultLanding = localStorage.getItem("dispatch_landing") || "/";

            if (storedName) {
                loadPreferences();
                setIsAuthenticated(true);
                toast.success(finalMessage);
                
                // Route to preferred landing page
                if (router.pathname !== defaultLanding) {
                    router.push(defaultLanding);
                }
            } else {
                setShowNamePrompt(true);
            }
        } else {
            toast.error("Invalid PIN. Please try again.");
            setPasswordInput("");
        }
    } catch (error) {
        toast.error("Server connection error.");
    }
  };

  // Handle First Time Onboarding
  const handleNameSubmit = (e) => {
    e.preventDefault();
    const cleanName = nameInput.trim() || "Dispatcher";
    localStorage.setItem("dispatcher_name", cleanName);
    loadPreferences();
    setShowNamePrompt(false);
    setIsAuthenticated(true);
    toast.success(`Welcome to Dispatch Pro, ${cleanName}!`);
  };

  const requestLogout = () => setShowLogoutPrompt(true);

  const confirmLogout = async () => {
    await fetch('/api/logout');
    setShowLogoutPrompt(false);
    setIsAuthenticated(false);
    setPasswordInput("");
    toast.info("Logged out successfully.");
    router.push('/');
  };

  // --- SNAPPY EXPRESS TRANSITION ---
  const freightVariants = {
    initial: (dir) => ({ opacity: 0, x: dir > 0 ? 30 : -30 }),
    animate: { opacity: 1, x: 0 },
    exit: (dir) => ({ opacity: 0, x: dir > 0 ? -30 : 30 }),
  };

  if (!isMounted || isLoading) return null;

  return (
    <ChatProvider>
      <Toaster position="top-center" richColors theme={isDark ? 'dark' : 'light'} />

      {/* OVERLAYS */}
      <AnimatePresence>
        {showNamePrompt && (
            <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{
                    position: 'fixed', inset: 0, zIndex: 999999,
                    background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
            >
                <motion.div 
                    initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
                    style={{
                        background: 'var(--bg-input, #ffffff)', padding: '48px', 
                        borderRadius: '24px', width: '100%', maxWidth: '420px', 
                        textAlign: 'center', color: 'var(--text-main, #1d1d1f)',
                        boxShadow: '0 20px 40px rgba(0,0,0,0.4)'
                    }}
                >
                    <span className="material-icons-round" style={{ fontSize: '48px', color: '#007aff', marginBottom: '16px' }}>waving_hand</span>
                    <h2 style={{ fontSize: '2rem', marginBottom: '8px', fontWeight: '800' }}>Welcome Aboard</h2>
                    <p style={{ color: 'var(--text-muted, #64748b)', marginBottom: '32px' }}>How should we address you on the grid?</p>
                    
                    <form onSubmit={handleNameSubmit}>
                        <input 
                            type="text" placeholder="Enter your name..." 
                            value={nameInput} onChange={(e) => setNameInput(e.target.value)} autoFocus
                            style={{
                                width: '100%', padding: '16px 20px', borderRadius: '12px',
                                border: '2px solid var(--border-light, #e2e8f0)',
                                background: 'var(--bg-glass, #f8fafc)',
                                color: 'var(--text-main, #1d1d1f)',
                                fontSize: '1.1rem', marginBottom: '24px', outline: 'none'
                            }}
                        />
                        <button type="submit" style={{ width: '100%', padding: '16px', borderRadius: '12px', border: 'none', background: '#007aff', color: '#fff', fontSize: '1.1rem', fontWeight: '700', cursor: 'pointer' }}>
                            Enter Command Center
                        </button>
                    </form>
                </motion.div>
            </motion.div>
        )}

        {showLogoutPrompt && (
            <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{
                    position: 'fixed', inset: 0, zIndex: 999999,
                    background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
            >
                <motion.div 
                    initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
                    style={{
                        background: 'var(--bg-input, #ffffff)', padding: '36px', 
                        borderRadius: '20px', width: '100%', maxWidth: '360px', 
                        textAlign: 'center', color: 'var(--text-main, #1d1d1f)',
                        boxShadow: '0 20px 40px rgba(0,0,0,0.4)'
                    }}
                >
                    <span className="material-icons-round" style={{ fontSize: '42px', color: '#ef4444', marginBottom: '12px' }}>logout</span>
                    <h2 style={{ fontSize: '1.6rem', marginBottom: '8px', fontWeight: '700' }}>Are you sure?</h2>
                    <p style={{ color: 'var(--text-muted, #64748b)', marginBottom: '32px' }}>You will need your PIN to access the dashboard again.</p>
                    
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <button onClick={() => setShowLogoutPrompt(false)} style={{ flex: 1, padding: '14px', borderRadius: '10px', border: '1px solid var(--border-light, #e2e8f0)', background: 'transparent', color: 'var(--text-main, #1d1d1f)', fontSize: '1rem', fontWeight: '600', cursor: 'pointer' }}>Cancel</button>
                        <button onClick={confirmLogout} style={{ flex: 1, padding: '14px', borderRadius: '10px', border: 'none', background: '#ef4444', color: '#fff', fontSize: '1rem', fontWeight: '700', cursor: 'pointer' }}>Logout</button>
                    </div>
                </motion.div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN APP RENDER */}
      {!isAuthenticated && !showNamePrompt ? (
        <LoginScreen passwordInput={passwordInput} setPasswordInput={setPasswordInput} tryUnlock={tryUnlock} />
      ) : (isAuthenticated && (
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          
          <Navbar userName={userName} terminalId={terminalId} onLogout={requestLogout} />
          
          <main style={{ flex: 1, position: 'relative' }}>
            <FloatingClocks />
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={router.pathname}
                custom={direction}
                variants={freightVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                // FAST SPRING PHYSICS
                transition={{ type: 'spring', stiffness: 400, damping: 30, mass: 0.5 }}
                style={{ position: 'absolute', width: '100%', height: '100%' }}
              >
                <Component {...pageProps} />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      ))}
    </ChatProvider>
  );
}
