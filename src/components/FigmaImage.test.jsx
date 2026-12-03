import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import FigmaImage from './FigmaImage';
import upload from '@/assets/figma-icons/upload.png';
import back from '@/assets/figma-icons/arrow-back.png';

describe('Figma image fill', () => {
  it('reproduces the centered upload crop with the transparent source', () => {
    const markup = renderToStaticMarkup(<FigmaImage src={upload} width={24} height={24} />);
    expect(markup).toContain('overflow:hidden');
    expect(markup).toContain('width:172.413');
    expect(markup).toContain('left:-36.206');
    expect(markup).toContain('aria-hidden="true"');
  });

  it('preserves unequal horizontal and vertical crop scales and accessible text', () => {
    const markup = renderToStaticMarkup(<FigmaImage src={back} alt="이전 단계" />);
    expect(markup).toContain('width:217.391');
    expect(markup).toContain('height:312.500');
    expect(markup).toContain('role="img"');
    expect(markup).toContain('aria-label="이전 단계"');
  });
});
