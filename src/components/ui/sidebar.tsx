'use client';

import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useState, createContext, useContext } from 'react';
import { NavLink } from 'react-router';

import { cn } from '@/lib/utils';

interface Links {
  label: string;
  href: string;
  icon: React.JSX.Element | React.ReactNode;
}

interface SidebarContextProps {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  animate: boolean;
}

const SidebarContext = createContext<SidebarContextProps | undefined>(
  undefined,
);

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
};

export const SidebarProvider = ({
  children,
  open: openProp,
  setOpen: setOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  const [openState, setOpenState] = useState(false);

  const open = openProp !== undefined ? openProp : openState;
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;

  return (
    <SidebarContext.Provider value={{ open, setOpen, animate: animate }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const Sidebar = ({
  children,
  open,
  setOpen,
  animate,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) => {
  return (
    <SidebarProvider open={open} setOpen={setOpen} animate={animate}>
      {children}
    </SidebarProvider>
  );
};

export const SidebarBody = (props: React.ComponentProps<typeof motion.div>) => {
  return (
    <>
      <DesktopSidebar {...props} />
      <MobileSidebar {...(props as React.ComponentProps<'div'>)} />
    </>
  );
};

export const DesktopSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<typeof motion.div>) => {
  const { open, setOpen, animate } = useSidebar();
  return (
    <>
      <motion.div
        className={cn(
          'h-full py-4 hidden md:flex md:flex-col bg-brand-canvas dark:bg-brand-dark-card shrink-0 overflow-hidden',
          className,
        )}
        animate={{
          width: animate ? (open ? '260px' : '72px') : '260px',
        }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        {...props}
      >
        {children}
      </motion.div>
    </>
  );
};

export const MobileSidebar = ({
  className,
  children,
  ...props
}: React.ComponentProps<'div'>) => {
  const { open, setOpen } = useSidebar();
  return (
    <>
      <div
        className={cn(
          'h-10 px-4 py-4 flex flex-row md:hidden  items-center justify-between bg-brand-canvas dark:bg-brand-dark-card w-full',
        )}
        {...props}
      >
        <div className="z-20 flex w-full justify-end">
          <button
            onClick={() => setOpen(!open)}
            aria-label="Toggle Menu"
            className="cursor-pointer text-neutral-800 dark:text-neutral-200"
          >
            <Menu />
          </button>
        </div>
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ x: '-100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0 }}
              transition={{
                duration: 0.3,
                ease: 'easeInOut',
              }}
              className={cn(
                'fixed h-full w-full inset-0 bg-white dark:bg-brand-dark-elevated p-10 z-[100] flex flex-col justify-between',
                className,
              )}
            >
              <button
                className="absolute right-10 top-10 z-50 cursor-pointer text-neutral-800 dark:text-neutral-200"
                onClick={() => setOpen(!open)}
                aria-label="Close Menu"
              >
                <X />
              </button>
              {children}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};

export const SidebarLink = ({
  link,
  className,
  ...props
}: {
  link: Links;
  className?: string;
}) => {
  const { open, animate } = useSidebar();
  return (
    <NavLink
      to={link.href}
      end={link.href === '/'} // specific to our router
      aria-label={link.label}
      title={!open ? link.label : undefined}
      className={({ isActive }) =>
        cn(
          'relative flex min-h-[44px] items-center gap-3 rounded-xl py-2.5 text-sm font-semibold tracking-tight transition-[transform,background-color,color,box-shadow,width,padding] duration-[200ms] ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          open
            ? 'w-full justify-start px-3.5'
            : 'mx-auto w-11 justify-center px-0',
          isActive
            ? 'bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/15 dark:text-blue-400'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white',
          className,
        )
      }
      {...(props as any)}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute left-0 top-1/2 h-1/2 w-0.5 -translate-y-1/2 rounded-r-full bg-brand-blue dark:bg-blue-400" />
          )}
          <div
            className={cn(
              'size-4.5 shrink-0 transition-colors duration-150',
              isActive
                ? 'text-brand-blue dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white',
            )}
          >
            {link.icon}
          </div>
          <motion.span
            animate={{
              display: animate
                ? open
                  ? 'inline-block'
                  : 'none'
                : 'inline-block',
              opacity: animate ? (open ? 1 : 0) : 1,
            }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="!m-0 inline-block flex-1 whitespace-pre !p-0"
          >
            {link.label}
          </motion.span>
        </>
      )}
    </NavLink>
  );
};
