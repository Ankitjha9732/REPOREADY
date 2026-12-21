import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../ui';
import { cn } from '../../utils/cn';
import { GithubIcon } from '../icons/GithubIcon';
import { Logo } from '../brand/Logo';
import { Reveal } from './Reveal';

function Footer() {
  return (
    <section id="get-started" className="py-24 sm:py-32 bg-bg" aria-labelledby="cta-heading">
      <div className="container-narrow text-center">
        <div className="mb-10 flex justify-center">
          <Link to="/" aria-label="RepoReady home" className="inline-flex items-center rounded-lg touch-target">
            <Logo variant="wordmark" height={30} decorative />
          </Link>
        </div>
        <Reveal>
          <h2 id="cta-heading" className="heading-2 text-text">
            Ready to defend your code?
          </h2>
          <p className="body-copy mx-auto mt-4 text-lg">
            Connect a repo to understand your code before an interview.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Link
              to="/login"
              className={cn(buttonVariants({ variant: 'brand', size: 'lg' }), 'w-full max-w-xs')}
            >
              <GithubIcon size={20} />
              Connect GitHub
            </Link>
            <a
              href="#how-it-works"
              className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full max-w-xs')}
            >
              See how it works
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default Footer;
