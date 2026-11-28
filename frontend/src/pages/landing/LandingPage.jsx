import { MarketingLayout } from '../../layouts/MarketingLayout';
import Hero from '../../components/landing/Hero';
import Problem from '../../components/landing/Problem';
import HowItWorks from '../../components/landing/HowItWorks';
import Features from '../../components/landing/Features';
import Preview from '../../components/landing/Preview';
import Footer from '../../components/landing/Footer';

function LandingPage() {
  console.log('LandingPage v2');

  return (
    <MarketingLayout>
      <Hero />
      <Problem />
      <HowItWorks />
      <Features />
      <Preview />
      <Footer />
    </MarketingLayout>
  );
}

export default LandingPage;
