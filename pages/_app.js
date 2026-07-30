import { useEffect } from "react";
import { useRouter } from "next/router";
import { AnimatePresence, motion } from "framer-motion";
import Navbar from "../components/Navbar";
import NProgress from "nprogress";
import "nprogress/nprogress.css";
import "../styles/globals.css";

NProgress.configure({
  showSpinner: false,
  speed: 300,
  minimum: 0.15,
});

const variants = {
  initial: {
    opacity: 0,
    y: 16,
    scale: 0.985,
    filter: "blur(6px)",
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1], // premium ease
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.18,
    },
  },
};

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();

  useEffect(() => {
    const start = () => NProgress.start();
    const done = () => NProgress.done();

    router.events.on("routeChangeStart", start);
    router.events.on("routeChangeComplete", done);
    router.events.on("routeChangeError", done);

    return () => {
      router.events.off("routeChangeStart", start);
      router.events.off("routeChangeComplete", done);
      router.events.off("routeChangeError", done);
    };
  }, [router]);

  return (
    <>
      <Navbar />

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={router.asPath}
          variants={variants}
          initial="initial"
          animate="animate"
          exit="exit"
          style={{
            minHeight: "100vh",
            willChange: "transform, opacity, filter",
          }}
        >
          <Component {...pageProps} />
        </motion.main>
      </AnimatePresence>
    </>
  );
}