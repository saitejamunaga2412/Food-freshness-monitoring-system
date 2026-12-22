import React from 'react';

const BrandLogo = ({ light = false, size = 'md' }) => {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 38 : 32;
  const textColor = light ? 'var(--text-on-dark)' : 'var(--text-charcoal)';
  const subColor = light ? 'var(--text-on-dark-muted)' : 'var(--text-muted)';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="36"
          height="36"
          rx="10"
          fill={light ? 'rgba(255,255,255,0.12)' : '#122d22'}
        />
        <path
          d="M11 23C11 16.5 16 11.5 24 11C24 19 19 24.5 12.5 24.5C11.9 24.5 11.4 24.4 11 24.3V23Z"
          fill="#226b47"
          stroke="#e6f2eb"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 23.5C15.5 20.5 18.5 17.5 21.5 14"
          stroke="#faf8f3"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="24" cy="11" r="2" fill="#b48534" />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: size === 'sm' ? '1.05rem' : '1.22rem',
            color: textColor,
            letterSpacing: '-0.02em'
          }}
        >
          FreshDetect
        </span>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: subColor
          }}
        >
          Quality Intelligence
        </span>
      </div>
    </div>
  );
};

export default BrandLogo;
