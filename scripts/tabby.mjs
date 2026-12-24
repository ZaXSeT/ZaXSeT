// Small, hand-drawn tabby in side view. The head and eyes keep their position
// while front and back paws move in opposite phases.
export const tabby=`<g class="direction">
<g transform="translate(-39 -51) scale(3)" shape-rendering="crispEdges">
  <g class="stepB" fill="#bf612d"><path d="M11 12h3v4h1v1h-4zM18 12h3v4h1v1h-4z"/></g>
  <g class="body">
    <g class="tail"><path fill="#e4873f" d="M9 9h-3V7H5V3H4V2H1v1H0v3h1v3h2v2h2v1h5z"/><path fill="#934127" d="M2 7h3v2H2zM5 10h2v2H5z"/><path fill="#ffe3a6" d="M1 2h3v1h1v2H0V3h1z"/></g>
    <path fill="#ffad54" d="M7 8h2V7h11v2h2v4h-2v1H7z"/>
    <path fill="#d1662d" d="M10 7h2v3h-2zM14 7h2v2h-2zM7 10h2v2H7z"/>
    <path fill="#ffe5b3" d="M12 12h10v2H12z"/>
    <path fill="#ffaf55" d="M16 1h1v1h1v1h2V2h1V1h1V0h1v4h1v1h1v3h1v2h-2v1h-2v1h-4v-1h-2v-1h-1V4h1z"/>
    <path fill="#e76e39" d="M16 3h1v1h1v1h-2zM21 3h1V2h1v2h-2zM18 3h2v2h-2z"/>
    <path fill="#ffe8bf" d="M22 8h4v2h-2v1h-2v1h-4v-1h2v-1h2z"/>
    <path fill="#201e2a" d="M22 6h1v2h-1zM25 8h1v1h-1z"/>
    <path fill="#0b1220" d="M14 5h1V3h1V2h2v2h-1v2h1v4h-4V6h-1V5z"/>
    <path fill="#47536b" d="M14 5h1V3h1V2h1v2h-1v2h-2zM15 7h2v2h-2z"/>
  </g>
  <g class="stepA">
    <path fill="#f39847" d="M7 12h4v4h1v1H7zM16 12h3v4h1v1h-4z"/>
    <path fill="#ffe7bf" d="M7 16h5v1H7zM16 16h4v1h-4z"/>
  </g>
</g>
<g transform="translate(59 -30)"><g class="fly">
  <circle r="16" fill="url(#glow)"/><path fill="#fff7bc" d="M0 -8Q1 -1 7 0Q1 1 0 8Q-1 1 -7 0Q-1 -1 0 -8"/>
  <circle cx="-11" cy="5" r="1.6" fill="#ffb562"/><circle cx="-18" cy="7" r="1.2" fill="#ffca73"/>
</g></g>
</g>`
