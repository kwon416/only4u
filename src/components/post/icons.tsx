// Figma '크리스마스 우체국' 디자인의 아이콘. 경로는 원본 그대로이고 색만 글자색을 따른다. 모두 장식이다.
type Props = { className?: string };

export function StarMark({ className }: Props) {
  return (
    <svg className={className} width="9" height="9" viewBox="0 0 9 9" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M4.5 0.375L5.475 3.525L8.625 4.5L5.475 5.475L4.5 8.625L3.525 5.475L0.375 4.5L3.525 3.525L4.5 0.375Z" />
    </svg>
  );
}

export function MailIcon({ className }: Props) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2.3 5L9 10L15.7 5M2 4.5H16V13.5H2V4.5Z" />
    </svg>
  );
}

export function ArrowRight({ className }: Props) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 8H12M8 12L12 8L8 4" />
    </svg>
  );
}

export function ArrowLeft({ className }: Props) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M13 8H4M8 12L4 8L8 4" />
    </svg>
  );
}

export function AddPhotoIcon({ className }: Props) {
  return (
    <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6.11443 13.352L8.24907 11.4964L10.2903 13.8445L13.0932 11.0332L15.2481 13.1887M18.8176 3.71465L18.3991 9.70004M15.6157 6.49808L21.6011 6.91662M4.17858 5.1971L17.1469 6.10393L16.3098 18.0747L3.3415 17.1679L4.17858 5.1971Z" />
    </svg>
  );
}
