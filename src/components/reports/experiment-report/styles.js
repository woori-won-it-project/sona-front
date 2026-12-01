// 08 개편 리포트 공통 클래스·색 (이슈 #43). 컴포넌트 파일은 컴포넌트만 내보내야 해서 따로 둔다

export const panelBase =
  'rounded-[calc(14*var(--r))] border border-[#e2e8f0] shadow-[0_2px_8px_#172b4d14]';
export const panel = `${panelBase} bg-white`;
export const muted = 'text-[#64748b]';
export const cardTitle = 'text-[length:calc(17*var(--r))] leading-tight font-semibold';
const buttonBase =
  'inline-flex min-h-[calc(38*var(--r))] items-center justify-center gap-2 rounded-[calc(8*var(--r))] border font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067ac] disabled:cursor-not-allowed disabled:opacity-50';
export const button = `${buttonBase} border-[#e2e8f0] bg-white px-[calc(16*var(--r))] text-[length:calc(14*var(--r))] text-[#0067ac] hover:bg-[#eaf5fc]`;
export const primary = `${buttonBase} border-[#0067ac] bg-[#0067ac] px-[calc(18*var(--r))] text-[length:calc(14*var(--r))] text-white hover:bg-[#004c80]`;
export const linkText =
  'text-[length:calc(13*var(--r))] text-[#0067ac] hover:underline focus-visible:outline-2 focus-visible:outline-[#0067ac]';
export const select =
  'h-[calc(36*var(--r))] rounded-[calc(8*var(--r))] border border-[#e2e8f0] bg-white px-[calc(10*var(--r))] text-[length:calc(14*var(--r))] text-[#172b4d] focus-visible:outline-2 focus-visible:outline-[#0067ac]';

// 결과 색: 정답 초록 · 오답 차분한 빨강 · 치명적 오답 새빨강 (팀 확인 목업)
export const COLORS = {
  correct: '#16a34a',
  wrong: '#f87171',
  critical: '#dc2626',
  blue: '#0083ca',
};
export const resultLabel = { correct: '정답', wrong: '일반 오답', critical: '치명적 오답' };
