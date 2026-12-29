export function PigArt({ size = 132 }: { size?: number }) {
  return (
    <svg className="pig-art" width={size} height={size} viewBox="0 0 140 140" aria-hidden="true">
      <defs>
        <radialGradient id="pig-body" cx=".36" cy=".28" r=".85"><stop offset="0" stopColor="#FFE3EC" /><stop offset=".55" stopColor="#F7B3CB" /><stop offset="1" stopColor="#DE86AC" /></radialGradient>
        <radialGradient id="pig-coin" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#FFF0D6" /><stop offset="1" stopColor="#F3B37C" /></radialGradient>
      </defs>
      <ellipse cx="70" cy="126" rx="44" ry="7" fill="#CDB9EC" opacity=".5" />
      <g className="pig-coin"><circle cx="72" cy="17" r="13" fill="url(#pig-coin)" /><circle cx="72" cy="17" r="8.5" fill="none" stroke="#E39A5D" strokeWidth="2" /></g>
      <rect x="42" y="104" width="15" height="20" rx="7" fill="#DE86AC" /><rect x="84" y="104" width="15" height="20" rx="7" fill="#DE86AC" />
      <path d="M36 54l4-20 21 12zM104 54l-4-20-21 12z" fill="#E58BB0" strokeLinejoin="round" stroke="#E58BB0" strokeWidth="5" />
      <ellipse cx="70" cy="79" rx="46" ry="39" fill="url(#pig-body)" />
      <rect x="58" y="42.500" width="24" height="5" rx="2.500" fill="#B95B87" />
      <ellipse cx="70" cy="86" rx="17" ry="12" fill="#EC98B8" /><circle cx="64" cy="86" r="3" fill="#A24C77" /><circle cx="76" cy="86" r="3" fill="#A24C77" />
      <circle cx="51" cy="70" r="4.500" fill="#3B2A52" /><circle cx="89" cy="70" r="4.500" fill="#3B2A52" /><circle cx="52.500" cy="68.500" r="1.500" fill="#fff" /><circle cx="90.500" cy="68.500" r="1.500" fill="#fff" />
    </svg>
  )
}
