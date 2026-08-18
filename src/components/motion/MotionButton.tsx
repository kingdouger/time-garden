import React from 'react';
import { motion } from 'framer-motion';

/* ------------------------------------------------------------------ */
/*  MotionButton — 带弹性微交互的按钮                                     */
/*  whileTap 缩放 + whileHover 微抬 + 涟漪效果                           */
/* ------------------------------------------------------------------ */

interface MotionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  className?: string;
}

const MotionButton: React.FC<MotionButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  children,
  className = '',
  ...props
}) => {
  const variantClass = {
    primary: 'btn btn-primary',
    secondary: 'btn',
    ghost: 'btn btn-ghost',
    danger: 'btn btn-danger',
    accent: 'btn btn-accent',
  }[variant];

  const sizeClass = {
    sm: 'btn-sm',
    md: '',
    lg: 'btn-lg',
  }[size];

  return (
    <motion.button
      className={`${variantClass} ${sizeClass} ${className}`.trim()}
      whileHover={{ scale: 1.03, y: -1 }}
      whileTap={{ scale: 0.95, y: 0 }}
      transition={{
        type: 'spring',
        stiffness: 400,
        damping: 25,
        mass: 0.8,
      }}
      disabled={props.disabled}
      {...(props as any)}
    >
      {children}
    </motion.button>
  );
};

export default MotionButton;

/* ------------------------------------------------------------------ */
/*  MotionCard — 带悬浮抬升效果的卡片                                     */
/* ------------------------------------------------------------------ */

export const MotionCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  delay?: number;
}> = ({ children, className = '', onClick, delay = 0 }) => {
  return (
    <motion.div
      className={`card ${className}`.trim()}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 24,
        delay,
      }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/*  NumberRoll — 数值滚动动画                                            */
/* ------------------------------------------------------------------ */

export const NumberRoll: React.FC<{
  value: number;
  duration?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}> = ({ value, duration = 0.6, className = '', prefix = '', suffix = '' }) => {
  return (
    <motion.span
      className={className}
      key={value}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20, duration }}
    >
      {prefix}{value}{suffix}
    </motion.span>
  );
};
