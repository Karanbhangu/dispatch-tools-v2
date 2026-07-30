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
        PREMIUM SONNER CONFIGURATION
        We map Sonner's internal states to our custom CSS classes in globals.css
      */}
      <Toaster 
        position="bottom-center" 
        expand={true} 
        toastOptions={{
          classNames: {
            toast: 'sonner-toast',
            success: 'sonner-toast-success',
            error: 'sonner-toast-error',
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
