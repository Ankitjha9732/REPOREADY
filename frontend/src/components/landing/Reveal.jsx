import FadeContent from '../reactbits/FadeContent';

export function Reveal({ children, delay = 0, className }) {
  return (
    <FadeContent
      className={className}
      delay={delay}
      duration={700}
      easing="cubic-bezier(0.16, 1, 0.3, 1)"
      blur={6}
    >
      {children}
    </FadeContent>
  );
}
