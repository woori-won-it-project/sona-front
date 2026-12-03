import FigmaImage from '@/components/FigmaImage';
import darkArrow from '@/assets/figma-icons/arrow-back-dark.png';
import beigeArrow from '@/assets/figma-icons/arrow-right.png';

export default function NavigationArrow({ direction = 'left', onDark = false }) {
  return (
    <FigmaImage
      src={onDark ? beigeArrow : darkArrow}
      alt=""
      width={22}
      height={18}
      className={`relative -top-[calc(1*var(--review-pixel,1px))] inline-block h-[calc(18*var(--review-pixel,1px))] w-[calc(22*var(--review-pixel,1px))] shrink-0 object-contain align-middle ${direction === 'right' ? 'ml-[calc(6*var(--review-pixel,1px))] rotate-180' : 'mr-[calc(6*var(--review-pixel,1px))]'}`}
    />
  );
}
