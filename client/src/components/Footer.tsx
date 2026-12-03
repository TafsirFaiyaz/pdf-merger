import { AUTHOR_NAME, AUTHOR_URL, REPO_URL } from '../constants';
import { GitHubIcon } from './GitHubIcon';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <span>Local-first document merging. No accounts, no cloud.</span>
        <span>
          Built by{' '}
          <a href={AUTHOR_URL} rel="noreferrer" target="_blank">
            {AUTHOR_NAME}
          </a>
          <span className="footer-separator">·</span>
          <a href={REPO_URL} rel="noreferrer" target="_blank">
            <GitHubIcon size={13} /> Source
          </a>
        </span>
      </div>
    </footer>
  );
}
