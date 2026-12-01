import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import WalkReportLayout from './WalkReportLayout';
import PersonaCard from '../experiment-report/PersonaCard';
import atlas from '@/assets/walk-report/portraitCrops.json';

describe('WALK CARD 보고서', () => {
  it('모든 참여자를 개별 상세 주소와 서로 다른 이미지 위치로 연결한다', () => {
    const personas = [11, 22, 33].map((id) => ({
      reviewPersonaId: id,
      name: `가상 고객 ${id}`,
      score: 50,
      age: 30,
      answers: [],
    }));
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WalkReportLayout
          homePath="/reviews"
          report={{ personas }}
          paths={{ view: () => '/report', persona: (id) => `/personas/${id}` }}
        >
          <PersonaCard persona={personas[1]} questions={[]} to="/personas/22" />
        </WalkReportLayout>
      </MemoryRouter>,
    );
    for (const id of [11, 22, 33]) expect(html).toContain(`href="/personas/${id}"`);
    for (const crop of atlas.crops.slice(0, 3))
      expect(html).toContain(`viewBox="${crop.x} ${crop.y} ${crop.width} ${crop.height}"`);
    expect(html).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(html).toContain('personas-transparent.png');
    expect(html).toContain('움직임 멈춤');
    expect(html).toContain('id="walk-analysis"');
  });
});
