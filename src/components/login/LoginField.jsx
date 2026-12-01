import { useState } from 'react';

export default function LoginField({ id, label, error, className, type, ...inputProps }) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = type === 'password';
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="block text-[length:calc(15*var(--login-pixel))] leading-[calc(18*var(--login-pixel))]"
      >
        {label}
      </label>
      <div className="relative mt-[calc(7*var(--login-pixel))]">
        <input
          {...inputProps}
          id={id}
          type={isPassword && passwordVisible ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`workflow-control block h-[calc(47*var(--login-pixel))] w-full rounded-[calc(10*var(--login-pixel))] border border-[#e2e8f0] bg-white pl-[calc(15*var(--login-pixel))] text-[length:calc(16*var(--login-pixel))] font-medium text-[#64748b] placeholder:text-[#64748b] focus:border-[#0067ac] focus:ring-2 focus:ring-[#0067ac]/20 focus:outline-none disabled:opacity-60 enabled:aria-invalid:not-focus:border-[#dc2626]/60 ${isPassword ? 'pr-12' : 'pr-[calc(15*var(--login-pixel))]'}`}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={passwordVisible ? '비밀번호 숨기기' : '비밀번호 표시'}
            aria-controls={id}
            disabled={inputProps.disabled}
            onClick={() => setPasswordVisible((visible) => !visible)}
            className="workflow-control absolute inset-y-1 right-1 grid w-10 cursor-pointer place-items-center rounded-md text-[#64748b] focus-visible:outline-2 focus-visible:outline-[#0067ac] enabled:hover:text-[#0067ac] disabled:cursor-default disabled:opacity-60"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
            >
              {passwordVisible ? (
                <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A11 11 0 0 1 12 5c5 0 8.5 4.2 10 7a15.4 15.4 0 0 1-3.2 3.9M6.1 6.1A16 16 0 0 0 2 12c1.5 2.8 5 7 10 7a10 10 0 0 0 4.1-.9" />
              ) : (
                <>
                  <path d="M2 12c1.5-2.8 5-7 10-7s8.5 4.2 10 7c-1.5 2.8-5 7-10 7s-8.5-4.2-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        )}
      </div>
      {error && (
        <p
          id={errorId}
          className="workflow-feedback mt-[calc(4*var(--login-pixel))] text-[length:calc(14*var(--login-pixel))] text-[#dc2626]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
