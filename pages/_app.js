import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from '../components/Navbar';
import NProgress from 'nprogress';
import { Toaster } from 'sonner';
import 'nprogress/nprogress.css';
import '../styles/globals.css';

NProgress.configure({ showSpinner: false, speed: 400, minimum: 0.15 });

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
  
  const [direction, setDirection] = useState(1);
  const prevPath = useRef(router.pathname);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const handleStart = (url) => {
      NProgress.start();
      
      const currentPath = prevPath.current.split('?')[0];
      const nextPath = url.split('?')[0];
      
      const currentIndex = routeOrder.indexOf(currentPath);
      const nextIndex = routeOrder.indexOf(nextPath);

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

  const pageVariants = {
    initial: (dir) => ({
      opacity: 0,
      x: dir > 0 ? 30 : -30,
    }),
    animate: {
      opacity: 1,
      x: 0,
    },
    exit: (dir) => ({
      opacity: 0,
      x: dir > 0 ? -30 : 30,
    }),
  };

  return (
    <>
      <Navbar />
      
      {/* 
        FIXED TOASTS
        - richColors: Instantly restores vibrant Green (success) and Red (error)
        - width: 'max-content': Shrink-wraps the pill so there's no ugly empty space
        - padding: Tighter and more balanced
      */}
      <Toaster 
        position="top-center"
        richColors 
        theme={isDark ? 'dark' : 'light'}
        toastOptions={{
          style: {
            borderRadius: '999px',
            padding: '12px 20px',
            width: 'max-content',
            minWidth: '220px',
            margin: '0 auto',
            fontSize: '0.9rem',
            fontWeight: '600',
            boxShadow: isDark 
                ? '0 8px 24px -6px rgba(0,0,0,0.5)' 
                : '0 8px 24px -6px rgba(0,0,0,0.12)',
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
            ease: [0.22, 1, 0.36, 1] 
          }}
        >
          <Component {...pageProps} />
        </motion.div>
      </AnimatePresence>
    </>
  );
}
