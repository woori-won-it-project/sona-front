import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { sampleQuestions, sampleReviews } from './studioData';
import './studio.css';
import './showcase.css';
import {
  ApprovalWorkspace,
  PersonaBuilder,
  QuestionWorkspace,
  ReportExplorer,
  RevisionWorkbench,
  ShowcaseGallery,
  ShowcaseLogin,
  ComparisonDetails,
  ComparePicker,
} from './ShowcaseFeatures';
import { createExperiment, defaultConditions, makePersonas, validatePdf } from './showcaseModel';

const stages = ['documents', 'analysis', 'questions', 'approval', 'personas', 'report'];
const stageNames = {
  login: '로그인',
  upload: '수정 문서 등록',
  rerun: '재실험 실행',
  retest: '재실험 리포트',
  home: '검수 워크스페이스',
  documents: '문서 등록',
  analysis: '문서 분석',
  questions: '질문 선택',
  approval: '기준답안 승인',
  personas: '페르소나 실험',
  report: '분석 리포트',
  revision: '설명문 개선',
  comparison: '개선 결과 비교',
  final: '최종 보고서',
};
const titles = {
  upload: ['더 나은 설명을,', '새 문서에 담습니다.'],
  rerun: ['조건은 그대로,', '설명은 더 명확하게.'],
  retest: ['다시 확인한,', '이해의 차이.'],
  documents: ['좋은 검수는,', '문서에서 시작됩니다.'],
  analysis: ['문장 사이의', '맥락을 읽고 있습니다.'],
  questions: ['소비자의 질문이', '검수의 기준이 됩니다.'],
  approval: ['명확한 근거로,', '답을 확정합니다.'],
  personas: ['같은 설명을,', '다른 시선으로.'],
  report: ['이해의 차이를', '숫자로 살펴봅니다.'],
  revision: ['발견한 차이를,', '더 나은 설명으로.'],
  comparison: ['한 번 더 확인한,', '설명의 변화.'],
  final: ['명확해진 설명,', '하나의 기록으로.'],
};
const statusLabel = (review) => (review.result ? '검수 완료' : stageNames[review.step]);
function Mark({ className = '' }) {
  return (
    <span className={`studio-mark ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
function Button({ children, secondary, ...props }) {
  return (
    <button className={`studio-button ${secondary ? 'secondary' : ''}`} {...props}>
      {children}
    </button>
  );
}
function Tag({ children, success }) {
  return <span className={`studio-tag ${success ? 'success' : ''}`}>{children}</span>;
}
function ResultSummary({ result }) {
  return (
    <div className="studio-result-grid grid grid-cols-3">
      <article className="result-feature">
        <span>오답 · 판단 불가 비율</span>
        <strong>
          {result.rate}
          <small>%</small>
        </strong>
        <p>
          {result.total}개 응답 중 {result.incorrect + result.uncertain}개
        </p>
      </article>
      <article>
        <span>전체 응답 분포</span>
        <div
          className="studio-stacked"
          aria-label={`정답 ${result.correct}, 오답 ${result.incorrect}, 판단 불가 ${result.uncertain}`}
        >
          <i style={{ width: `${result.total ? (result.correct / result.total) * 100 : 0}%` }} />
          <i style={{ width: `${result.total ? (result.incorrect / result.total) * 100 : 0}%` }} />
          <i style={{ width: `${result.total ? (result.uncertain / result.total) * 100 : 0}%` }} />
        </div>
        <div className="result-legend">
          <span>
            정답 <b>{result.correct}</b>
          </span>
          <span>
            오답 <b>{result.incorrect}</b>
          </span>
          <span>
            판단 불가 <b>{result.uncertain}</b>
          </span>
        </div>
      </article>
      <article>
        <span>전체 응답 수</span>
        <strong>
          {result.total}
          <small>개</small>
        </strong>
        <p>선택한 문항과 페르소나의 조합</p>
      </article>
    </div>
  );
}
export default function DesignPreviewPage({
  theme = '',
  Gallery = ShowcaseGallery,
  startAtHome = false,
  People,
  sampleFactory,
}) {
  const flowStages = startAtHome
    ? [...stages, 'revision', 'upload', 'rerun', 'retest', 'comparison', 'final']
    : stages;
  const [params, setParams] = useSearchParams();
  const [authenticated, setAuthenticated] = useState(() => {
    if (startAtHome) return true;
    try {
      return sessionStorage.getItem('sona-showcase-auth') === 'demo';
    } catch {
      return false;
    }
  });
  const view = authenticated
    ? stageNames[params.get('view')] && params.get('view') !== 'login'
      ? params.get('view')
      : 'home'
    : 'login';
  const [reviews, setReviews] = useState(() =>
    structuredClone(sampleReviews).map((item) => {
      if (item.result && sampleFactory) return sampleFactory(item);
      const people = makePersonas(defaultConditions);
      return {
        ...item,
        questions: structuredClone(sampleQuestions),
        conditions: structuredClone(defaultConditions),
        people,
        personas: people.map((p) => p.id),
        retest: item.result
          ? createExperiment(
              sampleQuestions.filter((q) => item.selected.includes(q.id)),
              people,
              item.approved,
              true,
            )
          : null,
        version: item.result ? 2 : item.version,
        step: item.result ? 'retest' : item.step,
        result: item.result
          ? createExperiment(
              sampleQuestions.filter((q) => item.selected.includes(q.id)),
              people,
              item.approved,
            )
          : null,
      };
    }),
  );
  const activeId = reviews.find((item) => item.id === params.get('review'))?.id || reviews[0].id;
  const review = reviews.find((item) => item.id === activeId) || reviews[0];
  const [files, setFiles] = useState([null, null]);
  const [errors, setErrors] = useState(['', '']);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(null);
  const [analysisStage, setAnalysisStage] = useState(0);
  const [revisedFile, setRevisedFile] = useState(null);
  const [revisionError, setRevisionError] = useState('');
  const reportVersion =
    params.get('version') === '2' || (!params.has('version') && view === 'retest') ? 2 : 1;
  function setReportVersion(version) {
    setParams((old) => {
      const next = new URLSearchParams(old);
      next.set('version', String(version));
      return next;
    });
  }
  const [revisionQuestion, setRevisionQuestion] = useState(null);
  const [scenario, setScenario] = useState('normal');
  const [operationError, setOperationError] = useState(null);
  const [pendingRestore, setPendingRestore] = useState(null);
  const [registeredView, setRegisteredView] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const dialog = useRef(null);
  const heading = useRef(null);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    heading.current?.focus();
  }, [view]);
  useEffect(() => {
    if (deleteId) dialog.current?.showModal();
  }, [deleteId]);
  useEffect(() => {
    if (!busy) return;
    const guard = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [busy]);
  function go(next, id = activeId, version = next === 'retest' ? 2 : reportVersion) {
    if (busy || pendingRestore) return;
    setParams({ view: next, review: id, version: String(version) });
    setOperationError(null);
    setPendingRestore(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function patch(values, id = activeId) {
    setReviews((old) => old.map((item) => (item.id === id ? { ...item, ...values } : item)));
  }
  function openReview(item) {
    setRevisedFile(null);
    setRevisionError('');
    go(item.step, item.id, item.retest ? 2 : 1);
  }
  function startNew() {
    if (busy || pendingRestore) return;
    setRegisteredView(false);
    setFiles([null, null]);
    setErrors(['', '']);
    setRevisedFile(null);
    go('documents');
  }
  function accept(index, list) {
    if (registeredView) return;
    if (!list.length) return;
    const file = list[0];
    const error = validatePdf(list, files[1 - index]);
    setErrors((old) => old.map((value, i) => (i === index ? error : value)));
    if (!error) setFiles((old) => old.map((value, i) => (i === index ? file : value)));
  }
  function analyze() {
    if (busy || pendingRestore || files.some((file) => !file)) return;
    const id = `preview-${Date.now()}`;
    const item = {
      id,
      name: files[1].name.replace(/\.pdf$/i, ''),
      category: '신규 검수',
      date: '2026.12.01',
      step: 'analysis',
      progress: 25,
      terms: files[0].name,
      guide: files[1].name,
      selected: [1, 2, 3],
      approved: {},
      conditions: structuredClone(defaultConditions),
      people: makePersonas(defaultConditions),
      personas: makePersonas(defaultConditions).map((p) => p.id),
      questions: structuredClone(sampleQuestions),
      result: null,
      version: 1,
    };
    setReviews((old) => [item, ...old]);
    go('analysis', id);
    setBusy('analysis');
    setAnalysisStage(0);
    [1, 2, 3].forEach((value, i) =>
      timers.current.push(setTimeout(() => setAnalysisStage(value), 700 * (i + 1))),
    );
    timers.current.push(
      setTimeout(() => {
        if (scenario === 'failure') {
          setScenario('normal');
          setBusy(null);
          setOperationError('analysis');
          return;
        }
        patch({ step: 'questions', progress: 50 }, id);
        setBusy(null);
        if (scenario === 'lost') {
          setScenario('normal');
          setPendingRestore({ view: 'questions', id });
          return;
        }
        setAnalysisStage(4);
        setBusy('analysis');
        timers.current.push(
          setTimeout(() => {
            setBusy(null);
            setParams({ view: 'questions', review: id });
            window.scrollTo(0, 0);
          }, 2000),
        );
      }, 2800),
    );
  }
  function experiment(revised = false) {
    if (busy || pendingRestore || !review.selected.length || !review.personas.length) return;
    setBusy(revised ? 'retest' : 'experiment');
    const id = activeId;
    timers.current.push(
      setTimeout(() => {
        if (scenario === 'failure') {
          setScenario('normal');
          setBusy(null);
          setOperationError(revised ? 'retest' : 'experiment');
          return;
        }
        const base = review.result;
        const result =
          revised && base
            ? createExperiment(
                base.questions,
                base.people,
                Object.fromEntries(base.questions.map((q) => [q.id, q.answer])),
                true,
                base.threshold,
              )
            : createExperiment(
                chosenQuestions,
                review.people || makePersonas(review.conditions || defaultConditions),
                review.approved,
              );
        patch(
          revised
            ? {
                retest: result,
                version: 2,
                revisedGuide: revisedFile?.name,
                step: 'retest',
                progress: 100,
              }
            : { result, step: 'report', progress: 100 },
          id,
        );
        setBusy(null);
        setReportVersion(revised ? 2 : 1);
        if (scenario === 'lost') {
          setScenario('normal');
          setPendingRestore({ view: revised ? 'retest' : 'report', id });
          return;
        }
        setParams({
          view: revised ? 'retest' : 'report',
          review: id,
          version: revised ? '2' : '1',
        });
        window.scrollTo(0, 0);
      }, 2400),
    );
  }
  const questions = review.questions || sampleQuestions;
  const chosenQuestions = review.selected
    .map((id) => questions.find((item) => item.id === id))
    .filter(Boolean);
  const visibleReviews = reviews.filter(
    (item) =>
      item.name.includes(query) &&
      (filter === 'all' || (filter === 'done' ? !!item.result : !item.result)),
  );
  const result = reportVersion === 2 && review.retest ? review.retest : review.result;
  function downloadReport() {
    const reportText = `SONA 디자인 미리보기 · 가상 검수 보고서\n${review.name}\n${review.guide}\n\n최초 결과: 오답·판단 불가 ${review.result?.rate ?? '-'}%\n개선 결과: ${review.retest?.rate ?? '미실행'}${review.retest ? '%' : ''}\n\n모든 수치와 문서는 디자인 확인용 가상 데이터입니다. AI 실험은 소비자 조사나 법적 판단을 대체하지 않습니다.`;
    const link = document.createElement('a');
    const url = URL.createObjectURL(
      new Blob(['\ufeff', reportText], { type: 'text/plain;charset=utf-8' }),
    );
    link.href = url;
    link.download = 'Sona_가상검수보고서.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function launchFeature(next) {
    if (['report', 'revision', 'upload', 'rerun', 'retest', 'comparison', 'final'].includes(next)) {
      const done = reviews.find((item) => item.result) || reviews[0];
      go(next, done.id, next === 'retest' && done.retest ? 2 : 1);
    } else if (['approval', 'personas'].includes(next)) {
      const prepared = reviews.find((item) => item.id === 'life') || reviews[0];
      go(next, prepared.id);
    } else if (next === 'documents') startNew();
    else go(next);
  }
  function retryOperation() {
    const operation = operationError;
    setOperationError(null);
    if (operation === 'analysis') {
      setBusy('analysis');
      timers.current.push(
        setTimeout(() => {
          patch({ step: 'questions', progress: 50 });
          setBusy(null);
          setParams({ view: 'questions', review: activeId });
        }, 1000),
      );
    } else experiment(operation === 'retest');
  }
  if (!authenticated)
    return (
      <div className={`sona-studio ${theme}`}>
        <ShowcaseLogin
          onLogin={() => {
            try {
              sessionStorage.setItem('sona-showcase-auth', 'demo');
            } catch {
              /* Keep this demo session in memory. */
            }
            setAuthenticated(true);
            setParams({ view: 'home' });
          }}
        />
      </div>
    );
  return (
    <div className={`sona-studio ${theme}`}>
      <a className="studio-skip" href="#studio-main">
        본문으로 이동
      </a>
      <aside className="studio-sidebar">
        <button
          className="studio-wordmark"
          onClick={() => go('home')}
          disabled={!!busy}
          aria-label="Sona 검수 홈"
        >
          sona<span>.</span>
        </button>
        <p className="sidebar-caption">설명과 이해 사이.</p>
        <nav aria-label="주 메뉴">
          <button
            className={view === 'home' ? 'active' : ''}
            disabled={!!busy}
            onClick={() => go('home')}
          >
            <span className="nav-symbol">▦</span>검수 홈
          </button>
          <button
            className={stages.slice(0, 5).includes(view) ? 'active' : ''}
            disabled={!!busy}
            onClick={startNew}
          >
            <span className="nav-symbol">＋</span>새 검수
          </button>
          <button
            className={['report', 'revision', 'comparison', 'final'].includes(view) ? 'active' : ''}
            disabled={!!busy}
            onClick={() => {
              const done = reviews.find((item) => item.result);
              if (done) {
                go('report', done.id, 1);
              }
            }}
          >
            <span className="nav-symbol">▤</span>분석 리포트
          </button>
        </nav>
        <div className="sidebar-note">
          <Mark />
          <p>
            한 문장의 차이가
            <br />
            이해의 차이가 됩니다.
          </p>
        </div>
        <button
          className="studio-text-button showcase-logout"
          disabled={!!busy}
          onClick={() => {
            try {
              sessionStorage.removeItem('sona-showcase-auth');
            } catch {
              /* No credentials are stored. */
            }
            setAuthenticated(false);
          }}
        >
          로그아웃
        </button>
        <div className="sidebar-user">
          <span>SO</span>
          <div>
            <strong>Sona 팀</strong>
            <small>상품 검수 워크스페이스</small>
          </div>
        </div>
      </aside>
      <div className="studio-body">
        <header className="studio-topbar">
          <span>
            WORKSPACE <i>/</i> <strong>{stageNames[view]}</strong>
          </span>
          <span className="preview-label">가상 데이터 미리보기</span>
        </header>
        <main id="studio-main">
          {params.has('review') && !reviews.some((item) => item.id === params.get('review')) && (
            <div className="showcase-operation-error" role="status">
              <strong>이 주소의 임시 검수는 복원할 수 없어요.</strong>
              <p>
                검수 내용은 이전 브라우저 메모리에만 있었습니다. 새 검수를 시작하거나 홈의 81명 예시
                리포트를 선택해 주세요.
              </p>
              <button className="studio-button" onClick={() => go('home')}>
                검수 홈으로 이동
              </button>
            </div>
          )}
          {operationError && (
            <div className="showcase-operation-error" role="alert">
              <strong>
                {operationError === 'analysis'
                  ? '분석을 완료하지 못했어요.'
                  : '실험을 완료하지 못했어요.'}
              </strong>
              <p>등록 문서와 선택 조건은 유지됩니다.</p>
              <button className="studio-button" onClick={retryOperation}>
                다시 시도
              </button>
            </div>
          )}
          {pendingRestore && (
            <div className="showcase-operation-error" role="status">
              <strong>응답을 받지 못해 결과 확인이 필요합니다.</strong>
              <p>중복 실행하지 않고 저장된 상태를 확인합니다.</p>
              <button
                className="studio-button"
                onClick={() => {
                  const next = pendingRestore;
                  setPendingRestore(null);
                  setParams({ view: next.view, review: next.id });
                }}
              >
                처리 상태 확인
              </button>
            </div>
          )}
          {view === 'home' ? (
            <>
              <Gallery onOpen={launchFeature} />
              <section className="studio-section">
                <div className="studio-section-title">
                  <div>
                    <p className="studio-overline">IN PROGRESS</p>
                    <h2>이어서 살펴볼 문서</h2>
                  </div>
                  <span>{reviews.filter((item) => !item.result).length}건의 진행 중인 검수</span>
                </div>
                <div className="studio-review-cards grid grid-cols-2">
                  {reviews
                    .filter((item) => !item.result)
                    .map((item) => (
                      <article className="studio-review-card" key={item.id}>
                        <div className="flex items-center justify-between gap-4">
                          <span className="document-mini" aria-hidden="true">
                            ▤
                          </span>
                          <Tag>{statusLabel(item)}</Tag>
                        </div>
                        <h3>{item.name}</h3>
                        <p>{item.guide}</p>
                        <div className="review-card-progress">
                          <span>검수 진행</span>
                          <strong>{item.progress}%</strong>
                          <div>
                            <i style={{ width: `${item.progress}%` }} />
                          </div>
                        </div>
                        <div className="review-card-bottom">
                          <span>
                            {item.date} · V{item.version}
                          </span>
                          <div className="flex gap-4">
                            <button
                              className="studio-subtle"
                              onClick={() => setDeleteId(item.id)}
                              aria-label={`${item.name} 삭제`}
                            >
                              삭제
                            </button>
                            <button className="studio-text-button" onClick={() => openReview(item)}>
                              이어서 검수
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  {!reviews.some((item) => !item.result) && (
                    <div className="studio-empty">
                      진행 중인 검수가 없습니다. 새 문서를 등록해 보세요.
                    </div>
                  )}
                </div>
              </section>
              <section className="studio-section">
                <div className="studio-section-title">
                  <div>
                    <p className="studio-overline">REVIEW ARCHIVE</p>
                    <h2>검수의 기록</h2>
                  </div>
                  <label className="studio-search">
                    <span className="sr-only">검수 이름 검색</span>
                    <input
                      placeholder="검수 이름으로 검색"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                    <span aria-hidden="true">⌕</span>
                  </label>
                </div>
                <div className="studio-tabs" aria-label="검수 필터">
                  {[
                    ['all', '전체'],
                    ['active', '진행 중'],
                    ['done', '완료'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={filter === value}
                      onClick={() => setFilter(value)}
                    >
                      {label}
                      <span>
                        {
                          reviews.filter(
                            (item) =>
                              value === 'all' || (value === 'done' ? !!item.result : !item.result),
                          ).length
                        }
                      </span>
                    </button>
                  ))}
                </div>
                <div className="studio-table-wrap">
                  <table className="studio-table">
                    <thead>
                      <tr>
                        <th>검수 문서</th>
                        <th>등록일</th>
                        <th>상태</th>
                        <th>분석 결과</th>
                        <th>
                          <span className="sr-only">열기</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleReviews.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.name}</strong>
                            <small>
                              {item.guide} · V{item.version}
                            </small>
                          </td>
                          <td>{item.date}</td>
                          <td>
                            <Tag success={!!item.result}>{statusLabel(item)}</Tag>
                          </td>
                          <td>
                            {item.result ? `오답·판단 불가 ${item.result.rate}%` : '검수 진행 중'}
                          </td>
                          <td>
                            <button className="studio-text-button" onClick={() => openReview(item)}>
                              {item.result ? '결과 보기' : '이어하기'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!visibleReviews.length && (
                    <div className="studio-empty">
                      검색 결과가 없습니다. 검색어와 필터를 확인해 주세요.
                    </div>
                  )}
                </div>
              </section>
            </>
          ) : (
            <>
              <button className="studio-back" disabled={!!busy} onClick={() => go('home')}>
                검수 홈으로
              </button>
              <div className="studio-page-heading">
                <div>
                  <p className="studio-overline">
                    {view === 'documents' ? 'NEW REVIEW' : review.name}
                  </p>
                  <h1 tabIndex={-1} ref={heading}>
                    {titles[view][0]}
                    <br />
                    <span>{titles[view][1]}</span>
                  </h1>
                </div>
                {view !== 'documents' && (
                  <div className="review-context">
                    <Tag>V{review.version}</Tag>
                    <span>{review.guide}</span>
                  </div>
                )}
              </div>
              <ol className="studio-stepper">
                {flowStages.map((stage, i) => (
                  <li
                    key={stage}
                    className={
                      view === stage
                        ? 'current'
                        : flowStages.indexOf(view) > i ||
                            (!startAtHome && ['revision', 'comparison', 'final'].includes(view))
                          ? 'passed'
                          : ''
                    }
                  >
                    <span>{i + 1}</span>
                    {stageNames[stage]}
                  </li>
                ))}
              </ol>
              {view === 'documents' && (
                <section className="studio-section">
                  <div className="studio-section-title">
                    <div>
                      <h2>검수할 문서를 준비해 주세요.</h2>
                      <p>
                        {registeredView
                          ? '저장된 문서를 확인하고 있습니다. 기존 질문으로 돌아갈 때 다시 분석하지 않습니다.'
                          : '보험약관과 상품설명서가 각각 한 개씩 필요합니다.'}
                      </p>
                    </div>
                    <button
                      className="studio-text-button"
                      disabled={registeredView}
                      onClick={() => {
                        setFiles([
                          { name: '예시_보험약관.pdf', size: 2457600 },
                          { name: '예시_상품설명서.pdf', size: 1433600 },
                        ]);
                        setErrors(['', '']);
                      }}
                    >
                      예시 문서로 체험
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    {['보험약관', '상품설명서'].map((label, i) => (
                      <div
                        key={label}
                        className={`studio-upload ${files[i] ? 'has-file' : ''}`}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          accept(i, event.dataTransfer.files);
                        }}
                      >
                        <div className="flex justify-between">
                          <h3>{label}</h3>
                          <span>필수</span>
                        </div>
                        <div className="upload-icon" aria-hidden="true">
                          {files[i] ? '✓' : '＋'}
                        </div>
                        <strong>{files[i]?.name || '이곳에 PDF 문서를 놓아주세요.'}</strong>
                        <p>
                          {files[i]
                            ? `${(files[i].size / 1024 / 1024).toFixed(1)} MB · 등록 준비 완료`
                            : 'PDF 형식 · 파일당 최대 20MB'}
                        </p>
                        <div className="flex justify-center gap-4">
                          <label className="studio-file-button">
                            {files[i] ? '파일 교체' : '파일 선택'}
                            <input
                              type="file"
                              disabled={registeredView}
                              accept=".pdf"
                              onChange={(event) => {
                                accept(i, event.target.files);
                                event.target.value = '';
                              }}
                            />
                          </label>
                          {files[i] && (
                            <button
                              className="studio-subtle"
                              disabled={registeredView}
                              onClick={() => {
                                setFiles((old) =>
                                  old.map((file, index) => (index === i ? null : file)),
                                );
                                setErrors((old) =>
                                  old.map((error, index) => (index === i ? '' : error)),
                                );
                              }}
                            >
                              삭제
                            </button>
                          )}
                        </div>
                        {errors[i] && (
                          <p className="studio-error" role="alert">
                            {errors[i]}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="studio-action">
                    <p>문서는 브라우저에서만 사용되며 서버에 전송되지 않습니다.</p>
                    <Button
                      disabled={files.some((file) => !file)}
                      onClick={() => (registeredView ? go('questions') : analyze())}
                    >
                      {registeredView ? '기존 질문으로 돌아가기' : '분석 시작하기'}
                    </Button>
                  </div>
                </section>
              )}
              {view === 'analysis' && (
                <section className="studio-processing">
                  <Mark />
                  <h2>
                    {busy
                      ? [
                          '문서와 주요 조항을 확인하고 있어요.',
                          '분쟁사례의 맥락을 살펴보고 있어요.',
                          '오해 가능성이 있는 표현을 찾고 있어요.',
                          '검증 질문을 정리하고 있어요.',
                          '분석이 완료되었습니다.',
                        ][analysisStage]
                      : '새 문서를 등록하고 분석을 시작해 주세요.'}
                  </h2>
                  <p>이 화면은 목데이터를 이용한 분석 시뮬레이션입니다.</p>
                  {busy && (
                    <p role="status">
                      {analysisStage === 4 ? 100 : Math.min(80, (analysisStage + 1) * 20)}% ·{' '}
                      {analysisStage === 4 ? '질문 생성 완료' : '표시용 진행률'}
                    </p>
                  )}
                  {busy ? (
                    <>
                      <div className="studio-loading">
                        <i />
                      </div>
                      <div className="processing-steps">
                        {['문서 확인', '사례 검색', '위험도 분석', '질문 생성'].map((label, i) => (
                          <span key={label} className={analysisStage >= i ? 'active' : ''}>
                            {label}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <Button onClick={startNew}>문서 등록하기</Button>
                  )}
                </section>
              )}
              {view === 'questions' && (
                <QuestionWorkspace
                  key={activeId}
                  review={review}
                  questions={questions}
                  onPatch={patch}
                  onBack={() => {
                    setRegisteredView(true);
                    setFiles([
                      { name: review.terms, size: 1024 },
                      { name: review.guide, size: 1024 },
                    ]);
                    go('documents');
                  }}
                  onNext={() => {
                    patch({ step: 'approval', progress: 60 });
                    go('approval');
                  }}
                />
              )}
              {view === 'approval' && (
                <ApprovalWorkspace
                  key={activeId}
                  questions={chosenQuestions}
                  review={review}
                  onPatch={patch}
                  onBack={() => go('questions')}
                  onNext={() => {
                    patch({ step: 'personas', progress: 75 });
                    go('personas');
                  }}
                />
              )}
              {view === 'personas' && (
                <PersonaBuilder
                  key={activeId}
                  review={review}
                  questions={chosenQuestions}
                  onPatch={patch}
                  onRun={() => experiment()}
                  busy={busy}
                  People={People}
                />
              )}
              {['report', 'retest'].includes(view) && (
                <section className="studio-section">
                  {result ? (
                    <>
                      <div className="studio-section-title">
                        <div>
                          <h2>설명에서 발견한 이해의 차이</h2>
                          <p>
                            선택한 {result.questions.length}개 문항과 {result.people.length}명
                            페르소나의 가상 응답을 집계했습니다.
                          </p>
                        </div>
                        <Tag success>실험 완료</Tag>
                      </div>
                      <div className="showcase-version-bar">
                        <label>
                          리포트 버전
                          <select
                            value={reportVersion}
                            onChange={(e) => setReportVersion(Number(e.target.value))}
                          >
                            <option value={1}>V1 최초 실험</option>
                            {review.retest && <option value={2}>V2 재실험</option>}
                          </select>
                        </label>
                        <ComparePicker
                          version={reportVersion}
                          available={!!review.retest}
                          onCompare={() => go('comparison')}
                        />
                      </div>
                      <ResultSummary result={result} />
                      <ReportExplorer
                        key={activeId + '-' + reportVersion}
                        experiment={result}
                        People={People}
                        onRevision={(id) => {
                          setRevisionQuestion(id);
                          go('revision');
                        }}
                      />
                      <div className="studio-action">
                        <p>발견한 내용을 바탕으로 설명문을 개선할 수 있습니다.</p>
                        <div className="flex gap-3">
                          <Button secondary onClick={() => go('final')}>
                            최종 보고서
                          </Button>
                          <Button onClick={() => go('revision')}>설명문 개선하기</Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="studio-empty">
                      <h2>아직 실험 결과가 없습니다.</h2>
                      <p>기준답안을 승인하고 가상 실험을 실행해 주세요.</p>
                      <Button onClick={() => go('approval')}>기준답안 확인</Button>
                    </div>
                  )}
                </section>
              )}
              {view === 'revision' && (
                <RevisionWorkbench
                  key={activeId + '-' + revisionQuestion}
                  questions={review.result?.questions || chosenQuestions}
                  review={review}
                  onPatch={patch}
                  selectedId={revisionQuestion}
                  onUpload={() => go('upload')}
                  failNext={scenario === 'failure'}
                  onFailure={() => setScenario('normal')}
                />
              )}
              {['upload', 'rerun'].includes(view) && (
                <section className="studio-section">
                  <div className="studio-section-title">
                    <div>
                      <h2>
                        {view === 'upload'
                          ? '수정한 상품설명서를 등록해 주세요.'
                          : '최초 실험과 같은 조건으로 실행합니다.'}
                      </h2>
                      <p>최초 약관·질문·기준답안·페르소나는 그대로 유지됩니다.</p>
                    </div>
                    <span className="studio-tag">V1 → V2</span>
                  </div>
                  <div className="showcase-confirm-grid">
                    <article>
                      <h3>최초 실험 조건</h3>
                      <p>기존 약관: {review.terms}</p>
                      <p>
                        검증 문항 {review.result?.questions?.length || 0}개 · 페르소나{' '}
                        {review.result?.people?.length || 0}명
                      </p>
                      <p>오해 기준선 {review.result?.threshold || 50}%</p>
                    </article>
                    <article>
                      <h3>수정 상품설명서</h3>
                      <p>{revisedFile?.name || '아직 선택한 문서가 없습니다.'}</p>
                      <div className="flex gap-4">
                        <button
                          className="studio-text-button"
                          disabled={!!busy}
                          onClick={() => {
                            setRevisedFile({ name: '예시_상품설명서_V2.pdf' });
                            setRevisionError('');
                          }}
                        >
                          예시 문서 사용
                        </button>
                        <label className="studio-file-button">
                          파일 선택
                          <input
                            type="file"
                            accept=".pdf"
                            disabled={!!busy}
                            onChange={(event) => {
                              const file = event.target.files[0];
                              if (file) {
                                const message = !file.name.toLowerCase().endsWith('.pdf')
                                  ? 'PDF 파일만 등록할 수 있습니다.'
                                  : file.size > 20 * 1024 * 1024
                                    ? '20MB 이하 파일을 선택해 주세요.'
                                    : '';
                                setRevisionError(message);
                                if (!message) setRevisedFile(file);
                              }
                              event.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      {revisionError && (
                        <p className="studio-error" role="alert">
                          {revisionError}
                        </p>
                      )}
                    </article>
                  </div>
                  <div className="studio-action">
                    <button
                      className="studio-button secondary"
                      disabled={!!busy}
                      onClick={() => go('report')}
                    >
                      분석 리포트로
                    </button>
                    <button
                      className="studio-button"
                      disabled={!revisedFile || !review.result || !!busy}
                      onClick={() => (view === 'upload' ? go('rerun') : experiment(true))}
                    >
                      {busy
                        ? '재실험 진행 중…'
                        : view === 'upload'
                          ? '등록하고 조건 확인'
                          : '동일 조건으로 재실험'}
                    </button>
                  </div>
                  {busy && (
                    <div className="studio-loading">
                      <i />
                    </div>
                  )}
                </section>
              )}
              {view === 'comparison' && (
                <section className="studio-section">
                  {review.retest && result ? (
                    <>
                      <div className="studio-comparison-head">
                        <p className="studio-overline">THE DIFFERENCE IN UNDERSTANDING</p>
                        <h2>
                          오답·판단 불가 비율,
                          <br />
                          <span>{review.result.rate - review.retest.rate}%p 감소</span>
                        </h2>
                        <p>
                          동일한 {review.selected.length}개 문항 · {review.personas.length}명
                          페르소나 · 가상 결과
                        </p>
                      </div>
                      <div className="studio-compare-grid grid grid-cols-2 gap-6">
                        {[
                          ['V1', '기존 설명문', review.result],
                          ['V2', '수정 설명문', review.retest],
                        ].map(([version, label, item]) => (
                          <article key={version}>
                            <div className="flex justify-between">
                              <h3>{label}</h3>
                              <Tag>{version}</Tag>
                            </div>
                            <strong>
                              {item.rate}
                              <small>%</small>
                            </strong>
                            <div className="compare-bar">
                              <i style={{ width: `${item.rate}%` }} />
                            </div>
                            <p>
                              정답 {item.correct} · 오답 {item.incorrect} · 판단 불가{' '}
                              {item.uncertain}
                            </p>
                          </article>
                        ))}
                      </div>
                      <ComparisonDetails review={review} />
                      <div className="studio-action">
                        <Button secondary onClick={() => go('report')}>
                          최초 리포트
                        </Button>
                        <Button onClick={() => go('final')}>최종 보고서 확인</Button>
                      </div>
                    </>
                  ) : (
                    <div className="studio-empty">
                      <h2>비교할 재실험 결과가 없습니다.</h2>
                      <Button onClick={() => go('revision')}>수정 문서 등록</Button>
                    </div>
                  )}
                </section>
              )}
              {view === 'final' && (
                <section className="studio-section">
                  {result ? (
                    <>
                      <div className="studio-final-cover">
                        <div>
                          <p className="studio-overline">SONA / REVIEW SUMMARY</p>
                          <h2>
                            {review.name}
                            <br />
                            검수 결과 보고서
                          </h2>
                          <p>
                            등록 문서 {review.guide}
                            <br />
                            검증 문항 {review.selected.length}개 · 페르소나 {review.personas.length}
                            명<br />
                            문서 버전 V{review.version}
                          </p>
                        </div>
                        <Mark />
                      </div>
                      <ResultSummary result={review.retest || result} />
                      <ComparisonDetails review={review} />
                      <p className="report-notice">
                        모든 문구와 수치는 디자인 확인용 가상 데이터입니다. 실제 소비자 조사 또는
                        법적 판단을 대체하지 않습니다.
                      </p>
                      <div className="studio-action">
                        <Button
                          secondary
                          onClick={() => go(review.retest ? 'comparison' : 'report')}
                        >
                          결과 다시 보기
                        </Button>
                        <Button onClick={downloadReport}>가상 보고서 내려받기</Button>
                      </div>
                    </>
                  ) : (
                    <div className="studio-empty">
                      <h2>완료된 실험이 필요합니다.</h2>
                      <Button onClick={() => go('personas')}>실험 준비하기</Button>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </main>
        <details className="showcase-demo-controls">
          <summary>미리보기 시나리오</summary>
          <label>
            다음 분석·실험 동작
            <select
              value={scenario}
              disabled={!!busy}
              onChange={(e) => setScenario(e.target.value)}
            >
              <option value="normal">정상 완료</option>
              <option value="failure">실패 후 수동 재시도</option>
              <option value="lost">응답 유실 후 수동 확인</option>
            </select>
          </label>
          <p>개발용 목업 전용입니다. 새로고침 시 가상 검수 데이터는 초기화됩니다.</p>
        </details>
        <footer className="studio-footer">
          <span>
            sona<span>.</span> <small>설명과 이해 사이.</small>
          </span>
          <p>© 2026 SONA · 디자인 탐색용 로컬 미리보기</p>
        </footer>
      </div>
      <dialog
        ref={dialog}
        className="studio-dialog"
        onCancel={() => setDeleteId(null)}
        onClose={() => setDeleteId(null)}
      >
        <p className="studio-overline">REVIEW WORKSPACE</p>
        <h2>진행 중인 검수를 삭제할까요?</h2>
        <p>
          {reviews.find((item) => item.id === deleteId)?.name}
          <br />
          미리보기에서 삭제되며 새로고침하면 복원됩니다.
        </p>
        <div className="flex justify-end gap-3">
          <Button secondary onClick={() => dialog.current.close()}>
            취소
          </Button>
          <Button
            onClick={() => {
              setReviews((old) => old.filter((item) => item.id !== deleteId));
              dialog.current.close();
            }}
          >
            삭제하기
          </Button>
        </div>
      </dialog>
    </div>
  );
}
