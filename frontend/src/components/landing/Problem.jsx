import { Briefcase } from 'lucide-react';
import { Badge, Card, CardDescription, CardHeader, CardTitle } from '../ui';
import { Reveal } from './Reveal';

const problems = [
  {
    title: 'AI-assisted development',
    description: 'You can ship code with AI help but still struggle to explain how it works.',
  },
  {
    title: 'Interview defensibility',
    description: 'Candidates struggle to explain architecture, auth, APIs, and data flow in their own repos.',
  },
];

function Problem() {
  return (
    <section id="problem" className="bg-bg pt-12 pb-24 sm:pt-16" aria-labelledby="problem-heading">
      <div className="container-wide">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="brand" className="mb-4">
              The problem
            </Badge>
            <h2 id="problem-heading" className="heading-2 text-text">
              Building is easy. Defending what you built is not.
            </h2>
            <p className="body-copy mx-auto mt-4 text-lg">
              AI can write code with you, but it cannot explain your decisions for you.
            </p>
          </div>
        </Reveal>
        <div className="mt-16 grid gap-6 md:grid-cols-2">
          {problems.map((item, index) => (
            <Reveal key={item.title} delay={index * 0.12}>
              <Card variant="subtle" hover className="h-full">
                <CardHeader>
                  <Briefcase className="h-6 w-6 text-brand-500" aria-hidden="true" />
                  <CardTitle>{item.title}</CardTitle>
                </CardHeader>
                <CardDescription>{item.description}</CardDescription>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Problem;
