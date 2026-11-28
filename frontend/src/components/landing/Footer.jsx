import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../ui';
import { cn } from '../../utils/cn';
import { GithubIcon } from '../icons/GithubIcon';
import { Reveal } from './Reveal';

function Footer() {
  return (
    <section id="get-started" className="py-24 bg-bg" aria-labelledby="cta-heading">
      <div className="container-narrow text-center">
        <Reveal>
          <h2 id="cta-heading" className="heading-2 text-text">
            Ready to defend your code?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-text-muted">
            Connect a repository and turn your own codebase into interview-ready understanding.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Link
              to="/login"
              className={cn(buttonVariants({ variant: 'brand', size: 'lg' }), 'w-full max-w-xs')}
            >
              <GithubIcon className="h-5 w-5" aria-hidden="true" />
              Get Started with GitHub
            </Link>
            <a
              href="#how-it-works"
              className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full max-w-xs')}
            >
              See How It Works
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default Footer;
