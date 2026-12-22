// AuthLink.tsx - link to the log in or sign up page that opens it as a
// diamond growing from the link itself.
import React from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { centreOf, changeThroughDiamond } from '../motion';

interface AuthLinkProps {
  to: '/login' | '/signup';
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}

export default function AuthLink({ to, className, onClick, children }: AuthLinkProps): React.ReactElement {
  const nav = useNavigate();
  const { pathname } = useLocation();

  function open(e: React.MouseEvent<HTMLAnchorElement>): void {
    onClick?.();
    // Leave "open in new tab" and links to the current page to the browser.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || pathname === to) return;
    e.preventDefault();
    changeThroughDiamond(centreOf(e.currentTarget), () => {
      flushSync(() => { nav(to); });
    });
  }

  return <Link to={to} className={className} onClick={open}>{children}</Link>;
}
