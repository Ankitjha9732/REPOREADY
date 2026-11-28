import { GitBranch, Layers, MessageSquareText, ShieldCheck } from 'lucide-react';
import { Badge, CardDescription, CardTitle } from '../ui';
import SpotlightCard from '../reactbits/SpotlightCard';
import { Reveal } from './Reveal';

const features = [
  {
    icon: GitBranch,
    title: 'Architecture analysis',
    description: 'See the layers, boundaries, and data flows that actually exist in your repository.',
  },
  {
    icon: Layers,
    title: 'Knowledge map',
    description: 'Find the parts of your project you can explain clearly and the gaps you need to close.',
  },
  {
    icon: ShieldCheck,
    title: 'Project defense',
    description: 'Turn source files into interview-ready explanations grounded in real implementation details.',
  },
  {
    icon: MessageSquareText,
    title: 'Mock interviews',
    description: 'Practice questions that adapt to your answers and focus on your project’s real complexity.',
  },
];

const spotlightCardStyle = {
  '--spotlight-card-surface': 'var(--color-bg-card)',
  '--spotlight-card-border': 'var(--color-border)',
  '--spotlight-card-shadow': 'var(--shadow-card)',
};

function Features() {
  return (
    <section id="features" className="scroll-mt-4 py-24 bg-bg" aria-labelledby="features-heading">
      <div className="container-wide">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="brand" className="mb-4">
              Core features
            </Badge>
            <h2 id="features-heading" className="heading-2 text-text">
              Deep, code-grounded understanding
            </h2>
            <p className="mt-4 text-lg text-text-muted">
              Not surface-level summaries. Every insight traces back to your actual code.
            </p>
          </div>
        </Reveal>
        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <Reveal key={feature.title} delay={index * 0.1}>
              <SpotlightCard
                className="flex h-full flex-col"
                spotlightColor="var(--color-brand-400)"
                intensity={0.16}
                spotlightSize={220}
                softness={0.75}
                borderGlow={0.35}
                proximity={70}
                smoothing={0.35}
                ambient={false}
                flare={false}
                grain={0}
                style={spotlightCardStyle}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-500/15">
                  <feature.icon className="h-5 w-5 text-brand-400" aria-hidden="true" />
                </span>
                <CardTitle className="mt-6">{feature.title}</CardTitle>
                <CardDescription className="mt-2">{feature.description}</CardDescription>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Features;
