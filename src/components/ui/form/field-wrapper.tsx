import * as React from 'react';
import { type FieldError } from 'react-hook-form';

import { Error } from './error';
import { Label } from './label';

type FieldWrapperProps = {
  label?: string;
  className?: string;
  children: React.ReactNode;
  error?: FieldError | undefined;
};

export type FieldWrapperPassThroughProps = Omit<
  FieldWrapperProps,
  'className' | 'children'
>;

export const FieldWrapper = (props: FieldWrapperProps) => {
  const { label, error, children } = props;
  let formattedLabel: React.ReactNode = label;
  if (label && label.includes('*')) {
    const parts = label.split('*');
    formattedLabel = (
      <>
        {parts[0]}
        <span className="text-red-500">*</span>
        {parts.slice(1).join('*')}
      </>
    );
  }

  return (
    <div>
      <Label>
        {formattedLabel}
        <div className="mt-1">{children}</div>
      </Label>
      <Error errorMessage={error?.message} />
    </div>
  );
};
