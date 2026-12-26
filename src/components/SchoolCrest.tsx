import React from 'react';

interface SchoolCrestProps {
  className?: string;
}

export const SchoolCrest: React.FC<SchoolCrestProps> = ({ className = 'w-20 h-20' }) => {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Star Diamond College Crest"
    >
      {/* Outer double ring */}
      <circle cx="60" cy="60" r="56" stroke="#1e293b" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="50" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 2" />
      <circle cx="60" cy="60" r="39" stroke="#1e293b" strokeWidth="1.5" />

      {/* Circular text path */}
      <defs>
        <path
          id="crestTopArc"
          d="M 16,60 A 44,44 0 1,1 104,60"
        />
        <path
          id="crestBottomArc"
          d="M 104,60 A 44,44 0 1,1 16,60"
        />
      </defs>
      <text
        fill="#1e293b"
        fontSize="6.6"
        fontWeight="700"
        fontFamily="Arial, sans-serif"
        letterSpacing="0.8"
      >
        <textPath href="#crestTopArc" startOffset="50%" textAnchor="middle">
          STAR DIAMOND COLLEGE
        </textPath>
      </text>
      <text
        fill="#1e293b"
        fontSize="6"
        fontWeight="700"
        fontFamily="Arial, sans-serif"
        letterSpacing="1.2"
      >
        <textPath href="#crestBottomArc" startOffset="50%" textAnchor="middle">
          ONDO STATE
        </textPath>
      </text>

      {/* Laurel leaves left & right */}
      <path
        d="M28 74 C22 64 23 50 31 40"
        stroke="#1e293b"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M92 74 C98 64 97 50 89 40"
        stroke="#1e293b"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <g fill="#1e293b">
        <ellipse cx="25" cy="67" rx="3" ry="1.4" transform="rotate(-35 25 67)" />
        <ellipse cx="24" cy="59" rx="3" ry="1.4" transform="rotate(-20 24 59)" />
        <ellipse cx="25" cy="51" rx="3" ry="1.4" transform="rotate(-5 25 51)" />
        <ellipse cx="28" cy="44" rx="2.8" ry="1.3" transform="rotate(15 28 44)" />
        <ellipse cx="95" cy="67" rx="3" ry="1.4" transform="rotate(35 95 67)" />
        <ellipse cx="96" cy="59" rx="3" ry="1.4" transform="rotate(20 96 59)" />
        <ellipse cx="95" cy="51" rx="3" ry="1.4" transform="rotate(5 95 51)" />
        <ellipse cx="92" cy="44" rx="2.8" ry="1.3" transform="rotate(-15 92 44)" />
      </g>

      {/* Center shield */}
      <path
        d="M40 38 H80 V58 C80 71 60 82 60 82 C60 82 40 71 40 58 Z"
        stroke="#1e293b"
        strokeWidth="1.8"
        fill="#f8fafc"
      />

      {/* Faceted diamond */}
      <polygon
        points="60,44 70,54 60,67 50,54"
        fill="#1e293b"
      />
      <polygon
        points="60,44 65,54 55,54"
        fill="#ffffff"
        opacity="0.35"
      />
      <line x1="50" y1="54" x2="70" y2="54" stroke="#ffffff" strokeWidth="0.9" />
      <line x1="55" y1="54" x2="60" y2="67" stroke="#ffffff" strokeWidth="0.7" />
      <line x1="65" y1="54" x2="60" y2="67" stroke="#ffffff" strokeWidth="0.7" />

      {/* Five-point star above diamond */}
      <polygon
        points="60,30 61.6,34.4 66.2,34.5 62.5,37.2 63.8,41.6 60,39 56.2,41.6 57.5,37.2 53.8,34.5 58.4,34.4"
        fill="#1e293b"
      />

      {/* Open book / scroll banner at bottom */}
      <path
        d="M37 83 Q60 91 83 83 L80 90 Q60 97 40 90 Z"
        fill="#1e293b"
      />
      <text
        x="60"
        y="90"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="4.6"
        fontWeight="700"
        fontFamily="Arial, sans-serif"
      >
        DIAMOND FOREVER
      </text>
    </svg>
  );
};
