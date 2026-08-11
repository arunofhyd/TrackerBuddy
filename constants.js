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
