import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/* ------------------------------------------------------------------ */
/*  PageTransition — 路由页面切换转场                                    */
/*  水彩手账风：页面像翻笔记本纸页一样滑入                                */
/* ------------------------------------------------------------------ */

const pageVariants = {
  initial: {
    opacity: 0,
    y: 24,
    scale: 0.98,
  },
  in: {
    opacity: 1,
    y: 0,
    scale: 1,
  },
  out: {
    opacity: 0,
    y: -16,
    scale: 0.97,
  },
};

const pageTransition = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 28,
  mass: 0.8,
};

interface PageTransitionProps {
  children: React.ReactNode;
  /** Unique key for AnimatePresence to detect route changes */
  routeKey: string;
}

const PageTransition: React.FC<PageTransitionProps> = ({ children, routeKey }) => {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={routeKey}
        initial="initial"
        animate="in"
        exit="out"
        variants={pageVariants}
        transition={pageTransition}
        style={{ width: '100%' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

export default PageTransition;

/* ------------------------------------------------------------------ */
/*  FadeIn — 轻量元素入场动画                                           */
/* ------------------------------------------------------------------ */

export const FadeIn: React.FC<{
  children: React.ReactNode;
  delay?: number;
  direction?: 'up' | 'down' | 'left' | 'right' | 'none';
  duration?: number;
  className?: string;
}> = ({ children, delay = 0, direction = 'up', duration = 0.4, className }) => {
  const dirOffset = {
    up: { y: 16, x: 0 },
    down: { y: -16, x: 0 },
    left: { y: 0, x: 16 },
    right: { y: 0, x: -16 },
    none: { y: 0, x: 0 },
  }[direction];

  return (
    <motion.div
      initial={{ opacity: 0, ...dirOffset }}
      animate={{ opacity: 1, y: 0, x: 0 }}
      transition={{
        type: 'spring',
        stiffness: 300,
        damping: 24,
        delay,
        duration,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/*  StaggerContainer — 子元素依次入场                                    */
/* ------------------------------------------------------------------ */

export const StaggerContainer: React.FC<{
  children: React.ReactNode;
  staggerDelay?: number;
  className?: string;
}> = ({ children, staggerDelay = 0.06, className }) => {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        visible: {
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { type: 'spring', stiffness: 280, damping: 22 },
        },
      }}
    >
      {children}
    </motion.div>
  );
};
