export const REGION = 'asia-south1';

export const APP_NAME = 'TrackerBuddy';
export const TOG_APP_NAME = 'TOGtracker';
export const BACKUP_PREFIX = 'TrackerBuddy_Backup_';
export const TOG_BACKUP_PREFIX = 'TOG_Backup_';

export const COLLECTIONS = {
    USERS: 'users',
    TEAMS: 'teams',
    MEMBER_SUMMARIES: 'member_summaries',
    CONFIG: 'config',
    APP_CONFIG: 'app_config',
    PRO_WHITELIST: 'pro_whitelist'
};

export const USER_ROLES = {
    STANDARD: 'standard',
    PRO: 'pro',
    CO_ADMIN: 'co-admin'
};

export const TEAM_ROLES = {
    ADMIN: 'admin',
    MEMBER: 'member'
};

export const LEAVE_DAY_TYPES = {
    FULL: 'full',
    HALF: 'half'
};

export const VIEW_MODES = {
    MONTH: 'month',
    DAY: 'day'
};

export const ACTION_TYPES = {
    SAVE_NOTE: 'SAVE_NOTE',
    ADD_SLOT: 'ADD_SLOT',
    UPDATE_ACTIVITY_TEXT: 'UPDATE_ACTIVITY_TEXT',
    UPDATE_TIME: 'UPDATE_TIME'
};

export const COLOR_MAP = {
    '#ef4444': 'Red',
    '#f97316': 'Orange',
    '#eab308': 'Yellow',
    '#84cc16': 'Lime',
    '#22c55e': 'Green',
    '#14b8a6': 'Teal',
    '#06b6d4': 'Cyan',
    '#3b82f6': 'Blue',
    '#8b5cf6': 'Violet',
    '#d946ef': 'Fuchsia',
    '#ec4899': 'Pink',
    '#78716c': 'Gray'
};

export const DEFAULT_TIME_SLOTS = {
    START_HOUR: 8,
    END_HOUR: 18
};

export const LONG_PRESS_DURATION = 500;

export const NOTIFICATION_TIMEOUT = 3000;

// Industry standard capping limit for half-day leave total hours
export const HALF_DAY_CAPPING_MAX_HOURS = 5.2;

export const LOCAL_STORAGE_KEYS = {
    SESSION_MODE: 'sessionMode',
    GUEST_USER_DATA: 'guestUserData',
    THEME: 'theme',
    APP_LANGUAGE: 'appLanguage',
    REAL_TIME_UPDATES: 'realTimeUpdates',
    LAST_SYNC_TIME: 'lastSyncTime',
    LAST_VIEW_MODE: 'lastViewMode',
    LAST_TRACKER_VIEW: 'lastTrackerView',
    TOG_DATA: 'tog_tracker_v1',
    HAS_SEEN_LEAVE_HELP: 'tb_has_seen_leave_help',
    HAS_SEEN_PLUS_TOOLTIP: 'tb_has_seen_plus_tooltip',
    HAS_SEEN_TOG_HELP: 'tb_has_seen_tog_help',
    DEFAULT_START_HOUR: 'tb_default_start_hour',
    DEFAULT_END_HOUR: 'tb_default_end_hour'
};

export const NOTIFICATION_SHAPE = 'rounded-full';

export const AVATAR_GRADIENTS = [
    'linear-gradient(135deg, #6366F1 0%, #A855F7 100%)',   // Indigo -> Purple
    'linear-gradient(135deg, #EC4899 0%, #F43F5E 100%)',   // Pink -> Rose
    'linear-gradient(135deg, #3B82F6 0%, #2DD4BF 100%)',   // Blue -> Teal
    'linear-gradient(135deg, #F59E0B 0%, #EF4444 100%)',   // Amber -> Red
    'linear-gradient(135deg, #10B981 0%, #06B6D4 100%)',   // Emerald -> Cyan
    'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)',   // Violet -> Pink
    'linear-gradient(135deg, #F97316 0%, #FBBF24 100%)',   // Orange -> Amber
    'linear-gradient(135deg, #06B6D4 0%, #3B82F6 100%)',   // Cyan -> Blue
    'linear-gradient(135deg, #14B8A6 0%, #10B981 100%)',   // Teal -> Emerald
    'linear-gradient(135deg, #A855F7 0%, #6366F1 100%)',   // Purple -> Indigo
    'linear-gradient(135deg, #D946EF 0%, #8B5CF6 100%)',   // Fuchsia -> Violet
    'linear-gradient(135deg, #0284C7 0%, #2563EB 100%)',   // Sky -> Blue
    'linear-gradient(135deg, #EA580C 0%, #DC2626 100%)',   // Dark Orange -> Crimson
    'linear-gradient(135deg, #059669 0%, #0D9488 100%)',   // Deep Emerald -> Deep Teal
    'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',   // Deep Violet -> Deep Indigo
    'linear-gradient(135deg, #E11D48 0%, #9333EA 100%)'    // Rose -> Purple
];

export function getUserAvatarGradient(seed) {
    const specs = generateAvatarSpecs(seed, 'U');
    return specs.gradient;
}

/**
 * High-Entropy Multi-Word Hash Generator
 * Produces over 10^15 (Quadrillion) unique deterministic states
 */
function hashAvatarSeed(seed) {
    const str = String(seed || 'guest');
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57, h3 = 0x811c9dc5, h4 = 0x9e3779b9;
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ (ch << 3), 1597334677);
        h3 = Math.imul(h3 ^ (ch << 7), 380140103);
        h4 = Math.imul(h4 ^ (ch << 11), 2246822507);
    }
    h1 = (h1 ^ (h1 >>> 16)) >>> 0;
    h2 = (h2 ^ (h2 >>> 13)) >>> 0;
    h3 = (h3 ^ (h3 >>> 15)) >>> 0;
    h4 = (h4 ^ (h4 >>> 14)) >>> 0;
    return { h1, h2, h3, h4 };
}

export function generateAvatarSpecs(seed, initial = 'U') {
    const { h1, h2, h3, h4 } = hashAvatarSeed(seed);
    const letter = (initial || 'U').charAt(0).toUpperCase();

    // Archetype 0 to 9: Cosmic Space, Cyber Matrix, Isometric Crystals, Solar Waves, Hex Lattice, Bauhaus, Constellations, Orbital Spheres, etc.
    const archetype = (h1 ^ h3) % 10;
    const angle = 110 + (h4 % 80);

    // Cosmic Space Archetypes (0, 1, 2)
    if (archetype === 0 || archetype === 1 || archetype === 2) {
        const spaceThemes = [
            { bg1: '#030712', bg2: '#0b0f19', neb1: '#4c1d95', neb2: '#1e1b4b', star: '#38bdf8', ring: '#a855f7' }, // Deep Nebula Indigo
            { bg1: '#020617', bg2: '#031726', neb1: '#0369a1', neb2: '#0c4a6e', star: '#67e8f9', ring: '#38bdf8' }, // Pulsar Cyan
            { bg1: '#090514', bg2: '#180728', neb1: '#701a75', neb2: '#4a044e', star: '#f472b6', ring: '#e879f9' }, // Supernova Violet/Magenta
            { bg1: '#030712', bg2: '#110c05', neb1: '#78350f', neb2: '#451a03', star: '#fbbf24', ring: '#f59e0b' }, // Solar Flare Amber
            { bg1: '#02100d', bg2: '#031f18', neb1: '#065f46', neb2: '#064e3b', star: '#34d399', ring: '#10b981' }  // Aurora Emerald
        ];
        const theme = spaceThemes[(h2 >> 2) % spaceThemes.length];
        return {
            archetype,
            hash: h1, h2, h3, h4,
            letter,
            color1: theme.bg1,
            color2: theme.neb1,
            color3: theme.star,
            nebula: theme.neb2,
            ringColor: theme.ring,
            angle,
            isCosmic: true,
            gradient: `linear-gradient(${angle}deg, ${theme.bg1} 0%, ${theme.neb1} 60%, ${theme.neb2} 100%)`
        };
    }

    // Colorful & Geometric & Cyber Archetypes (3 to 9)
    const hue1 = (h1 + (archetype * 36)) % 360;
    const hue2 = (hue1 + 35 + ((h2 >> 2) % 50)) % 360;
    const hue3 = (hue2 + 45 + ((h3 >> 4) % 60)) % 360;

    const sat1 = 78 + (h2 % 16);
    const light1 = 45 + ((h3 >> 2) % 12);
    const sat2 = 82 + ((h3 >> 5) % 15);
    const light2 = 48 + ((h4 >> 3) % 12);

    return {
        archetype,
        hash: h1, h2, h3, h4,
        letter,
        hue1, hue2, hue3,
        sat1, light1,
        sat2, light2,
        angle,
        isCosmic: false,
        color1: `hsl(${hue1}, ${sat1}%, ${light1}%)`,
        color2: `hsl(${hue2}, ${sat2}%, ${light2}%)`,
        color3: `hsl(${hue3}, 90%, 65%)`,
        ringColor: 'rgba(255,255,255,0.35)',
        gradient: `linear-gradient(${angle}deg, hsl(${hue1}, ${sat1}%, ${light1}%) 0%, hsl(${hue2}, ${sat2}%, ${light2}%) 100%)`
    };
}

export function generateAvatarSVG(seed, initial = 'U', size = 120) {
    const specs = generateAvatarSpecs(seed, initial);
    const { archetype, hash, h2, h3, h4, letter, color1, color2, color3, ringColor, angle, isCosmic } = specs;
    const center = size / 2;
    const radius = size / 2;

    let patternSVG = '';

    if (isCosmic) {
        // Starfield generator for cosmic designs
        const stars = [];
        const starCount = 16 + (h2 % 12);
        for (let i = 0; i < starCount; i++) {
            const sx = ((h2 + i * 43) % (size * 0.82)) + size * 0.09;
            const sy = ((h3 + i * 53) % (size * 0.82)) + size * 0.09;
            const sr = (i % 3 === 0) ? 1.8 : ((i % 2 === 0) ? 1.2 : 0.8);
            const op = 0.5 + ((h4 + i * 19) % 50) / 100;
            const sc = (i % 4 === 0) ? color3 : (i % 5 === 0 ? ringColor : '#ffffff');
            stars.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr}" fill="${sc}" opacity="${op.toFixed(2)}" />`);
        }

        if (archetype === 0) {
            // Galaxy Spiral Nebula & Accretion Orbits
            const r1 = radius * 0.76;
            const r2 = radius * 0.52;
            patternSVG = `
                <g opacity="0.85">${stars.join('')}</g>
                <ellipse cx="${center}" cy="${center}" rx="${r1}" ry="${r1 * 0.42}" transform="rotate(${h4 % 180} ${center} ${center})" fill="none" stroke="${ringColor}" stroke-width="1.6" stroke-dasharray="6 4" opacity="0.65" />
                <ellipse cx="${center}" cy="${center}" rx="${r2}" ry="${r2 * 0.35}" transform="rotate(${(h4 + 45) % 180} ${center} ${center})" fill="none" stroke="${color3}" stroke-width="1.2" stroke-dasharray="3 4" opacity="0.55" />
                <circle cx="${center + r1 * 0.6}" cy="${center - r1 * 0.3}" r="3" fill="${color3}" />
            `;
        } else if (archetype === 1) {
            // Constellation Astral Matrix
            const p1x = center - radius * 0.5, p1y = center - radius * 0.4;
            const p2x = center + radius * 0.45, p2y = center - radius * 0.5;
            const p3x = center + radius * 0.5, p3y = center + radius * 0.45;
            const p4x = center - radius * 0.45, p4y = center + radius * 0.4;
            patternSVG = `
                <g opacity="0.85">${stars.join('')}</g>
                <path d="M${p1x} ${p1y} L${p2x} ${p2y} L${p3x} ${p3y} L${p4x} ${p4y} Z" fill="none" stroke="${ringColor}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.5" />
                <circle cx="${p1x}" cy="${p1y}" r="2.5" fill="${color3}" />
                <circle cx="${p2x}" cy="${p2y}" r="3" fill="#ffffff" />
                <circle cx="${p3x}" cy="${p3y}" r="2.5" fill="${color3}" />
                <circle cx="${p4x}" cy="${p4y}" r="2" fill="${ringColor}" />
            `;
        } else {
            // Supernova Event Horizon & Rayburst
            patternSVG = `
                <g opacity="0.9">${stars.join('')}</g>
                <circle cx="${center}" cy="${center}" r="${radius * 0.8}" fill="none" stroke="${ringColor}" stroke-width="1.5" stroke-dasharray="8 6" opacity="0.5" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.55}" fill="none" stroke="${color3}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.4" />
                <line x1="${center}" y1="${size * 0.08}" x2="${center}" y2="${size * 0.92}" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="2 4" />
                <line x1="${size * 0.08}" y1="${center}" x2="${size * 0.92}" y2="${center}" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="2 4" />
            `;
        }
    } else {
        // Diverse Artistic & Geometric Archetypes
        if (archetype === 3) {
            // Tech Circuit Nodes & Cyber Matrix
            patternSVG = `
                <g stroke="rgba(255,255,255,0.22)" stroke-width="1.2">
                    <line x1="${center}" y1="${size * 0.1}" x2="${center}" y2="${size * 0.3}" />
                    <line x1="${center}" y1="${size * 0.7}" x2="${center}" y2="${size * 0.9}" />
                    <line x1="${size * 0.1}" y1="${center}" x2="${size * 0.3}" />
                    <line x1="${size * 0.7}" y1="${center}" x2="${size * 0.9}" />
                </g>
                <circle cx="${center}" cy="${size * 0.1}" r="2.5" fill="${color3}" />
                <circle cx="${center}" cy="${size * 0.9}" r="2.5" fill="white" opacity="0.9" />
                <circle cx="${size * 0.1}" cy="${center}" r="2.5" fill="white" opacity="0.9" />
                <circle cx="${size * 0.9}" cy="${center}" r="2.5" fill="${color3}" />
            `;
        } else if (archetype === 4) {
            // Isometric Crystal Diamond Lattice
            patternSVG = `
                <g stroke="rgba(255,255,255,0.2)" stroke-width="1" fill="none">
                    <line x1="0" y1="${size * 0.25}" x2="${size}" y2="${size * 0.75}" />
                    <line x1="0" y1="${size * 0.75}" x2="${size}" y2="${size * 0.25}" />
                    <polygon points="${center},${size * 0.15} ${size * 0.85},${center} ${center},${size * 0.85} ${size * 0.15},${center}" fill="rgba(255,255,255,0.08)" />
                </g>
            `;
        } else if (archetype === 5) {
            // Flowing Wave Curves & Solar Glow
            patternSVG = `
                <path d="M0 ${size * 0.65} Q ${size * 0.25} ${size * 0.45}, ${center} ${size * 0.65} T ${size} ${size * 0.65}" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="2" />
                <path d="M0 ${size * 0.35} Q ${size * 0.25} ${size * 0.55}, ${center} ${size * 0.35} T ${size} ${size * 0.35}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.85}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
            `;
        } else if (archetype === 6) {
            // Hexagonal Shield Lattice
            const hR = radius * 0.7;
            const hexPoints = [];
            for (let i = 0; i < 6; i++) {
                const a = (i * 60) * Math.PI / 180;
                hexPoints.push(`${(center + hR * Math.cos(a)).toFixed(1)},${(center + hR * Math.sin(a)).toFixed(1)}`);
            }
            patternSVG = `
                <polygon points="${hexPoints.join(' ')}" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-dasharray="3 3" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.45}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1" />
            `;
        } else if (archetype === 7) {
            // Bauhaus Minimalist Slices
            patternSVG = `
                <circle cx="${center * 0.5}" cy="${center * 0.5}" r="${radius * 0.4}" fill="rgba(255,255,255,0.12)" />
                <circle cx="${center * 1.5}" cy="${center * 1.5}" r="${radius * 0.5}" fill="rgba(255,255,255,0.08)" />
                <line x1="${size * 0.1}" y1="${size * 0.1}" x2="${size * 0.9}" y2="${size * 0.9}" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="4 2" />
            `;
        } else if (archetype === 8) {
            // Orbital Rings & Stardust
            const r1 = radius * 0.75;
            const r2 = radius * 0.55;
            patternSVG = `
                <circle cx="${center}" cy="${center}" r="${r1}" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1.5" stroke-dasharray="4 4" />
                <circle cx="${center}" cy="${center}" r="${r2}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="2 3" />
                <circle cx="${center + r1 * 0.7}" cy="${center - r1 * 0.7}" r="2.5" fill="white" opacity="0.9" />
                <circle cx="${center - r2 * 0.6}" cy="${center + r2 * 0.6}" r="2" fill="${color3}" opacity="0.9" />
            `;
        } else {
            // Quantum Vortex Rays
            patternSVG = `
                <line x1="${center}" y1="0" x2="${center}" y2="${size}" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="6 4" />
                <line x1="0" y1="${center}" x2="${size}" y2="${center}" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="6 4" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.65}" fill="none" stroke="${color3}" stroke-width="1.5" opacity="0.4" />
            `;
        }
    }

    const fontSize = Math.round(size * 0.44);
    const gradId = `av_grad_${hash % 10000}`;

    return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="100%" height="100%" class="w-full h-full select-none rounded-full block">
        <defs>
            <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform="rotate(${angle})">
                <stop offset="0%" stop-color="${color1}" />
                <stop offset="100%" stop-color="${color2}" />
            </linearGradient>
            <filter id="av_shadow_${hash % 10000}" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="${isCosmic ? '0.6' : '0.35'}" />
            </filter>
        </defs>
        <circle cx="${center}" cy="${center}" r="${radius}" fill="url(#${gradId})" />
        <g>${patternSVG}</g>
        <circle cx="${center}" cy="${center}" r="${radius - 1.5}" fill="none" stroke="${isCosmic ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.3)'}" stroke-width="${isCosmic ? '2.5' : '2'}" />
        <text x="${center}" y="${center}" dy="${fontSize * 0.35}" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif" font-size="${fontSize}px" font-weight="800" filter="url(#av_shadow_${hash % 10000})">${letter}</text>
    </svg>
    `.trim();
}

/**
 * Trigger browser download of PNG file (Pixel-perfect exact replica of live SVG)
 */
export function downloadAvatarImage(seed, initial = 'U', fileNamePrefix = 'TrackerBuddy_ID_Avatar') {
    const size = 512;
    const svgString = generateAvatarSVG(seed, initial, size);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);

    const img = new Image();
    img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        URL.revokeObjectURL(blobUrl);

        const link = document.createElement('a');
        link.download = `${fileNamePrefix}_${String(seed).slice(0, 8)}.png`;
        link.href = canvas.toDataURL('image/png');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    img.src = blobUrl;
}
