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
    if (!seed) return 'linear-gradient(135deg, #3B82F6 0%, #2DD4BF 100%)';
    let hash = 0;
    const str = String(seed);
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    
    // Generate unique, vibrant HSL color pairs from the hash
    const absHash = Math.abs(hash);
    const hue1 = absHash % 360;
    const hue2 = (hue1 + 35 + ((absHash >> 3) % 45)) % 360;
    const sat1 = 75 + ((absHash >> 6) % 15); // 75% - 90% saturation
    const light1 = 45 + ((absHash >> 9) % 12); // 45% - 57% lightness (high contrast with white text)
    const sat2 = 80 + ((absHash >> 12) % 15);
    const light2 = 48 + ((absHash >> 15) % 12);
    const angle = 125 + ((absHash >> 18) % 45); // 125deg - 170deg angle

    return `linear-gradient(${angle}deg, hsl(${hue1}, ${sat1}%, ${light1}%) 0%, hsl(${hue2}, ${sat2}%, ${light2}%) 100%)`;
}

function hashAvatarSeed(seed) {
    let hash = 0;
    const str = String(seed || 'guest');
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash);
}

export function generateAvatarSpecs(seed, initial = 'U') {
    const h = hashAvatarSeed(seed);
    const letter = (initial || 'U').charAt(0).toUpperCase();

    const hue1 = h % 360;
    const hue2 = (hue1 + 35 + ((h >> 3) % 45)) % 360;
    const hue3 = (hue2 + 40 + ((h >> 6) % 50)) % 360;

    const sat1 = 80 + ((h >> 8) % 15);
    const light1 = 45 + ((h >> 10) % 12);
    const sat2 = 85 + ((h >> 12) % 12);
    const light2 = 50 + ((h >> 14) % 12);

    const angle = 120 + ((h >> 16) % 60);
    const patternType = (h >> 18) % 6; // 0 to 5

    return {
        hash: h,
        letter,
        hue1, hue2, hue3,
        sat1, light1,
        sat2, light2,
        angle,
        patternType,
        color1: `hsl(${hue1}, ${sat1}%, ${light1}%)`,
        color2: `hsl(${hue2}, ${sat2}%, ${light2}%)`,
        color3: `hsl(${hue3}, 90%, 65%)`,
        gradient: `linear-gradient(${angle}deg, hsl(${hue1}, ${sat1}%, ${light1}%) 0%, hsl(${hue2}, ${sat2}%, ${light2}%) 100%)`
    };
}

export function generateAvatarSVG(seed, initial = 'U', size = 120) {
    const specs = generateAvatarSpecs(seed, initial);
    const { hash, letter, color1, color2, color3, angle, patternType } = specs;
    const center = size / 2;
    const radius = size / 2;

    let patternSVG = '';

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
        // Geometric Isometric Grid / Diamond Lattice
        patternSVG = `
            <g stroke="rgba(255,255,255,0.18)" stroke-width="1" fill="none">
                <line x1="0" y1="${size * 0.25}" x2="${size}" y2="${size * 0.75}" />
                <line x1="0" y1="${size * 0.75}" x2="${size}" y2="${size * 0.25}" />
                <polygon points="${center},${size * 0.15} ${size * 0.85},${center} ${center},${size * 0.85} ${size * 0.15},${center}" fill="rgba(255,255,255,0.06)" />
            </g>
        `;
    } else if (patternType === 2) {
        // Tech Nodes & Circuit Matrix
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
        // Flowing Wave Curves & Solar Glow
        patternSVG = `
            <path d="M0 ${size * 0.65} Q ${size * 0.25} ${size * 0.45}, ${center} ${size * 0.65} T ${size} ${size * 0.65}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" />
            <path d="M0 ${size * 0.35} Q ${size * 0.25} ${size * 0.55}, ${center} ${size * 0.35} T ${size} ${size * 0.35}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5" />
            <circle cx="${center}" cy="${center}" r="${radius * 0.85}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
        `;
    } else if (patternType === 4) {
        // Hexagonal Lattice
        const hR = radius * 0.7;
        const hexPoints = [];
        for (let i = 0; i < 6; i++) {
            const a = (i * 60) * Math.PI / 180;
            hexPoints.push(`${center + hR * Math.cos(a)},${center + hR * Math.sin(a)}`);
        }
        patternSVG = `
            <polygon points="${hexPoints.join(' ')}" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.25)" stroke-width="1.5" stroke-dasharray="3 3" />
            <circle cx="${center}" cy="${center}" r="${radius * 0.45}" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
        `;
    } else {
        // Bauhaus Geometric Rings & Ray Slice
        patternSVG = `
            <circle cx="${center * 0.5}" cy="${center * 0.5}" r="${radius * 0.4}" fill="rgba(255,255,255,0.1)" />
            <circle cx="${center * 1.5}" cy="${center * 1.5}" r="${radius * 0.5}" fill="rgba(255,255,255,0.08)" />
            <line x1="${size * 0.1}" y1="${size * 0.1}" x2="${size * 0.9}" y2="${size * 0.9}" stroke="rgba(255,255,255,0.15)" stroke-width="1" stroke-dasharray="4 2" />
        `;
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
                <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.35" />
            </filter>
        </defs>
        <circle cx="${center}" cy="${center}" r="${radius}" fill="url(#${gradId})" />
        <g>${patternSVG}</g>
        <circle cx="${center}" cy="${center}" r="${radius - 1.5}" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="2" />
        <text x="${center}" y="${center}" dy="${fontSize * 0.35}" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, sans-serif" font-size="${fontSize}px" font-weight="800" filter="url(#av_shadow_${hash % 10000})">${letter}</text>
    </svg>
    `.trim();
}

/**
 * Render High-Resolution Avatar to Canvas for PNG download
 */
export function drawAvatarToCanvas(canvas, seed, initial = 'U', size = 512) {
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const specs = generateAvatarSpecs(seed, initial);
    const { letter, color1, color2, color3, angle, patternType } = specs;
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
    radGrad.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
    radGrad.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, size, size);

    // Draw Patterns
    ctx.save();
    if (patternType === 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 12]);
        ctx.beginPath();
        ctx.arc(center, center, radius * 0.75, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 2;
        ctx.setLineDash([8, 10]);
        ctx.beginPath();
        ctx.arc(center, center, radius * 0.55, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(center + radius * 0.55, center - radius * 0.55, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = color3;
        ctx.beginPath();
        ctx.arc(center - radius * 0.4, center + radius * 0.4, 5, 0, Math.PI * 2);
        ctx.fill();
    } else if (patternType === 1) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, size * 0.25);
        ctx.lineTo(size, size * 0.75);
        ctx.moveTo(0, size * 0.75);
        ctx.lineTo(size, size * 0.25);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.beginPath();
        ctx.moveTo(center, size * 0.15);
        ctx.lineTo(size * 0.85, center);
        ctx.lineTo(center, size * 0.85);
        ctx.lineTo(size * 0.15, center);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (patternType === 2) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(center, size * 0.1);
        ctx.lineTo(center, size * 0.3);
        ctx.moveTo(center, size * 0.7);
        ctx.lineTo(center, size * 0.9);
        ctx.moveTo(size * 0.1, center);
        ctx.lineTo(size * 0.3, center);
        ctx.moveTo(size * 0.7, center);
        ctx.lineTo(size * 0.9, center);
        ctx.stroke();

        ctx.fillStyle = color3;
        ctx.beginPath();
        ctx.arc(center, size * 0.1, 7, 0, Math.PI * 2);
        ctx.arc(size * 0.9, center, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(center, size * 0.9, 7, 0, Math.PI * 2);
        ctx.arc(size * 0.1, center, 7, 0, Math.PI * 2);
        ctx.fill();
    } else if (patternType === 3) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, size * 0.65);
        ctx.quadraticCurveTo(size * 0.25, size * 0.45, center, size * 0.65);
        ctx.quadraticCurveTo(size * 0.75, size * 0.85, size, size * 0.65);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, size * 0.35);
        ctx.quadraticCurveTo(size * 0.25, size * 0.55, center, size * 0.35);
        ctx.quadraticCurveTo(size * 0.75, size * 0.15, size, size * 0.35);
        ctx.stroke();
    } else if (patternType === 4) {
        const hR = radius * 0.7;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (i * 60 * Math.PI) / 180;
            const px = center + hR * Math.cos(a);
            const py = center + hR * Math.sin(a);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.beginPath();
        ctx.arc(center * 0.5, center * 0.5, radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(center * 1.5, center * 1.5, radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // Border Ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(center, center, radius - 3, 0, Math.PI * 2);
    ctx.stroke();

    // Draw Letter
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(size * 0.44)}px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, center, center + size * 0.02);

    ctx.restore();
}

/**
 * Trigger browser download of PNG file
 */
export function downloadAvatarImage(seed, initial = 'U', fileNamePrefix = 'TrackerBuddy_ID_Avatar') {
    const canvas = document.createElement('canvas');
    drawAvatarToCanvas(canvas, seed, initial, 512);
    const link = document.createElement('a');
    link.download = `${fileNamePrefix}_${String(seed).slice(0, 8)}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
