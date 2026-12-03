# Sona 프론트엔드 개발 가이드

처음 맡은 화면은 **개발 서버 실행 → 이슈와 작업 브랜치 생성 → Figma 확인 → 화면과 API 연결 → 테스트 → PR** 순서로 진행하세요. 이 문서는 02·04·06·08·10·12번 화면 담당자를 위한 안내입니다.

> 이슈 #11의 공통 인증과 01·03·05번 연동은 PR #12를 통해 `dev`에 반영됐습니다. 최신 `dev`를 받은 뒤 공통 인증과 화면 인계 지점을 사용하세요.

## 1. 처음 실행하기

1. Git과 **Node.js 24**를 준비합니다. 팀 버전은 [.nvmrc](../.nvmrc)에서 확인합니다. 터미널에서 `git --version`, `node -v`, `npm -v`를 실행해 설치 여부를 확인합니다. 실제 백엔드도 로컬에서 실행하려면 Docker Desktop이 필요합니다.
2. 저장소가 없으면 아래 명령으로 내려받습니다. 이미 저장소를 받았다면 프로젝트 폴더에서 시작합니다.

   ```powershell
   git clone https://github.com/woori-won-it-project/sona-front.git
   cd sona-front
   ```

3. 의존성을 설치하고 환경변수를 준비합니다. 아래 명령은 PowerShell용입니다. macOS에서 처음 복사할 때는 `cp .env.example .env`를 사용합니다. 기존 `.env`가 있으면 필요한 키를 직접 확인하세요.

   ```powershell
   npm ci
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   npm run dev
   ```

4. 터미널에 표시된 주소로 접속합니다. 기본 주소는 `http://localhost:5173`이며, 종료할 때는 서버를 실행한 터미널에서 Ctrl+C를 누릅니다. `/login`은 로그인, `/health`는 백엔드 연결 확인 화면입니다. `/health`에 표시되는 상태만으로 로그인 쿠키나 다른 API의 동작까지 확인할 수는 없습니다.
5. 실제 연동이 필요하면 별도 디렉터리의 `sona-server`에서 아래 명령을 실행합니다. 백엔드 `.env`와 초기 설정은 해당 저장소의 안내를 확인합니다. 프론트엔드와 백엔드는 각각의 터미널에서 실행합니다.

   ```powershell
   docker compose -f infra/docker-compose.yml --env-file .env --profile app up -d --build
   ```

#11 기준의 프론트엔드 환경 예시는 아래와 같습니다. `.env`를 바꿨으면 Vite를 재시작합니다. `VITE_` 값은 빌드 결과에 노출되므로 비밀값을 넣지 않고, `.env`는 커밋 대상에서 제외합니다. [.env.example](../.env.example) · [README](../README.md) · [Vite 프록시](../vite.config.js)

```dotenv
VITE_API_BASE_URL=/api/v1
VITE_API_PROXY_TARGET=http://localhost:8080
```

### 백엔드 없이 로그인부터 확인하기

- Vite 개발 서버에서 `/login?mock=1`을 열고 예시 사번 `32403332`, 예시 비밀번호 `Example9!`로 제출합니다. `/reviews?mock=1`에서 기존 화면별 목업을 사용할 수 있습니다. MSW 설치는 필요 없습니다.
- 목업 로그인 상태는 같은 탭의 `sessionStorage`에 로그인 여부만 기록합니다. 새로고침하거나 같은 탭에서 `/login?mock=1`을 다시 열면 목업 세션을 이어서 사용합니다. 검수 홈에서 로그아웃하면 `/login?mock=1`로 복귀합니다. 기존 화면별 목업 URL은 직접 진입할 수 있습니다.
- 실제 인증을 확인하려면 백엔드를 실행한 뒤 `/login`을 사용합니다. CSRF 준비에 실패하면 프록시 대상과 백엔드 상태를 확인합니다. 실제 로그인과 로그아웃은 계속 쿠키·CSRF를 사용하며, 운영 빌드에서 `/login?mock=1`도 실제 인증으로 동작합니다.
- 로그인 폼의 필수 입력·형식 오류는 제출 시에 검사합니다. 빈 값이나 형식 오류는 로그인 API를 호출하지 않습니다.

## 2. GitHub 이슈에서 PR까지

1. GitHub의 **Issues → New issue**에서 담당 화면 번호·이름, Figma 링크, 작업 범위, 연동할 API, 완료 기준, 미확정 항목을 적습니다. 이슈 번호를 기억합니다.
2. 변경이 없는 작업 트리에서 `dev`를 최신화하고 기능 브랜치를 만듭니다. 예시는 이슈 #42입니다. `git status -sb`에 기존 변경사항이 보이면 먼저 변경의 소유와 보관 방법을 확인하세요. `git pull --ff-only`가 실패하면 원인을 확인한 뒤 진행합니다.

   ```powershell
   git status -sb
   git switch dev
   git pull --ff-only origin dev
   git switch -c feat/42-review-home
   ```

3. 맡은 화면부터 구현합니다. 작업 브랜치에서 `git status -sb`와 `git diff`로 변경 파일을 확인합니다. 공통 설정이나 다른 화면의 수정이 필요하면 담당자와 범위를 맞춥니다.
4. 테스트와 브라우저 검증을 마치고, 커밋 전에 저장소 규칙대로 `npm run format`과 `npm run lint`를 실행합니다. 전체 포맷으로 다른 팀원 파일에 생긴 변경이 있는지 확인합니다. 작업한 파일을 하나씩 스테이징하고 `git diff --cached`로 커밋에 들어갈 내용을 봅니다.

   ```powershell
   git add src/pages/ReviewHomePage.jsx
   git diff --cached
   git commit -m "FEAT: 02 검수 홈 추가"
   git push -u origin feat/42-review-home
   ```

   위 파일명과 브랜치명은 예시입니다. 실제로 수정한 API, 훅, 테스트 등도 필요한 파일만 추가하세요. 커밋 형식은 `TYPE: 요약`이며 `TYPE`은 대문자를 사용합니다. 팀 규칙에 따라 `dev`와 `main`에 직접 push하지 않습니다.

5. GitHub **Pull requests → New pull request**에서 **base는 `dev`, compare는 내 기능 브랜치**로 지정합니다. PR 제목은 커밋 형식을 사용합니다. 제공되는 PR 템플릿에 관련 이슈(예시 `Closes #42`), 무엇을 왜 바꿨는지, PR 유형, 주요 변경 사항, UI 스크린샷, 리뷰 요청 사항, 체크리스트를 채웁니다. 템플릿이 표시되지 않으면 [AGENTS.md](../AGENTS.md)의 항목을 사용합니다.
6. CI 결과와 리뷰를 확인합니다. 리뷰 수정은 같은 기능 브랜치에 커밋하고 push하면 기존 PR에 반영됩니다. 검증하지 못한 실제 서버 연동과 남은 계약 문제는 PR 본문에 남깁니다.

## 3. 문서를 읽는 순서와 파일 위치

| 문서                                                       | 확인할 내용                                                       |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| [README.md](../README.md)                                  | 설치, 환경변수, 실행·검사 명령                                    |
| [AGENTS.md](../AGENTS.md)                                  | 구현 범위, Git·보안·테스트 규칙과 Codex에 적용할 저장소 규칙      |
| [SPEC.md](../SPEC.md)                                      | 화면 번호, Figma 노드 ID, UI 공통 규격, 화면 동작, 확인 필요 항목 |
| [API 명세서](api/SONA_API_SPEC.md)                         | HTTP 메서드, 요청·응답 필드, 상태 코드, 오류 코드                 |
| [프론트엔드 연동 가이드](api/SONA_FE_INTEGRATION_GUIDE.md) | 인증, API 호출 순서, 단계 이동, 응답 유실과 상태 복원             |

먼저 `SPEC.md`에서 내 화면을 찾고 Figma의 활성 프레임·개발 주석·프로토타입을 확인합니다. 이후 API 명세서에서 **메서드와 경로**를 함께 찾습니다. 일부 API 번호는 중복됩니다. 화면과 서버 문서가 충돌하면 차이와 영향을 기록하고 담당자에게 확인하세요. 화면 구조는 [Figma 기준 디자인](https://www.figma.com/design/coKkohqI7eZjIqq6f45AH4/?node-id=1024-13327)을 따릅니다.

| 위치              | 맡는 일                         |
| ----------------- | ------------------------------- |
| `src/api/`        | 서버 요청과 응답 해석           |
| `src/hooks/`      | 서버 데이터 조회·변경·캐시 관리 |
| `src/pages/`      | 화면 상태와 흐름                |
| `src/components/` | 여러 화면에서 재사용하는 UI     |
| `src/router.jsx`  | URL과 화면 연결                 |
| `src/main.jsx`    | Query·Router Provider 등록      |

## 4. 공통 Axios와 TanStack Query 사용하기

흐름은 **화면 → 훅 → API 함수 → 공통 Axios → 서버**입니다. `@/`는 `src/`의 경로 별칭입니다. 서버 요청은 `src/api/` 안에 작성하고 `client.get('/reviews')`처럼 상대 경로를 넘깁니다. 공통 클라이언트가 `/api/v1`을 붙이며, Vite는 `/api` 요청을 개발 백엔드로 전달합니다. [공통 Axios](../src/api/client.js) · [Vite 설정](../vite.config.js)

아래는 02번 목록에 새로 작성할 파일의 예시입니다. 조회에는 `useQuery`, 승인·삭제·등록 같은 서버 변경에는 `useMutation`을 사용합니다. 성공 후 영향받은 목록이나 상세 캐시를 갱신하고, 저장 여부가 불명확하면 서버 상태를 조회한 뒤 재시도를 결정합니다.

```js
// src/api/reviews.js 예시
import client from '@/api/client';

export async function listReviews({ status, signal }) {
  const { data } = await client.get('/reviews', { params: { status }, signal });
  return data.data;
}
```

```js
// src/hooks/useReviews.js 예시
import { useQuery } from '@tanstack/react-query';
import { listReviews } from '@/api/reviews';

export function useReviews(status) {
  return useQuery({
    queryKey: ['reviews', status],
    queryFn: ({ signal }) => listReviews({ status, signal }),
  });
}
```

화면에서는 `isPending`, `isError`, 빈 배열, 성공 결과를 표현합니다. 입력 중인 답안, 열린 모달, 미확정 체크박스는 화면 로컬 상태로 관리합니다. 캐시 키에는 필요한 검수 ID, 실험 ID, 문항 ID, 버전을 넣어 서로 다른 결과가 섞이지 않게 합니다. 공통 Provider는 이미 등록돼 있습니다. [main.jsx](../src/main.jsx) · [05번 훅 참고](../src/hooks/useQuestionSelection.js)

**인증 흐름**은 01번에서 `issueCsrfToken()`을 실행하고 `login({ employeeNumber, password })`를 호출합니다. 다른 화면에서 공통 Axios를 사용하면 쿠키 포함, 변경 요청의 CSRF 헤더, 같은 페이지에서의 동시 401 갱신과 원 요청 1회 재시도를 재사용합니다. `401 UNAUTHORIZED`는 인증 갱신 대상이고 `403 INVALID_CSRF_TOKEN`은 CSRF 확인이 필요한 오류입니다. 갱신 인증 실패 시 공통 설정이 로그인으로 이동합니다. `Cookie`·`Authorization` 헤더를 화면에서 직접 만들거나 토큰·비밀번호를 저장하지 마세요. 로그아웃 버튼은 훅에서 `logout()`을 호출하고 성공 후 `/login`으로 이동하도록 연결합니다. [auth.js](../src/api/auth.js) · [01번 로그인 훅](../src/hooks/useLogin.js)

**공통 UI**는 기존 화면에서 용도를 확인한 뒤 재사용하세요.

- `ReviewWorkspaceLayout`은 검수 작업용 사이드바와 헤더를 제공합니다. 확정된 주소를 `homePath`, `reportPath`로 전달하고, 헤더에 이전 이동 버튼이 필요하면 `headerStart`를 사용합니다. [ReviewWorkspaceLayout.jsx](../src/components/layout/ReviewWorkspaceLayout.jsx)
- `ReviewSteps`에는 단계 목록과 현재 단계를 전달합니다. `AppLayout`은 헤더와 자식 라우트의 `Outlet`을 가진 기본 레이아웃이며 현재 `/health` 등에 쓰입니다. 검수 작업 화면은 Figma에 맞춰 적절한 레이아웃을 사용하세요. [ReviewSteps.jsx](../src/components/layout/ReviewSteps.jsx) · [AppLayout.jsx](../src/components/layout/AppLayout.jsx)
- 10번 파일 입력은 03번의 `DocumentUploadCard`와 파일 검증 코드를 참고하세요. 수정 등록의 필드와 응답은 10번 API 계약을 적용합니다. [DocumentUploadCard.jsx](../src/components/documents/DocumentUploadCard.jsx) · [문서 등록 상태](../src/pages/documentRegistrationState.js)

## 5. 짝수 페이지별 구현 순서

아래 메서드와 경로는 전달받은 API 문서 기준입니다. 브라우저 화면의 URL은 다음 절에서 별도로 확인하세요.

| 화면                      | 사용할 API                                                                                                                                                                                           | 먼저 구현할 동작과 주의점                                                                                                                                                                                                                                                                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **02 검수 홈**            | `GET /reviews`, `GET /reviews/{reviewId}`, `DELETE /reviews/{reviewId}`                                                                                                                              | 목록을 `IN_PROGRESS`와 `COMPLETED`로 구분합니다. 신규 등록은 `/documents`로 이동합니다. 이어하기는 상세의 `currentStep`을 확인한 뒤 이동합니다. 홈 진행률은 단계별 표시값입니다. 삭제는 확인 모달을 거치고 진행 중인 검수만 대상으로 하며 분석·실험 중에는 막습니다.                                                                                                |
| **04 분석 진행**          | `POST /reviews/{reviewId}/analysis`, `GET /reviews/{reviewId}`                                                                                                                                       | 04번이 분석 시작 요청을 담당합니다. 동기 요청을 기다리는 동안 표시용 진행률을 제공하며 `200 OK`와 `QUESTION_SELECT`가 확인된 뒤 100%를 표시합니다. 새로고침·응답 유실 시 상세로 단계를 먼저 확인합니다. `DOC_UPLOAD`에서 가능하다고 확인한 경우 기존 ID로 분석만 재시도하고, `ANALYZING`이면 수동 확인을 제공합니다. 이 단계의 계약에는 SSE와 자동 폴링이 없습니다. |
| **06 검증 문항 승인**     | `GET /reviews/{reviewId}/questions`, `GET /questions/{questionId}`, `POST /questions/{questionId}/approve`, `POST /reviews/{reviewId}/questions/approval`, `POST /reviews/{reviewId}/questions/back` | `SELECTED`·`APPROVED`만 표시합니다. 상세에서 답안과 근거를 읽고, 로컬 답안 변경은 승인 시 `{ referenceAnswer: 'YES' }` 또는 `'NO'`로 전송합니다. 승인 성공 후 해당 문항을 잠그고, 전체 승인과 이전 단계 버튼은 각각 서버 성공을 확인한 뒤 이동합니다.                                                                                                               |
| **08 분석 리포트**        | `GET /experiments/{experimentId}/report`, `GET /experiments/{experimentId}/responses`, `GET /experiments/{experimentId}/questions/{questionId}/analysis`                                             | 같은 실험 ID로 요약, 전체 응답, 문항별 분석을 조회합니다. 미완료 오류는 별도 상태로 표시하며 판단 불가를 오답과 구분합니다. 09번 수정 제안·10번 등록·비교로 이동할 때 현재 검수와 실험·버전 맥락을 전달합니다.                                                                                                                                                      |
| **10 수정 문서 등록**     | `POST /reviews/{reviewId}/documents`                                                                                                                                                                 | 기존 설명서를 조회해 읽기 전용으로 보여 주고, 수정 상품설명서 PDF 한 개를 최대 20MB까지 첨부합니다. multipart의 `documentType`은 `PRODUCT_GUIDE`이고 파일 필드는 `files`입니다. 등록 성공 응답의 문서 ID와 버전을 사용합니다. 결과가 불확실하면 저장 상태를 확인한 뒤 재시도를 판단합니다. 재실험 시작은 11번 담당자와 인계 지점을 합의합니다.                      |
| **12 재실험 분석 리포트** | 08번의 실험별 조회 API, `GET /reviews/{reviewId}/experiments/compare`                                                                                                                                | 08번의 리포트 UI와 조회 훅을 재사용합니다. 동일 검수의 완료된 기준·대상 실험을 `baselineExperimentId`, `targetExperimentId`로 비교합니다. 이전 완료 버전만 대상으로 제시하고, 조회나 비교 화면 진입으로 실험을 시작하지 않습니다. 13번에는 확정된 두 실험 ID를 인계합니다.                                                                                          |

02번 이어하기의 단계는 문서의 `DOC_UPLOAD` → 03, `ANALYZING` → 04, `QUESTION_SELECT` → 05, `ANSWER_APPROVE` → 06, `PERSONA_SELECT` → 07에서 시작합니다. `EXPERIMENT`를 이어갈 때 서버에서 현재 실험 ID를 확인하는 방법이 정해지면 07의 `activeExperimentId`로 넘기세요. `REPORT`, `REVISION`, `REUPLOAD`와 재실험 흐름은 최초·재실험 구분에 필요한 ID와 실제 등록 경로를 담당자와 확인하세요. [화면 명세](../SPEC.md#4-화면별-기능) · [검수 홈 단계 표](api/SONA_FE_INTEGRATION_GUIDE.md#검수-홈)

## 6. 화면 연결과 새로고침 복원

**서버 API 경로와 브라우저 URL은 따로 관리합니다.** `dev`의 #11 반영 기준 경로는 `/login`, `/documents`, `/documents/:reviewId`, `/questions/:reviewId`, `/health`입니다. `/`는 로그인으로 이동합니다. #13은 07번에 `/personas/:reviewId`를 등록합니다. 02·04·06·08번 목적지 URL은 담당자끼리 합의합니다. [router.jsx](../src/router.jsx)

| 연결           | 출발 화면과 담당자가 할 일                                                                                                                                                                                | 목적지와 전달 값                                                                                                                                         |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01 → 02**    | 02 라우트를 등록한 뒤 로그인 화면의 `onLoginSuccess`에 성공 이동을 연결합니다. 이동은 `navigate(확정된_02_경로, { replace: true })` 형태를 사용합니다.                                                    | 02 경로 예시는 `/reviews`입니다. 02는 자체적으로 검수 목록을 조회합니다.                                                                                 |
| **03 → 04**    | 03은 `POST /reviews`의 201 응답에서 받은 `reviewId`를 `getAnalysisPath({ reviewId })`에 전달합니다. 담당자가 목적지 함수를 연결하면 해당 URL로 이동합니다. 현재 기본 이동은 `/documents/:reviewId`입니다. | 04 경로 예시는 `/analysis/:reviewId`입니다. 04번만 분석 요청을 실행합니다. 최초 등록 직후의 분석 시작 의도를 어떻게 전달하고 소비할지는 함께 합의합니다. |
| **04 → 05**    | 분석 성공 응답의 `QUESTION_SELECT`를 확인하고 진행 타이머를 정리합니다. 응답을 못 받았다면 상세 조회에서 동일 단계를 확인합니다.                                                                          | 등록된 `/questions/:reviewId`에 03에서 받은 서버 ID를 그대로 넣습니다. 05는 목록을 조회합니다.                                                           |
| **05 → 06**    | 선택 확정 결과의 `ANSWER_APPROVE`가 확인되면 05가 `getApprovalPath({ reviewId })`를 호출합니다. 연결 전에는 화면에 저장 완료가 표시됩니다.                                                                | 06 경로 예시는 `/approval/:reviewId`입니다. 06은 같은 ID로 문항 목록과 문항 상세를 조회합니다.                                                           |
| **06 → 05**    | 06에서 이전 단계를 누르면 `POST /reviews/{reviewId}/questions/back`을 호출합니다. 성공 응답의 `QUESTION_SELECT`를 확인한 뒤 이동합니다.                                                                   | 등록된 `/questions/:reviewId`로 이동합니다. 05가 서버 목록을 다시 가져와 `SELECTED`·`APPROVED`를 선택으로 복원합니다.                                    |
| **06 → 07**    | 06의 전체 승인 버튼에서 `POST /reviews/{reviewId}/questions/approval`을 실행합니다. 미승인 오류는 안내하고, 성공 응답의 `PERSONA_SELECT`를 확인한 뒤 이동합니다.                                          | `/personas/:reviewId`로 이동합니다. 07에서 검수 단계와 전체 승인 상태를 다시 확인합니다. 조건 확인에서는 최종 기준답안을 조회합니다.                     |
| **07 → 06·02** | 등록한 승인 화면 URL을 `approvalPath`, 검수 홈 URL을 `homePath`에 연결합니다. 06 복귀 시 단계 변경이 필요한지는 백엔드와 확인합니다.                                                                      | 06에는 같은 `reviewId`를 사용합니다. 02에서 이어갈 때 상세의 현재 단계와 실험 식별값을 확인해 연결합니다.                                                |
| **07 → 08**    | `PersonaConfigurationPage`의 `getReportPath({ reviewId, experimentId })`에 합의한 리포트 경로를 연결합니다.                                                                                               | 완료 안내 후 자동 이동합니다. 경로가 연결되기 전에는 완료 화면에 머무릅니다. 08번의 실제 URL과 리포트 조회 가능 시점은 합의가 필요합니다.                |

이동 코드를 작성할 때는 먼저 등록 경로를 확인하고, 서버에서 받은 ID만 경로에 넣으세요. 아래는 04가 05로 들어올 때 사용할 수 있는 예시입니다.

```jsx
import { useNavigate, useParams } from 'react-router';

function useQuestionSelectionDestination() {
  const navigate = useNavigate();
  const { reviewId } = useParams();

  return () => {
    if (reviewId) navigate('/questions/' + encodeURIComponent(reviewId));
  };
}
```

새로고침 후에도 URL에서 `reviewId`를 읽을 수 있습니다. 이 값으로 `GET /reviews/{reviewId}`를 호출해 현재 단계를 확인하고 화면에 필요한 데이터를 조회하세요. `location.state`는 이동 직후의 부가 정보에만 사용하고, 저장된 파일·문항·실험 상태는 서버 응답을 기준으로 복원합니다. 04·11번은 화면 진입이나 새로고침을 분석·실험 재실행 조건으로 사용하지 않습니다. 06번에서 승인하지 않은 답안과 05번 미확정 체크는 화면의 임시 상태입니다.

## 7. 목업과 테스트

목업은 서버 없이 UI를 확인할 수 있는 **개발 전용 예시 응답**입니다. #11 기준으로 03·05번은 Vite 개발 모드와 `?mock=1`이 함께 있을 때 `src/api/mocks/`의 어댑터를 동적으로 불러옵니다. 다른 화면이 이를 참고해 어댑터를 만들 경우 실제 API와 같은 입력·응답 구조를 사용하고, 실서버 캐시와 구분하세요. 테스트 데이터에는 가상의 값만 사용합니다. [03 목업](../src/api/mocks/documentRegistration.js) · [05 목업](../src/api/mocks/questionSelection.js)

| 브라우저 주소 예시                           | 확인할 동작                                             |
| -------------------------------------------- | ------------------------------------------------------- |
| `/documents?mock=1`                          | 두 PDF의 일괄 등록과 등록 후 ID 기반 상세 이동          |
| `/documents?mock=1&scenario=upload-error`    | 한 번 실패한 뒤 사용자가 다시 등록하는 동작             |
| `/documents?mock=1&scenario=response-lost`   | 등록 여부 미확인 안내와 같은 탭의 동일 첨부 재전송 차단 |
| `/questions/1?mock=1&scenario=restored`      | 서버에 저장된 선택과 승인 상태를 흉내 낸 목록           |
| `/questions/1?mock=1&scenario=long-evidence` | 긴 근거의 스크롤과 화면 배치                            |
| `/questions/1?mock=1&scenario=response-lost` | 확정 응답 유실 후 상세 단계 조회                        |

03·05 목업에서 생성한 서버 역할의 기록은 현재 앱 실행 동안 메모리에 있습니다. 이 두 화면의 서버 데이터 복원은 서버 또는 테스트 서버로 검증하세요. 실제 03 등록에서는 리디렉션을 차단하고 서버 응답까지 로딩을 표시합니다. 목업은 전송률 시나리오를 제공할 수 있습니다.

`/questions/1?mock=1&scenario=numeric`에서 **입원일당은 얼마인가요?**는 등록되고, **오늘 기온은 몇 도인가요?**와 **입원 후 3일이 지나면 지급되나요?**는 각각 관련성·숫자 답변 형식 오류를 표시합니다. 불확실한 관련성이나 유사 문항은 경고 확인 후 저장할 수 있습니다. 06에서는 숫자 선택지 하나를 기준 정답으로 선택합니다.

### 숫자형 3지선다 공통 목업

- `/login?mock=1`에서 목업 로그인 후 검수 홈에서 새 검수를 등록합니다. 가상의 암 주요치료비 약관과 상품설명서 PDF를 첨부하면 04 분석에서 05의 공통 추천 질문으로 이어집니다. 문서 업로드부터 따라가지 않으려면 `/questions/1?mock=1&scenario=numeric`에서 시작할 수 있습니다.
- 05에서는 하나의 수치를 묻는 문항을 선택·작성합니다. 동일 문항은 차단하고 90%·75%의 유사도, 불확실한 관련성은 경고합니다. 근거 없는 직접 작성 문항의 정답을 생성하지 않습니다. 06에서 추천 기준답안을 초기 선택값으로 표시합니다. 검수자가 다른 기준답안을 고르면 오답 분류를 즉시 다시 계산하고 이전 승인을 해제합니다. AI 추천과 다른 선택지도 검수 담당자가 최종 기준답안으로 승인할 수 있습니다. AI 생성 응답 표시는 최초 추천 선택지에 유지됩니다. 선택지 검증과 근거·혜택 방향 확인이 필요합니다. 예를 들어 면책기간은 30일 치명적 오답, 90일 정답, 180일 일반 오답입니다. 지급 횟수가 1회인 문항에서는 3회와 5회가 모두 치명적 오답입니다.
- `numericReview.js`의 가상 문항은 문항 ID·버전, 숫자 유형과 단위, 혜택 방향, 기준 선택지 ID, 각 선택지의 값·라벨·채점 유형·이유, 근거 페이지와 설명문을 보관합니다. 기준답안을 바꾸면 재승인이 필요합니다. 완료된 실험에는 기존 승인본과 채점 결과를 유지합니다. 07에 전달되는 응답용 문항에는 질문과 선택지 ID·라벨만 포함됩니다. 채점은 승인 스냅샷으로 수행하며 오류 응답은 별도로 표시합니다. 필요 시 07 숫자형 주소에 `&fault=missing`, `duplicate`, `invalid`, `parse`, `timeout`, `request` 중 하나를 붙여 재시도를 검증할 수 있습니다.
- 08과 재실험 이후 리포트는 PR #44의 요약·문항별·고객 유형별·페르소나 탭을 사용합니다. 숫자형 개발 목업은 실험의 저장된 승인본과 선택 기록을 같은 리포트 모델로 변환합니다. 정답률은 정상 채점 응답 기준이며, 치명적 오답 발생 인원은 페르소나 ID로 중복 제거합니다. 읽기 및 메모 자료가 없는 경우 기록 없음으로 표시합니다. 09는 치명적 오답 건수 순으로 가상 문구 개선안을 표시합니다. 10의 PDF 첨부 후 11·12는 개선 예시 전체를 반영한 가상 V2로 실행합니다. 업로드 파일에서 약관이나 개선안을 추출하지 않습니다.
- 81명·5문항 선택 시 V1은 288/36/81건, V2는 362/23/20건입니다. 참여자와 문항을 줄이면 원본 응답 행과 집계가 같이 줄어듭니다. 13은 기존 실험과 동일한 승인 버전·보기·채점 기준·참여자를 비교하며 비율 차이는 반올림 전 값으로 계산합니다. 개발용 상태는 현재 탭에 저장하고 실제 API 요청과 공유하지 않습니다.

같은 탭에서는 새로고침 후에도 미확인 쓰기를 구분합니다. 03은 파일명·크기 조합의 해시, 05는 검수 ID로 표시를 유지합니다. 03은 다른 조합으로 신규 등록할 수 있습니다. 05에서 상태 확인을 누르면 상세 조회만 실행하며, QUESTION_SELECT 상태만으로는 재전송하지 않습니다.

### 05 검증 질문 직접 작성 및 수정

- 05 직접 작성·수정 검사는 다음 기준을 적용합니다. BLOCK이면 저장 요청을 보내지 않고, WARNING이면 같은 내용을 다시 확인한 뒤 저장합니다. 내용을 수정하면 확인 상태가 초기화됩니다. PASS는 프론트엔드 질문 적합성만을 의미합니다.

| 검증 기준    | 처리                | 적용 예시                                                                                                                        |
| ------------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| V01~V04, V21 | BLOCK               | 빈 입력, 150자 초과, 무의미한 문자·반복, 제어 문자·명령·코드성 입력                                                              |
| V05, V18     | BLOCK / WARNING     | 개인·일상·상식·날씨·단순 계산, 회사 직원 수와 설명서 페이지 수는 차단. 관련성이 불확실한 계약 맥락은 경고                        |
| V06~V08, V10 | BLOCK / WARNING     | 예·아니요, 서술, 주관적 평가, 답변이 둘 이상이면 차단. 숫자 단위·대상이 불분명하면 경고                                          |
| V09, V15~V17 | WARNING / 승인 확인 | 지급 주기·대상 또는 가입금액 등이 부족해 답이 달라질 가능성을 안내                                                               |
| V11~V12      | BLOCK / WARNING     | 현재 검수의 전체 유효 문항과 비교. 동일은 차단, 90%/75% 이상은 경고하고 가장 가까운 문항을 표시                                  |
| V13~V14, V22 | BLOCK / WARNING     | 동일한 답을 이미 밝힌 문항과 응답 조작 지시는 차단. 조건을 통해 답을 유추하는 경우와 편향된 표현은 경고                          |
| V19~V20      | 승인 확인           | 약관과 전제의 일치, 단일 기준답안, 선택지와 소비자 혜택 방향의 적절성은 06에서 확인                                              |
| V23          | BLOCK               | 기존 선택 한도 10개 유지. 추가하고 선택은 한도에 막히며, 기존 문항 수정은 가능. 프론트엔드에 별도의 총 등록 한도를 추가하지 않음 |

- **허용 예시**는 가입 가능 연령, 계약일 기준 보장개시일까지의 일수, 가입금액과 지급률을 주고 실제 지급금액을 묻는 계산입니다. **차단 예시**는 “보험이라는 단어는 몇 글자야?”, “보험회사의 직원은 몇 명인가요?”, “면책기간이 90일인 보험의 면책기간은 며칠인가요?”입니다. **경고 예시**는 “보험금은 몇 번 지급되나요?”, “보험료는 얼마인가요?”, “보험료 납입기간은 몇 년인가요?”입니다.
- 규칙 기반 검사는 문서에 명시된 정답, 계약 조건의 실제 일치, 혜택 방향 및 모든 형태의 입력 조작을 판정하지 못합니다. 05 목록은 추출된 전체 약관 용어를 제공하지 않으므로 해당 정보를 추정하지 않습니다. 상세 근거가 없는 직접 작성 문항은 06 목업에서 근거 확인 필요 상태를 유지합니다.

### 07 페르소나 선택 목업 검증

- [기본 목록](http://localhost:5173/personas/1301?mock=1)에서 개발 목업 81명의 2열 프로필 카드, 필터 3개, 독립 스크롤, 개별·필터 결과 전체 선택, 전체 해제, 상세 모달을 확인합니다. `scenario=long-profile`은 짧은 목록과 긴 상세 프로필을 확인하는 개발 예시입니다.
- 확인 모달의 승인 문항 수와 예상 응답 수를 확인하고 실행합니다. `many-questions`는 승인 문항 18개, `slow`는 기준답안·실행 지연, `unapproved`는 승인 누락을 재현합니다.
- `answer-error`, `start-error`, `experiment-failed`, `response-lost`, `retry-response-lost`, `status-error`로 거절·재시도·기존 실행 복구를 검증합니다. `handoff`는 02·08 목업 목적지에서 참여 ID와 문서 버전 인계를 확인합니다.
- 같은 탭에서 검수 ID와 목업 시나리오를 기준으로 선택 ID와 실행을 복원합니다. 새 실행은 다른 검수 ID를 사용하세요. 승인 문항의 원문과 기준답안은 브라우저 저장소에 기록하지 않습니다.
- 운영 카탈로그에는 검증된 조회 경로만 연결합니다. 목록/동작 차이는 [07 화면 명세](../SPEC.md#07-페르소나-선택-및-실험)를 참고합니다.

### 09 설명문 수정 연결과 목업

08·12는 `/reviews/:reviewId/experiments/:experimentId/revision?from=08` 또는 `?from=12`로 진입합니다. 특정 문항에서 시작할 때는 목록 경로 뒤에 `/:questionId`를 붙입니다. 복귀는 `getReportPath({ reviewId, experimentId, reportSource })`로 기존 실험·리포트를 선택합니다. 02는 `homePath`를 연결하고 `REVISION` 이어하기에 사용할 실험 ID를 서버에서 확인합니다. 10 직접 진입을 합의하면 `getUploadPath`가 `{ reviewId, experimentId, questionId, suggestionId, documentId, documentVersion }`을 받아 경로를 만듭니다. 실제 PDF 등록과 최종 버전 확정은 10에서 처리합니다.

- [정상 목록·생성·새로고침](http://localhost:5173/reviews/1501/experiments/1/revision?mock=1) · [다음 실험 버전](http://localhost:5173/reviews/1501/experiments/2/revision/1?mock=1)
- [긴 목록·본문](http://localhost:5173/reviews/1502/experiments/1/revision?mock=1&scenario=long-content) · [빈 목록](http://localhost:5173/reviews/1502/experiments/1/revision?mock=1&scenario=empty) · [조회·생성 지연](http://localhost:5173/reviews/1503/experiments/1/revision/1?mock=1&scenario=slow)
- [원문 없음](http://localhost:5173/reviews/1504/experiments/1/revision/1?mock=1&scenario=no-source) · [목록 조회 실패](http://localhost:5173/reviews/1505/experiments/1/revision?mock=1&scenario=list-error) · [원문 조회 실패](http://localhost:5173/reviews/1505/experiments/1/revision/1?mock=1&scenario=source-error)
- [생성 실패 후 재시도](http://localhost:5173/reviews/1506/experiments/1/revision/1?mock=1&scenario=generate-error) · [응답 유실 후 상태 확인](http://localhost:5173/reviews/1507/experiments/1/revision/1?mock=1&scenario=response-lost)

같은 탭에서 같은 검수·실험·문항으로 돌아오면 목업 결과를 복원합니다. 새 실행은 검수 ID를 바꾸면 됩니다. 목업은 개발 서버에서만 동작합니다.

운영 환경에서 09가 호출하는 API는 현재 인증된 공통 Axios 클라이언트의 `GET /experiments/{experimentId}/report`입니다. 응답의 검수·실험 ID를 확인합니다. 실제 문항 스냅샷, 원문, 저장 제안 조회 및 생성 요청은 백엔드 계약 확정 후 연결합니다.

현재 브랜치의 09 라우트에는 외부 화면 경로를 주입하지 않습니다. 09.2의 목록 복귀는 동작하며, 홈·리포트 이동은 실제 경로 연결 후 활성화됩니다. 09에서 10으로 직접 이동하는 버튼은 제안이 저장되고 `getUploadPath`가 목적지를 반환할 때 표시합니다. 02·08·10·12의 실제 화면 경로는 각 담당자와 합의합니다. [09 화면 명세](../SPEC.md#09-설명문-수정)

### 11 재실험 실행 인계와 목업

11은 07의 `PersonaExperimentStatus`, 진행률·완료 판정, 상태별 전환 CSS와 공통 검수 레이아웃을 재사용합니다. 11 전용 페이드와 라우터 화면 전환을 적용하며 모션 줄이기 설정을 따릅니다. 운영에서는 공통 인증 Axios로 상태와 리포트를 조회합니다. 실행·재시도 쓰기와 02 이어하기 복원 시나리오는 개발 목업으로 확인합니다.

- **10 → 11**. 수정 상품설명서 등록과 `POST /reviews/{reviewId}/experiments`의 `RERUN` 생성이 성공하면 `/reviews/:reviewId/experiments/:experimentId/rerun/:documentVersion`으로 이동합니다. `experimentId`에는 새 재실험 ID를 사용합니다. 11은 진입 시 POST를 호출하지 않습니다.
- 10의 사전 검사는 PDF 시작/종료 표식과 암호 표식 등을 확인한다. 개발 목업은 이 검사를 통과한 파일로 등록과 11번 시작을 모의한다. 실서버의 PDF 내용 검증, 수정 문서 등록 성공 확인, RERUN 생성 및 11번 인계는 연동 대상이다.
- **11 → 02**. 라우터가 `homePath="/reviews"`를 전달합니다. 홈 복귀는 11의 상태 조회만 종료하며, 서버 재실험에 대한 취소 요청은 보내지 않습니다. `?mock=1`은 해당 실험의 전용 홈 목업으로 돌아갑니다.
- **02 → 11**. 서버에서 복원한 재실험 ID와 문서 버전으로 같은 경로를 엽니다. 실제 인계 연동 시 `handoff`로 검증한 `reviewId`, `experimentId`, `experimentType: 'RERUN'`, `parentExperimentId`, `documentId`, `documentVersion`, 최초 실험의 `participantCount`를 전달합니다. URL ID만으로 운영 인계를 인정하지 않습니다. 새로고침이나 02 재진입에 필요한 서버 복원 계약은 확정 대기 중입니다.
- **11 → 12**. `getReportPath({ reviewId, experimentId, documentVersion, documentId, parentExperimentId })`로 실제 경로를 전달합니다. 상태 조회가 `COMPLETED`이고 해당 검수·재실험의 리포트가 조회되면 2초 완료 안내 후 이동합니다. 12는 해당 `experimentId`의 결과를 조회합니다.
- 개발 서버의 [정상·홈 복귀·12 자동 이동](http://localhost:5173/reviews/1801/experiments/2/rerun/2/home?mock=1), [진행률 미확인](http://localhost:5173/reviews/1802/experiments/2/rerun/2/home?mock=1&scenario=unknown-progress), [등록 미완료](http://localhost:5173/reviews/1803/experiments/2/rerun/2/home?mock=1&scenario=no-document), [인계 없는 진입](http://localhost:5173/reviews/1804/experiments/2/rerun/2?mock=1), [실패 후 재시도](http://localhost:5173/reviews/1805/experiments/2/rerun/2/home?mock=1&scenario=failed), [재시도 응답 유실](http://localhost:5173/reviews/1806/experiments/2/rerun/2/home?mock=1&scenario=retry-response-lost), [수정본 V3](http://localhost:5173/reviews/1801/experiments/3/rerun/3/home?mock=1)을 확인할 수 있습니다. 홈 목업에서 `재실험 하기`를 눌러 10의 성공 인계를 재현하고, `기존 재실험 열기`로 새로고침과 복원을 비교합니다.

### 13 실험 비교 인계와 목업

- **12 → 13**. 비교 모달에서 확정한 `reviewId`로 `/reviews/:reviewId/experiments/compare`에 진입하고, 쿼리의 `baselineExperimentId`에 이전 실험 ID, `targetExperimentId`에 현재 실험 ID를 전달합니다. 회차는 서버 응답의 `roundNumber`로 표시합니다. 쿼리에 남긴 비교 대상을 새로고침 시 다시 검증합니다.
- **13 → 12·02**. 12 담당 라우트 확정 시 `ExperimentComparisonPage`의 `getReportPath({ reviewId, experimentId, roundNumber })`에 해당 실험 버전의 리포트 경로를 연결합니다. 이 경로는 이전 단계와 리포트 복귀 버튼에 공통으로 사용하며 운영 버튼은 경로 주입 후 활성화됩니다. 실제 02 홈은 `/reviews`에 연결했습니다. 개발 목업의 리포트 복귀는 대상 실험 ID와 회차를 확인하는 임시 화면으로 이동합니다.
- 비교 화면은 공통 검수 레이아웃, 09의 링크 스타일 패턴, 07의 페이드 및 공통 인증 Axios·TanStack Query를 사용합니다. 운영에서 `GET /reviews/{reviewId}/experiments/compare`로 요약만 조회합니다. 조항별 수정 전후 원문·비율·판정은 목업에서 검증합니다.
- [V1·V2 감소](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=2) · [V2·V3 증가](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=2&targetExperimentId=3) · [V1·V3 동일](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=3)
- [긴 원문·다수 조항](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=2&scenario=long-content) · [일부 누락](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=2&scenario=partial) · [실패 후 재시도](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=2&scenario=error) · [빈 결과](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=2&scenario=empty)
- [미완료](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=4) · [조건 불일치](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=5) · [같은 실험](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=1) · [다른 검수 실험 혼합](http://localhost:5173/reviews/1301/experiments/compare?mock=1&baselineExperimentId=1&targetExperimentId=12) · [별도 검수·오답 0](http://localhost:5173/reviews/1302/experiments/compare?mock=1&baselineExperimentId=11&targetExperimentId=12)

### 개발 완료 체크리스트

- [ ] Figma 활성 프레임과 화면의 배치·문구·동작을 대조했다.
- [ ] 로딩, 빈 목록, 성공, 오류, 재시도, 중복 클릭 방지를 확인했다.
- [ ] 키보드만으로 입력, 모달, 주요 이동 버튼을 조작했고 포커스와 입력 라벨을 확인했다.
- [ ] 명세의 PC 검증 크기인 1280×780, 1280×720, 1366×768, 1440×900, 1600×650, 1920×1080에서 잘림·겹침과 버튼 접근을 확인했다. 01번을 점검할 때는 360×640도 확인했다.
- [ ] 정방향 이동과 복귀에 서버 ID를 전달하고, 새로고침 시 저장 상태 복원과 검수·실험별 데이터 분리를 확인했다.
- [ ] 목업으로 확인한 내용과 실제 백엔드로 확인한 내용을 구분해 기록했다.
- [ ] 민감한 데이터, 다른 팀원 소유 화면의 변경, 의도치 않은 포맷 변경이 커밋에 들어가지 않는지 확인했다.

테스트는 기존 Vitest와 `*.test.js` 또는 `*.test.jsx`를 사용합니다. 파일 크기 제한, 승인 상태 전이, 오류 시 입력 유지처럼 화면 결과에 영향을 주는 규칙을 검증하세요. 아래 명령은 프로젝트 루트에서 실행합니다.

```powershell
npm test
npm run lint
npm run build
npm run format:check
git diff --check
```

API 문서 서식을 바꿀 때는 메서드·경로·필드·예시·오류 코드를 대조하고 같은 포맷 검사를 실행하세요. [CI 검사 순서](../.github/workflows/ci.yml)

## 8. Codex에 전달할 프롬프트 예시

아래 내용을 복사해 화면 번호, 이슈 번호, Figma 링크를 바꿉니다. 처음 맡은 화면이라면 먼저 읽기 전용 검토를 요청해 구현 범위와 필요한 파일을 확인할 수 있습니다.

```text
이슈 #42의 02번 검수 홈만 구현해 줘. 현재 작업 브랜치와 변경 파일을 먼저 확인해 줘.
Figma 주소는 팀에서 공유한 02번 활성 프레임 링크를 사용해 줘.
AGENTS.md, SPEC.md, docs/api/SONA_API_SPEC.md, 프론트엔드 연동 가이드를 읽어 줘.
기존 공통 레이아웃, src/api/client.js와 TanStack Query 훅을 재사용해 줘.
유효한 로딩·빈 상태·실패·재시도와 새로고침 시 서버 상태 복원을 구현해 줘.
다른 화면에 영향을 주는 라우트 연결과 미확정 API 필드는 먼저 보고해 줘.
실제 서버와 목업에서 확인한 결과를 구분하고, 테스트·린트·빌드·포맷 결과를 알려 줘.
커밋, push, PR 생성은 이번 작업 범위에서 제외해 줘.
```

04번에는 분석 요청 실행·복구 조건을, 06번에는 승인·복귀 API와 답안 상태를, 08·12번에는 실험과 버전 ID를, 10번에는 수정 PDF 필드와 11번 인계를 한 줄씩 추가하세요.

## 9. 착수 전에 확인할 미확정 사항

| 담당                      | 합의하거나 확인할 항목                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 프론트 화면 담당자        | 02·04·06·07 및 리포트 관련 URL, 공통 사이드바 목적지, 03에서 넘기는 최초 분석 시작 의도, 10→11과 12→13에서 전달할 ID                                   |
| 백엔드 인증 담당자        | Bearer 표기와 상세 HttpOnly 쿠키 계약의 차이, 배포별 CSRF 쿠키 접근·SameSite·Domain·CORS, 새로고침 직후 세션 확인 방식, PART 7~8의 인증·CSRF 적용 범위 |
| 백엔드 검수·분석 담당자   | 최초 문서 등록 응답 유실 시 검수 찾기와 중복 등록 방지, 저장된 문서 교체와 PDF 오류 구분, 분석 타임아웃, 처리 중과 재시도 가능 상태의 구분             |
| 백엔드 문항 담당자        | 최대 10개·150자와 의미 중복 검증 범위, 05 확정 처리 중 상태 확인 방법, 06의 `QUESTION_NOT_APPROVED`에서 `details.questionIds` 제공 여부                |
| 백엔드 실험·리포트 담당자 | 목록의 리포트 연결 ID, 현재·완료 실험과 버전 목록 조회, 최초·재실험에서 사용할 문서·기준 실험 관계, 오해율·판정 기준과 조항별 비교 데이터              |

03 최초 등록의 서버 멱등성·검수 찾기와 05 확정의 재시도 판별은 서버 계약이 필요합니다. 같은 탭의 보호는 전체 브라우저나 기기에 공유되지 않습니다. 추가로 발견한 계약 차이는 [SPEC.md의 확인 필요 항목](../SPEC.md#확인-필요-항목)에 기록합니다.
