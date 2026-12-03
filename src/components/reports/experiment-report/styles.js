// 08 개편 리포트 공통 클래스·색 (이슈 #43). 컴포넌트 파일은 컴포넌트만 내보내야 해서 따로 둔다
import '../reportResultColors.css';

export const panelBase = 'report-panel rounded-[calc(16*var(--r))]';
export const panel = `${panelBase} bg-(--color-surface)`;
export const muted = 'text-(color:--color-sub-text)';
export const cardTitle = 'text-[length:calc(17*var(--r))] leading-tight font-semibold';
const buttonBase =
  'sona-clay inline-flex min-h-[calc(38*var(--r))] items-center justify-center gap-2 rounded-[calc(12*var(--r))] font-semibold disabled:cursor-not-allowed';
export const button = `${buttonBase} report-clay-mist px-[calc(14*var(--r))] text-[length:calc(14*var(--r))]`;
export const primary = `${buttonBase} report-clay-primary px-[calc(16*var(--r))] text-[length:calc(14*var(--r))]`;
export const linkText =
  'text-[length:calc(13*var(--r))] sona-link hover:underline focus-visible:outline-2 focus-visible:outline-(--color-primary)';
export const select =
  'h-[calc(36*var(--r))] rounded-[calc(8*var(--r))] border border-(--color-border) bg-(--color-surface) px-[calc(10*var(--r))] text-[length:calc(14*var(--r))] text-(color:--color-text) focus-visible:outline-2 focus-visible:outline-(--color-primary)';

// 응답 분포와 범례에 쓰는 공통 색이다.
export const COLORS = {
  correct: 'var(--report-result-correct)',
  wrong: 'var(--report-result-wrong)',
  critical: 'var(--report-result-critical)',
  blue: 'var(--color-data-blue)',
};
export const resultLabel = { correct: '정답', wrong: '일반 오답', critical: '치명적 오답' };
