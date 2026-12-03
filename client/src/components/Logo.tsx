export function Logo() {
  return (
    <span className="logo-mark" aria-hidden="true">
      <svg fill="none" viewBox="0 0 40 40">
        <defs>
          <linearGradient id="logo-gradient" x1="4" x2="36" y1="2" y2="38" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FF9364" />
            <stop offset="0.55" stopColor="#FF5D6C" />
            <stop offset="1" stopColor="#B47BFF" />
          </linearGradient>
        </defs>
        <rect fill="url(#logo-gradient)" height="36" rx="11" width="36" x="2" y="2" />
        <path
          d="M14.6 11.7h7.9l5.9 5.9v10.7H14.6V11.7Z"
          fill="rgba(255,255,255,0.94)"
        />
        <path d="M22.5 11.7v5.9h5.9" stroke="#FF7A5C" strokeLinejoin="round" strokeWidth="1.7" />
        <path
          d="M18.3 21.2h6.1M18.3 24.3h6.1M18.3 27.4h3.7"
          stroke="#FF5D6C"
          strokeLinecap="round"
          strokeWidth="1.7"
        />
      </svg>
    </span>
  );
}
