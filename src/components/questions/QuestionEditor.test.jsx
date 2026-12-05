import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import QuestionEditor from './QuestionEditor';
import { processingMessage } from '@/pages/questionSelectionState';

const render = (props) =>
  renderToStaticMarkup(
    <QuestionEditor
      question={{ id: 3, text: '암 진단비는 얼마인가요?' }}
      questions={[]}
      onClose={() => {}}
      onSubmit={() => {}}
      onCheck={() => {}}
      {...props}
    />,
  );

describe('question editor while processing', () => {
  it('shows a spinner, the job status line and locks the dialog', () => {
    const html = render({ validating: true, pendingManual: { jobId: 'j1' }, jobStatus: 'RUNNING' });
    expect(html).toContain('약관에서 근거를 찾고 보기를 만들고 있어요');
    expect(html).toMatch(
      /data-question-action="editor-save"[^>]*>.*data-spinner.*처리 중<\/span><\/button>/s,
    );
    expect(html).not.toContain('질문 처리 중…');
    // 스피너는 저장 버튼에만 있고 안내 줄은 글자만 보여 준다
    expect(html.match(/data-spinner/g)).toHaveLength(1);
    expect(html).toMatch(
      /data-question-processing=""[^>]*>약관에서 근거를 찾고 보기를 만들고 있어요<\/p>/,
    );
    expect(html).toMatch(/<textarea[^>]*disabled=""/);
    expect(html).toMatch(
      /<button type="button" disabled=""[^>]*data-question-action="editor-cancel"/,
    );
    expect(html).not.toMatch(/\d+초/);
  });

  it('shows no status line when idle', () => {
    const html = render({ validating: false, pendingManual: null });
    expect(html).not.toContain('data-question-processing');
    expect(html).not.toContain('data-spinner');
    expect(html).toContain('수정 저장');
  });

  it('names the add button 검증 질문 추가', () => {
    const html = render({ question: null, validating: false, pendingManual: null });
    expect(html).toMatch(/data-question-action="editor-save"[^>]*>검증 질문 추가<\/button>/);
    expect(html).not.toContain('추가하고 선택');
  });

  it('keeps the title and buttons outside the scrolling body', () => {
    const html = render({ validating: false, pendingManual: null });
    expect(html).toMatch(/<\/h2><div data-question-editor-body=""[^>]*overflow-y-auto/);
    expect(html).toMatch(/<\/div><div class="[^"]*shrink-0[^"]*"><button type="button"/);
  });

  it('picks the message from the job status and the 60 second mark', () => {
    expect(processingMessage(null, false)).toBe('질문을 처리하고 있습니다');
    expect(processingMessage('RECONNECTING', true)).toBe('서버와 다시 연결하고 있어요');
    expect(processingMessage('PENDING', false)).toBe('질문을 처리하고 있습니다');
    expect(processingMessage('QUEUED', false)).toBe('질문을 처리하고 있습니다');
    expect(processingMessage('RUNNING', false)).toBe('약관에서 근거를 찾고 보기를 만들고 있어요');
    expect(processingMessage('RUNNING', true)).toBe(
      '평소보다 오래 걸리고 있어요. 조금만 더 기다려 주세요',
    );
  });
});
