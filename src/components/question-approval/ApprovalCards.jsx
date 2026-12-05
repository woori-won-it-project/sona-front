import { useId } from 'react';
import sourceIcon from '@/assets/question-approval/clay-terms-source.png';
import radioIcon from '@/assets/question-approval/radio.svg';
import selectedRadioIcon from '@/assets/question-approval/radio-selected.svg';

export function ApprovalQuestionCard({ source, title, children }) {
  return (
    <div className="approval-paper approval-question">
      {source && <p className="approval-question-source">{source}</p>}
      {title && <h2 className="approval-question-title wrap-anywhere">{title}</h2>}
      {children}
    </div>
  );
}

export function ApprovalAnswerOptions({ options, answer, recommended, disabled, name, onAnswer }) {
  const recommendationId = useId();

  return (
    <fieldset className="approval-options" disabled={disabled} data-count={options.length}>
      <legend className="sr-only">기준답안</legend>
      {options.map(({ value, label }) => {
        const selected = value === answer;
        const aiAnswer = value === recommended;

        return (
          <label
            key={value}
            className="approval-option sona-clay workflow-control"
            data-tone={selected ? 'mist' : undefined}
          >
            <input
              type="radio"
              name={name}
              value={value}
              className="sr-only"
              aria-label={label}
              aria-describedby={aiAnswer ? recommendationId : undefined}
              checked={selected}
              onChange={() => onAnswer(value)}
            />
            <span className="approval-option-label" aria-hidden="true">
              <span className="approval-option-radio">
                <img src={radioIcon} alt="" width={16} height={16} />
                {selected && <img src={selectedRadioIcon} alt="" width={8} height={8} />}
              </span>
              <span className="min-w-0 wrap-anywhere">{label}</span>
            </span>
            {aiAnswer && (
              <span id={recommendationId} className="approval-recommendation">
                AI 추천 답안
              </span>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}

export function ApprovalSource({ sources }) {
  const headingId = useId();
  const visibleSources = sources.filter(({ fields }) => fields.length > 0);
  if (visibleSources.length === 0) return null;

  return (
    <aside className="approval-source" aria-labelledby={headingId}>
      <h3 id={headingId}>
        <img src={sourceIcon} alt="" width={35} height={35} />
        약관 출처
      </h3>
      {visibleSources.map(({ id, fields }) => (
        <dl key={id} aria-label="약관 출처">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ))}
    </aside>
  );
}
