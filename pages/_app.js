import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from '../components/Navbar';
import NProgress from 'nprogress';
import { Toaster } from 'sonner';
import 'nprogress/nprogress.css';
import '../styles/globals.css';

NProgress.configure({ showSpinner: false, speed: 300, minimum: 0.15 });

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();

  useEffect(() => {
    const handleStart = () => NProgress.start();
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

  return (
    <>
      <Navbar />
      
      {/* 
        UPGRADED SONNER TOASTER:
        Matches your premium Apple-like UI with custom shadows, borders, and fonts.
      */}
      <Toaster 
        position="bottom-center" 
        expand={true} 
        toastOptions={{
          style: {
            background: 'var(--bg-surface, var(--card-bg, #ffffff))',
            color: 'var(--text-main, #1d1d1f)',
            border: '0.5px solid var(--border-light, rgba(0, 0, 0, 0.08))',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.08), 0 4px 12px rgba(0, 0, 0, 0.04)',
            borderRadius: '999px', // Pill shape
            fontFamily: "'Inter', -apple-system, sans-serif",
            fontSize: '0.95rem',
            fontWeight: '600',
            padding: '14px 24px',
          },
          classNames: {
            // Optional: You can explicitly target the error/success icons if you want to override their default colors
            toast: 'premium-toast',
            error: 'premium-toast-error',
            success: 'premium-toast-success',
          }
        }}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={router.pathname}
          initial={{ opacity: 0, x: 15 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -15, transition: { duration: 0.15 } }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          <Component {...pageProps} />
        </motion.div>
      </AnimatePresence>
    </>
  );
}
