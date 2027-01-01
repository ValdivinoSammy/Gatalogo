import { useId } from "react";

export default function Gato() {
  const id = useId();
  const tinta = nome => "url(#" + id + nome + ")";
  return <svg viewBox="0 0 288 150" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={id+"pelo"} x2="0.25" y2="1">
        <stop stopColor="#8665ad"/><stop offset=".45" stopColor="#503b78"/><stop offset="1" stopColor="#281e48"/>
      </linearGradient>
      <linearGradient id={id+"iris"} x2="0" y2="1">
        <stop stopColor="#ce6636"/><stop offset=".7" stopColor="#ffc562"/><stop offset="1" stopColor="#fff5a1"/>
      </linearGradient>
      <linearGradient id={id+"cristal"} x2=".4" y2="1">
        <stop stopColor="#f3baff"/><stop offset=".45" stopColor="#ad62ea"/><stop offset="1" stopColor="#472395"/>
      </linearGradient>
    </defs>
    <g fill="currentColor" opacity=".17">
      <ellipse cx="95" cy="130" rx="73" ry="5"/>
      <ellipse className="g-sombra" cx="195" cy="130" rx="18" ry="3"/>
    </g>
    <g stroke="#302044" strokeWidth="2.3" fill={tinta("pelo")}>
      <g className="g-cauda">
        <path d="M65 122C24 133 10 103 15 79C20 56 42 57 35 77Q22 103 63 101Z"/>
        <path fill="#e6d7ff" d="M15 82C18 55 43 55 35 77L30 74 27 81 22 77Z"/>
        <path d="M18 95l12-3m-7 15 12-7" strokeWidth="5" stroke="#9672bb"/>
      </g>
      <path className="g-corpo" d="M44 126C22 117 36 68 72 67C112 64 123 93 132 111Q148 131 119 130H63Z"/>
      <path d="M47 119Q50 92 77 105Q89 111 80 118C98 113 105 131 90 131H63Q51 131 47 125"/>
      <path d="M94 104Q108 113 132 104L143 123Q143 130 134 130H109Z" fill="#e5d8fc"/>
      <g className="g-pata">
        <path d="M117 97Q140 94 161 105L158 124Q136 125 112 115"/>
        <path d="M153 104C167 97 178 108 174 117Q172 126 156 124L149 118 154 115 148 111Z" fill="#fff6ff"/>
        <path d="M172 114q-5 0-5 7m-4-6q-4 1-3 7" stroke="#9b80b8" strokeWidth="1.5" fill="none"/>
      </g>
      <path d="M93 91Q108 110 140 98L136 109Q103 124 93 91" fill="#c375eb"/>
      <path d="M102 114q23-11 30 5 4 12-10 12h-20q-14-5 0-17Z" fill="#fff6ff"/>
      <path d="M116 122q-4 3-2 8m9-7q-3 3-1 7" fill="none" stroke="#ae93ca" strokeWidth="1.6"/>
      <g className="g-sino">
        <circle cx="129" cy="111" r="7" fill={tinta("iris")}/>
        <path d="M129 114v4m-1-5h2" strokeWidth="2"/>
      </g>
      <g className="g-cabeca">
        <path d="M82 65C74 40 75 18 82 19Q93 21 111 38Q130 34 143 41C169 20 174 23 170 46L165 68Q168 77 172 80L166 81 170 86Q159 105 127 105Q94 106 78 87L84 85 76 80Z"/>
        <path fill="#f3a7c8" stroke="none" d="M86 55Q80 40 83 28Q94 33 103 44L96 45 98 49ZM151 45Q157 37 165 34L161 57 157 50 154 52Z"/>
        <path d="M108 42l6 10-2-12m25 0-2 12 8-10M87 67l12 4-13 1m78 0-6 3 6 1" fill="#352356" stroke="none"/>
        <path d="M92 88Q115 88 128 77Q140 87 162 88Q151 104 126 104Q102 104 92 88" fill="#fff3fc" stroke="none"/>
        <path fill="#ffe295" stroke="none" d="M126 41l3 9 7 3-7 2-3 8-3-8-8-2 8-3Z"/>
        {[111,148].map(x=><g key={x} className="g-olho">
          <ellipse cx={x} cy="72" rx="10" ry="12" fill={tinta("iris")}/>
          <g className="g-pupila" stroke="none">
            <ellipse cx={x+2} cy="72" rx="6.5" ry="9" fill="#20122e"/>
            <circle cx={x+4} cy="68" r="3" fill="white"/>
            <circle cx={x-1} cy="75" r="1.3" fill="#ffe3ff"/>
          </g>
        </g>)}
        <path d="M126 85h6l-3 3Z" fill="#de80a3" strokeWidth="1.5"/>
        <path d="M129 88q-2 8-7 3m7-3q2 8 7 3M99 84l-24-4m25 9-21 5m76-10 21-3m-22 8 19 4" fill="none" strokeWidth="1.6"/>
      </g>
    </g>
    <g className="g-rolar">
      <g className="g-salto">
        <g className="g-dado" stroke="#ffdc93" strokeWidth="1.2">
          <path d="M195 90l18 10v20l-18 10-18-10v-20Z" fill={tinta("cristal")}/>
          <path d="M195 96l14 22h-28Z" fill="#67329c"/>
          <path d="M177 100l18-4 18 4m-36 20 4-2 14 12 14-12 4 2m-18-30v6" fill="none"/>
          <text x="195" y="115" textAnchor="middle" fontSize="11" fontWeight="bold" stroke="none" fill="white">20</text>
        </g>
      </g>
    </g>
    <path className="g-estrelas" fill="#f5ae39" d="M207 44l3 9 7 3-7 2-3 10-3-10-7-2 7-3ZM240 38l2 5 5 2-5 2-2 6-2-6-5-2 5-2Z"/>
  </svg>;
}
