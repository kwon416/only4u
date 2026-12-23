import { useId } from "react";
import styles from "./post.module.css";

export type EnvelopeParts = {
  /** 닫힌 덮개와 봉인. 열 때 접힌다. */
  sealedFlap?: React.Ref<SVGGElement>;
  wax?: React.Ref<SVGGElement>;
};

/**
 * 겨울 우편 봉투(Figma 03·04). 닫힘은 덮개와 밀랍 봉인, 열림은 뒤로 젖힌 덮개를 그린다.
 * 열린 덮개는 y -85부터라 봉투 몸통 크기(318×186)를 기준으로 위로 넘쳐 보인다.
 */
export function Envelope({ open, ribbon = false, className, sealedFlap, wax }: { open: boolean; ribbon?: boolean; className?: string } & EnvelopeParts) {
  const paper = useId();
  return (
    <svg className={className ? `${styles.envelope} ${className}` : styles.envelope} viewBox="0 0 318 186" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={paper} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eed8a7" /><stop offset="1" stopColor="#d5b987" />
        </linearGradient>
      </defs>
      {open && (
        <g transform="translate(0 -85)">
          <path d="M1 87L95 10C100.333 5.33333 107 3 115 3H203C211 3 217.667 5.33333 223 10L317 87H1Z" fill="#C5A474" stroke="#AB875C" />
          <path d="M11 84L101 14C105.667 10 110.667 8 116 8H202C207.333 8 212.333 10 217 14L307 84" fill="none" strokeWidth="1.1" stroke="#E5C894" />
          <path d="M1 87H317" strokeWidth="1.2" stroke="#95734F" />
        </g>
      )}
      <rect x=".5" y=".5" width="317" height="185" rx="3" fill={`url(#${paper})`} stroke="#b69261" strokeOpacity=".7" />
      <path d="M1 184V2L159 115L317 2V184H1Z" fill="#E2C694" stroke="#C5A474" />
      <path d="M1 185L139 91C152.333 81 165.667 81 179 91L317 185H1Z" fill="#EBD3A2" stroke="#C8AA79" />
      <path d="M9 179L141 98C153 88.6667 165 88.6667 177 98L309 179" fill="none" strokeWidth="1.3" stroke="#F6E2BB" />
      {!open && (
        <g ref={sealedFlap} style={{ transformOrigin: "159px 1px" }}>
          <path d="M1 1H317L174 98C164 106 154 106 144 98L1 1Z" fill="#EAD1A1" stroke="#B89766" />
          <path d="M8 4L147 93C155 99.6667 163 99.6667 171 93L310 4" fill="none" strokeWidth="1.1" stroke="#F8E6BD" />
        </g>
      )}
      {ribbon && <path d="M1 94H317V107H1Z" fill="#a3262e" stroke="#7a1a22" strokeWidth=".6" />}
      {/* 우표 */}
      <g transform="rotate(5 272.7 48.2)">
        <rect x="246.2" y="17.2" width="53" height="62" fill="#f8ebcd" stroke="#af9266" strokeOpacity=".6" strokeDasharray="3 2" />
        <image href="/post/stamp.webp" x="250.2" y="21.2" width="45" height="54" preserveAspectRatio="xMidYMid slice" />
      </g>
      {/* 우편 소인 */}
      <g transform="translate(160 25)" fill="none" stroke="#953C36" strokeWidth="1.15" opacity=".63">
        <circle cx="27" cy="27" r="23" />
        <circle cx="27" cy="27" r="20" strokeDasharray="2 1.5" />
        <path d="M54 17C63 11 69 23 78 17C87 11 93 23 101 17M54 23C63 17 69 29 78 23C87 17 93 29 101 23M54 29C63 23 69 35 78 29C87 23 93 35 101 29M54 35C63 29 69 41 78 35C87 29 93 41 101 35" />
      </g>
      <text className={styles.postmark} x="187" y="56" textAnchor="middle" fill="#963f37" opacity=".77">24 XII</text>
      {!open && (
        <g ref={wax} style={{ transformOrigin: "159px 100px" }}>
          <g transform="translate(130 73)">
            <path d="M26 3C30.6667 1 35 1.66667 39 5C43 8.33333 46.6667 11 50 13C54 15.6667 55.3334 19.6667 54 25C56.6667 29.6667 56 34.6667 52 40C49.3334 44.6667 45.3334 47.3333 40 48C35.3334 52.6667 29.6667 54 23 52C17.6667 53.3333 13 51.6667 9.00002 47C3.66669 44.3333 1.66669 40.3333 3.00002 35C-0.333311 29.6667 2.21729e-05 24.6667 4.00002 20C5.33336 14.6667 8.66669 11 14 9C16.6667 6.33333 20.6667 4.33333 26 3Z" transform="translate(0 3)" fill="#352115" opacity=".3" />
            <path d="M26 3C30.6667 1 35 1.66667 39 5C43 8.33333 46.6667 11 50 13C54 15.6667 55.3334 19.6667 54 25C56.6667 29.6667 56 34.6667 52 40C49.3334 44.6667 45.3334 47.3333 40 48C35.3334 52.6667 29.6667 54 23 52C17.6667 53.3333 13 51.6667 9.00002 47C3.66669 44.3333 1.66669 40.3333 3.00002 35C-0.333311 29.6667 2.21729e-05 24.6667 4.00002 20C5.33336 14.6667 8.66669 11 14 9C16.6667 6.33333 20.6667 4.33333 26 3Z" fill="#822323" strokeWidth="1.4" stroke="#5E191A" />
            <circle cx="29" cy="27" r="19" fill="#973832" strokeWidth="1.2" stroke="#BD6353" />
            <circle cx="29" cy="27" r="16.5" fill="none" stroke="#5C211E" />
            <path d="M29 33V39M29 14L24 21H27L21 27H25L19 33H39L33 27H37L31 21H34L29 14Z" fill="none" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" stroke="#E8A18B" strokeOpacity=".86" />
          </g>
        </g>
      )}
    </svg>
  );
}
