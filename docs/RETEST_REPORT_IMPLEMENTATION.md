# 12 재실험 분석 리포트 구현 및 검증

최신 범위 변경: 사용자 요청에 따라 이번 작업에서 추가한 13 비교 Mock 연결·복귀 경로·관련 테스트를 제거했다. 기존 담당자 코드는 유지한다. 비교 모달과 후보 선택은 유지하되 결과 보기 버튼은 비활성화하고 준비 중 안내를 표시한다. 아래 문서의 기존 13 이동 완료 표기는 이 변경으로 대체된다.

작업 브랜치: `feat/35-retest-analysis-report`. PR 대상 브랜치는 `dev`다.

## 구현 범위와 공통 관리

08의 `AnalysisReportPage.jsx`를 12에서도 그대로 사용한다. 별도 V2 페이지를 만들지 않았다. 요약 카드, 분포, 참여자 태그, 문항 목록, 응답 행렬, 문항별 분석, 프로그레스 바, 후속 카드를 재사용한다. 기존 Axios·인증·TanStack Query 및 Pretendard·웨이브·사이드바를 유지한다. Q1~Qn은 URL의 questionId로 선택한다.

추가한 `ReportComparisonModal.jsx`는 두 상태를 하나의 native dialog로 구현한다. showModal로 배경 조작을 차단하며 Escape·상단 닫기·비교 가능 시 하단 닫기, 포커스 복원을 제공한다. 버전 조회용 드롭다운과 비교 대상 선택은 별도 상태다. 모달 재진입 시 목록을 재조회하며 실험 변경 시 모달 인스턴스를 교체한다.

## 개발 주석 1~14 항목별 상태

코드 위치의 파일명은 `src/` 기준이다. 구현 완료는 코드 구현을 의미하며 아래 별도 검증 제한을 함께 확인해야 한다.

| 주석 | 세부 요구                                   | 상태      | 코드 위치 및 제한                                                                                    |
| ---- | ------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------- |
| 1    | 완료된 재실험에서 리포트 진입               | 부분 구현 | pages/ReExperimentPage.jsx: 저장 완료 확인 후 운영 리포트 URL. 기존 인계 조회 계약 제한 유지         |
| 1    | 사이드바·홈·메뉴 강조·웨이브·폰트           | 구현 완료 | components/layout/ReviewWorkspaceLayout.jsx 재사용                                                   |
| 1    | 네 화면 및 한 모달                          | 구현 완료 | pages/AnalysisReportPage.jsx, components/reports/ReportComparisonModal.jsx                           |
| 2    | 현재 회차 제목·상품명                       | 부분 구현 | AnalysisReportPage heading, 상품명은 운영 API에 없음                                                 |
| 2    | 주요 비율·분포·승인 수·참여 수·실제 응답 수 | 구현 완료 | Summary, Distribution, pages/analysisReportState.js                                                  |
| 2    | 문항·응답표 버튼                            | 구현 완료 | Summary의 reportRoute 링크                                                                           |
| 2    | 실험 당시 페르소나 특성                     | 연동 필요 | Summary: 운영 API에 특성 스냅샷 없음, Mock만 제공                                                    |
| 2    | 기준선·약관·채점 조건                       | 연동 필요 | Summary: 제공된 조건만 표시, 운영 미제공 안내 유지. 적용 약관 스냅샷은 미제공                        |
| 2    | 소비자 이해도 차이 안내·후속 카드           | 구현 완료 | Summary                                                                                              |
| 3    | 동일 상품·계열의 완료 버전 조회             | 연동 필요 | hooks/useAnalysisReport.js: 운영 목록 API 없음, 현재 회차만 표시                                     |
| 3    | V1~V4 선택·전체 데이터 전환                 | Mock 구현 | api/mocks/analysisReport.js의 versions 시나리오                                                      |
| 3    | 단일 버전 선택 비활성화                     | 구현 완료 | AnalysisReportPage select disabled                                                                   |
| 3    | 버전 독립·재실행 방지·늦은 응답 방지        | 구현 완료 | hooks/useAnalysisReport.js: 검수·실험·모드·시나리오별 queryKey, AbortSignal, GET만 수행              |
| 4    | 예상 수·실제 수 구분 및 건수 합 검증        | 구현 완료 | readReportModel                                                                                      |
| 4    | 비율 정수 반올림·0 분모·없는 유형           | 구현 완료 | percentage, Distribution                                                                             |
| 4    | 중복 응답·미완료 응답·불일치 차단           | 구현 완료 | readReportModel: 중복은 최종 결과를 차단, 서버 데이터 수정 없음                                      |
| 5    | 실제 문항·순서·동적 개수·응답 분석          | 구현 완료 | Questions: 서버 questionSummaries 배열 순서 사용                                                     |
| 5    | 현재 실험의 수정 필요 배지                  | 구현 완료 | model.revisionRequired: 서버 문항별 판정만 사용                                                      |
| 5    | 상단·하단 복귀·내부 스크롤                  | 구현 완료 | AnalysisReportPage headerStart, Questions, 하단 링크                                                 |
| 6    | 동적 페르소나 행·문항 열·답변·채점 색상     | 구현 완료 | Responses, Grade, answerLabel                                                                        |
| 6    | 금융지식 특성                               | 연동 필요 | characteristics는 운영 응답에 없음                                                                   |
| 6    | 문항 제목·개별 응답 클릭 및 양방향 스크롤   | 구현 완료 | Responses: overflow-auto, 버전 포함 URL                                                              |
| 6    | 상단·하단 복귀                              | 구현 완료 | AnalysisReportPage                                                                                   |
| 7    | 문항 ID·전체 질문·유형별 수와 비율·바       | 구현 완료 | QuestionAnalysis, Distribution bars                                                                  |
| 7    | 당시 승인 기준답안                          | 연동 필요 | question.referenceAnswer가 없으면 미제공 안내. 현재 편집 답안으로 대체하지 않음                      |
| 7    | 페르소나·답변·채점·개별 근거 4열            | 부분 구현 | QuestionAnalysis: gradingReason 운영 계약에 없음. responseReason을 채점 근거로 대체하지 않음         |
| 7    | 응답표와 문항별 조회 교차 검증              | 구현 완료 | validateQuestionAnalysis, hooks/useAnalysisReport.js                                                 |
| 7    | 상단 응답표·하단 문항 목록 이동             | 구현 완료 | AnalysisReportPage                                                                                   |
| 8    | 현재 실험 AI 수정 제안 이동                 | 부분 구현 | Summary revisionPath: experimentId 보존. 기존 09 구현 재사용                                         |
| 8    | 0개 오류 응답에서 수정 대상 임의 생성 방지  | 구현 완료 | riskRate 0이면 카드 비활성화·사유 표시. 자동 생성 요청 없음                                          |
| 8    | 실험 당시 문서·기준답안·근거 제공           | 연동 필요 | 기존 09 스냅샷 계약 제한 유지                                                                        |
| 9    | 현재 실험에서 기존 10 화면 이동             | 구현 완료 | Summary: 같은 reviewId/experimentId의 upload 경로                                                    |
| 9    | V3 이후 서버 확정 신규 버전·문서 보존       | 연동 필요 | 기존 10 화면 및 API 제한 유지. 프론트에서 +1 확정하지 않음                                           |
| 10   | 중앙 모달·배경 유지·상단 닫기               | 구현 완료 | ReportComparisonModal                                                                                |
| 10   | 현재 버전 고정·이전 완료 버전만 선택        | Mock 구현 | comparableReportVersions: reviewId, COMPLETED, 정수 회차, ID 검증·중복 제거                          |
| 10   | 다른 상품·문서 계열 제외                    | 연동 필요 | 운영 목록 자체 미지원. reviewId 외 계열 식별 계약 필요                                               |
| 11   | 기본 이전 버전 선택·파란 테두리·하단 닫기   | Mock 구현 | 첫 유효 이전 회차를 기본 선택. 서버 기본 선택 정책 없음; 단일 후보 자동 선택은 요청 시안에 따름      |
| 11   | 클릭 직전 목록 재검증·중복 이동 차단        | 구현 완료 | ReportComparisonModal compare: refetch 및 navigating ref                                             |
| 11   | 두 실험 ID를 13에 전달                      | 구현 완료 | 기존 /reviews/:reviewId/experiments/compare 경로, baselineExperimentId=이전, targetExperimentId=현재 |
| 11   | 실제 두 결과·조건 비교                      | 연동 필요 | 기존 13과 비교 GET 계약 책임. 13 자체는 변경하지 않음                                                |
| 12   | V1에서도 모달 열기                          | 구현 완료 | Summary onCompare는 V1에서도 활성                                                                    |
| 12   | 버전 없음 안내·선택·버튼 비활성             | Mock 구현 | ReportComparisonModal: 동적 현재 회차 안내, disabled 및 핸들러 재검증                                |
| 12   | V2 이상도 후보 없으면 차단                  | 구현 완료 | 후보 개수 기반 처리, 회차 하드코딩 없음                                                              |
| 13   | 홈·사이드바·하위 이동 버전 유지             | 구현 완료 | reportRoute에 검수·실험 ID 유지, 기존 라우트 사용                                                    |
| 13   | 새로고침·직접 URL의 동일 실험 조회          | 구현 완료 | useParams → useAnalysisReport의 GET 조회                                                             |
| 13   | 모달 닫기·재진입·버전 변경 선택 초기화      | 구현 완료 | 모달 조건부 마운트 및 scope key                                                                      |
| 14   | 최초·재실험 응답 혼합 방지                  | 구현 완료 | queryKey, assertReportScope, readReportModel                                                         |
| 14   | 로딩·오류 문구·재시도·없는 문항             | 구현 완료 | ReportNotice, useAnalysisReport                                                                      |
| 14   | 목록 실패·빈 목록·API 미지원 구분           | 구현 완료 | useReportVersions, ReportComparisonModal                                                             |
| 14   | 과거 문서·스냅샷 저장·접근 권한 검증        | 연동 필요 | 서버 책임, 제공되지 않은 정보를 프론트에서 재구성하지 않음                                           |

## 변경 파일과 이유

- `pages/AnalysisReportPage.jsx`: 공통 08/12에 비교 모달 연결, 현재 회차 응답표 제목, 상단 이동, 단일 버전 선택 잠금, 0% 수정 제안 차단, Mock 표시 유지.
- `components/reports/ReportComparisonModal.jsx`: 비교 가능·불가·조회 실패·미지원 공통 모달.
- `components/reports/reportVersions.js`: 완료·동일 검수·이전 회차·유효 ID 필터 및 숫자 정렬.
- `hooks/useReportVersions.js`: 모달 목록 독립 조회. 공개 계약에 없는 HTTP 엔드포인트를 만들지 않음.
- `hooks/useAnalysisReport.js`: 부가 버전 목록 실패가 현재 리포트를 차단하지 않도록 분리.
- `api/mocks/analysisReport.js`: V1~V4 및 비교 목록 실패 개발 시나리오. 실데이터나 운영 폴백으로 사용하지 않음.
- `components/reports/reportVersions.test.js`: 이전 완료 버전 필터 및 V2 전 문항 100% 일관성 검증.
- `pages/ReExperimentPage.jsx`: 저장된 운영 재실험의 실제 리포트 기본 목적지 추가. 기존 getReportPath 우선권과 개발 진행 데모 유지.
- `SPEC.md`: 계약 누락 및 예시 충돌 기록.

## API와 계산

실제 호출은 기존 `/experiments/{id}/report`, `/responses`, `/questions/{questionId}/analysis` GET을 재사용한다. 실험 실행·채점 POST를 리포트에서 호출하지 않는다. 운영 버전 목록과 당시 스냅샷은 연동 필요다. Mock은 DEV 및 mock=1에서만 동적 import한다.

전체 예상 응답=승인 수×참여 수. 실제 응답=정답+오답+판단 불가. 비율=Math.round(해당 수/실제 응답×100), 0 분모는 0%. 오답·판단 불가는 두 건수를 합친다. 중복 (문항 ID, 페르소나 ID), 요약/행렬/문항 집계 불일치 및 생성 실패를 정상 최종 결과로 표시하지 않는다. 수정 필요 판정은 서버 값을 사용한다.

## 검증 결과와 재현

추가 테스트 코드: `src/hooks/useAnalysisReport.test.jsx`의 7개 테스트는 실제 훅에서 구성한 query options와 QueryClient/QueryObserver를 사용해 조회 순서, 빠른 버전 전환의 캐시 격리, 소속 불일치, 재시도 공유, 문항 불일치 차단, 캐시 재사용, 훅 중복 재시도 차단을 확인한다. 서버 렌더링으로 훅 구성을 수집하고 useQuery 반환 상태는 제어하므로 실제 브라우저 마운트·effect·클릭 테스트를 대체하지 않는다. 전체 28개 파일·212개 테스트 통과.

최신 재검토 결과: 27개 파일·205개 테스트 통과. `api/mocks/retestReport.test.js`에 V2 수정 필요 결과(6/1/2·33%), 비연속 문항 ID, 실제 답변이 있는 판단 불가, 없는 문항 차단, 스냅샷 재조회 독립성, 이전 요청 취소 및 오류 후 재시도를 추가했다. `retest-risk`, `question-ids`는 DEV Mock 전용이다. 비교 결과 화면 제외 요청을 유지하므로 주석 11의 결과 보기 활성화·이동은 현재 미구현이며, 후보 선택·필터링과 주석 12의 비활성 처리는 유지한다. 실제 서버 저장·권한·비교 검증 및 브라우저 전체 동작 검증을 완료한 것은 아니다.

2026-11-30 명세 재검토: 총 200개 테스트가 통과했다. V1~V4 이전 완료 후보, 상품·문서 계열·검수 불일치, 미완료 V2 직접 조회, 중복 제거, V2 이전 후보 없음, 목록 조회 실패, 숫자 버전 정렬 테스트를 보강했다. Mock에 productId·documentFamilyId·적용 약관을 추가했고 리포트 버전 목록과 비교 후보에 같은 유효성 필터를 적용한다. 운영 API에는 해당 목록 계약이 없어 연동 필요 상태는 유지한다.

실행된 Edge에서 기존 personaSource=1 업로드 화면과 비활성 버튼을 접근성 트리로 확인했다. 브라우저 전용 호스트는 연결되지 않았고 native 조작 중 사용자 입력이 감지되어 전체 화면 테스트를 완료하지 못했다. 8상태·해상도·콘솔·스크롤의 브라우저 검증 완료를 의미하지 않는다. 확인 링크는 README의 12 Mock 확인 항목을 참조한다.

- 테스트: 26개 파일, 193개 테스트 통과. V2 9/0/0·0%, 모든 문항 3명 정답 및 V1 보존 검증 포함.
- lint, format:check, build 통과. 문서 마감 후 최종 검사 결과는 작업 완료 응답에 기록한다.
- `npm run dev -- --host 127.0.0.1` 실행 성공.
- 브라우저 자동화가 `The browser access host is unavailable`을 반환했다. 모든 지정 해상도, 실제 8상태 렌더링, 휠·드래그, 콘솔 오류, 포커스 조작은 미검증이다. 이 결과를 브라우저 기능 검증 성공으로 간주하지 않는다.
- 실제 백엔드 인증·API 응답·비교 권한·동시 변경 검증은 미실행이다.
- 추가 패키지·공통 설정 변경 없음. 요구에 없는 제품 기능 추가 없음. 중복 버전 제거 및 안전한 모달 포커스 처리는 요구 구현을 위한 방어 처리다.

개발 확인 URL:

- `/reviews/201/experiments/2/report?mock=1&scenario=versions`
- 위 경로의 `/report/questions`, `/report/responses`, `/report/questions/1`~`3` (동일 query 유지)
- V1 선택 후 비교 카드: 후보 없음. V2~V4 선택 후 이전 완료 버전 확인.
- `/reviews/201/experiments/2/report?mock=1&scenario=comparison-error`: 현재 결과는 유지하고 모달에서 목록 실패 표시.

## 충돌 및 후속 작업

추가 연결 수정: 12의 검수 201 Mock과 기존 13의 검수 1301/1302 전용 Mock이 불일치해 비교 진입 시 결과를 찾지 못하던 문제를 수정했다. 201 비교는 리포트 Mock의 동일 집계를 직접 읽고 유효한 이전 버전을 다시 검사한다. 등록 조항 원문은 임의 생성하지 않고 미제공 안내를 유지한다. 비교 모달에서 scenario를 보존하고, 비교 화면의 기본 복귀 및 구형 view=report 주소를 실제 리포트 URL로 연결한다. 이 범위에서 기존 13의 데이터 연결과 복귀 경로만 수정했다.

Figma 1024:22578과 개발 주석 1576:1537~1538을 확인했다. V2 요약의 9개 정답/0%와 하위 화면의 이전 응답·수정 필요, 비교 배경 33%가 충돌한다. 현재 실험 응답 일관성을 적용했다. 비교 불가 시 닫기는 상단, 비교 가능 시 상·하단 모두 제공한다. 전체 8상태의 시각 일치 및 프로토타입 전체 연결은 검증되지 않았다.

08은 같은 공통 화면으로 유지되며 기존 집계 검증을 재사용한다. V1에서도 비교 카드를 열 수 있는 변화, 상단 이전 이동, 단일 선택 잠금이 함께 적용된다. 기존 08 브라우저 회귀는 미검증이다.

추가 확인: 완료 버전 목록 엔드포인트와 상품/문서 계열 ID, roundNumber와 문서 버전 관계, 과거 승인 답안·실험 조건·약관·채점 근거 조회, 0% 수정 제안의 최종 정책, 10의 등록 인계·다음 버전·원자성, 11의 새로고침 인계 복원, 서버 비교 조건/권한 검증.

13 담당자는 전달된 baselineExperimentId와 targetExperimentId를 구분하고 서버에서 동일 계열·완료·순서·조건·접근 권한을 재검증해야 한다. 실제 문항별 채점 및 조항 원문 비교 계약을 보완하고 두 리포트의 집계 일치를 확인해야 한다. 기존 13의 뒤로가기 콜백 연결도 후속 범위다. 이 작업에서는 13을 새로 구현하거나 기존 화면을 수정하지 않았다.
