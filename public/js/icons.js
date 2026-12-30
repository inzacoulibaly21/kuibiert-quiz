/* ==========================================================================
   KUIBIERT QUIZ — Système d'icônes vectorielles nouvelle génération
   SVG duotone emerald/or, traits arrondis, dégradé néo-3D, 100 % hors ligne.
   Remplace automatiquement les pictogrammes emoji rendus dans l'interface.
   ========================================================================== */
window.KQIcons = (() => {
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    /* Microphone « nouvelle génération » : capsule studio à grille, arceau de suspension et ondes */
    mic: '<rect x="8.5" y="2.5" width="7" height="11" rx="3.5"/><path d="M10.5 5.2h3M10.5 8h3M10.5 10.8h3"/><path d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1"/><circle cx="5.5" cy="10.5" r="1"/><circle cx="18.5" cy="10.5" r="1"/><path d="M12 18v3M9 21h6"/><path d="M20.5 6.5a4 4 0 0 1 0 5.5"/>',
    micLive: '<rect x="8.5" y="2.5" width="7" height="11" rx="3.5"/><path d="M10.5 5.2h3M10.5 8h3M10.5 10.8h3"/><path d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1"/><circle cx="5.5" cy="10.5" r="1"/><circle cx="18.5" cy="10.5" r="1"/><path d="M12 18v3M9 21h6"/><path d="M20.5 5.5a5 5 0 0 1 0 7M22.2 3.5a7.5 7.5 0 0 1 0 11"/>',
    trophy: '<path d="M7 3h10v5a5 5 0 0 1-10 0V3Z"/><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3"/><path d="M12 13v5M8.5 21h7M10 18h4v3h-4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16.5 5.2a3.5 3.5 0 0 1 0 6.6M17.5 14.5a6 6 0 0 1 4 5.5"/>',
    brain: '<path d="M12 4.5a3.2 3.2 0 0 0-5.9-1.2A3.4 3.4 0 0 0 4 7.5a3.3 3.3 0 0 0-1 4.6 3.3 3.3 0 0 0 2.3 4.5A3.3 3.3 0 0 0 8.6 19a3.2 3.2 0 0 0 3.4-3V4.5Z"/><path d="M12 4.5a3.2 3.2 0 0 1 5.9-1.2A3.4 3.4 0 0 1 20 7.5a3.3 3.3 0 0 1 1 4.6 3.3 3.3 0 0 1-2.3 4.5A3.3 3.3 0 0 1 15.4 19 3.2 3.2 0 0 1 12 16V4.5Z"/><path d="M12 8v3M12 14v2"/>',
    book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22V4.5Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
    crescent: '<path d="M19.5 15A7.8 7.8 0 0 1 9 4.5a7.8 7.8 0 1 0 10.5 10.5Z"/><path d="m16.5 3 .7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"/>',
    mosque: '<path d="M4 21V10a8 8 0 0 1 16 0v11"/><path d="M9 21v-6a3 3 0 0 1 6 0v6M12 2v2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>',
    sound: '<path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute: '<path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="m16 9 5 6M21 9l-5 6"/>',
    install: '<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M12 7v8M9 12.5l3 3 3-3M10 18.5h4"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.7-8.95A6 6 0 0 1 18 9.5a4.25 4.25 0 0 1-.5 8.5H7Z"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    cross: '<path d="M6 6l12 12M18 6 6 18"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-2.5 7-2.5 8.5h17C20.5 15 18 14 18 8Z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    star: '<path d="m12 2.8 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.7l-5.8 3 1.1-6.5-4.7-4.6 6.5-.9L12 2.8Z"/>',
    sparkle: '<path d="M12 2.5 13.8 9l6.7 1.8L13.8 12.5 12 19.5l-1.8-7L3.5 10.8 10.2 9 12 2.5Z"/><path d="M19 17l.6 1.9 1.9.6-1.9.6L19 22l-.6-1.9-1.9-.6 1.9-.6L19 17Z"/>',
    fire: '<path d="M12 21a6 6 0 0 0 6-6c0-3.5-2-5.5-3-8-.5 2-1.5 3-2.5 3.5.5-3-1-6-3.5-8.5-.2 3.5-2 5-3 7.5A6 6 0 0 0 6 15a6 6 0 0 0 6 6Z"/>',
    shield: '<path d="M12 2.5 20 5.5v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10v-6l8-3Z"/><path d="m9 12 2 2 4-4"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/><circle cx="12" cy="15.7" r="1" fill="currentColor" stroke="none"/>',
    unlock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 7.5-1.8"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2.5 2.5M14.5 8.5 17 11"/>',
    gift: '<rect x="3" y="8.5" width="18" height="4" rx="1"/><path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8.5V21"/><path d="M12 8.5H8a2.5 2.5 0 1 1 0-5C11 3.5 12 8.5 12 8.5ZM12 8.5h4a2.5 2.5 0 1 0 0-5C13 3.5 12 8.5 12 8.5Z"/>',
    crown: '<path d="m3 17 1.8-10 4.7 4 2.5-6 2.5 6 4.7-4L21 17H3Z"/><path d="M4 20h16"/>',
    medal: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 14-2 7.5 5.5-2.5 5.5 2.5-2-7.5"/><path d="m12 6 .9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3L12 6Z"/>',
    chart: '<path d="M4 20V4M4 20h16"/><rect x="7" y="12" width="2.5" height="6" rx=".6"/><rect x="11.5" y="8" width="2.5" height="10" rx=".6"/><rect x="16" y="5" width="2.5" height="13" rx=".6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    document: '<path d="M6 2.5h8l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4A1.5 1.5 0 0 1 6.5 2.5Z"/><path d="M14 2.5V8h5M8.5 12h7M8.5 15.5h7"/>',
    clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2.5h6V4M9 10h6M9 14h6M9 18h4"/>',
    print: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/><circle cx="17.5" cy="11" r=".8" fill="currentColor" stroke="none"/>',
    send: '<path d="m21 3-9.5 18-2.2-7.3L2 11.5 21 3Z"/><path d="m9.3 13.7 5-5"/>',
    download: '<path d="M12 3v12M8 11l4 4 4-4"/><path d="M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17"/>',
    upload: '<path d="M12 16V4M8 8l4-4 4 4"/><path d="M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17"/>',
    video: '<rect x="2.5" y="6" width="14" height="12" rx="2.5"/><path d="m16.5 10.5 5-3v9l-5-3"/>',
    tv: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="3.5"/><circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.2" fill="currentColor" stroke="none"/>',
    swords: '<path d="m14 4 6 6-9 9-3-3 9-9M14 4 6 12M20 4l-3 3M4 20l3-3"/><path d="m5 5 3 3"/>',
    message: '<path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 20l1.9-5A7.5 7.5 0 1 1 20 11.5Z"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1.2 1 2h5c0-.8.3-1.5 1-2A6 6 0 0 0 12 3Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6 7l1 13a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 17 20l1-13M10 11v6M14 11v6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    warning: '<path d="M10.3 3.9 2.5 17.5A1.8 1.8 0 0 0 4.1 20h15.8a1.8 1.8 0 0 0 1.6-2.5L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4.5M12 17h.01"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.9.7c0 1.8-2.4 2.1-2.4 3.8M12 17h.01"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.2 6.2M20 4v7h-7"/>',
    link: '<path d="M10 13.5a4 4 0 0 0 6 .4l2.5-2.5a4 4 0 0 0-5.7-5.7l-1.4 1.4"/><path d="M14 10.5a4 4 0 0 0-6-.4L5.5 12.6a4 4 0 0 0 5.7 5.7l1.4-1.4"/>',
    school: '<path d="M12 3 2 8l10 5 10-5-10-5Z"/><path d="M6 10.5v5.5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5M22 8v7"/>',
    graduate: '<path d="M2 9l10-4 10 4-10 4L2 9Z"/><path d="M6 11v5c0 1.5 2.7 2.7 6 2.7s6-1.2 6-2.7v-5M22 9v6"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2.2-1 2.2-2.1 0-.6-.2-1-.6-1.4-.4-.4-.6-.8-.6-1.4 0-1.1.9-2.1 2.2-2.1H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="10.5" r=".9" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="7.5" r=".9" fill="currentColor" stroke="none"/>',
    atom: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)"/>',
    calculator: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M7 6.5h10v3H7z"/><path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" stroke-width="2.6"/>',
    flag: '<path d="M5 21V4M5 4c4-1.5 8 1.5 14 0v10c-6 1.5-10-1.5-14 0"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    wheel: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/><circle cx="12" cy="12" r="2.5"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 10-12h-7V2Z"/>',
    heart: '<path d="M12 20.5s-8-5-8-10.5a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 10.5-8 10.5Z"/>',
    dot: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none"/>',
    finish: '<path d="M4 21V4h12l-1.5 4L16 12H4"/><path d="M4 8h10.5M4 16H16"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><circle cx="16.5" cy="15" r="1" fill="currentColor" stroke="none"/>',
    gamepad: '<path d="M7 8h10a5 5 0 0 1 4.9 6l-.7 3.4A2.6 2.6 0 0 1 18.7 19c-1 0-1.8-.5-2.4-1.3L15 16H9l-1.3 1.7A2.6 2.6 0 0 1 5.3 19a2.6 2.6 0 0 1-2.5-1.6L2.1 14A5 5 0 0 1 7 8Z"/><path d="M7.5 11.5v3M6 13h3M15.5 12h.01M18 14h.01" stroke-width="2"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4" height="7" rx="2"/><rect x="17.5" y="13" width="4" height="7" rx="2"/>',
    bot: '<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M9 13h.01M15 13h.01M9.5 17h5M2 12h2M20 12h2"/>',
    leaf: '<path d="M20 4C9 4 4 9 4 16a4 4 0 0 0 4 4c7 0 12-5 12-16Z"/><path d="M4 20c3-5 7-8 12-10"/>',
    plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0V8ZM12 17v4"/>',
    box: '<path d="m12 2.5 9 5v9l-9 5-9-5v-9l9-5Z"/><path d="M3 7.5 12 12l9-4.5M12 12v9.5"/>',
    coffee: '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z"/><path d="M17 10.5h2a2.5 2.5 0 0 1 0 5h-2M7 3v3M11 3v3M15 3v3"/>',
    clap: '<path d="M12 3v3M7 5l1.5 2.5M17 5l-1.5 2.5M4 10l3 1M20 10l-3 1"/><path d="M7 13a5 5 0 0 0 10 0V9.5a1.5 1.5 0 0 0-3 0v1M14 10.5v1.5a1.5 1.5 0 0 1-3 0V10"/>',
    dance: '<circle cx="13" cy="4.5" r="2"/><path d="M13 6.5 10 12l4 2-1 7M10 12l-4 2 2 4M14 8l4-1 2 3M12 19l-3 2"/>',
    tie: '<path d="M9 3h6l-1 4 2 3-3.5 3L9 10l2-3-2-4Z"/><path d="M10.5 13h3l1 8h-5l1-8Z"/>',
    gesture: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8l4 4-4 4"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" stroke-width="2"/>',
    infinity: '<path d="M7.5 9a3 3 0 1 0 0 6c2.5 0 3.5-6 6-6a3 3 0 1 1 0 6c-2.5 0-3.5-6-6-6Z"/>',
    hearthand: '<path d="M12 19s-6-3.6-6-7.5a3.4 3.4 0 0 1 6-2.1 3.4 3.4 0 0 1 6 2.1C18 15.4 12 19 12 19Z"/><path d="M4 20h4M16 20h4"/>',
    lion: '<circle cx="12" cy="12" r="5"/><path d="M12 2v3M5 5l2 2M19 5l-2 2M2 12h3M19 12h3M5 19l2-2M19 19l-2-2M9 12h.01M15 12h.01M10 15a3 3 0 0 0 4 0"/>',
    elephant: '<path d="M5 19v-6a7 7 0 0 1 14 0v4a2 2 0 0 1-4 0v-2"/><path d="M19 11c2 0 3 1.5 3 3.5S21 19 19 19M8 19v-3M9 9h.01"/>',
    eagle: '<path d="M3 8c4 0 6 2 9 5 3-3 5-5 9-5-1 4-3 6-6 7l-3 5-3-5C6 14 4 12 3 8Z"/><path d="M12 13v7"/>',
    crocodile: '<path d="M3 14c3-5 9-6 13-3l5 2-4 2-4-1-3 3H5l-2-3Z"/><path d="M6 11.5 7 9M10 10l1-2.5M14 11l1-2"/>',
    football: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10l4-3ZM12 3v4M20.5 9.5 16 10M18 19l-3.5-4.5M6 19l3.5-4.5M3.5 9.5 8 10"/>',
    scale: '<path d="M12 3v18M5 21h14M6 7h12M6 7 3.5 13a2.5 2.5 0 0 0 5 0L6 7ZM18 7l-2.5 6a2.5 2.5 0 0 0 5 0L18 7Z"/>',
    pharmacy: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>',
    pot: '<path d="M4 11h16v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-4Z"/><path d="M2 11h2M20 11h2M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3"/>',
    ruler: '<path d="M3 15 15 3l6 6L9 21l-6-6Z"/><path d="m9 9 2 2M12 6l2 2M6 12l2 2"/>',
    receipt: '<path d="M5 3h14v18l-2.3-1.5L14.3 21l-2.3-1.5L9.7 21l-2.3-1.5L5 21V3Z"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/>',
    laptop: '<rect x="4" y="4" width="16" height="12" rx="2"/><path d="M2 19h20"/>',
    monitor: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 16.5v4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>',
    play: '<path d="M8 5.5 19 12 8 18.5V5.5Z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    square: '<rect x="4.5" y="4.5" width="15" height="15" rx="3"/>',
    up: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
    down: '<path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/>'
  };
  const DUO = new Set(['trophy','star','sparkle','fire','shield','gift','crown','medal','heart','bolt','bulb','wheel','crescent','install','cloud','sparkle']);
  const M = {
    '🏠':'home','⌂':'home','🔊':'sound','🔇':'mute','🌙':'moon','🎯':'target','🎤':'mic','🎙':'mic','🏆':'trophy','🥇':'medal','🥈':'medal','🥉':'medal','🏅':'medal',
    '👤':'user','👨':'user','👩':'user','👧':'user','👥':'users','🤝':'users','👔':'tie','🕺':'dance',
    '🧠':'brain','📚':'book','📖':'book','📘':'book','📄':'document','📝':'document','✏':'document','📋':'clipboard','🧾':'receipt',
    '🌙':'moon','☀':'sun','☪':'crescent','🕌':'mosque','🕋':'mosque','⚙':'settings','🔊':'sound','🔇':'mute',
    '📲':'install','📱':'install','☁':'cloud','✓':'check','✅':'check','✗':'cross','✕':'cross','❌':'cross','🚫':'cross',
    '🗳':'document','🔔':'bell','⭐':'star','★':'star','☆':'star','✨':'sparkle','✦':'sparkle','💫':'sparkle','🌟':'sparkle','🔥':'fire',
    '🛡':'shield','🔐':'lock','🔒':'lock','🔓':'unlock','🔑':'key','🎁':'gift','👑':'crown','📊':'chart','📈':'chart',
    '🌐':'globe','🌍':'globe','🖨':'print','📤':'send','📥':'download','📦':'box','📂':'box','💾':'download',
    '🎥':'video','📺':'tv','🎬':'video','🎵':'music','🎧':'headphones','🎲':'dice','⚔':'swords','💬':'message',
    '💡':'bulb','➕':'plus','🗑':'trash','🔍':'search','🔎':'search','👁':'eye','⚠':'warning','❓':'question','🔄':'refresh','🔁':'refresh',
    '🔗':'link','🏫':'school','🎓':'graduate','🎨':'palette','🔬':'atom','🧮':'calculator','🚩':'flag','🇨🇮':'flag',
    '🗺':'map','🧭':'compass','🎡':'wheel','⚡':'bolt','💎':'star','💕':'heart','💞':'heart','💑':'heart','❤':'heart','🟢':'dot',
    '🔴':'dot','🟡':'dot','🟨':'dot','🟩':'dot','🏁':'finish','🪙':'wallet','💰':'wallet','🎫':'ticket','📌':'pin',
    '🎮':'gamepad','🤖':'bot','🌱':'leaf','🔌':'plug','🗣':'message','🎉':'sparkle','💪':'fire','🚀':'rocket',
    '🦁':'lion','🐘':'elephant','🦅':'eagle','🐊':'crocodile','⚽':'football','⚖':'scale','🩺':'pharmacy','🍲':'pot',
    '📐':'ruler','💻':'laptop','🖥':'monitor','👏':'clap','🌈':'palette','🧸':'heart','🏛':'school','🏘':'home',
    '🎭':'palette','🔤':'book','🎓':'graduate','📰':'document','✍':'document','🎯':'target','🎪':'wheel','🎊':'sparkle',
    '🧩':'puzzle','🧭':'compass','🗳':'document','🔔':'bell','⛶':'monitor','😄':'smile','🟢':'dot','🤖':'bot',
    'ℹ':'info','⏱':'clock','⏰':'clock','⏹':'stop','▶':'play','▼':'down','⬆':'up','⬇':'download','⬜':'square'
  };
  // Icônes dédiées pour les entrées sans équivalent direct
  P.rocket = '<path d="M12 2c3 3.5 4.5 8 4.5 12l-4.5 3-4.5-3C7.5 10 9 5.5 12 2Z"/><circle cx="12" cy="10" r="1.8"/><path d="M7.5 14 4 17v3l3.5-1.5M16.5 14 20 17v3l-3.5-1.5M10.5 19.5 12 22l1.5-2.5"/>';
  P.ticket = '<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6V7Z"/><path d="M11 7v10" stroke-dasharray="2 2.5"/>';
  P.pin = '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/>';
  P.dna = '<path d="M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/><path d="M8.5 6h7M7.8 9h8.4M7.8 15h8.4M8.5 18h7"/>';
  P.puzzle = '<path d="M10 4a2 2 0 1 1 4 0v1h4a1 1 0 0 1 1 1v4h-1a2 2 0 1 0 0 4h1v4a1 1 0 0 1-1 1h-4v-1a2 2 0 1 0-4 0v1H6a1 1 0 0 1-1-1v-4h1a2 2 0 1 0 0-4H5V6a1 1 0 0 1 1-1h4V4Z"/>';

  for (const k of Object.keys(M)) {
    if (!P[M[k]]) delete M[k];
    else if (!k.includes('\uFE0F')) M[k + '\uFE0F'] = M[k];
  }
  // Pictogrammes des 21 nouveaux domaines et catégories (SVG uniquement, aucun texte emoji)
  Object.assign(M, {
    '🏙':'home','🏙️':'home','🗣':'mic','🗣️':'mic','☪️':'crescent','🕊':'crescent','🕊️':'crescent',
    '📜':'document','🏔':'map','🏔️':'map','🔤':'document','🚀':'bolt','🫀':'heart','🦁':'star',
    '🍽':'box','🍽️':'box','🏢':'shield','🕰':'chart','🕰️':'chart','📖':'book','🎭':'palette',
    '🧬':'dna','🧬️':'dna'
  });
  const keys = Object.keys(M).sort((a, b) => b.length - a.length);
  const RX = new RegExp(keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  let defsAdded = false;

  function defs() {
    if (defsAdded) return;
    defsAdded = true;
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('aria-hidden', 'true');
    s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    s.innerHTML = '<defs><linearGradient id="kq-ico-grad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#10b981"/><stop offset="55%" stop-color="#34d399"/>' +
      '<stop offset="100%" stop-color="#f5b841"/></linearGradient></defs>';
    (document.body || document.documentElement).appendChild(s);
  }

  function svg(name, cls = '') {
    const d = P[name] || P.star;
    const fill = DUO.has(name) ? '<g fill="url(#kq-ico-grad)" fill-opacity=".24" stroke="none">' + d + '</g>' : '';
    return '<svg class="kq-ico ' + cls + '" data-ico="' + name + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      fill + '<g fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' + d + '</g></svg>';
  }

  // Ne convertir que les nœuds texte : jamais à l'intérieur d'une balise ou
  // d'une valeur d'attribut (data-id="🦁", value="...", aria-label="..."),
  // sinon le SVG injecté casse le HTML et détruit la mise en page mobile.
  const TAG = /<[^>]*>/g;
  function replaceText(text) {
    RX.lastIndex = 0;
    return text.replace(RX, m => svg(M[m]));
  }
  function replace(html) {
    if (typeof html !== 'string' || !RX.test(html)) return html;
    RX.lastIndex = 0;
    defs();
    let out = '', last = 0, m;
    TAG.lastIndex = 0;
    while ((m = TAG.exec(html))) {
      out += replaceText(html.slice(last, m.index)) + m[0];
      last = m.index + m[0].length;
    }
    return out + replaceText(html.slice(last));
  }

  function upgradeStatic() {
    defs();
    document.querySelectorAll('#btn-install,#btn-sound,#btn-theme,#btn-settings,.nav-item span,.icon-btn').forEach(el => {
      RX.lastIndex = 0;
      if (RX.test(el.textContent)) {
        RX.lastIndex = 0;
        el.innerHTML = el.textContent.replace(RX, m => svg(M[m]));
      }
    });
    // Remplace les icônes restantes dans les éléments dont le texte est un seul pictogramme
    document.querySelectorAll('button,span,div,p,small,li,h1,h2,h3,h4').forEach(el => {
      if (el.children.length) return;
      const t = el.textContent.trim();
      if (!t || t.length > 4) return;
      RX.lastIndex = 0;
      const m = RX.exec(t);
      if (m && m[0] === t) el.innerHTML = svg(M[m[0]]);
    });
  }

  // Interception légère de innerHTML : modernise automatiquement les vues dynamiques
  let installing = false;
  function install() {
    if (installing) return;
    installing = true;
    const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (desc && desc.set) {
      Object.defineProperty(Element.prototype, 'innerHTML', {
        configurable: true,
        get() { return desc.get.call(this); },
        set(v) { desc.set.call(this, replace(String(v))); }
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', upgradeStatic);
    else upgradeStatic();
  }
  install();
  return { svg, replace, upgradeStatic, names: Object.keys(P), map: M };
})();
