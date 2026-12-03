import { Moon, Sun } from 'lucide-react';
import { GitHubIcon } from './GitHubIcon';
import { Logo } from './Logo';
import { REPO_URL } from '../constants';
import type { Theme } from '../hooks/useTheme';

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export function Header({ theme, onToggleTheme }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a className="brand" href="/" aria-label="PDF Merger home">
          <Logo />
          <span className="brand-text">
            PDF <span>Merger</span>
          </span>
        </a>

        <div className="header-actions">
          <span className="local-badge">
            <span className="pulse-dot" aria-hidden="true" />
            Local-first
          </span>
          <a
            className="header-link"
            href={REPO_URL}
            rel="noreferrer"
            target="_blank"
            title="View the source on GitHub"
          >
            <GitHubIcon size={17} />
            <span>GitHub</span>
          </a>
          <button
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="icon-button theme-toggle"
            onClick={onToggleTheme}
            type="button"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}
