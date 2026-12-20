import { forwardRef, useId } from 'react';

/** Label + control + error/hint message. Works as <Input/> and <Select/> (pass `as="select"`). */
const Input = forwardRef(function Input(
  { label, error, hint, as: Component = 'input', className = '', children, ...props },
  ref
) {
  const id = useId();
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
          {label}
          {props.required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      <Component
        id={id}
        ref={ref}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`input ${error ? 'input-error' : ''}`}
        {...props}
      >
        {children}
      </Component>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
      {!error && hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
});

export default Input;
