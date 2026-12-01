import { useState } from 'react';
import { useSearchParams } from 'react-router';
import readerArch from '@/assets/login/reader-arch.svg';
import readerPortrait from '@/assets/login/reader.webp';
import researcherArch from '@/assets/login/researcher-arch.svg';
import researcherPortrait from '@/assets/login/researcher.webp';
import seniorArch from '@/assets/login/senior-arch.svg';
import seniorPortrait from '@/assets/login/senior.webp';
import LoginField from '@/components/login/LoginField';
import { useLogin } from '@/hooks/useLogin';
import { normalizeEmployeeNumber } from '@/pages/loginInput';
import './login.css';

const loginPortraits = [
  { image: readerPortrait, backdrop: readerArch },
  { image: researcherPortrait, backdrop: researcherArch },
  { image: seniorPortrait, backdrop: seniorArch },
];

export default function LoginPage({ onLoginSuccess }) {
  const [search] = useSearchParams();
  const mock = import.meta.env.DEV && search.get('mock') === '1';
  return <LoginForm key={String(mock)} mock={mock} onLoginSuccess={onLoginSuccess} />;
}

function LoginForm({ mock, onLoginSuccess }) {
  const [employeeNumber, setEmployeeNumber] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState({ employeeNumber: false, password: false });
  const login = useLogin(() => {
    setPassword('');
    setMissing({ employeeNumber: false, password: false });
    return onLoginSuccess?.(mock);
  }, mock);
  const { pending, complete, csrfPreparing, csrfError, loginError } = login;
  const canSubmit = !pending && !complete;
  const error = loginError || (!csrfPreparing && csrfError);
  const feedback =
    error ||
    (csrfPreparing
      ? '로그인 연결을 준비하고 있어요.'
      : complete
        ? '로그인되었습니다.'
        : '사번과 비밀번호를 입력하세요.');

  function submit(event) {
    event.preventDefault();
    if (!canSubmit) return;
    setMissing({ employeeNumber: !employeeNumber, password: !password });
    if (!employeeNumber || !password) {
      login.clearLoginError();
      event.currentTarget.elements
        .namedItem(employeeNumber ? 'password' : 'employeeNumber')
        ?.focus();
      return;
    }
    void login.submitLogin({ employeeNumber, password });
  }

  return (
    <main className="@container bg-(--color-surface) font-['Pretendard',sans-serif] text-(color:--color-text) lg:grid lg:min-h-dvh lg:place-items-center">
      <div className="login-grid grid min-h-dvh lg:min-h-[calc(780*var(--login-pixel))] lg:w-[calc(1280*var(--login-pixel))] lg:grid-cols-2">
        <section className="login-intro flex flex-col items-center px-6 py-5 text-center text-[#173c62] lg:px-[calc(30*var(--login-pixel))] lg:pt-[calc(191*var(--login-pixel))]">
          <h1 className="login-intro-copy text-[clamp(26px,6.4vw,36px)] leading-[1.08] font-extrabold tracking-[-0.075em] lg:text-[length:calc(56*var(--login-pixel))]">
            한 문서,
            <br />
            81개의 시선.
          </h1>
          <p className="login-intro-copy mt-2 text-[13px] leading-snug break-keep text-[#315b7b] lg:mt-[calc(17*var(--login-pixel))] lg:text-[length:calc(16*var(--login-pixel))]">
            가상 고객과 함께 상품설명서의 오해를 발견하세요.
          </p>
          <div className="flex w-full flex-col items-center">
            <div
              aria-hidden="true"
              className="mt-3 grid w-full max-w-[190px] grid-cols-3 gap-[6%] lg:mt-[calc(63*var(--login-pixel))] lg:w-[calc(460*var(--login-pixel))] lg:max-w-none lg:grid-cols-[repeat(3,calc(133.47*var(--login-pixel)))] lg:gap-[calc(29.53*var(--login-pixel))]"
            >
              {loginPortraits.map(({ image, backdrop }) => (
                <div
                  key={image}
                  className="login-portrait aspect-[133.47/196.3] overflow-hidden"
                  style={{ backgroundImage: `url("${backdrop}")` }}
                >
                  <img
                    src={image}
                    alt=""
                    width={720}
                    height={1059}
                    className="block h-full w-full"
                  />
                </div>
              ))}
            </div>
            <p className="login-intro-copy mt-2 text-[11px] tracking-[0.025em] text-[#315b7b] lg:mt-[calc(20.7*var(--login-pixel))] lg:text-[length:calc(12*var(--login-pixel))]">
              SONA 페르소나 패널 · 81명
            </p>
          </div>
        </section>

        <section className="flex min-w-0 justify-center px-6 py-6 lg:px-[calc(48*var(--login-pixel))] lg:pt-[calc(197*var(--login-pixel))]">
          <div className="w-full max-w-[calc(411*var(--login-pixel))]">
            <h2 className="text-[length:calc(32*var(--login-pixel))] leading-[calc(38*var(--login-pixel))] font-semibold lg:-ml-[var(--login-pixel)]">
              {import.meta.env.DEV && mock ? '개발용 목업 로그인' : '사번 로그인'}
            </h2>
            <p
              className={`mt-2 min-h-[calc(19*var(--login-pixel))] text-[length:calc(16*var(--login-pixel))] leading-[calc(19*var(--login-pixel))] lg:mt-[calc(18*var(--login-pixel))] ${error ? 'text-[#dc2626]' : 'text-(color:--color-sub-text)'}`}
            >
              <span role={error ? 'alert' : 'status'}>
                <span key={feedback} className="workflow-feedback inline-block">
                  {feedback}
                </span>
              </span>
              {csrfError && !csrfPreparing && (
                <button
                  type="button"
                  onClick={() => void login.retryCsrf()}
                  className="ml-[calc(4*var(--login-pixel))] font-semibold text-(color:--color-primary) underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
                >
                  다시 시도
                </button>
              )}
            </p>

            <form
              onSubmit={submit}
              noValidate
              aria-busy={pending || csrfPreparing}
              className="mt-6 lg:mt-[calc(39*var(--login-pixel))]"
            >
              <LoginField
                id="employee-number"
                label="사번"
                name="employeeNumber"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                value={employeeNumber}
                disabled={pending || complete}
                placeholder="사번 입력"
                error={missing.employeeNumber ? '사번을 입력해 주세요.' : ''}
                onChange={(event) => {
                  setEmployeeNumber(normalizeEmployeeNumber(event.target.value));
                  setMissing((current) => ({ ...current, employeeNumber: false }));
                  login.clearLoginError();
                }}
              />

              <LoginField
                className="mt-4 lg:mt-[calc(28*var(--login-pixel))]"
                id="password"
                label="비밀번호"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                disabled={pending || complete}
                placeholder="비밀번호 입력"
                error={missing.password ? '비밀번호를 입력해 주세요.' : ''}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setMissing((current) => ({ ...current, password: false }));
                  login.clearLoginError();
                }}
              />

              <button
                type="submit"
                disabled={!canSubmit}
                className="workflow-control workflow-press mt-6 block h-[calc(51*var(--login-pixel))] w-full rounded-[calc(10*var(--login-pixel))] bg-(--color-primary) text-[length:calc(17*var(--login-pixel))] font-medium text-white shadow-[0_2px_4px_rgba(23,43,77,0.09)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary) enabled:hover:bg-(--color-hover) enabled:active:bg-(--color-hover) disabled:cursor-not-allowed disabled:text-[length:calc(18*var(--login-pixel))] lg:mt-[calc(52*var(--login-pixel))]"
              >
                {pending ? '로그인 중…' : complete ? '로그인 완료' : '로그인'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
