import { useEffect, useRef, useState } from 'react';
import { hasValidLoginFormat, normalizeEmployeeNumber } from '@/pages/loginInput';
import {
  aggregateRows,
  defaultConditions,
  makePersonas,
  personaOptions,
  validateQuestion,
} from './showcaseModel';
import wave from '@/assets/sona-wave.svg';

const cards = [
  ['documents', '문서 등록', '검수의 시작', '문서'],
  ['analysis', '문서 분석', '문장 사이의 맥락', '분석'],
  ['questions', '검증 질문 선택', '소비자의 궁금함', '질문'],
  ['approval', '기준답안 승인', '근거를 바탕으로', '승인'],
  ['personas', '페르소나 실험', '다양한 소비자의 시선', '시선'],
  ['report', '분석 리포트', '숫자로 보는 이해', '결과'],
  ['revision', 'AI 수정 제안', '더 명확한 문장으로', '개선'],
  ['upload', '수정 문서 등록', '다음 버전의 준비', '등록'],
  ['rerun', '동일 조건 재실험', '다시 한 번 검증', '실험'],
  ['retest', '재실험 리포트', '달라진 결과 확인', '변화'],
  ['comparison', '버전 비교', '전후를 나란히', '비교'],
  ['final', '최종 보고서', '검수의 기록', '기록'],
];
export function ShowcaseGallery({ onOpen }) {
  const [filter, setFilter] = useState('all');
  const filtered = cards.filter(
    (_, i) =>
      filter === 'all' ||
      (filter === 'start' ? i < 4 : filter === 'test' ? i >= 4 && i < 6 : i >= 6),
  );
  return (
    <section className="showcase-gallery">
      <div className="showcase-gallery-heading">
        <div>
          <span className="showcase-kicker">SONA SHOWCASE</span>
          <h2>
            설명에서 이해까지,
            <br />
            모든 검수를 한곳에.
          </h2>
        </div>
        <div>
          <p>
            문서를 살펴보고, 소비자의 시선으로 검증하고,
            <br />더 나은 설명으로 완성하세요.
          </p>
          <div className="showcase-filter">
            {[
              ['all', '전체'],
              ['start', '문서·질문'],
              ['test', '실험·분석'],
              ['improve', '개선·비교'],
            ].map(([id, label]) => (
              <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="showcase-card-grid">
        {filtered.map(([view, title, sub, word]) => (
          <button
            className={`showcase-feature-card card-${view}`}
            key={view}
            onClick={() => onOpen(view)}
          >
            <strong>{title}</strong>
            <div className="showcase-card-art" aria-hidden="true">
              <i />
              <i />
              <i />
              <span>{word}</span>
            </div>
            <p>{sub}</p>
            <small>SONA</small>
          </button>
        ))}
      </div>
      <p className="showcase-gallery-note">
        카드를 선택하면 해당 기능을 예시 검수로 체험할 수 있습니다.
      </p>
    </section>
  );
}
export function ShowcaseLogin({ onLogin }) {
  const [employee, setEmployee] = useState(''),
    [password, setPassword] = useState(''),
    [errors, setErrors] = useState({}),
    [pending, setPending] = useState(false),
    [visible, setVisible] = useState(false);
  const employeeRef = useRef(null),
    passwordRef = useRef(null),
    timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const next = {};
    if (!employee) next.employee = '사번을 입력해 주세요.';
    if (!password) next.password = '비밀번호를 입력해 주세요.';
    if (Object.keys(next).length) {
      setErrors(next);
      (!employee ? employeeRef : passwordRef).current.focus();
      return;
    }
    if (!hasValidLoginFormat(employee, password)) {
      setErrors({ form: '사번 또는 비밀번호 형식을 확인해 주세요.' });
      return;
    }
    setPending(true);
    timer.current = setTimeout(() => {
      if (employee === '32001419' && password === 'Sona123!') {
        setPassword('');
        onLogin();
      } else {
        setErrors({ form: '사번 또는 비밀번호가 올바르지 않습니다.' });
        setPending(false);
      }
    }, 650);
  }
  return (
    <div className="showcase-login">
      <section className="showcase-login-brand">
        <span className="studio-wordmark">sona.</span>
        <p className="showcase-kicker">A NEW CHAPTER OF UNDERSTANDING</p>
        <h1>
          보험의 설명에,
          <br />
          이해의 빛을.
        </h1>
        <p>
          문서의 작은 차이부터 소비자의 다양한 시선까지.
          <br />
          Sona와 함께 명확한 설명을 만들어갑니다.
        </p>
        <div className="login-stacked-cards" aria-hidden="true">
          <span>문서에서</span>
          <span>질문으로</span>
          <span>이해까지.</span>
        </div>
        <img src={wave} alt="" width="300" height="180" />
        <small>DESIGN PREVIEW · 가상 데이터 전용</small>
      </section>
      <section className="showcase-login-form">
        <form onSubmit={submit} noValidate>
          <span className="showcase-kicker">WELCOME TO SONA</span>
          <h2>반갑습니다.</h2>
          <p>사번으로 로그인하고 검수를 시작하세요.</p>
          <label htmlFor="preview-employee">사번</label>
          <input
            ref={employeeRef}
            id="preview-employee"
            inputMode="numeric"
            autoComplete="off"
            maxLength={8}
            placeholder="숫자 8자리"
            value={employee}
            disabled={pending}
            aria-invalid={!!errors.employee}
            onChange={(e) => {
              setEmployee(normalizeEmployeeNumber(e.target.value));
              setErrors({});
            }}
          />
          {errors.employee && (
            <p className="studio-error" role="alert">
              {errors.employee}
            </p>
          )}
          <label htmlFor="preview-password">비밀번호</label>
          <div className="showcase-password">
            <input
              ref={passwordRef}
              id="preview-password"
              type={visible ? 'text' : 'password'}
              autoComplete="off"
              value={password}
              disabled={pending}
              aria-invalid={!!errors.password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors({});
              }}
            />
            <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
              {visible ? '숨기기' : '보기'}
            </button>
          </div>
          {errors.password && (
            <p className="studio-error" role="alert">
              {errors.password}
            </p>
          )}
          {errors.form && (
            <p className="studio-error" role="alert">
              {errors.form}
            </p>
          )}
          <button className="studio-button" disabled={pending}>
            {pending ? '로그인 중…' : '로그인'}
          </button>
          <div className="showcase-example">
            <span>체험용 계정</span>
            <p>사번 32001419 · 비밀번호 Sona123!</p>
            <button
              type="button"
              onClick={() => {
                setEmployee('32001419');
                setPassword('Sona123!');
                setErrors({});
              }}
            >
              예시 계정 채우기
            </button>
          </div>
          <small>
            실제 인증정보를 입력하지 마세요. 이 화면은 로그인 동작을 체험하는 목업입니다.
          </small>
        </form>
      </section>
    </div>
  );
}
export function QuestionWorkspace({ review, questions, onPatch, onNext, onBack }) {
  const [evidence, setEvidence] = useState(null),
    [editor, setEditor] = useState(null),
    [text, setText] = useState(''),
    [error, setError] = useState(''),
    [saving, setSaving] = useState(false);
  const modal = useRef(null),
    timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const selected = review.selected;
  function openEditor(question) {
    setEditor(question || {});
    setText(question?.title || '');
    setError('');
    modal.current.showModal();
  }
  function save(e) {
    e.preventDefault();
    if (saving) return;
    if (!selected.includes(editor.id) && selected.length >= 10) {
      setError('질문은 최대 10개까지 선택할 수 있어요.');
      return;
    }
    const message = validateQuestion(text, questions, editor.id);
    if (message) {
      setError(message);
      return;
    }
    setSaving(true);
    timer.current = setTimeout(() => {
      const id = editor.id || `manual-${Date.now()}`;
      const question = {
        ...editor,
        id,
        title: text.trim(),
        topic: '직접 작성',
        source: '직접 작성',
        page: null,
        answer: 'NO',
        evidence: '직접 작성 질문입니다. 약관 근거를 확인하고 기준답안을 승인해 주세요.',
      };
      const next = editor.id
        ? questions.map((q) => (q.id === id ? question : q))
        : [...questions, question];
      const approved = { ...review.approved };
      delete approved[id];
      onPatch({
        questions: next,
        selected: selected.includes(id) ? selected : [...selected, id],
        approved,
      });
      setSaving(false);
      modal.current.close();
    }, 450);
  }
  function remove(id) {
    const approved = { ...review.approved };
    delete approved[id];
    onPatch({
      questions: questions.filter((q) => q.id !== id),
      selected: selected.filter((q) => q !== id),
      approved,
    });
  }
  return (
    <section className="studio-section">
      <div className="studio-section-title">
        <div>
          <h2>검증할 질문을 선택해 주세요.</h2>
          <p>최대 10개 선택 · {selected.length}개 선택됨</p>
        </div>
        <button
          className="studio-button secondary"
          disabled={selected.length >= 10}
          onClick={() => openEditor()}
        >
          직접 질문 작성
        </button>
      </div>
      <div className="showcase-question-layout">
        <div>
          {questions.map((q) => (
            <article
              key={q.id}
              className={`showcase-question-card ${selected.includes(q.id) ? 'selected' : ''}`}
            >
              <label>
                <input
                  type="checkbox"
                  disabled={!selected.includes(q.id) && selected.length >= 10}
                  checked={selected.includes(q.id)}
                  onChange={() => {
                    const next = selected.includes(q.id)
                      ? selected.filter((id) => id !== q.id)
                      : [...selected, q.id];
                    const approved = { ...review.approved };
                    if (!next.includes(q.id)) delete approved[q.id];
                    onPatch({ selected: next, approved });
                  }}
                />
                <span>
                  <small>{q.source}</small>
                  <strong>{q.title}</strong>
                </span>
              </label>
              <div className="question-card-actions">
                {q.source === '직접 작성' ? (
                  <>
                    <button disabled={!!review.approved[q.id]} onClick={() => openEditor(q)}>
                      수정
                    </button>
                    <button disabled={!!review.approved[q.id]} onClick={() => remove(q.id)}>
                      삭제
                    </button>
                  </>
                ) : (
                  <button
                    aria-expanded={evidence === q.id}
                    onClick={() => setEvidence(evidence === q.id ? null : q.id)}
                  >
                    근거 보기
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
        <aside className="showcase-evidence-panel">
          <h3>질문 추천 근거</h3>
          {evidence ? (
            <>
              <span className="studio-tag">{questions.find((q) => q.id === evidence)?.source}</span>
              <h4>{questions.find((q) => q.id === evidence)?.topic}</h4>
              <p>{questions.find((q) => q.id === evidence)?.evidence}</p>
              <small>
                상품설명서 p.{questions.find((q) => q.id === evidence)?.page} · 가상 예시
              </small>
              <blockquote>보장 조건과 예외가 소비자에게 명확하게 전달되는지 점검합니다.</blockquote>
            </>
          ) : (
            <p>‘근거 보기’를 누르면 질문의 추천 근거를 확인할 수 있어요.</p>
          )}
        </aside>
      </div>
      <div className="studio-action">
        <button className="studio-button secondary" onClick={onBack}>
          등록 문서 확인
        </button>
        <button className="studio-button" disabled={!selected.length} onClick={onNext}>
          기준답안 검토하기
        </button>
      </div>
      <dialog
        ref={modal}
        className="studio-dialog"
        onCancel={(e) => {
          if (saving) e.preventDefault();
        }}
      >
        <form onSubmit={save}>
          <h2>{editor?.id ? '질문 수정' : '질문 직접 작성'}</h2>
          <label htmlFor="custom-question">검증 질문</label>
          <textarea
            id="custom-question"
            maxLength={150}
            value={text}
            disabled={saving}
            onChange={(e) => {
              setText(e.target.value);
              setError('');
            }}
            placeholder="보험상품에 대해 예·아니요로 답할 수 있는 질문을 작성하세요."
          />
          <div className="question-char-count">{[...text].length} / 150</div>
          <p className="showcase-small-note">
            이 목업은 예시 보험 문맥으로 형식을 검사합니다. 실제 문서 기반 의미·관련성 검증은 서버
            연동이 필요합니다.
          </p>
          {error && (
            <p className="studio-error" role="alert">
              {error}
            </p>
          )}
          <div className="studio-action">
            <button
              className="studio-button secondary"
              type="button"
              disabled={saving}
              onClick={() => modal.current.close()}
            >
              취소
            </button>
            <button className="studio-button" disabled={saving}>
              {saving ? '확인 중…' : '저장하고 선택'}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
export function ApprovalWorkspace({ questions, review, onPatch, onNext, onBack }) {
  const [index, setIndex] = useState(0),
    [draft, setDraft] = useState({}),
    [notice, setNotice] = useState('');
  const current = questions[Math.min(index, questions.length - 1)],
    count = questions.filter((q) => review.approved[q.id]).length;
  if (!current)
    return (
      <div className="studio-empty">
        선택한 질문이 없습니다.
        <button className="studio-text-button" onClick={onBack}>
          질문 선택으로
        </button>
      </div>
    );
  const locked = !!review.approved[current.id];
  return (
    <section className="studio-section">
      <div className="studio-section-title">
        <h2>선택한 문항의 답안을 검토합니다.</h2>
        <span>
          {count} / {questions.length} 승인 완료
        </span>
      </div>
      <div className="showcase-approval-layout">
        <nav aria-label="검토 문항">
          {questions.map((q, i) => (
            <button
              key={q.id}
              className={index === i ? 'active' : ''}
              onClick={() => {
                setIndex(i);
                setNotice('');
              }}
            >
              <span>Q{i + 1}</span>
              {q.title}
              <small>{review.approved[q.id] ? '승인 완료' : '검토 대기'}</small>
            </button>
          ))}
        </nav>
        <article className="showcase-answer-panel">
          <span className="showcase-kicker">QUESTION {index + 1}</span>
          <h3>{current.title}</h3>
          <blockquote>
            <strong>약관 근거 · 가상 예시</strong>
            <p>{current.evidence}</p>
          </blockquote>
          <fieldset disabled={locked}>
            <legend>최종 기준답안</legend>
            {[
              ['YES', '예'],
              ['NO', '아니요'],
            ].map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`approve-${current.id}`}
                  checked={(review.approved[current.id] || draft[current.id]) === value}
                  onChange={() => setDraft({ ...draft, [current.id]: value })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <button
            className="studio-button"
            disabled={locked || !draft[current.id]}
            onClick={() =>
              onPatch({ approved: { ...review.approved, [current.id]: draft[current.id] } })
            }
          >
            {locked ? '승인 완료' : '이 답안 승인'}
          </button>
          <p className="showcase-small-note">승인 후 답안은 잠기며 조회만 가능합니다.</p>
          <div className="studio-action">
            <button
              className="studio-text-button"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              이전 문항
            </button>
            <button
              className="studio-text-button"
              disabled={index === questions.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              다음 문항
            </button>
          </div>
        </article>
      </div>
      {notice && (
        <p role="alert" className="studio-error">
          {notice}
        </p>
      )}
      <div className="studio-action">
        <button className="studio-button secondary" onClick={onBack}>
          질문 선택으로
        </button>
        <button
          className="studio-button"
          onClick={() =>
            count === questions.length
              ? onNext()
              : setNotice('승인되지 않은 문항이 있습니다. 모든 기준답안을 승인해 주세요.')
          }
        >
          전체 승인 확인 · 다음
        </button>
      </div>
    </section>
  );
}
export function PersonaBuilder({ review, questions, onPatch, onRun, busy, People }) {
  const conditions = review.conditions || defaultConditions;
  const [confirm, setConfirm] = useState(false),
    [error, setError] = useState('');
  const people = makePersonas(conditions);
  const all = Object.keys(personaOptions).every(
    (key) => conditions[key].length === personaOptions[key].length,
  );
  function update(next) {
    onPatch({
      conditions: next,
      people: makePersonas(next),
      personas: makePersonas(next).map((p) => p.id),
    });
    setError('');
  }
  return (
    <section className="studio-section">
      <div className="studio-section-title">
        <div>
          <h2>{confirm ? '실험 조건을 확인해 주세요.' : '어떤 소비자의 시선이 필요할까요?'}</h2>
          <p>모든 문항의 기준답안 승인 후 실행할 수 있습니다.</p>
        </div>
        <button
          disabled={!!busy}
          className="studio-text-button"
          onClick={() =>
            confirm
              ? setConfirm(false)
              : update(
                  all ? { ages: [], genders: [], literacy: [] } : structuredClone(personaOptions),
                )
          }
        >
          {confirm ? '조건 변경' : all ? '전체 해제' : '전체 선택'}
        </button>
      </div>
      {!confirm ? (
        <div className="showcase-persona-builder">
          {[
            ['ages', '나이'],
            ['genders', '성별'],
            ['literacy', '금융 이해도'],
          ].map(([key, label]) => (
            <fieldset key={key}>
              <legend>{label}</legend>
              <div>
                {personaOptions[key].map((value) => (
                  <label key={value} className={conditions[key].includes(value) ? 'selected' : ''}>
                    <input
                      type="checkbox"
                      disabled={!!busy}
                      checked={conditions[key].includes(value)}
                      onChange={() =>
                        update({
                          ...conditions,
                          [key]: conditions[key].includes(value)
                            ? conditions[key].filter((v) => v !== value)
                            : [...conditions[key], value],
                        })
                      }
                    />
                    {value}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      ) : (
        <div className="showcase-confirm-grid">
          <article>
            <h3>선택한 소비자 특성</h3>
            {[
              ['ages', '나이'],
              ['genders', '성별'],
              ['literacy', '금융 이해도'],
            ].map(([key, label]) => (
              <p key={key}>
                <span>{label}</span>
                <strong>{conditions[key].join(' · ')}</strong>
              </p>
            ))}
            <small>목업은 선택 특성의 모든 조합으로 페르소나를 만듭니다.</small>
          </article>
          <article>
            <h3>승인한 검증 문항</h3>
            {questions.map((q, i) => (
              <p key={q.id}>
                <span>
                  Q{i + 1} {q.title}
                </span>
                <strong>
                  {review.approved[q.id] === 'YES'
                    ? '예'
                    : review.approved[q.id] === 'NO'
                      ? '아니요'
                      : review.approved[q.id]}
                </strong>
              </p>
            ))}
          </article>
        </div>
      )}
      {People && <People people={people} heading="이번 실험에 참여할 페르소나" />}
      <div className="studio-experiment-summary">
        <span>
          페르소나 <b>{people.length}명</b>
        </span>
        <span>
          검증 문항 <b>{questions.length}개</b>
        </span>
        <span>
          예상 응답 <b>{people.length * questions.length}개</b>
        </span>
      </div>
      {error && (
        <p className="studio-error" role="alert">
          {error}
        </p>
      )}
      <div className="studio-action">
        <p role="status">
          {busy
            ? '페르소나가 질문에 응답하고 있어요. 문항별 응답 생성 · 기준답안 대조 · 결과 정리'
            : 'AI 실험은 실제 소비자 조사나 법적 판단을 대체하지 않습니다.'}
        </p>
        <button
          className="studio-button"
          disabled={!!busy}
          onClick={() => {
            if (!questions.length || questions.some((q) => !review.approved[q.id])) {
              setError('모든 기준답안을 승인해 주세요.');
              return;
            }
            if (!people.length) {
              setError('선택이 더 필요해요. 나이·성별·금융 이해도를 각각 선택해 주세요.');
              return;
            }
            if (!confirm) {
              setConfirm(true);
              onPatch({ conditions, people, personas: people.map((p) => p.id) });
            } else onRun();
          }}
        >
          {busy ? '실험 진행 중…' : confirm ? '가상 실험 실행' : '실험 조건 확인'}
        </button>
      </div>
      {busy && (
        <div className="studio-loading">
          <i />
        </div>
      )}
    </section>
  );
}
export function ReportExplorer({ experiment, onRevision, People }) {
  const [tab, setTab] = useState('questions'),
    [questionId, setQuestionId] = useState('all'),
    [grade, setGrade] = useState('all'),
    [attribute, setAttribute] = useState('literacy'),
    [detail, setDetail] = useState(null);
  const rows = experiment.rows || [],
    questions = experiment.questions || [];
  const filtered = rows.filter(
    (r) =>
      (questionId === 'all' || String(r.questionId) === questionId) &&
      (grade === 'all' || r.grade === grade),
  );
  const labels = { correct: '정답', incorrect: '오답', uncertain: '판단 불가' };
  const groups =
    tab === 'attributes'
      ? [...new Set(filtered.map((row) => row[attribute]))]
      : questions.map((q) => q.id);
  return (
    <section className="showcase-report-explorer">
      <div className="studio-section-title">
        <h2>전체 응답 분석</h2>
        <span>오해 기준선 {experiment.threshold ?? 50}% · 목업 조건</span>
      </div>
      <div className="showcase-report-tabs">
        {[
          ['questions', '문항별 분석'],
          ['attributes', '특성별 분석'],
          ['responses', '개별 응답'],
          ['matrix', '전체 응답표'],
          ['people', '참여 페르소나'],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setDetail(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {['attributes', 'responses'].includes(tab) && (
        <div className="showcase-report-filters">
          <label>
            검증 문항
            <select value={questionId} onChange={(e) => setQuestionId(e.target.value)}>
              <option value="all">전체 문항</option>
              {questions.map((q, i) => (
                <option key={q.id} value={q.id}>
                  Q{i + 1} {q.title}
                </option>
              ))}
            </select>
          </label>
          {tab === 'attributes' ? (
            <label>
              분석 기준
              <select value={attribute} onChange={(e) => setAttribute(e.target.value)}>
                <option value="literacy">금융 이해도</option>
                <option value="age">나이</option>
                <option value="gender">성별</option>
              </select>
            </label>
          ) : (
            <label>
              채점 결과
              <select value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="all">전체 결과</option>
                {Object.entries(labels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {['questions', 'attributes'].includes(tab) && (
        <div className="showcase-analysis-list">
          {groups.map((group) => {
            const subset =
              tab === 'questions'
                ? rows.filter((r) => r.questionId === group)
                : filtered.filter((r) => r[attribute] === group);
            const stats = aggregateRows(subset);
            const question = questions.find((q) => q.id === group);
            return (
              <article key={group}>
                <div>
                  <strong>{tab === 'questions' ? question?.title : group}</strong>
                  <span>
                    {stats.total}응답 · 정답 {stats.correct} · 오답 {stats.incorrect} · 판단 불가{' '}
                    {stats.uncertain}
                  </span>
                </div>
                <div className="showcase-rate">
                  <b>{stats.rate}%</b>
                  <span>오답·판단 불가</span>
                </div>
                <button
                  className="studio-text-button"
                  onClick={() => {
                    setTab('responses');
                    setQuestionId(tab === 'questions' ? String(group) : 'all');
                    setGrade('all');
                  }}
                >
                  응답 보기
                </button>
                {tab === 'questions' && (
                  <button className="studio-text-button" onClick={() => onRevision(group)}>
                    문구 개선
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
      {tab === 'responses' && (
        <div className="studio-table-wrap">
          <table className="studio-table">
            <thead>
              <tr>
                <th>검증 문항</th>
                <th>페르소나</th>
                <th>답변</th>
                <th>결과</th>
                <th>근거</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    {questions.findIndex((q) => q.id === row.questionId) + 1}.{' '}
                    {questions.find((q) => q.id === row.questionId)?.title}
                  </td>
                  <td>{row.personaName}</td>
                  <td>
                    {row.answer === 'YES' ? '예' : row.answer === 'NO' ? '아니요' : row.answer}
                  </td>
                  <td>
                    <span className={`response-grade grade-${row.grade}`}>{labels[row.grade]}</span>
                  </td>
                  <td>
                    <button
                      className="studio-text-button"
                      onClick={() => setDetail(detail?.id === row.id ? null : row)}
                    >
                      상세 보기
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <p className="studio-empty">조건에 맞는 응답이 없습니다.</p>}
        </div>
      )}
      {detail && (
        <div className="studio-evidence">
          <strong>{detail.personaName}</strong>
          <p>응답 이유: {detail.reason}</p>
          <p>채점 근거: {detail.gradingReason}</p>
          <button className="studio-text-button" onClick={() => setDetail(null)}>
            닫기
          </button>
        </div>
      )}
      {tab === 'matrix' && (
        <div className="studio-table-wrap">
          <table className="studio-table">
            <thead>
              <tr>
                <th>페르소나</th>
                {questions.map((q, i) => (
                  <th key={q.id}>
                    <button
                      onClick={() => {
                        setTab('responses');
                        setQuestionId(String(q.id));
                      }}
                    >
                      Q{i + 1}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {experiment.people?.map((person) => (
                <tr key={person.id}>
                  <td>{person.name}</td>
                  {questions.map((q) => {
                    const row = rows.find(
                      (r) => r.questionId === q.id && r.personaId === person.id,
                    );
                    return (
                      <td key={q.id}>
                        <button
                          className={`response-grade grade-${row?.grade}`}
                          onClick={() => {
                            setTab('responses');
                            setQuestionId(String(q.id));
                            setDetail(row);
                          }}
                        >
                          {row?.answer === 'YES'
                            ? '예'
                            : row?.answer === 'NO'
                              ? '아니요'
                              : row?.answer}{' '}
                          · {labels[row?.grade]}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tab === 'people' && People && (
        <People people={experiment.people || []} experiment={experiment} />
      )}
      {tab === 'people' && !People && (
        <div className="showcase-people-list">
          {experiment.people?.map((person) => (
            <article key={person.id}>
              <strong>{person.name}</strong>
              <span>
                {person.age} · {person.gender || '여'} · 금융 이해도 {person.literacy}
              </span>
            </article>
          ))}
        </div>
      )}
      <p className="showcase-small-note">
        목업 응답과 채점은 가상 데이터입니다. 분석·실험을 다시 실행하지 않고 저장된 결과를
        조회합니다.
      </p>
    </section>
  );
}
export function RevisionWorkbench({
  questions,
  review,
  onPatch,
  selectedId,
  onUpload,
  failNext,
  onFailure,
}) {
  const [id, setId] = useState(selectedId || questions[0]?.id),
    [generating, setGenerating] = useState(false),
    [error, setError] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const current = questions.find((q) => q.id === id) || questions[0],
    proposal = review.proposals?.[current?.id];
  if (!current) return <div className="studio-empty">수정할 문항이 없습니다.</div>;
  function generate() {
    if (generating) return;
    setError('');
    setGenerating(true);
    timer.current = setTimeout(() => {
      setGenerating(false);
      if (failNext) {
        onFailure();
        setError('제안을 생성하지 못했어요. 다시 시도해 주세요.');
        return;
      }
      onPatch({
        proposals: {
          ...review.proposals,
          [current.id]: {
            text: `${current.evidence} 보장 여부는 해당 약관의 적용 요건과 예외 사항을 함께 확인해 주세요.`,
            reason: '보장 조건과 예외가 한 문맥에서 드러나도록 안내합니다.',
            check: '약관과 문구의 일치 여부를 담당자가 확인해 주세요.',
          },
        },
      });
    }, 900);
  }
  return (
    <section className="studio-section">
      <div className="studio-section-title">
        <div>
          <h2>설명문 개선 제안</h2>
          <p>제안 생성만으로 원본 문서나 버전은 변경되지 않습니다.</p>
        </div>
        <label className="showcase-select-label">
          수정할 문항
          <select
            value={current.id}
            onChange={(e) => {
              setId(questions.find((q) => String(q.id) === e.target.value)?.id);
              setError('');
            }}
          >
            {questions.map((q, i) => (
              <option key={q.id} value={q.id}>
                Q{i + 1} {q.topic}
              </option>
            ))}
          </select>
        </label>
      </div>
      <h3 className="revision-question-title">{current.title}</h3>
      <div className="studio-revision-grid grid grid-cols-2 gap-6">
        <article>
          <span className="studio-overline">
            기존 설명문 · {review.guide} {current.page ? `p.${current.page}` : ''}
          </span>
          <h3>
            {current.source === '직접 작성'
              ? '직접 작성 질문에는 연결된 원문이 없습니다.'
              : current.evidence}
          </h3>
        </article>
        <article>
          <span className="studio-overline">AI 수정 제안 · 가상 예시</span>
          {proposal ? (
            <h3>{proposal.text}</h3>
          ) : (
            <>
              <p>제안을 생성하면 원문과 나란히 비교할 수 있습니다.</p>
              <button
                className="studio-button"
                disabled={generating || current.source === '직접 작성'}
                onClick={generate}
              >
                {generating ? '문구 생성 중…' : '수정 문구 생성'}
              </button>
            </>
          )}
        </article>
      </div>
      {error && (
        <div className="studio-error" role="alert">
          {error}
          <button className="studio-text-button" onClick={generate}>
            다시 시도
          </button>
        </div>
      )}
      {proposal && (
        <div className="showcase-confirm-grid">
          <article>
            <h3>제안 근거</h3>
            <p>{proposal.reason}</p>
          </article>
          <article>
            <h3>승인 전 확인 사항</h3>
            <p>{proposal.check}</p>
          </article>
        </div>
      )}
      <div className="studio-action">
        <p>실제 수정 문서는 별도로 등록합니다.</p>
        <button className="studio-button" onClick={onUpload}>
          수정 문서 등록
        </button>
      </div>
    </section>
  );
}

export function ComparisonDetails({ review }) {
  const before = review.result,
    after = review.retest;
  if (!before || !after)
    return (
      <p className="studio-empty">동일 검수의 완료된 두 버전이 있어야 조항을 비교할 수 있습니다.</p>
    );
  return (
    <section className="showcase-comparison-detail">
      <div className="studio-section-title">
        <h2>조항별 수정 전후 비교</h2>
        <span>
          오답 {before.incorrect}개 → {after.incorrect}개 · 판단 불가 {before.uncertain}개 →{' '}
          {after.uncertain}개
        </span>
      </div>
      <div className="studio-table-wrap">
        <table className="studio-table">
          <thead>
            <tr>
              <th>위치</th>
              <th>수정 전 · V1</th>
              <th>수정 후 · V2</th>
              <th>결과</th>
            </tr>
          </thead>
          <tbody>
            {before.questions.map((question) => {
              const prev = aggregateRows(
                before.rows.filter((row) => row.questionId === question.id),
              );
              const next = aggregateRows(
                after.rows.filter((row) => row.questionId === question.id),
              );
              return (
                <tr key={question.id}>
                  <td>
                    {question.topic}
                    <small>{question.page ? `p.${question.page}` : '원문 위치 없음'}</small>
                  </td>
                  <td>{question.evidence}</td>
                  <td>
                    {review.proposals?.[question.id]?.text || '수정 문서의 원문 데이터가 없습니다.'}
                  </td>
                  <td>
                    {prev.rate}% → {next.rate}%<small>가상 응답 기준</small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="showcase-small-note">
        실제 문서의 원문 추출과 최종 판정은 서버 연동이 필요합니다. 없는 원문은 임의로 생성하지
        않습니다.
      </p>
    </section>
  );
}
export function ComparePicker({ version, available, onCompare }) {
  const modal = useRef(null);
  const [choice, setChoice] = useState('1');
  return (
    <>
      <button className="studio-text-button" onClick={() => modal.current.showModal()}>
        실험 비교
      </button>
      <dialog className="studio-dialog" ref={modal}>
        <h2>비교할 이전 버전 선택</h2>
        <p>현재 V{version}보다 이전에 완료한 실험만 비교할 수 있습니다.</p>
        {available && version === 2 ? (
          <label>
            <input type="radio" checked={choice === '1'} onChange={() => setChoice('1')} /> V1 최초
            실험
          </label>
        ) : (
          <p>비교할 이전 완료 버전이 없습니다. V2 재실험 리포트에서 비교할 수 있습니다.</p>
        )}
        <div className="studio-action">
          <button className="studio-button secondary" onClick={() => modal.current.close()}>
            닫기
          </button>
          <button
            className="studio-button"
            disabled={!available || version !== 2}
            onClick={() => {
              modal.current.close();
              onCompare();
            }}
          >
            선택한 버전 비교
          </button>
        </div>
      </dialog>
    </>
  );
}
