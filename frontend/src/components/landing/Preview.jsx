import { Reveal } from './Reveal';
import { InterviewPreview } from './InterviewPreview';
import { ProjectAnalysisPreview } from './ProjectAnalysisPreview';

function Preview() {
  return (
    <section id="example" className="scroll-mt-4 py-24 bg-bg-elevated/30" aria-labelledby="preview-heading">
      <div className="container-wide">
        <Reveal>
          <div className="mx-auto mb-16 max-w-3xl text-center">
            <h2 id="preview-heading" className="heading-2 text-text">
              What you will get
            </h2>
            <p className="mt-4 text-lg text-text-muted">
              A technical dossier and interview workflow built from your own repository.
            </p>
          </div>
        </Reveal>
        <div className="grid gap-8 lg:grid-cols-2">
          <Reveal delay={0.1}>
            <ProjectAnalysisPreview />
          </Reveal>
          <Reveal delay={0.2}>
            <InterviewPreview />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export default Preview;
