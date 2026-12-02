import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  children,
  className = '',
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center font-medium transition-colors rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-[#18181B] text-white hover:bg-[#27272A]',
    secondary: 'bg-white text-[#09090B] border border-[#E4E4E7] hover:bg-[#F4F4F5]',
    ghost: 'bg-transparent text-[#52525B] hover:text-[#09090B] hover:bg-[#F4F4F5]',
    danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
  };

  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-11 px-6 text-sm',
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <span className="inline-block w-4 h-4 mr-2 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : null}
      {children}
    </button>
  );
};

interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  rightElement?: React.ReactNode;
}

export const InputField: React.FC<InputFieldProps> = ({
  label,
  error,
  hint,
  rightElement,
  id,
  className = '',
  ...props
}) => {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-xs font-medium text-[#09090B]">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          className={`w-full h-10 px-3 text-sm bg-white text-[#09090B] placeholder:text-[#71717A] border rounded-[6px] transition-colors focus:outline-none focus:border-[#0F4C81] ${
            error ? 'border-[#B91C1C]' : 'border-[#E4E4E7]'
          } ${rightElement ? 'pr-10' : ''} ${className}`}
          {...props}
        />
        {rightElement && (
          <div className="absolute right-2.5 flex items-center">{rightElement}</div>
        )}
      </div>
      {error ? (
        <p className="text-xs text-[#B91C1C]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[#71717A]">{hint}</p>
      ) : null}
    </div>
  );
};

export type SemanticTone = 'success' | 'warning' | 'danger' | 'neutral';

export const StatusIndicator: React.FC<{ tone: SemanticTone; label: string }> = ({
  tone,
  label,
}) => {
  const styles: Record<SemanticTone, string> = {
    success: 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]',
    warning: 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]',
    danger: 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]',
    neutral: 'text-[#52525B] bg-[#F4F4F5] border-[#E4E4E7]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium border rounded-[4px] ${styles[tone]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="py-16 px-6 text-center bg-white border border-[#E4E4E7] rounded-[8px]">
    <h3 className="text-sm font-semibold text-[#09090B]">{title}</h3>
    <p className="mt-1 text-sm text-[#52525B] max-w-md mx-auto">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
