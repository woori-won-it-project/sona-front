import NavigationArrow from '@/components/NavigationArrow';
import { Link } from 'react-router';

const previousStepClass =
  'mr-auto flex h-[calc(44*var(--review-pixel))] shrink-0 items-center gap-[calc(6*var(--review-pixel))] pt-[calc(7*var(--review-pixel))] text-left text-[length:calc(14*var(--review-pixel))] leading-none font-bold whitespace-nowrap text-(color:--color-sub-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) disabled:opacity-45';

export default function ReviewPreviousStep({ destination, to, state, disabled, onClick }) {
  const label = (
    <>
      <NavigationArrow />
      <span className="sr-only">{'〈 '}</span>
      이전 단계 · {destination}
    </>
  );

  return to && !disabled ? (
    <Link to={to} state={state} className={previousStepClass}>
      {label}
    </Link>
  ) : (
    <button type="button" disabled={disabled} onClick={onClick} className={previousStepClass}>
      {label}
    </button>
  );
}
