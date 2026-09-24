import React from 'react';

type AtomoLogoProps = {
  className?: string;
};

export const AtomoLogo: React.FC<AtomoLogoProps> = ({ className }) => {
  return (
    <div
      role="img"
      aria-label="Atomo"
      className={`flex items-center gap-2.5 ${className ?? ''}`}
    >
      <img
        src="/atomo.png"
        alt=""
        aria-hidden="true"
        className="size-8 shrink-0 object-contain"
      />
      <span className="font-heading text-lg font-bold tracking-tight text-slate-900">
        Atomo<span className="text-[#1b55f5]">.</span>
      </span>
    </div>
  );
};
