import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from '../components/Navbar';
import NProgress from 'nprogress';
import { Toaster } from 'sonner';
import 'nprogress/nprogress.css';
import '../styles/globals.css';

NProgress.configure({ showSpinner: false, speed: 400, minimum: 0.15 });

// 1. Define the spatial order of your tabs to calculate slide direction
const routeOrder = [
  '/',
  '/load',
  '/drivers',
  '/drivers2',
  '/delivery',
  '/notes',
  '/signature'
];

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();
  
  // State for slide direction (1 = forward/right-to-left, -1 = backward/left-to-right)
  const [direction, setDirection] = useState(1);
  const prevPath = useRef(router.pathname);

  // State to track dark mode globally for the Toaster
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // --- DARK MODE LISTENER ---
    // Watches the HTML tag to see when your Navbar toggles the 'dark' class
    setIsDark(document.documentElement.classList.contains('dark'));
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    // --- DIRECTIONAL ROUTING LISTENER ---
    const handleStart = (url) => {
      NProgress.start();
      
      const currentPath = prevPath.current.split('?')[0];
      const nextPath = url.split('?')[0];
      
      const currentIndex = routeOrder.indexOf(currentPath);
      const nextIndex = routeOrder.indexOf(nextPath);

      // If both routes are in our array, calculate direction. Otherwise, default forward.
      if (currentIndex !== -1 && nextIndex !== -1) {
        setDirection(nextIndex > currentIndex ? 1 : -1);
      } else {
        setDirection(1);
      }
      prevPath.current = nextPath;
    };

    const handleStop = () => NProgress.done();

    router.events.on('routeChangeStart', handleStart);
    router.events.on('routeChangeComplete', handleStop);
    router.events.on('routeChangeError', handleStop);

    return () => {
      observer.disconnect();
      router.events.off('routeChangeStart', handleStart);
      router.events.off('routeChangeComplete', handleStop);
      router.events.off('routeChangeError', handleStop);
    };
  }, [router]);

  // 2. Dynamic Framer Motion variants utilizing the 'direction' state
  const pageVariants = {
    initial: (dir) => ({
      opacity: 0,
      x: dir > 0 ? 30 : -30, // Start right if going forward, left if backward
    }),
    animate: {
      opacity: 1,
      x: 0,
    },
    exit: (dir) => ({
      opacity: 0,
      x: dir > 0 ? -30 : 30, // Exit left if going forward, right if backward
    }),
  };

  return (
    <>
      <Navbar />
      
      {/* 
        ULTRA-PREMIUM TOASTS
        - Moved to top-center (feels like an OS-level notification / dynamic island)
        - Uses hardcoded hex colors that react instantly to the global isDark state
        - Features deep blur and inner shadows for perfect glassmorphism
      */}
      <Toaster 
        position="top-center"
        toastOptions={{
          // Maps internal states to your custom CSS in globals.css
          classNames: {
            success: 'sonner-toast-success',
            error: 'sonner-toast-error',
          },
          style: {
            background: isDark ? 'rgba(30, 30, 32, 0.75)' : 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(24px) saturate(200%)',
            WebkitBackdropFilter: 'blur(24px) saturate(200%)', // For Safari
            border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)'}`,
            boxShadow: isDark 
                ? '0 20px 40px -10px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.1)' 
                : '0 20px 40px -10px rgba(0,0,0,0.1), inset 0 1px 1px rgba(255,255,255,1)',
            color: isDark ? '#f8fafc' : '#1d1d1f',
            borderRadius: '999px', // Pill shape
            padding: '16px 24px',
            fontSize: '0.95rem',
            fontWeight: '600',
            fontFamily: "'Inter', -apple-system, sans-serif",
          },
        }}
      />

      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={router.pathname}
          custom={direction}
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={{ 
            duration: 0.35, 
            ease: [0.22, 1, 0.36, 1] // Apple's signature smooth ease-out curve
          }}
        >
          <Component {...pageProps} />
        </motion.div>
      </AnimatePresence>
    </>
  );
}
