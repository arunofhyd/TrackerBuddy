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

export function getUserAvatarGradient(seed, isCosmic = false) {
    const specs = generateAvatarSpecs(seed, 'U', isCosmic);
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

export function generateAvatarSpecs(seed, initial = 'U', isCosmic = false) {
    const { h1, h2, h3, h4 } = hashAvatarSeed(seed);
    const letter = (initial || 'U').charAt(0).toUpperCase();

    if (isCosmic) {
        // Deep Space / Cosmic Void Nebula Theme (for Admins, Co-Admins, Owners)
        const spaceHues = [
            { bg1: '#030712', bg2: '#0b0f19', neb1: '#4c1d95', neb2: '#1e1b4b', star: '#38bdf8', ring: '#a855f7' }, // Deep Nebula Indigo
            { bg1: '#020617', bg2: '#031726', neb1: '#0369a1', neb2: '#0c4a6e', star: '#67e8f9', ring: '#38bdf8' }, // Pulsar Cyan
            { bg1: '#090514', bg2: '#180728', neb1: '#701a75', neb2: '#4a044e', star: '#f472b6', ring: '#e879f9' }, // Supernova Violet/Magenta
            { bg1: '#030712', bg2: '#110c05', neb1: '#78350f', neb2: '#451a03', star: '#fbbf24', ring: '#f59e0b' }, // Solar Flare Amber
            { bg1: '#02100d', bg2: '#031f18', neb1: '#065f46', neb2: '#064e3b', star: '#34d399', ring: '#10b981' }  // Aurora Emerald
        ];
        const cosmicVariant = spaceHues[h1 % spaceHues.length];
        const angle = 120 + (h2 % 60);

        return {
            isCosmic: true,
            hash: h1,
            h2, h3, h4,
            letter,
            color1: cosmicVariant.bg1,
            color2: cosmicVariant.neb1,
            color3: cosmicVariant.star,
            nebula: cosmicVariant.neb2,
            ringColor: cosmicVariant.ring,
            angle,
            patternType: (h3 % 4), // 0: Galaxy Spiral & Nebula, 1: Constellation Grid, 2: Event Horizon Orbit, 3: Deep Stellar Field
            gradient: `linear-gradient(${angle}deg, ${cosmicVariant.bg1} 0%, ${cosmicVariant.neb1} 60%, ${cosmicVariant.neb2} 100%)`
        };
    }

    // Standard Trillion-Pool Procedural Theme
    const hue1 = h1 % 360;
    const hue2 = (hue1 + 35 + ((h2 >> 2) % 45)) % 360;
    const hue3 = (hue2 + 40 + ((h3 >> 4) % 50)) % 360;

    const sat1 = 78 + (h2 % 16);
    const light1 = 45 + ((h3 >> 2) % 12);
    const sat2 = 82 + ((h3 >> 5) % 15);
    const light2 = 48 + ((h4 >> 3) % 12);

    const angle = 120 + (h4 % 60);
    const patternType = (h1 >> 4) % 6;

    return {
        isCosmic: false,
        hash: h1,
        h2, h3, h4,
        letter,
        hue1, hue2, hue3,
        sat1, light1,
        sat2, light2,
        angle,
        patternType,
        color1: `hsl(${hue1}, ${sat1}%, ${light1}%)`,
        color2: `hsl(${hue2}, ${sat2}%, ${light2}%)`,
        color3: `hsl(${hue3}, 90%, 65%)`,
        ringColor: 'rgba(255,255,255,0.3)',
        gradient: `linear-gradient(${angle}deg, hsl(${hue1}, ${sat1}%, ${light1}%) 0%, hsl(${hue2}, ${sat2}%, ${light2}%) 100%)`
    };
}

export function generateAvatarSVG(seed, initial = 'U', size = 120, isCosmic = false) {
    const specs = generateAvatarSpecs(seed, initial, isCosmic);
    const { hash, h2, h3, h4, letter, color1, color2, color3, ringColor, angle, patternType } = specs;
    const center = size / 2;
    const radius = size / 2;

    let patternSVG = '';

    if (specs.isCosmic) {
        // Deep Space / Cosmic Galaxy Patterns
        const stars = [];
        const starCount = 14 + (h2 % 10);
        for (let i = 0; i < starCount; i++) {
            const sx = ((h2 + i * 47) % (size * 0.82)) + size * 0.09;
            const sy = ((h3 + i * 59) % (size * 0.82)) + size * 0.09;
            const sr = (i % 3 === 0) ? 1.8 : ((i % 2 === 0) ? 1.2 : 0.8);
            const op = 0.5 + ((h4 + i * 19) % 50) / 100;
            const sc = (i % 4 === 0) ? color3 : (i % 5 === 0 ? ringColor : '#ffffff');
            stars.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr}" fill="${sc}" opacity="${op.toFixed(2)}" />`);
        }

        if (patternType === 0) {
            // Galaxy Spiral Nebula & Orbital Accretion
            const r1 = radius * 0.76;
            const r2 = radius * 0.52;
            patternSVG = `
                <g opacity="0.85">${stars.join('')}</g>
                <ellipse cx="${center}" cy="${center}" rx="${r1}" ry="${r1 * 0.42}" transform="rotate(${h4 % 180} ${center} ${center})" fill="none" stroke="${ringColor}" stroke-width="1.6" stroke-dasharray="6 4" opacity="0.6" />
                <ellipse cx="${center}" cy="${center}" rx="${r2}" ry="${r2 * 0.35}" transform="rotate(${(h4 + 45) % 180} ${center} ${center})" fill="none" stroke="${color3}" stroke-width="1.2" stroke-dasharray="3 4" opacity="0.5" />
                <circle cx="${center + r1 * 0.6}" cy="${center - r1 * 0.3}" r="3" fill="${color3}" filter="url(#av_cosmic_glow_${hash % 10000})" />
            `;
        } else if (patternType === 1) {
            // Constellation Matrix & Planetary Nodes
            const p1x = center - radius * 0.5, p1y = center - radius * 0.4;
            const p2x = center + radius * 0.45, p2y = center - radius * 0.5;
            const p3x = center + radius * 0.5, p3y = center + radius * 0.45;
            const p4x = center - radius * 0.45, p4y = center + radius * 0.4;
            patternSVG = `
                <g opacity="0.8">${stars.join('')}</g>
                <path d="M${p1x} ${p1y} L${p2x} ${p2y} L${p3x} ${p3y} L${p4x} ${p4y} Z" fill="none" stroke="${ringColor}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.5" />
                <circle cx="${p1x}" cy="${p1y}" r="2.5" fill="${color3}" />
                <circle cx="${p2x}" cy="${p2y}" r="3" fill="#ffffff" />
                <circle cx="${p3x}" cy="${p3y}" r="2.5" fill="${color3}" />
                <circle cx="${p4x}" cy="${p4y}" r="2" fill="${ringColor}" />
            `;
        } else if (patternType === 2) {
            // Event Horizon Radial Waves & Starlight
            patternSVG = `
                <g opacity="0.85">${stars.join('')}</g>
                <circle cx="${center}" cy="${center}" r="${radius * 0.8}" fill="none" stroke="${ringColor}" stroke-width="1.5" stroke-dasharray="8 6" opacity="0.5" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.55}" fill="none" stroke="${color3}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.4" />
                <line x1="${center}" y1="${size * 0.08}" x2="${center}" y2="${size * 0.92}" stroke="rgba(255,255,255,0.15)" stroke-width="1" stroke-dasharray="2 4" />
                <line x1="${size * 0.08}" y1="${center}" x2="${size * 0.92}" y2="${center}" stroke="rgba(255,255,255,0.15)" stroke-width="1" stroke-dasharray="2 4" />
            `;
        } else {
            // Supernova Rayburst & Nebula Clusters
            patternSVG = `
                <g opacity="0.9">${stars.join('')}</g>
                <path d="M0 ${center} Q ${size * 0.25} ${size * 0.2}, ${center} ${center} T ${size} ${center}" fill="none" stroke="${ringColor}" stroke-width="1.8" opacity="0.5" />
                <path d="M${center} 0 Q ${size * 0.8} ${size * 0.25}, ${center} ${center} T ${center} ${size}" fill="none" stroke="${color3}" stroke-width="1.5" opacity="0.45" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.72}" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1" stroke-dasharray="5 5" />
            `;
        }
    } else {
        // Standard Procedural Patterns
        if (patternType === 0) {
            // Orbital Rings & Stardust
            const r1 = radius * 0.75;
            const r2 = radius * 0.55;
            patternSVG = `
                <circle cx="${center}" cy="${center}" r="${r1}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5" stroke-dasharray="4 4" />
                <circle cx="${center}" cy="${center}" r="${r2}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="2 3" />
                <circle cx="${center + r1 * 0.7}" cy="${center - r1 * 0.7}" r="2.5" fill="white" opacity="0.8" />
                <circle cx="${center - r2 * 0.6}" cy="${center + r2 * 0.6}" r="2" fill="${color3}" opacity="0.9" />
                <circle cx="${center - r1 * 0.8}" cy="${center - r1 * 0.3}" r="1.5" fill="white" opacity="0.6" />
            `;
        } else if (patternType === 1) {
            // Geometric Diamond Lattice
            patternSVG = `
                <g stroke="rgba(255,255,255,0.18)" stroke-width="1" fill="none">
                    <line x1="0" y1="${size * 0.25}" x2="${size}" y2="${size * 0.75}" />
                    <line x1="0" y1="${size * 0.75}" x2="${size}" y2="${size * 0.25}" />
                    <polygon points="${center},${size * 0.15} ${size * 0.85},${center} ${center},${size * 0.85} ${size * 0.15},${center}" fill="rgba(255,255,255,0.06)" />
                </g>
            `;
        } else if (patternType === 2) {
            // Tech Circuit Nodes
            patternSVG = `
                <g stroke="rgba(255,255,255,0.2)" stroke-width="1.2">
                    <line x1="${center}" y1="${size * 0.1}" x2="${center}" y2="${size * 0.3}" />
                    <line x1="${center}" y1="${size * 0.7}" x2="${center}" y2="${size * 0.9}" />
                    <line x1="${size * 0.1}" y1="${center}" x2="${size * 0.3}" />
                    <line x1="${size * 0.7}" y1="${center}" x2="${size * 0.9}" />
                </g>
                <circle cx="${center}" cy="${size * 0.1}" r="2.5" fill="${color3}" />
                <circle cx="${center}" cy="${size * 0.9}" r="2.5" fill="white" opacity="0.8" />
                <circle cx="${size * 0.1}" cy="${center}" r="2.5" fill="white" opacity="0.8" />
                <circle cx="${size * 0.9}" cy="${center}" r="2.5" fill="${color3}" />
            `;
        } else if (patternType === 3) {
            // Solar Glow Wave
            patternSVG = `
                <path d="M0 ${size * 0.65} Q ${size * 0.25} ${size * 0.45}, ${center} ${size * 0.65} T ${size} ${size * 0.65}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" />
                <path d="M0 ${size * 0.35} Q ${size * 0.25} ${size * 0.55}, ${center} ${size * 0.35} T ${size} ${size * 0.35}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.85}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
            `;
        } else if (patternType === 4) {
            // Hexagonal Tech
            const hR = radius * 0.7;
            const hexPoints = [];
            for (let i = 0; i < 6; i++) {
                const a = (i * 60) * Math.PI / 180;
                hexPoints.push(`${(center + hR * Math.cos(a)).toFixed(1)},${(center + hR * Math.sin(a)).toFixed(1)}`);
            }
            patternSVG = `
                <polygon points="${hexPoints.join(' ')}" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.25)" stroke-width="1.5" stroke-dasharray="3 3" />
                <circle cx="${center}" cy="${center}" r="${radius * 0.45}" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
            `;
        } else {
            // Bauhaus Geo
            patternSVG = `
                <circle cx="${center * 0.5}" cy="${center * 0.5}" r="${radius * 0.4}" fill="rgba(255,255,255,0.1)" />
                <circle cx="${center * 1.5}" cy="${center * 1.5}" r="${radius * 0.5}" fill="rgba(255,255,255,0.08)" />
                <line x1="${size * 0.1}" y1="${size * 0.1}" x2="${size * 0.9}" y2="${size * 0.9}" stroke="rgba(255,255,255,0.15)" stroke-width="1" stroke-dasharray="4 2" />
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
                <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="${specs.isCosmic ? '0.6' : '0.35'}" />
            </filter>
            <filter id="av_cosmic_glow_${hash % 10000}" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
        </defs>
        <circle cx="${center}" cy="${center}" r="${radius}" fill="url(#${gradId})" />
        <g>${patternSVG}</g>
        <circle cx="${center}" cy="${center}" r="${radius - 1.5}" fill="none" stroke="${specs.isCosmic ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.3)'}" stroke-width="${specs.isCosmic ? '2.5' : '2'}" />
        <text x="${center}" y="${center}" dy="${fontSize * 0.35}" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif" font-size="${fontSize}px" font-weight="800" filter="url(#av_shadow_${hash % 10000})">${letter}</text>
    </svg>
    `.trim();
}

/**
 * Render High-Resolution Avatar to Canvas for PNG download
 */
export function drawAvatarToCanvas(canvas, seed, initial = 'U', size = 512, isCosmic = false) {
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const specs = generateAvatarSpecs(seed, initial, isCosmic);
    const { hash, h2, h3, h4, letter, color1, color2, color3, ringColor, angle, patternType } = specs;
    const center = size / 2;
    const radius = size / 2;

    ctx.clearRect(0, 0, size, size);

    // Circular clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.clip();

    // Draw Gradient
    const rad = (angle * Math.PI) / 180;
    const x1 = center - Math.cos(rad) * radius;
    const y1 = center - Math.sin(rad) * radius;
    const x2 = center + Math.cos(rad) * radius;
    const y2 = center + Math.sin(rad) * radius;

    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, color1);
    grad.addColorStop(1, color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle Radial Overlay
    const radGrad = ctx.createRadialGradient(center * 0.7, center * 0.6, 10, center, center, radius);
    radGrad.addColorStop(0, specs.isCosmic ? 'rgba(255, 255, 255, 0.15)' : 'rgba(255, 255, 255, 0.25)');
    radGrad.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    if (specs.isCosmic) {
        // Draw Starfield
        const starCount = 20 + (h2 % 15);
        for (let i = 0; i < starCount; i++) {
            const sx = ((h2 + i * 47) % (size * 0.82)) + size * 0.09;
            const sy = ((h3 + i * 59) % (size * 0.82)) + size * 0.09;
            const sr = (i % 3 === 0) ? 3 : ((i % 2 === 0) ? 2 : 1.2);
            const op = 0.5 + ((h4 + i * 19) % 50) / 100;
            const sc = (i % 4 === 0) ? color3 : (i % 5 === 0 ? ringColor : '#ffffff');

            ctx.fillStyle = sc;
            ctx.globalAlpha = op;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1.0;

        // Cosmic Rings
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 4;
        ctx.save();
        ctx.translate(center, center);
        ctx.rotate(((h4 % 180) * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.76, radius * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    } else {
        if (patternType === 0) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 3;
            ctx.setLineDash([12, 12]);
            ctx.beginPath();
            ctx.arc(center, center, radius * 0.75, 0, Math.PI * 2);
            ctx.stroke();
        } else if (patternType === 1) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, size * 0.25);
            ctx.lineTo(size, size * 0.75);
            ctx.moveTo(0, size * 0.75);
            ctx.lineTo(size, size * 0.25);
            ctx.stroke();
        }
    }
    ctx.restore();

    // Border Ring
    ctx.strokeStyle = specs.isCosmic ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(center, center, radius - 3, 0, Math.PI * 2);
    ctx.stroke();

    // Draw Letter
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(size * 0.44)}px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, center, center + size * 0.02);

    ctx.restore();
}

/**
 * Trigger browser download of PNG file (Pixel-perfect exact replica of live SVG)
 */
export function downloadAvatarImage(seed, initial = 'U', fileNamePrefix = 'TrackerBuddy_ID_Avatar', isCosmic = false) {
    const size = 512;
    const svgString = generateAvatarSVG(seed, initial, size, isCosmic);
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
    img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        const canvas = document.createElement('canvas');
        drawAvatarToCanvas(canvas, seed, initial, size, isCosmic);
        const link = document.createElement('a');
        link.download = `${fileNamePrefix}_${String(seed).slice(0, 8)}.png`;
        link.href = canvas.toDataURL('image/png');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    img.src = blobUrl;
}
