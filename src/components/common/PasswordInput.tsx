import { forwardRef, useState, type InputHTMLAttributes } from "react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

/**
 * Drop-in replacement for <input type="password" ...>.
 * Adds a Show/Hide eye toggle without altering any validation,
 * controlled-state, or submission behaviour of the parent form.
 * Visibility state is local to each instance and always starts hidden.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ className = "", ...props }, ref) {
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative">
        <input
          {...props}
          ref={ref}
          type={visible ? "text" : "password"}
          className={`${className} pr-10`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          tabIndex={0}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:text-slate-600"
        >
          {visible ? (
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                d="M2.5 10s3-6 7.5-6c1.28 0 2.44.32 3.46.82M17.5 10s-1.06 2.12-3.02 3.7M6.4 6.4 3 3m14 14-3.4-3.4m-4.24-1.34a2 2 0 1 0 2.83-2.83"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                d="M2.5 10s3-6 7.5-6 7.5 6 7.5 6-3 6-7.5 6-7.5-6-7.5-6Z"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="10" cy="10" r="2" strokeWidth="1.5" />
            </svg>
          )}
        </button>
      </div>
    );
  }
);