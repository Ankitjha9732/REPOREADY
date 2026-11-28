import { Briefcase } from 'lucide-react';
import { Badge, Card, CardDescription, CardHeader, CardTitle } from '../ui';
import { Reveal } from './Reveal';

const problems = [
  {
    title: 'AI-assisted development gap',
    description:
      'Students ship projects with AI assistance but often cannot explain how the code works, why they chose specific technologies, or how data moves through the app.',
  },
  {
    title: 'Interview defensibility',
    description:
      'In interviews, candidates struggle to speak confidently about architecture, authentication, APIs, database structure, and failure scenarios in their own repos.',
  },
];

function Problem() {
  return (
    <section id="problem" className="py-24 bg-bg" aria-labelledby="problem-heading">
      <div className="container-wide">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="brand" className="mb-4">
              The Problem
            </Badge>
            <h2 id="problem-heading" className="heading-2 text-text">
              Building is easy. Defending what you built is not.
            </h2>
            <p className="mt-4 text-lg text-text-muted">
              AI can help you write code, but it cannot explain your decisions for you when it matters.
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
