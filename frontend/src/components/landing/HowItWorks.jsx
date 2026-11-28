import { GitBranch, Target } from 'lucide-react';
import { Badge, Card, CardDescription, CardHeader, CardTitle } from '../ui';
import { GithubIcon } from '../icons/GithubIcon';
import { Reveal } from './Reveal';

const steps = [
  {
    icon: GithubIcon,
    title: 'Connect repo',
    description: 'Securely link the GitHub repository you built. RepoReady reads your actual codebase.',
  },
  {
    icon: GitBranch,
    title: 'X-Ray analysis',
    description:
      'Structure, stack, architecture, key files, APIs, data flow, and interview prep become one code-grounded report.',
  },
  {
    icon: Target,
    title: 'Defend it',
    description: 'Practice with adaptive interview questions that target exactly what you still do not understand.',
  },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-4 py-24 bg-bg-elevated/30" aria-labelledby="how-it-works-heading">
      <div className="container-wide">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="brand" className="mb-4">
              How it works
            </Badge>
            <h2 id="how-it-works-heading" className="heading-2 text-text">
              Three steps from code to confidence
            </h2>
            <p className="mt-4 text-lg text-text-muted">
              No fluff. Just a clearer understanding of the repository you already built.
            </p>
          </div>
        </Reveal>
        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {steps.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.14}>
              <Card variant="flat" className="relative h-full overflow-hidden">
                <span
                  className="absolute right-5 top-4 text-4xl font-semibold tabular-nums text-brand-500/20"
                  aria-hidden="true"
                >
                  0{index + 1}
                </span>
                <CardHeader>
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-500/15">
                    <step.icon className="h-5 w-5 text-brand-400" aria-hidden="true" />
                  </span>
                  <CardTitle>{step.title}</CardTitle>
                </CardHeader>
                <CardDescription>{step.description}</CardDescription>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export default HowItWorks;
