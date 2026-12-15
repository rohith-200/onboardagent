// A drawn face for demo people. Colours and hair are picked from the id only, so they say nothing about the person.
const tints = [["#cfe8e3", "#0f766e"], ["#fde2b8", "#92400e"], ["#d9def7", "#3f4c9a"], ["#f6d5dc", "#9d2f4d"], ["#dcebc9", "#4b6b1f"]];
const hair = [
  "M12 23c0-10 5-14 12-14s12 4 12 14c-3-5-6-7-12-7s-9 2-12 7z",
  "M11 30c-2-14 4-21 13-21s15 7 13 21c-2-1-2-8-4-11-5 1-12 0-15-3-2 4-5 10-7 14z",
  "M12 22c-1-8 5-14 13-13 8 0 12 6 11 13-3-2-4-5-5-7-5 3-13 3-19 7z",
  "M13 21c-3-2-1-7 2-7 0-4 5-6 8-4 3-3 8-1 9 2 4 0 6 5 3 9-2-3-5-5-11-5s-9 2-11 5z",
];

export function Face({ id, size = 48 }: { id: string; size?: number }) {
  const n = [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7);
  const [bg, ink] = tints[n % tints.length];
  return (
    <svg className="face" width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false">
      <rect width="48" height="48" fill={bg} />
      <path d="M7 50c0-10 7-14 17-14s17 4 17 14z" fill={ink} />
      <circle cx="24" cy="25" r="12" fill="#fff" />
      <path d={hair[(n >>> 4) % hair.length]} fill={ink} />
      <g fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round"><path d="M20 25v1.2M28 25v1.2M20.5 30.5c2 2 5 2 7 0" /></g>
    </svg>
  );
}
