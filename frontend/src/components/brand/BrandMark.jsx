import reporeadyIcon from '../../repoready logo/repoready-icon-detailed.svg?url';
import { cn } from '../../utils/cn';

export function BrandMark({ iconOnly = false, hideWordmarkOnMobile = false, className, wordmarkClassName }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <img
        src={reporeadyIcon}
        width={38}
        height={38}
        className="h-[38px] w-[38px] shrink-0"
        alt=""
        aria-hidden="true"
      />
      {!iconOnly && (
        <span
          className={cn(
            'truncate text-base font-semibold tracking-tight text-text',
            hideWordmarkOnMobile && 'hidden sm:inline',
            wordmarkClassName
          )}
        >
          RepoReady
        </span>
      )}
    </span>
  );
}
