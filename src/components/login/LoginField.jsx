import { useState } from 'react';
import passwordHideIcon from '@/assets/login/password-hide.svg';
import passwordShowIcon from '@/assets/login/password-show.svg';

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
          className={`workflow-control block h-[calc(47*var(--login-pixel))] w-full rounded-[calc(10*var(--login-pixel))] border border-(--color-border) bg-(--color-surface) pl-[calc(15*var(--login-pixel))] text-[length:calc(16*var(--login-pixel))] font-medium text-(color:--color-body) placeholder:text-(color:--color-sub-text) focus:border-(--color-focus) focus:ring-2 focus:ring-(--color-focus)/25 focus:outline-none disabled:opacity-60 enabled:aria-invalid:not-focus:border-[#dc2626]/60 ${isPassword ? 'pr-12' : 'pr-[calc(15*var(--login-pixel))]'}`}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={passwordVisible ? '비밀번호 숨기기' : '비밀번호 표시'}
            aria-controls={id}
            disabled={inputProps.disabled}
            onClick={() => setPasswordVisible((visible) => !visible)}
            className="workflow-control absolute top-[calc(3*var(--login-pixel))] right-[calc(5*var(--login-pixel))] grid h-[calc(39*var(--login-pixel))] w-[calc(40*var(--login-pixel))] cursor-pointer place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-(--color-primary) enabled:hover:bg-(--color-surface-hover) disabled:cursor-default disabled:opacity-60"
          >
            <img
              src={passwordVisible ? passwordHideIcon : passwordShowIcon}
              alt=""
              width={20}
              height={20}
              className="h-auto w-[calc(20*var(--login-pixel))]"
            />
          </button>
        )}
      </div>
      {error && (
        <p
          id={errorId}
          className="workflow-feedback mt-[calc(4*var(--login-pixel))] text-[length:calc(14*var(--login-pixel))] leading-[calc(21*var(--login-pixel))] text-[#dc2626]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
