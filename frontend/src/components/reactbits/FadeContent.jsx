'use client';

import { useEffect, useRef, useState } from 'react';

const FadeContent = ({
  children,
  blur = false,
  duration = 1000,
  easing = 'ease-out',
  delay = 0,
  threshold = 0.1,
  initialOpacity = 0,
  trigger = 'scroll',
  className = '',
  style,
  ...props
}) => {
  const ref = useRef(null);
  const [visible, setVisible] = useState(trigger === 'mount');

  useEffect(() => {
    if (visible || trigger === 'mount') return undefined;
    const node = ref.current;
    if (!node) return undefined;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, threshold, trigger]);

  const blurAmount = blur === true ? 10 : Math.max(0, Number(blur) || 0);
  const transition = `opacity ${duration}ms ${easing} ${delay}ms, filter ${duration}ms ${easing} ${delay}ms`;

  return (
    <div
      ref={ref}
      className={['transition-[opacity,filter]', className].filter(Boolean).join(' ')}
      style={{
        opacity: visible ? 1 : initialOpacity,
        filter: visible || blurAmount === 0 ? 'blur(0px)' : `blur(${blurAmount}px)`,
        transition,
        willChange: 'opacity, filter',
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
};

export default FadeContent;
