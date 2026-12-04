import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { Fragment } from 'react';
import {
  CAUSES,
  LEVELS,
  LITERACY,
  WRONG_CAUSES,
  ageLabel,
  causeCount,
  causeSentence,
  householdLabel,
  literacyLabel,
} from '@/pages/experimentReportState';
import { resultLabel } from '@/components/reports/experiment-report/styles';
import { reportResultColors } from '@/components/reports/reportResultColors';
import { optionDistribution, pdfTextChunks, reportPdfStats, reportPdfTitle } from './reportPdfData';

const ink = '#293f56';
const brand = '#153b65';
const muted = '#52677b';
const border = '#dce5ee';
const styles = StyleSheet.create({
  page: {
    fontFamily: 'SonaReportSans',
    fontSize: 10,
    lineHeight: 1.45,
    color: ink,
    paddingTop: 60,
    paddingBottom: 54,
    paddingHorizontal: 44,
  },
  header: {
    position: 'absolute',
    top: 25,
    left: 44,
    right: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottom: `1 solid ${border}`,
    paddingBottom: 7,
    color: brand,
    fontWeight: 700,
  },
  wordmark: { fontSize: 19, lineHeight: 1.2, fontWeight: 700 },
  footer: {
    position: 'absolute',
    top: 798,
    left: 44,
    right: 44,
    borderTop: `1 solid ${border}`,
    paddingTop: 5,
    fontSize: 9,
    color: muted,
  },
  pageNumber: { textAlign: 'right' },
  title: {
    color: brand,
    fontSize: 25,
    lineHeight: 1.25,
    fontWeight: 700,
    marginTop: 10,
    marginBottom: 8,
  },
  metadata: { backgroundColor: '#e8eff6', padding: 12, marginBottom: 18 },
  section: { color: brand, fontSize: 19, lineHeight: 1.25, fontWeight: 700, marginBottom: 10 },
  rowTitle: { color: brand, fontSize: 12, lineHeight: 1.3, fontWeight: 700, marginBottom: 4 },
  field: { marginBottom: 4 },
  label: { fontWeight: 700 },
  row: { borderBottom: `1 solid ${border}`, paddingBottom: 8, marginBottom: 9 },
  subheading: { fontWeight: 700, color: brand, marginTop: 7, marginBottom: 4 },
  quiet: { color: muted },
  metrics: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  metric: { flex: 1, padding: 9, backgroundColor: '#e8eff6', borderRadius: 5 },
  riskMetric: { backgroundColor: '#f9eeee' },
  criticalMetric: { backgroundColor: reportResultColors.critical },
  metricLabel: { color: ink, fontSize: 9, lineHeight: 1.3 },
  metricValue: { color: brand, fontSize: 21, lineHeight: 1.15, fontWeight: 700, marginTop: 5 },
  riskValue: { color: '#93383e' },
  metricUnit: { fontSize: 10, fontWeight: 400 },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 5 },
  optionLabel: { width: '51%', flexShrink: 0 },
  groupLabel: { width: 100, flexShrink: 0 },
  chartValue: { width: 51, textAlign: 'right', flexShrink: 0 },
  chartTrack: { flex: 1, height: 6, backgroundColor: '#e8eff6', borderRadius: 3 },
  chartFill: { height: 6, borderRadius: 3 },
  tablePage: { paddingTop: 122 },
  tableTitle: { position: 'absolute', top: 60, left: 44 },
  tableHeader: {
    position: 'absolute',
    top: 91,
    left: 44,
    right: 44,
    backgroundColor: '#e8eff6',
    color: brand,
    fontWeight: 700,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 5,
    fontSize: 9,
    lineHeight: 1.3,
    borderBottom: `1 solid ${border}`,
  },
  tableCell: { paddingHorizontal: 3, flexShrink: 0 },
});

const personaColumns = [
  ['번호', 30],
  ['페르소나', 89],
  ['주요 특성', 153],
  ['점수', 47],
  ['정답', 40],
  ['일반 오답', 48],
  ['치명적 오답', 55],
  ['판단 불가', 45],
];

const show = (value, unit = '') => (value == null || value === '' ? '미제공' : `${value}${unit}`);
const questionLabel = (question) => `Q${show(question.number ?? question.questionId)}`;
const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'medium',
  timeStyle: 'short',
});

function displayDate(value) {
  if (!value) return '미제공';
  // 기존 서버 예시는 시간대 표기 없는 한국 시각을 사용한다.
  const date = new Date(
    typeof value === 'string' && /T\d\d:\d\d(?::\d\d(?:\.\d+)?)?$/.test(value)
      ? `${value}+09:00`
      : value,
  );
  return Number.isNaN(date.getTime()) ? '미제공' : dateFormat.format(date);
}

function Field({ label, children }) {
  const chunks = pdfTextChunks(children);
  return (
    <>
      {chunks.map((chunk, index) => (
        <Text key={index} style={styles.field} wrap={false}>
          {index === 0 && <Text style={styles.label}>{label} </Text>}
          {chunk}
        </Text>
      ))}
    </>
  );
}

function Sheet({ title, children, personaTable = false }) {
  return (
    <Page size="A4" style={personaTable ? [styles.page, styles.tablePage] : styles.page}>
      <View style={styles.header} fixed>
        <Text style={styles.wordmark}>Sona</Text>
      </View>
      {personaTable ? (
        <>
          <Text style={[styles.section, styles.tableTitle]} fixed>
            {title}
          </Text>
          <View style={[styles.tableRow, styles.tableHeader]} fixed>
            <PersonaCells values={personaColumns.map(([label]) => label)} />
          </View>
        </>
      ) : (
        title && (
          <Text style={styles.section} minPresenceAhead={44}>
            {title}
          </Text>
        )
      )}
      {children}
      <View style={styles.footer} fixed>
        <Text
          style={styles.pageNumber}
          render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`}
        />
      </View>
    </Page>
  );
}

function Summary({ report, printedAt, stats }) {
  const summary = report.summary ?? {};
  const metrics = [
    [
      ['참여 페르소나', summary.personaCount, '명'],
      ['전체 검증 문항', stats.questions.length, '개'],
      ['평균 점수 (100점 만점)', summary.averageScore, '점'],
    ],
    [
      ['위험 문항', summary.riskyQuestionCount, '개'],
      ['치명적 오답', stats.criticalTotal, '건', true],
      ['치명적 오답을 고른 페르소나', summary.overconfidentPersonaCount, '명', true],
    ],
  ];
  return (
    <Sheet>
      <Text style={styles.title}>상품설명서 분석 리포트</Text>
      <View style={styles.metadata}>
        <Field label="상품명 / 검수명">{reportPdfTitle(report)}</Field>
        <Field label="실험 버전">
          {report.roundNumber == null ? '미제공' : `V${report.roundNumber}`}
        </Field>
        <Field label="실험 일시">{displayDate(report.completedAt ?? report.createdAt)}</Field>
        <Field label="출력 일시 (한국 시간)">{displayDate(printedAt)}</Field>
      </View>
      <Text style={styles.section} minPresenceAhead={44}>
        01 요약
      </Text>
      <View wrap={false}>
        {metrics.map((row, index) => (
          <View key={row[0][0]} style={styles.metrics}>
            {row.map(([label, value, unit, critical]) => {
              const risk = index === 1 && value > 0 && !critical;
              const fill =
                critical && value > 0 ? styles.criticalMetric : risk && styles.riskMetric;
              return (
                <View key={label} style={fill ? [styles.metric, fill] : styles.metric}>
                  <Text style={styles.metricLabel}>{label}</Text>
                  <Text style={risk ? [styles.metricValue, styles.riskValue] : styles.metricValue}>
                    {show(value)}
                    {value != null && <Text style={styles.metricUnit}> {unit}</Text>}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <Text style={styles.subheading} minPresenceAhead={30}>
        치명적 오답률 상위 문항
      </Text>
      {!stats.top.length && <Text style={styles.quiet}>집계 자료 없음</Text>}
      {stats.top.map((question) => (
        <View key={question.questionId} style={styles.row}>
          <Field label={questionLabel(question)}>
            {show(question.title ?? question.questionText)}
          </Field>
          <Text>
            정답률 {show(question.accuracy, '%')} · 치명적 오답 {show(question.criticalCount, '건')}
          </Text>
          <Text>{causeSentence(question, summary.personaCount)}</Text>
        </View>
      ))}
      <Text style={styles.subheading} minPresenceAhead={30}>
        평균 정답률 하위 고객 유형
      </Text>
      {!stats.weak.length && <Text style={styles.quiet}>집계 자료 없음</Text>}
      {stats.weak.map((cell) => (
        <Field
          key={`${cell.age}-${cell.literacy}`}
          label={`${ageLabel(cell.age)} · 금융이해도 ${literacyLabel(cell.literacy)}`}
        >
          {`${show(cell.value, '%')} (${cell.people.length}명)`}
        </Field>
      ))}
    </Sheet>
  );
}

function ChartRow({ label, labelStyle, value, unit, width, color = '#6f96c6' }) {
  return (
    <View style={styles.chartRow} wrap={false}>
      <Text style={labelStyle}>{label}</Text>
      <View style={styles.chartTrack}>
        {width > 0 && (
          <View
            style={[
              styles.chartFill,
              { width: `${Math.min(width, 100)}%`, backgroundColor: color },
            ]}
          />
        )}
      </View>
      <Text style={styles.chartValue}>{show(value, unit)}</Text>
    </View>
  );
}

function Question({ question }) {
  const options = optionDistribution(question.options);
  const variableText = [
    question.title,
    question.questionText,
    question.correctAnswer,
    question.evidence?.text,
    question.referenceReason,
    ...options.map((option) => option.text),
  ]
    .filter(Boolean)
    .join('\n');
  const keepTogether =
    variableText.length < 950 && variableText.split('\n').length < 15 && options.length < 8;
  const fields = (
    <>
      <Field label={questionLabel(question)}>{show(question.title ?? question.questionText)}</Field>
      {question.title && question.questionText && question.title !== question.questionText && (
        <Field label="질문">{question.questionText}</Field>
      )}
      <Field label="정답">{show(question.correctAnswer)}</Field>
      <Field label="정답 근거">{show(question.evidence?.text ?? question.referenceReason)}</Field>
      {question.evidence?.text &&
        question.referenceReason &&
        question.evidence.text !== question.referenceReason && (
          <Field label="정답 해설">{question.referenceReason}</Field>
        )}
      <Field label="정답률">{`${show(question.accuracy, '%')} · ${LEVELS[question.level]?.label ?? '위험도 미제공'}`}</Field>
      {question.evidence?.readCount != null && (
        <Field label="정답 근거를 읽은 인원">{show(question.evidence.readCount, '명')}</Field>
      )}
      <Text style={styles.field}>
        정답 {show(question.correctCount, '명')} · 일반 오답 {show(question.wrongCount, '명')} ·
        치명적 오답 {show(question.criticalCount, '명')} · 판단 불가{' '}
        {show(question.undeterminedCount, '명')}
      </Text>
      <Text style={styles.subheading} minPresenceAhead={44}>
        선택지별 응답 분포
      </Text>
      {options.length ? (
        options.map((option, index) => {
          const result = option.correct ? 'correct' : option.critical ? 'critical' : 'wrong';
          const [first, ...continuation] = pdfTextChunks(show(option.text), 120);
          return (
            <Fragment key={option.key ?? index}>
              <ChartRow
                label={`보기 ${option.key ?? index + 1} · ${resultLabel[result]} · ${first}`}
                labelStyle={styles.optionLabel}
                value={option.count}
                unit="명"
                width={option.shareOfMax}
                color={reportResultColors[result]}
              />
              {continuation.map((chunk, index) => (
                <Text key={index} style={[styles.field, styles.optionLabel]} wrap={false}>
                  {chunk}
                </Text>
              ))}
            </Fragment>
          );
        })
      ) : (
        <Text style={styles.quiet}>선택지 응답 없음</Text>
      )}
      <Text style={styles.subheading} minPresenceAhead={22}>
        오답 발생 원인
      </Text>
      {question.causes ? (
        <>
          {WRONG_CAUSES.map((cause) => (
            <Field key={cause} label={CAUSES[cause].title}>
              {show(causeCount(question, cause), '명')}
            </Field>
          ))}
          {question.causes.unknown > 0 && (
            <Field label="원인 기록 없음">{show(question.causes.unknown, '명')}</Field>
          )}
        </>
      ) : (
        <Text style={styles.quiet}>원인 기록 없음</Text>
      )}
      <Field label="금융이해도별 정답률">
        {LITERACY.map(
          ([key, label]) => `${label} ${show(question.accuracyByLiteracy?.[key], '%')}`,
        ).join(' · ')}
      </Field>
    </>
  );
  return keepTogether ? (
    <View style={styles.row} wrap={false}>
      {fields}
    </View>
  ) : (
    <>
      {fields}
      <View style={styles.row} />
    </>
  );
}

function Segments({ stats }) {
  return (
    <Sheet title="03 고객 유형별 분석">
      {stats.axes.map(([axis, groups]) => (
        <View key={axis} style={styles.row} wrap={false}>
          <Text style={styles.rowTitle}>{axis}별 평균 정답률</Text>
          {groups.map(({ label, key, value }) => (
            <ChartRow
              key={key}
              label={label}
              labelStyle={styles.groupLabel}
              value={value}
              unit="%"
              width={value}
            />
          ))}
        </View>
      ))}
      <Text style={styles.subheading} minPresenceAhead={32}>
        연령대 × 금융이해도 평균 정답률
      </Text>
      {stats.grid.map(({ age, cells }) => (
        <View key={age} wrap={false} style={styles.row}>
          <Text style={styles.label}>{ageLabel(age)}</Text>
          <Text>
            {cells
              .map(
                ({ literacy, people, value }) =>
                  `${literacyLabel(literacy)} ${show(value, '%')}${people.length ? ` (${people.length}명)` : ''}`,
              )
              .join('   ·   ')}
          </Text>
        </View>
      ))}
      <Text style={styles.subheading} minPresenceAhead={32}>
        연령대 × 금융이해도 치명적 오답
      </Text>
      {stats.criticalGrid.map(({ age, cells }) => (
        <View key={age} wrap={false} style={styles.row}>
          <Text style={styles.label}>{ageLabel(age)}</Text>
          <Text>
            {cells
              .map(({ literacy, value }) => `${literacyLabel(literacy)} ${show(value, '건')}`)
              .join(' · ')}
          </Text>
        </View>
      ))}
    </Sheet>
  );
}

function PersonaCells({ values }) {
  return personaColumns.map(([label, width], index) => (
    <Text
      key={label}
      style={[
        styles.tableCell,
        { width, textAlign: index === 1 || index === 2 ? 'left' : 'center' },
      ]}
    >
      {values[index]}
    </Text>
  ));
}

function Persona({ persona, number }) {
  const answers = (persona.answers ?? []).filter(Boolean);
  const regularWrong = answers.filter(
    (answer) => answer.gradingResult === 'INCORRECT' && !answer.critical,
  ).length;
  const undetermined = answers.filter((answer) => answer.gradingResult === 'UNDETERMINED').length;
  const traits = [
    persona.age == null ? ageLabel(persona.ageGroup) : `${persona.age}세`,
    persona.sex,
    householdLabel(persona.household),
    `금융이해도 ${literacyLabel(persona.financialLiteracy)}`,
    persona.occupation,
    persona.education,
  ].filter(Boolean);
  const names = pdfTextChunks(show(persona.name), 80);
  const profiles = pdfTextChunks(traits.join(' · '), 160);
  return Array.from({ length: Math.max(names.length, profiles.length) }, (_, index) => (
    <View
      key={index}
      style={[styles.tableRow, { backgroundColor: number % 2 ? '#f5f8fb' : '#fff' }]}
      wrap={false}
    >
      <PersonaCells
        values={
          index === 0
            ? [
                number,
                names[0],
                profiles[0],
                show(persona.score, '점'),
                show(persona.correctCount, '건'),
                show(answers.length ? regularWrong : null, '건'),
                show(persona.criticalCount, '건'),
                show(answers.length ? undetermined : null, '건'),
              ]
            : [`${number} 계속`, names[index], profiles[index]]
        }
      />
    </View>
  ));
}

export default function ReportPdf({ report, printedAt }) {
  const stats = reportPdfStats(report);
  return (
    <Document
      title="상품설명서 분석 리포트"
      author="SONA"
      language="ko-KR"
      creationDate={printedAt}
    >
      <Summary report={report} printedAt={printedAt} stats={stats} />
      <Sheet title="02 문항별 상세">
        {!stats.questions.length && <Text style={styles.quiet}>저장된 문항 없음</Text>}
        {stats.questions.map((question, index) => (
          <Question key={question.questionId ?? index} question={question} />
        ))}
      </Sheet>
      <Segments stats={stats} />
      <Sheet title="04 전체 페르소나" personaTable>
        {!stats.personas.length && <Text style={styles.quiet}>저장된 페르소나 없음</Text>}
        {stats.personas.map((persona, index) => (
          <Persona key={persona.reviewPersonaId ?? index} persona={persona} number={index + 1} />
        ))}
      </Sheet>
    </Document>
  );
}
