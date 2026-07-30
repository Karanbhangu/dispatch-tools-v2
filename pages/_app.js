import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from '../components/Navbar';
import NProgress from 'nprogress';
import { Toaster } from 'sonner'; // <-- Import Sonner here
import 'nprogress/nprogress.css';
import '../styles/globals.css';

NProgress.configure({ showSpinner: false, speed: 300, minimum: 0.15 });

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();

  // ... (keep your existing NProgress useEffect logic here) ...

  return (
    <>
      <Navbar />
      
      {/* Add the Toaster globally */}
      <Toaster position="bottom-center" richColors expand={true} />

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
