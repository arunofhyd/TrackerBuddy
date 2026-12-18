// Import Firebase modules
// Dynamic imports for auth and firestore
// --- Local fonts (bundled, no external CDN needed) ---
// (Font Awesome is imported at the top of assets/style.css so Tailwind's
//  utilities like .hidden correctly override its icon display rules.)
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/league-spartan/400.css';
import '@fontsource/league-spartan/600.css';
import { html, render } from 'lit-html';
import { format } from 'date-fns';
import { TranslationService } from './services/i18n.js';
import { isMobileDevice, sanitizeHTML, debounce, waitForDOMUpdate, getYYYYMMDD, formatDateForDisplay, formatTextForDisplay, triggerHapticFeedback } from './services/utils.js';
import {
    REGION,
    COLLECTIONS,
    USER_ROLES,
    TEAM_ROLES,
    LEAVE_DAY_TYPES,
    VIEW_MODES,
    ACTION_TYPES,
    COLOR_MAP,
    LOCAL_STORAGE_KEYS,
    NOTIFICATION_SHAPE,
    APP_NAME,
    TOG_APP_NAME,
    BACKUP_PREFIX,
    DEFAULT_TIME_SLOTS,
    LONG_PRESS_DURATION,
    NOTIFICATION_TIMEOUT,
    getUserAvatarGradient,
    generateAvatarSVG
} from './constants.js';
import { createInitialState } from './services/state.js';
import { Logger } from './services/logger.js';
import {
    app,
    db,
    loadFirebaseModules,
    getFunctionsInstance,
    getFirestore, doc, setDoc, deleteDoc, onSnapshot, collection, query, where, getDocs, updateDoc, getDoc, writeBatch, addDoc, deleteField, initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
    enableNetwork, disableNetwork, waitForPendingWrites, serverTimestamp, runTransaction
} from './services/firebase.js';
import * as authService from './services/authService.js';
import { initTog, performReset as performTogReset, refreshTogUI, updateLeaveData } from './tog.js';
import { hasSeenWelcomeScreen, showWelcomeScreen, setupWelcomeScreenListener } from './welcome.js';

const i18n = new TranslationService(() => {
    updateView();
    // Re-render modals if open to update language-dependent content
    if (DOM.teamDashboardModal?.classList.contains('visible')) {
        renderTeamDashboard();
    }
    if (DOM.adminDashboardModal?.classList.contains('visible')) {
        renderAdminUserList(state.adminUsers, state.adminSearchQuery || '');
    }
    if (DOM.customizeLeaveModal?.classList.contains('visible')) {
        renderLeaveCustomizationModal();
    }
    if (DOM.leaveOverviewModal?.classList.contains('visible') && state.overviewLeaveTypeId) {
        openLeaveOverviewModal(state.overviewLeaveTypeId);
    }
    if (DOM.spotlightModal?.classList.contains('visible') && state.searchQuery) {
        performSearch(state.searchQuery);
    }
    if (DOM.monthPickerModal?.classList.contains('visible')) {
        renderMonthPicker();
    }
    if (DOM.togView && !DOM.togView.classList.contains('hidden')) {
        refreshTogUI();
    }
    // Update User ID Display if user is logged in
    if (state.userId && DOM.userIdDisplay) {
        DOM.userIdDisplay.textContent = i18n.t('dashboard.userIdPrefix') + state.userId;
    }
    // Refresh Color Picker (updates tooltips)
    setupColorPicker();

    // Update swipe modal text if visible
    if (DOM.swipeConfirmModal?.classList.contains('visible')) {
        if (state.pendingSwipeAction === 'performTrackerReset') {
            if (DOM.swipeText) DOM.swipeText.textContent = i18n.t('dashboard.swipeToResetTracker');
            const desc = DOM.swipeConfirmModal.querySelector('p');
            if (desc) desc.textContent = state.isOnlineMode ? i18n.t('dashboard.resetConfirmCloud') : i18n.t('dashboard.resetConfirmLocal');
        } else if (state.pendingSwipeAction === 'performTogReset') {
            if (DOM.swipeText) DOM.swipeText.textContent = i18n.t('tog.swipeToReset');
            const desc = DOM.swipeConfirmModal.querySelector('p');
            if (desc) desc.textContent = i18n.t('tog.resetConfirm');
        } else if (state.pendingSwipeAction === 'deleteLeaveType') {
             if (DOM.swipeText) DOM.swipeText.textContent = i18n.t('admin.swipeToDelete');
             const desc = DOM.swipeConfirmModal.querySelector('p');
             if (desc) desc.textContent = i18n.t('admin.swipeToDeleteDesc');
        }
    }

    // Update Real-time Updates / Sync Text
    updateSyncUI();
});

// --- Global App State ---
let state = createInitialState();

// --- State Management ---
function setState(newState) {
    state = { ...state, ...newState };
    if (newState.yearlyData || newState.leaveTypes) {
        updateLeaveData(state.yearlyData, state.leaveTypes);
    }
}

// --- DOM Element References ---
let DOM = {};

// --- Utilities ---
// Imported from services/utils.js

// --- UI Functions ---
function initUI() {
    if (isMobileDevice()) {
        document.body.classList.add('is-mobile');
    }

    DOM = {
        splashScreen: document.getElementById('splash-screen'),
        splashText: document.querySelector('.splash-text'),
        splashLoading: document.getElementById('splash-loading'),
        tapToBegin: document.getElementById('tap-to-begin'),
        contentWrapper: document.getElementById('content-wrapper'),
        footer: document.getElementById('main-footer'),
        welcomeView: document.getElementById('welcome-view'),
        welcomeGetStartedBtn: document.getElementById('welcome-get-started-btn'),
        loginView: document.getElementById('login-view'),
        appView: document.getElementById('app-view'),
        togView: document.getElementById('tog-view'),
        loadingView: document.getElementById('loading-view'),
        userIdDisplay: document.getElementById('user-id-display'),
        messageDisplay: document.getElementById('message-display'),
        messageText: document.getElementById('message-text'),
        emailSigninBtn: document.getElementById('email-signin-btn'),
        emailSignupBtn: document.getElementById('email-signup-btn'),
        forgotPasswordBtn: document.getElementById('forgot-password-btn'),
        googleSigninBtn: document.getElementById('google-signin-btn'),
        ssoSigninBtn: document.getElementById('sso-signin-btn'),
        currentPeriodDisplay: document.getElementById('current-period-display'),
        monthViewBtn: document.getElementById('month-view-btn'),
        dayViewBtn: document.getElementById('day-view-btn'),
        calendarView: document.getElementById('calendar-view'),
        dailyView: document.getElementById('daily-view'),
        dailyNoteInput: document.getElementById('daily-note-input'),
        dailyActivityTableBody: document.getElementById('daily-activity-table-body'),
        noDailyActivitiesMessage: document.getElementById('no-daily-activities-message'),
        monthPickerModal: document.getElementById('month-picker-modal'),
        pickerYearDisplay: document.getElementById('picker-year-display'),
        monthGrid: document.getElementById('month-grid'),
        configureTimeSlotsBtn: document.getElementById('configure-time-slots-btn'),
        timeSlotsModal: document.getElementById('time-slots-modal'),
        slotStartTimeSelect: document.getElementById('slot-start-time-select'),
        slotEndTimeSelect: document.getElementById('slot-end-time-select'),
        confirmTimeSlotsBtn: document.getElementById('confirm-time-slots-btn'),
        cancelTimeSlotsBtn: document.getElementById('cancel-time-slots-btn'),
        confirmResetModal: document.getElementById('confirm-reset-modal'),
        resetModalText: document.getElementById('reset-modal-text'),
        leaveTypeModal: document.getElementById('leave-type-modal'),
        leaveTypeModalTitle: document.getElementById('leave-type-modal-title'),
        editingLeaveTypeId: document.getElementById('editing-leave-type-id'),
        leaveNameInput: document.getElementById('leave-name-input'),
        leaveDaysInput: document.getElementById('leave-days-input'),
        leaveCarryoverInput: document.getElementById('leave-carryover-input'),
        annualTotalProjectedText: document.getElementById('annual-total-projected-text'),
        accrualModeFixedBtn: document.getElementById('accrual-mode-fixed-btn'),
        accrualModeMonthlyBtn: document.getElementById('accrual-mode-monthly-btn'),
        accrualFieldsContainer: document.getElementById('accrual-fields-container'),
        accrualStartBalanceInput: document.getElementById('accrual-start-balance-input'),
        accrualMonthlyRateInput: document.getElementById('accrual-monthly-rate-input'),
        accrualDayInput: document.getElementById('accrual-day-input'),
        accrualProjectedText: document.getElementById('accrual-projected-text'),
        standardDaysContainer: document.getElementById('standard-days-container'),
        limitLeaveToYearBtn: document.getElementById('limit-leave-to-year-btn'),
        applyAllYearsHint: document.getElementById('apply-all-years-hint'),
        leaveColorPicker: document.getElementById('leave-color-picker'),
        deleteLeaveTypeBtn: document.getElementById('delete-leave-type-btn'),
        weekendOptionModal: document.getElementById('weekend-option-modal'),
        toggleSatBtn: document.getElementById('toggle-sat-btn'),
        toggleSunBtn: document.getElementById('toggle-sun-btn'),
        weekendApplyBtn: document.getElementById('weekend-apply-btn'),
        statsToggleBtn: document.getElementById('stats-toggle-btn'),
        leaveStatsSection: document.getElementById('leave-stats-section'),
        statsArrowDown: document.getElementById('stats-arrow-down'),
        statsArrowUp: document.getElementById('stats-arrow-up'),
        monthViewControls: document.getElementById('month-view-controls'),
        dayViewTopControls: document.getElementById('day-view-top-controls'),
        leavePillsContainer: document.getElementById('leave-pills-container'),
        todayBtnDay: document.getElementById('tb-today-btn'),
        addLeaveTypeBtn: document.getElementById('add-leave-type-btn'),
        plusTooltip: document.getElementById('plus-btn-onboarding-tooltip'),
        dismissPlusTooltipBtn: document.getElementById('dismiss-plus-tooltip-btn'),
        uploadCsvBtn: document.getElementById('upload-csv-btn'),
        downloadCsvBtn: document.getElementById('download-csv-btn'),
        customizeLeaveModal: document.getElementById('customize-leave-modal'),
        leaveDaysList: document.getElementById('leave-days-list'),
        monthViewBottomControls: document.getElementById('month-view-bottom-controls'),
        dayViewBottomControls: document.getElementById('day-view-bottom-controls'),
        removeAllLeavesBtn: document.getElementById('remove-all-leaves-btn'),
        logoContainer: document.getElementById('logo-container'),
        appLogo: document.getElementById('app-logo'),
        infoToggleBtn: document.getElementById('info-toggle-btn'),
        infoDescription: document.getElementById('info-description'),
        leaveOverviewModal: document.getElementById('leave-overview-modal'),
        overviewLeaveTypeName: document.getElementById('overview-leave-type-name'),
        overviewAccrualSubtitle: document.getElementById('overview-accrual-subtitle'),
        overviewLeaveDaysList: document.getElementById('overview-leave-days-list'),
        overviewNoLeavesMessage: document.getElementById('overview-no-leaves-message'),
        addNewSlotBtn: document.getElementById('add-new-slot-btn'),
        tbHelpBtn: document.getElementById('tb-help-btn'),
        // Search DOM References (Spotlight)
        spotlightModal: document.getElementById('spotlight-modal'),
        spotlightInput: document.getElementById('spotlight-input'),
        spotlightCloseBtn: document.getElementById('spotlight-close-btn'),
        spotlightResultsList: document.getElementById('spotlight-results-list'),
        spotlightSortBtn: document.getElementById('spotlight-sort-btn'),
        spotlightSortLabel: document.getElementById('spotlight-sort-label'),
        spotlightEmptyState: document.getElementById('spotlight-empty-state'),
        spotlightCount: document.getElementById('spotlight-count'),
        spotlightScopeBtn: document.getElementById('spotlight-scope-btn'),
        spotlightScopeLabel: document.getElementById('spotlight-scope-label'),
        openSpotlightBtn: document.getElementById('open-spotlight-btn'),
        // Help DOM
        helpModal: document.getElementById('help-modal'),
        helpToggleBtn: document.getElementById('help-toggle-btn'),
        closeHelpBtn: document.getElementById('close-help-btn'),
        // Team Management DOM References
        teamToggleBtn: document.getElementById('team-toggle-btn'),
        teamSection: document.getElementById('team-section'),
        teamArrowDown: document.getElementById('team-arrow-down'),
        teamArrowUp: document.getElementById('team-arrow-up'),
        createTeamModal: document.getElementById('create-team-modal'),
        teamNameInput: document.getElementById('team-name-input'),
        teamAdminDisplayNameInput: document.getElementById('team-admin-display-name-input'),
        joinTeamModal: document.getElementById('join-team-modal'),
        roomCodeInput: document.getElementById('room-code-input'),
        displayNameInput: document.getElementById('display-name-input'),
        teamDashboardModal: document.getElementById('team-dashboard-modal'),
        teamDashboardContent: document.getElementById('team-dashboard-content'),
        editDisplayNameModal: document.getElementById('edit-display-name-modal'),
        newDisplayNameInput: document.getElementById('new-display-name-input'),
        editTeamNameModal: document.getElementById('edit-team-name-modal'),
        newTeamNameInput: document.getElementById('new-team-name-input'),
        editRoomCodeModal: document.getElementById('edit-room-code-modal'),
        newRoomCodeInput: document.getElementById('new-room-code-input'),
        cancelEditRoomCodeBtn: document.getElementById('cancel-edit-room-code-btn'),
        saveEditRoomCodeBtn: document.getElementById('save-edit-room-code-btn'),
        confirmKickModal: document.getElementById('confirm-kick-modal'),
        kickModalText: document.getElementById('kick-modal-text'),
        exitSearchBtn: document.getElementById('exit-search-btn'),
        // Admin DOM
        adminDashboardModal: document.getElementById('admin-dashboard-modal'),
        adminUserList: document.getElementById('admin-user-list'),
        closeAdminDashboardBtn: document.getElementById('close-admin-dashboard-btn'),
        // Floating Confirm & Action Pill Container
        cancelSelectionBtn: document.getElementById('cancel-selection-btn'),
        deleteSelectionBtn: document.getElementById('delete-selection-btn'),
        confirmSelectionBtn: document.getElementById('confirm-selection-btn'),
        floatingConfirmContainer: document.getElementById('floating-confirm-container'),
        bottomControlsRow: document.getElementById('bottom-controls-row'),
        // Message Progress
        messageProgress: document.getElementById('message-progress'),
        // Swipe Confirm Modal
        swipeConfirmModal: document.getElementById('swipe-confirm-modal'),
        swipeTrack: document.getElementById('swipe-track'),
        swipeThumb: document.getElementById('swipe-thumb'),
        swipeFill: document.getElementById('swipe-fill'),
        swipeText: document.getElementById('swipe-text'),
        swipeSuccessText: document.getElementById('swipe-success-text'),
        cancelSwipeBtn: document.getElementById('cancel-swipe-btn'),
        // Calendar Context Menu
        calendarContextMenu: document.getElementById('calendar-context-menu'),
        contextEditLeaveBtn: document.getElementById('context-edit-leave-btn'),
        contextSelectMoreBtn: document.getElementById('context-select-more-btn'),
        contextDeleteLeaveBtn: document.getElementById('context-delete-leave-btn'),
        // Navigation & Menus
        navTogBtn: document.getElementById('nav-tog-btn'),
        tbUserAvatarBtn: document.getElementById('tb-user-avatar-btn'),
        tbUserDropdown: document.getElementById('tb-user-dropdown'),
        tbMenuContainer: document.getElementById('tb-user-menu-container'),
        tbMenuAvatar: document.getElementById('tb-menu-avatar'),
        tbMenuName: document.getElementById('tb-menu-user-name'),
        tbMenuEmail: document.getElementById('tb-menu-user-email')
    };

    setupMessageSwipe();
    setupSwipeConfirm();

    window.showAppMessage = showMessage;
    window.appSignOut = appSignOut;
}

function formatDisplayEmail(email, maxLen = 28) {
    if (!email || typeof email !== 'string') return 'Guest';
    if (email === 'Guest') return 'Guest';
    if (email.length <= maxLen) return email;

    const parts = email.split('@');
    if (parts.length !== 2) {
        return email.length > maxLen ? email.substring(0, maxLen - 3) + '...' : email;
    }

    let [user, domain] = parts;
    if (domain.length > 14) {
        domain = domain.substring(0, 11) + '...';
    }

    const availableUserLen = maxLen - domain.length - 1;

    if (availableUserLen > 3 && user.length > availableUserLen) {
        return `${user.substring(0, availableUserLen - 3)}...@${domain}`;
    }

    return `${user}@${domain}`;
}
window.formatDisplayEmail = formatDisplayEmail;

function setInputErrorState(inputElement, hasError) {
    if (hasError) {
        inputElement.classList.add('border-red-500', 'ring-red-500');
        inputElement.classList.remove('border-gray-200');
    } else {
        inputElement.classList.remove('border-red-500', 'ring-red-500');
        inputElement.classList.add('border-gray-200');
    }
}

const faSpinner = '<i class="fas fa-spinner fa-spin text-xl"></i>';
function setButtonLoadingState(button, isLoading) {
    if (isLoading) {
        const rect = button.getBoundingClientRect();
        button.disabled = true;
        button.dataset.originalContent = button.innerHTML;
        button.style.width = `${rect.width}px`;
        button.style.height = `${rect.height}px`;
        if (button.id === 'google-signin-btn') {
            const googleIcon = button.querySelector('img').outerHTML;
            button.innerHTML = `<div class="flex items-center justify-center w-full h-full">${googleIcon} ${faSpinner}</div>`;
        } else {
            button.innerHTML = `<div class="flex items-center justify-center w-full h-full">${faSpinner}</div>`;
        }
    } else {
        button.disabled = false;
        if (button.dataset.originalContent) {
            button.innerHTML = button.dataset.originalContent;
        }
        button.style.width = '';
        button.style.height = '';
    }
}

let transitionState = {
    active: false,
    timeoutId: null,
    element: null,
    handler: null
};

function switchView(viewToShow, viewToHide, callback) {
    // Cancel pending show for the view we are about to hide
    if (viewToHide && viewToHide._pendingShowRAF) {
        cancelAnimationFrame(viewToHide._pendingShowRAF);
        viewToHide._pendingShowRAF = null;
    }

    // Cancel pending transition to prevent race conditions
    if (transitionState.active) {
        clearTimeout(transitionState.timeoutId);
        transitionState.element.removeEventListener('transitionend', transitionState.handler);
        // Force finish the previous hide
        transitionState.element.style.willChange = 'auto';
        transitionState.element.classList.add('hidden');
        transitionState.element.style.opacity = '0';
        transitionState.active = false;
    }

    const showNewView = () => {
        if (viewToShow === DOM.loginView || viewToShow === DOM.loadingView) {
            // Ensure splash screen is visible (it might be z-index -10 acting as background, or z-index 100 acting as loader)
            if (DOM.splashScreen) DOM.splashScreen.style.display = 'flex';
        } else if (viewToShow === DOM.appView || viewToShow === DOM.togView) {
            loadTheme();
            // If splash screen is currently covering the screen (loading flow), fade it out smoothly
            if (DOM.splashScreen && getComputedStyle(DOM.splashScreen).zIndex === '100' && DOM.splashScreen.style.display !== 'none') {
                 DOM.splashScreen.style.transition = 'opacity 0.5s ease-out';
                 DOM.splashScreen.style.opacity = '0';
                 setTimeout(() => {
                     DOM.splashScreen.style.display = 'none';
                 }, 500);
            } else {
                 if (DOM.splashScreen) DOM.splashScreen.style.display = 'none';
            }
        }

        // Store RAF ID to allow cancellation
        viewToShow._pendingShowRAF = requestAnimationFrame(() => {
            viewToShow._pendingShowRAF = null;

            // Ensure the view starts invisible for the fade-in
            viewToShow.style.opacity = '0';

            // Ensure any other top views are cleanly hidden
            const otherViews = [DOM.loadingView, DOM.welcomeView, DOM.loginView, DOM.appView, DOM.togView];
            otherViews.forEach(v => {
                if (v && v !== viewToShow) {
                    v.classList.add('hidden');
                    v.style.opacity = '0';
                }
            });

            viewToShow.classList.remove('hidden');

            requestAnimationFrame(() => {
                viewToShow.style.opacity = '1';
                if (callback) callback();
            });
        });
    };

    if (viewToHide && !viewToHide.classList.contains('hidden')) {
        transitionState.active = true;
        transitionState.element = viewToHide;

        // Apply optimization only during transition
        viewToHide.style.willChange = 'opacity';
        viewToHide.style.opacity = '0';
        
        const finishHide = () => {
             transitionState.active = false;
             viewToHide.style.willChange = 'auto'; // Cleanup
             viewToHide.classList.add('hidden');
             // Only show the new view AFTER the old one is gone to prevent layout jumps
             showNewView();
        };

        transitionState.handler = () => {
             if (!transitionState.active) return;
             finishHide();
        };

        transitionState.timeoutId = setTimeout(() => {
             if (transitionState.active) {
                 viewToHide.removeEventListener('transitionend', transitionState.handler);
                 finishHide();
             }
        }, 350);

        viewToHide?.addEventListener('transitionend', transitionState.handler, { once: true });
    } else {
        // Safety: If switching away, ensure it's hidden (catches race condition where it's hidden but pending show was just cancelled)
        if (viewToHide) viewToHide.classList.add('hidden');
        showNewView();
    }
}

async function handleUserLogin(user) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.SESSION_MODE, 'online');
    if (sessionStorage.getItem('tb_explicit_login_event') === 'true') {
        sessionStorage.removeItem('tb_explicit_login_event');
        sessionStorage.setItem('tb_just_logged_in', 'true');
    }
    if (state.unsubscribeFromFirestore) {
        state.unsubscribeFromFirestore();
    }
    cleanupTeamSubscriptions();

    setState({ userId: user.uid, isOnlineMode: true });
    DOM.userIdDisplay.textContent = i18n.t('dashboard.userIdPrefix') + user.uid;

    switchView(DOM.loadingView, DOM.loginView);

    // Update lastSeen, and sync email/name/creationTime without overwriting original createdAt
    try {
        const userDocRef = doc(db, COLLECTIONS.USERS, user.uid);
        const userDocSnap = await getDoc(userDocRef);
        const existingData = userDocSnap.exists() ? userDocSnap.data() : null;

        const userDataToSync = {
            email: user.email,
            displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'User'),
            lastSeen: serverTimestamp()
        };

        // Sync real account creation time from Firebase Auth metadata
        if (user.metadata?.creationTime) {
            userDataToSync.creationTime = new Date(user.metadata.creationTime).toISOString();
            if (!existingData?.createdAt) {
                userDataToSync.createdAt = new Date(user.metadata.creationTime);
            }
        } else if (!existingData?.createdAt) {
            userDataToSync.createdAt = serverTimestamp();
        }

        await setDoc(userDocRef, userDataToSync, { merge: true });
    } catch (e) {
        // Silent fail or log if needed
    }

    // Now, with the user document guaranteed to exist, subscribe to data.
    subscribeToData(user.uid, async () => {
        const realTimeEnabled = localStorage.getItem(LOCAL_STORAGE_KEYS.REAL_TIME_UPDATES) !== 'false';
        if (!realTimeEnabled) {
            setTimeout(async () => {
                const currentPref = localStorage.getItem(LOCAL_STORAGE_KEYS.REAL_TIME_UPDATES) !== 'false';
                if (!currentPref) {
                    try {
                        await disableNetwork(db);
                        updateSyncUI();
                    } catch (e) {
                        Logger.error("Failed to disable network on login", e);
                    }
                }
            }, 2000);
        } else {
            updateSyncUI();
        }

        // Check for offline data to migrate ONCE, inside callback to ensure we have cloud data for merging
        const guestDataString = localStorage.getItem(LOCAL_STORAGE_KEYS.GUEST_USER_DATA);
        if (guestDataString) {
            try {
                const guestData = JSON.parse(guestDataString);
                const hasData = Object.keys(guestData.yearlyData || {}).length > 0 || (guestData.leaveTypes && guestData.leaveTypes.length > 0);
                
                if (hasData) {
                    // Use a simple confirm for now as per requirements
                    const promptMsg = i18n.t('admin.migrateDataPrompt');

                    if (confirm(promptMsg)) {
                        try {
                            // Merge with existing cloud data (state)
                            const mergedData = mergeUserData(state, guestData);
                            await persistData(mergedData);
                            localStorage.removeItem(LOCAL_STORAGE_KEYS.GUEST_USER_DATA);
                            showMessage(i18n.t("admin.msgMigratedSuccess"), "success");
                            // Refresh state immediately
                            setState(mergedData);
                        } catch (e) {
                            Logger.error("Migration failed", e);
                            showMessage(i18n.t("admin.msgMigratedFailed"), "error");
                        }
                    } else {
                        // User declined, clear local data to stop asking
                        const deleteMsg = i18n.t('admin.deleteGuestDataPrompt');
                        if (confirm(deleteMsg)) {
                            localStorage.removeItem(LOCAL_STORAGE_KEYS.GUEST_USER_DATA);
                        }
                    }
                }
            } catch (e) {
                Logger.error("Error parsing guest data for migration:", e);
                // If data is corrupt, clear it to prevent future errors
                localStorage.removeItem(LOCAL_STORAGE_KEYS.GUEST_USER_DATA);
            }
        }

        setupTbUserMenu(user);
        // Team data will now be loaded on-demand when the user expands the team section.
        restoreLastView(DOM.loadingView);
        // Toggle Nav Button
        DOM.navTogBtn.classList.remove('hidden');
    });
}

function showMessage(msg, type = 'info') {
    DOM.messageText.textContent = msg;
    // Reset classes but keep base structure
    DOM.messageDisplay.className = `fixed bottom-5 right-5 z-50 px-4 py-3 ${NOTIFICATION_SHAPE} shadow-md transition-opacity duration-300`;

    // Add type-specific styles
    if (type === 'error') {
        DOM.messageDisplay.classList.add('bg-red-100', 'border', 'border-red-400', 'text-red-700');
        triggerHapticFeedback('error');
    } else if (type === 'success') {
        DOM.messageDisplay.classList.add('bg-green-100', 'border', 'border-green-400', 'text-green-700');
        triggerHapticFeedback('success');
    } else {
        DOM.messageDisplay.classList.add('bg-blue-100', 'border', 'border-blue-400', 'text-blue-700');
        triggerHapticFeedback('light');
    }

    // Reset Swipe Transform
    DOM.messageDisplay.style.transform = '';

    // Show
    DOM.messageDisplay.classList.add('show');

    // Reset Progress Bar
    if (DOM.messageProgress) {
        DOM.messageProgress.style.width = '100%';
        DOM.messageProgress.style.transition = 'none';
        requestAnimationFrame(() => {
            DOM.messageProgress.style.transition = 'width 3s linear';
            DOM.messageProgress.style.width = '0%';
        });
    }

    // Auto-dismiss
    clearTimeout(DOM.messageDisplay.dataset.timeoutId);
    const timeoutId = setTimeout(() => hideMessage(), NOTIFICATION_TIMEOUT);
    DOM.messageDisplay.dataset.timeoutId = timeoutId;
}

function hideMessage() {
    DOM.messageDisplay.classList.remove('show');
    // Allow transition to finish before resetting content or state if needed
}

function setupMessageSwipe() {
    const el = DOM.messageDisplay;
    let startX = 0;
    let currentX = 0;
    let isDragging = false;

    el?.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        isDragging = true;
        // Pause auto-dismiss on interaction
        clearTimeout(el.dataset.timeoutId);
        if (DOM.messageProgress) {
            DOM.messageProgress.style.transition = 'none';
            DOM.messageProgress.style.width = '100%'; // Or freeze current width if possible, but full is fine feedback
        }
    }, { passive: true });

    el?.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        currentX = e.touches[0].clientX - startX;
        el.style.transform = `translateX(calc(${isMobileDevice() ? '-50% + ' : ''}${currentX}px))`;
        el.style.opacity = Math.max(0, 1 - Math.abs(currentX) / 150);
    }, { passive: true });

    el?.addEventListener('touchend', () => {
        if (!isDragging) return;
        isDragging = false;

        if (Math.abs(currentX) > 100) {
            // Swipe threshold met - dismiss
            const direction = currentX > 0 ? 1 : -1;
            el.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';
            el.style.transform = `translateX(calc(${isMobileDevice() ? '-50% + ' : ''}${direction * 100}%))`;
            el.style.opacity = '0';
            setTimeout(() => hideMessage(), 300);
        } else {
            // Reset position
            el.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';
            el.style.transform = '';
            el.style.opacity = '1';

            // Resume auto-dismiss
            const timeoutId = setTimeout(() => hideMessage(), NOTIFICATION_TIMEOUT);
            el.dataset.timeoutId = timeoutId;
             if (DOM.messageProgress) {
                DOM.messageProgress.style.transition = 'width 3s linear';
                DOM.messageProgress.style.width = '0%';
            }
        }
        currentX = 0;
    });
}

function updateView() {
    if (!DOM.appView || DOM.appView.classList.contains('hidden')) return;

    const isMonthView = state.currentView === VIEW_MODES.MONTH;
    DOM.monthViewBtn.classList.toggle('btn-primary', isMonthView);
    DOM.monthViewBtn.classList.toggle('btn-secondary', !isMonthView);
    DOM.dayViewBtn.classList.toggle('btn-primary', !isMonthView);
    DOM.dayViewBtn.classList.toggle('btn-secondary', isMonthView);

    DOM.calendarView.classList.toggle('hidden', !isMonthView);
    DOM.dailyView.classList.toggle('hidden', isMonthView);

    DOM.monthViewControls.classList.toggle('hidden', !isMonthView);
    DOM.dayViewTopControls.classList.toggle('hidden', isMonthView); // Controls new day view controls
    DOM.monthViewBottomControls.classList.toggle('hidden', !isMonthView);
    DOM.dayViewBottomControls.classList.toggle('hidden', isMonthView);

    if (isMonthView) {
        DOM.currentPeriodDisplay.textContent = state.currentMonth.toLocaleDateString(i18n.currentLang, { month: 'long', year: 'numeric' });
        renderCalendar();
        renderLeavePills();
        renderLeaveStats();
        renderTeamSection();
    } else {
        DOM.currentPeriodDisplay.textContent = formatDateForDisplay(getYYYYMMDD(state.selectedDate), i18n.currentLang);
        renderDailyActivities();

        // Immediately hide plus button onboarding tooltip if switching away from Calendar main page
        if (DOM.plusTooltip) DOM.plusTooltip.classList.add('hidden');
        if (DOM.addLeaveTypeBtn) DOM.addLeaveTypeBtn.classList.remove('onboarding-pulse');
        if (plusTooltipAutoDismissTimer) {
            clearTimeout(plusTooltipAutoDismissTimer);
            plusTooltipAutoDismissTimer = null;
        }
    }
    renderActionButtons();
}

function renderActionButtons() {
    // Logic for Floating Confirm Button visibility and Bottom Controls
    const isMonthView = state.currentView === VIEW_MODES.MONTH;
    const hasSelection = state.leaveSelection.size > 0 && state.selectedLeaveTypeId;
    if (isMonthView && hasSelection) {
        DOM.floatingConfirmContainer.classList.add('visible');

        // Dynamically show Delete button if ANY selected date contains an existing leave
        const currentActivities = state.currentYearData?.activities || {};
        let hasExistingLeave = false;
        for (const dateKey of state.leaveSelection.keys()) {
            if (currentActivities[dateKey]?.leave) {
                hasExistingLeave = true;
                break;
            }
        }

        if (DOM.deleteSelectionBtn) {
            if (hasExistingLeave) {
                DOM.deleteSelectionBtn.classList.remove('hidden');
            } else {
                DOM.deleteSelectionBtn.classList.add('hidden');
            }
        }
    } else {
        DOM.floatingConfirmContainer.classList.remove('visible');
    }

    // Toggle active state for Stats and Teams buttons
    const isStatsVisible = DOM.leaveStatsSection.classList.contains('visible');
    const isTeamVisible = DOM.teamSection.classList.contains('visible');

    if (isStatsVisible) {
         DOM.statsToggleBtn.classList.replace('btn-secondary', 'btn-primary');
         DOM.statsArrowDown.classList.add('hidden');
         DOM.statsArrowUp.classList.remove('hidden');
    } else {
         DOM.statsToggleBtn.classList.replace('btn-primary', 'btn-secondary');
         DOM.statsArrowDown.classList.remove('hidden');
         DOM.statsArrowUp.classList.add('hidden');
    }

    if (isTeamVisible) {
         DOM.teamToggleBtn.classList.replace('btn-secondary', 'btn-primary');
         DOM.teamArrowDown.classList.add('hidden');
         DOM.teamArrowUp.classList.remove('hidden');
    } else {
         DOM.teamToggleBtn.classList.replace('btn-primary', 'btn-secondary');
         DOM.teamArrowDown.classList.remove('hidden');
         DOM.teamArrowUp.classList.add('hidden');
    }
}

/**
 * Reusable Lit-based Calendar Grid Component.
 * Pure functional component taking explicit props.
 */
function renderCalendarComponent(props) {
    const {
        currentDate = new Date(),
        activities = {},
        leaveTypes = [],
        selectedDate = null,
        leaveSelection = new Map(),
        selectedLeaveTypeId = null,
        currentView = VIEW_MODES.MONTH
    } = props;

    const daysKey = (isMobileDevice() && i18n.getValue('common.shortDays')) ? 'common.shortDays' : 'common.days';
    const days = i18n.getValue(daysKey) || ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const header = days.map((day, i) => html`<div class="py-3 text-center text-sm font-semibold ${i === 0 ? 'text-red-500' : 'text-gray-700'}">${day}</div>`);

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const today = new Date();

    let selectedColor = null;
    if (selectedLeaveTypeId) {
        const type = leaveTypes.find(lt => lt.id === selectedLeaveTypeId);
        if (type) selectedColor = type.color;
    }

    const emptyCellsBefore = [];
    for (let i = 0; i < firstDayOfMonth.getDay(); i++) {
        emptyCellsBefore.push(html`<div class="calendar-day-cell other-month" aria-hidden="true"><div class="calendar-day-content"></div></div>`);
    }

    const dayCells = [];
    for (let day = 1; day <= lastDayOfMonth.getDate(); day++) {
        const date = new Date(year, month, day);
        const dateKey = getYYYYMMDD(date);
        const dayData = activities[dateKey] || {}; 
        let noteText = dayData.note || '';
        if (noteText.length > 8) {
            noteText = noteText.substring(0, 8) + '...';
        }
        const hasActivity = Object.keys(dayData).some(key => key !== '_userCleared' && key !== 'note' && key !== 'leave' && dayData[key].text?.trim());
        const leaveData = dayData.leave;
        let leaveType = null;
        let leaveIndicator = html``;
        if (leaveData) {
            leaveType = leaveTypes.find(lt => lt.id === leaveData.typeId);
            if (leaveType) {
                leaveIndicator = html`<div class="leave-indicator ${leaveData.dayType}-day" style="background-color: ${leaveType.color};"></div>`;
            }
        }

        const classes = ['calendar-day-cell', 'current-month'];
        if (date.getDay() === 0) classes.push('is-sunday');
        if (hasActivity) classes.push('has-activity');
        if (getYYYYMMDD(date) === getYYYYMMDD(today)) classes.push('is-today');
        if (selectedDate && getYYYYMMDD(date) === getYYYYMMDD(selectedDate) && currentView === VIEW_MODES.DAY) classes.push('selected-day');

        let styleAttr = '';
        if (selectedLeaveTypeId && leaveSelection.has(dateKey)) {
            classes.push('leave-selecting');
            const dayLeaveTypeId = (leaveSelection.get && leaveSelection.get(dateKey)) || selectedLeaveTypeId;
            const dayLeaveType = leaveTypes.find(lt => lt.id === dayLeaveTypeId);
            const dayColor = dayLeaveType ? dayLeaveType.color : selectedColor;
            if (dayColor) {
                 styleAttr = `--selected-leave-color: ${dayColor}; --selected-leave-bg: ${dayColor}15;`;
            }
        }

        const isFullLeave = leaveData && leaveType && leaveData.dayType === LEAVE_DAY_TYPES.FULL;
        const isSunday = date.getDay() === 0;

        const formattedDateStr = date.toLocaleDateString(i18n?.currentLang || undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric'
        });
        let cellAriaLabel = formattedDateStr;
        if (leaveData && leaveType) {
            cellAriaLabel += `, ${leaveType.name} (${leaveData.dayType === LEAVE_DAY_TYPES.HALF ? (i18n.t('tracker.half') || 'Half day') : (i18n.t('tracker.full') || 'Full day')})`;
        }
        if (hasActivity) {
            cellAriaLabel += `, ${i18n.t('tracker.activity') || 'has activities'}`;
        }
        if (noteText) {
            cellAriaLabel += `, note: ${noteText}`;
        }

        dayCells.push(html`
            <div class="${classes.join(' ')}" data-date="${dateKey}" style="${styleAttr}" role="button" tabindex="0" aria-label="${cellAriaLabel}">
                ${leaveIndicator}
                <div class="calendar-day-content">
                    <div class="day-number" style="${isFullLeave ? 'color: white' : (isSunday ? 'color: #ef4444' : '')}">${day}</div>
                    <div class="day-note-container">
                        ${noteText ? html`<span class="day-note" style="${isFullLeave ? 'color: white' : ''}">${noteText}</span>` : ''}
                    </div>
                    ${hasActivity ? html`<div class="activity-indicator"></div>` : ''}
                </div>
            </div>`);
    }

    const totalCells = firstDayOfMonth.getDay() + lastDayOfMonth.getDate();
    const remainingCells = 42 - totalCells;
    const emptyCellsAfter = [];
    for (let i = 0; i < remainingCells; i++) {
        emptyCellsAfter.push(html`<div class="calendar-day-cell other-month" aria-hidden="true"><div class="calendar-day-content"></div></div>`);
    }

    return html`${header}${emptyCellsBefore}${dayCells}${emptyCellsAfter}`;
}

function renderCalendar() {
    const year = state.currentMonth.getFullYear();
    const props = {
        currentDate: state.currentMonth,
        activities: state.currentYearData.activities || {},
        leaveTypes: getVisibleLeaveTypesForYear(year),
        selectedDate: state.selectedDate,
        leaveSelection: state.leaveSelection,
        selectedLeaveTypeId: state.selectedLeaveTypeId,
        currentView: state.currentView
    };

    try {
        render(renderCalendarComponent(props), DOM.calendarView);
    } catch (err) {
        Logger.warn("Calendar lit-html render warning, attempting clean DOM render:", err);
        if (DOM.calendarView) DOM.calendarView.innerHTML = '';
        render(renderCalendarComponent(props), DOM.calendarView);
    }
}

function renderDailyActivities() {
    try {
        if (!DOM.dailyActivityTableBody) {
             console.warn("dailyActivityTableBody not found");
             return;
        }

        const dateKey = getYYYYMMDD(state.selectedDate);
        const currentYearData = state.currentYearData || { activities: {}, leaveOverrides: {} };
        const currentActivities = currentYearData.activities || {};
        const dailyActivitiesMap = currentActivities[dateKey] || {};
        let dailyActivitiesArray = [];

        if (DOM.dailyNoteInput) {
             DOM.dailyNoteInput.value = dailyActivitiesMap.note || '';
        }

        const hasStoredActivities = Object.keys(dailyActivitiesMap).filter(key => key !== '_userCleared' && key !== 'note' && key !== 'leave').length > 0;

        if (hasStoredActivities) {
            dailyActivitiesArray = Object.keys(dailyActivitiesMap)
                .filter(timeKey => timeKey !== '_userCleared' && timeKey !== 'note' && timeKey !== 'leave')
                .map(timeKey => {
                    const activityData = dailyActivitiesMap[timeKey];
                    // Defensive check to prevent render crashes if data is corrupted
                    if (!activityData || typeof activityData !== 'object') {
                        // Logger.warn(`Invalid activity data for time ${timeKey}`, activityData);
                        return null;
                    }

                    // Ensure text and order exist, defaulting if missing (handles corruption)
                    return {
                        time: timeKey,
                        ...activityData, // Spread first so defaults can overwrite invalid values
                        text: typeof activityData.text === 'string' ? activityData.text : '',
                        order: typeof activityData.order === 'number' ? activityData.order : 0
                    };
                })
                .filter(Boolean)
                .sort((a, b) => a.order - b.order);
        } else if (dailyActivitiesMap._userCleared !== true && state.selectedDate.getDay() !== 0) {
            const startH = state.defaultStartHour ?? 8;
            const endH = state.defaultEndHour ?? 18;
            for (let h = startH; h < endH; h++) {
                dailyActivitiesArray.push({ time: `${String(h).padStart(2, '0')}:00-${String(h + 1).padStart(2, '0')}:00`, text: "", order: h - startH });
            }
        }

        if (DOM.noDailyActivitiesMessage) {
            DOM.noDailyActivitiesMessage.classList.toggle('hidden', dailyActivitiesArray.length > 0);
        }

        const rows = dailyActivitiesArray.map((activity, index) => {
            try {
                const isFirst = index === 0;
                const isLast = index === dailyActivitiesArray.length - 1;

                return html`
                <tr class="hover:bg-gray-100 transition-colors duration-150" data-time="${activity.time}">
                    <td class="py-2 px-2 sm:py-3 sm:px-4 whitespace-nowrap text-sm text-gray-900">
                        <div class="time-editable" data-time="${activity.time}" contenteditable="true">${activity.time}</div>
                    </td>
                    <td class="py-2 px-2 sm:py-3 sm:px-4 text-sm text-gray-900">
                        <div class="activity-text-editable" data-time="${activity.time}" contenteditable="true" .innerHTML="${formatTextForDisplay(activity.text, state.searchQuery)}"></div>
                    </td>
                    <td class="py-2 px-2 sm:py-3 sm:px-4 text-sm flex gap-1 justify-center items-center">
                        <button class="icon-btn drag-handle-btn cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 rounded transition-colors" aria-label="Drag to reorder" title="Click and hold to drag">
                            <svg class="w-4 h-4 pointer-events-none" fill="currentColor" viewBox="0 0 24 24"><circle cx="8.5" cy="6" r="1.5"/><circle cx="15.5" cy="6" r="1.5"/><circle cx="8.5" cy="12" r="1.5"/><circle cx="15.5" cy="12" r="1.5"/><circle cx="8.5" cy="18" r="1.5"/><circle cx="15.5" cy="18" r="1.5"/></svg>
                        </button>
                        <button class="icon-btn delete-btn delete" aria-label="Delete Activity">
                            <svg class="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                    </td>
                </tr>`;
            } catch (err) {
                Logger.error(`Error rendering activity row for ${activity?.time}:`, err);
                return html``;
            }
        });

        try {
            render(html`${rows}`, DOM.dailyActivityTableBody);
        } catch (renderErr) {
            Logger.warn("lit-html reconciliation warning after DOM edit, attempting clean DOM render:", renderErr);
            if (DOM.dailyActivityTableBody) DOM.dailyActivityTableBody.innerHTML = '';
            render(html`${rows}`, DOM.dailyActivityTableBody);
        }
    } catch (error) {
        Logger.error("Error rendering daily activities:", error);
        // Fallback or empty state
        if (DOM.noDailyActivitiesMessage) DOM.noDailyActivitiesMessage.classList.remove('hidden');
        if (DOM.dailyActivityTableBody) DOM.dailyActivityTableBody.innerHTML = '';
        showMessage(i18n.t("messages.renderError") || "Error displaying activities", 'error');
    }
}

function renderMonthPicker() {
    DOM.pickerYearDisplay.textContent = state.pickerYear;
    const monthNames = i18n.getValue('common.months') || ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const months = monthNames.map((name, index) => {
        const isCurrentMonth = state.pickerYear === state.currentMonth.getFullYear() && index === state.currentMonth.getMonth();
        const classes = `px-1 sm:px-4 py-2 sm:py-3 text-xs sm:text-base rounded-lg font-medium transition-colors duration-200 ${isCurrentMonth ? 'bg-blue-500 text-white' : 'text-gray-800 bg-gray-100 hover:bg-blue-100 hover:text-blue-700'}`;

        return html`
        <button class="${classes}" @click=${() => {
            const newYear = state.pickerYear;

            if (state.pickerCallback) {
                state.pickerCallback(new Date(newYear, index, 1));
                state.pickerCallback = null;
                DOM.monthPickerModal.classList.remove('visible');
                return;
            }

            const currentYear = state.currentMonth.getFullYear();

            // If the year has changed, update the currentYearData
            if (newYear !== currentYear) {
                const newCurrentYearData = state.yearlyData[newYear] || { activities: {}, leaveOverrides: {} };
                setState({ currentYearData: newCurrentYearData });
            }

            const newMonth = new Date(newYear, index, 1);
            const lastDayOfNewMonth = new Date(newYear, index + 1, 0).getDate();
            let newSelectedDate = new Date(state.selectedDate);
            if (newSelectedDate.getDate() > lastDayOfNewMonth) {
                newSelectedDate.setDate(lastDayOfNewMonth);
            }
            newSelectedDate.setMonth(index);
            newSelectedDate.setFullYear(newYear);

            setState({ currentMonth: newMonth, selectedDate: newSelectedDate });
            updateView();
            DOM.monthPickerModal.classList.remove('visible');
        }}>${name}</button>`;
    });

    render(html`${months}`, DOM.monthGrid);
}

// --- Storage Usage Indicator ---
function calculateDataSize(data) {
    try {
        const json = JSON.stringify(data);
        return new Blob([json]).size;
    } catch (e) {
        return 0;
    }
}

function formatBytes(bytes, decimals = 1) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function renderStorageUsage(byteSize) {
    // --- DISABLED ---------------------------------------------------------
    // The storage-usage indicator was tied to Firestore's ~1MB document size
    // limit. Guest mode (localStorage) is effectively unlimited for this data,
    // and the online quota is no longer meaningfully limited for our use.
    // So this indicator is turned off. The original implementation is kept
    // below (after this return) so it can be re-enabled/edited in the future
    // if a real storage limit ever needs to be surfaced again.
    // The matching HTML block (#storage-usage-container) in index.html is
    // also commented out.
    return;
    /* eslint-disable no-unreachable */
    const container = document.getElementById('storage-usage-container');
    const bar = document.getElementById('storage-usage-bar');
    const text = document.getElementById('storage-text');

    if (!container || !bar || !text) return;

    const limitBytes = 950 * 1024; // 950 KB safe buffer
    const percentage = Math.min(100, (byteSize / limitBytes) * 100);

    // UI displays "Usage / 928KB" as requested
    const displayLimit = "928 KB";
    text.textContent = `${formatBytes(byteSize)} / ${displayLimit}`;

    bar.style.width = `${percentage}%`;

    // Color coding: Green < 70%, Yellow 70-90%, Red > 90%
    bar.className = 'h-1.5 rounded-full transition-all duration-500';
    if (percentage > 90) {
        bar.classList.add('bg-red-500');
    } else if (percentage > 70) {
        bar.classList.add('bg-yellow-500');
    } else {
        bar.classList.add('bg-green-500');
    }

    container.classList.remove('hidden');
    /* eslint-enable no-unreachable */
}


async function subscribeToData(userId, callback) {
    const userDocRef = doc(db, COLLECTIONS.USERS, userId);

    if (state.unsubscribeFromFirestore) {
        state.unsubscribeFromFirestore();
    }

    const unsubscribe = onSnapshot(userDocRef, (docSnapshot) => {
        if (!docSnapshot.exists()) {
            if (callback) {
                callback();
                callback = null;
            }
            return;
        }

        const data = docSnapshot.data();
        renderStorageUsage(calculateDataSize(data));
        
        const year = state.currentMonth.getFullYear();
        const yearlyData = data.yearlyData || {};
        const currentYearData = yearlyData[year] || { activities: {}, leaveOverrides: {} };

        let userRole = data.role || USER_ROLES.STANDARD;

        if (userRole === USER_ROLES.PRO && data.proExpiry) {
            const expiry = data.proExpiry.toDate ? data.proExpiry.toDate() : new Date(data.proExpiry.seconds * 1000);
            if (expiry < new Date()) {
                userRole = USER_ROLES.STANDARD;
            }
        }

        if (userRole === USER_ROLES.STANDARD && data.isPro) {
            userRole = USER_ROLES.PRO;
        }

        const prevTeam = state.currentTeam;
        const newTeam = data.teamId || null;
        const newRole = data.teamRole || null;

        const savedStart = localStorage.getItem(LOCAL_STORAGE_KEYS.DEFAULT_START_HOUR);
        const savedEnd = localStorage.getItem(LOCAL_STORAGE_KEYS.DEFAULT_END_HOUR);
        const startH = savedStart !== null ? parseInt(savedStart, 10) : (data.defaultStartHour ?? DEFAULT_TIME_SLOTS.START_HOUR);
        const endH = savedEnd !== null ? parseInt(savedEnd, 10) : (data.defaultEndHour ?? DEFAULT_TIME_SLOTS.END_HOUR);

        setState({
            yearlyData: yearlyData,
            currentYearData: currentYearData,
            leaveTypes: data.leaveTypes || [],
            currentTeam: newTeam,
            teamRole: newRole,
            userRole: userRole,
            lastViewMode: data.lastViewMode || null,
            lastTrackerView: data.lastTrackerView || null,
            defaultStartHour: startH,
            defaultEndHour: endH
        });

        renderAdminButton();

        if (newTeam !== prevTeam) {
            if (newTeam) {
                subscribeToTeamData();
            } else {
                cleanupTeamSubscriptions();
                setState({ teamName: null, teamMembers: [], teamMembersData: {} });
            }
        } else if (newTeam) {
            subscribeToTeamData();
        }

        updateView();

        if (callback) {
            callback();
            callback = null;
        }
    }, (error) => {
        Logger.error("Real-time user data subscription error:", error);
        if (callback) {
            callback();
            callback = null;
        }
    });

    setState({ unsubscribeFromFirestore: unsubscribe });
}

async function subscribeToTeamData(callback) {
    if (!state.currentTeam) {
        if (callback) callback();
        return;
    }

    if (state.unsubscribeFromTeam) {
        state.unsubscribeFromTeam();
    }

    const teamDocRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam);

    const unsubscribeTeam = onSnapshot(teamDocRef, (docSnapshot) => {
        if (docSnapshot.exists()) {
            const teamData = docSnapshot.data();
            const membersArray = Object.values(teamData.members || {});
            setState({
                teamName: teamData.name,
                teamMembers: membersArray
            });

            if (state.teamRole) {
                loadTeamMembersData();
            }
            updateView();
            
            if (DOM.teamDashboardModal.classList.contains('visible')) {
                renderTeamDashboard();
            }
        } else {
            cleanupTeamSubscriptions();
            setState({ currentTeam: null, teamRole: null, teamName: null, teamMembers: [], teamMembersData: {} });
            updateView();
        }
        if (callback) {
            callback();
            callback = null;
        }
    }, (error) => {
        Logger.error("Failed to load team data in real-time:", error);
        if (callback) {
            callback();
            callback = null;
        }
    });

    setState({ unsubscribeFromTeam: unsubscribeTeam });
}

async function loadTeamMembersData() {
    // Clean up existing member summary listeners
    if (state.unsubscribeFromTeamMembers) {
        state.unsubscribeFromTeamMembers.forEach(unsub => unsub());
    }

    if (!state.currentTeam) return;

    const summaryCollectionRef = collection(db, COLLECTIONS.TEAMS, state.currentTeam, COLLECTIONS.MEMBER_SUMMARIES);

    const unsubscribe = onSnapshot(summaryCollectionRef, (snapshot) => {
        const teamMembersData = { ...state.teamMembersData }; // Preserve existing data

        snapshot.docChanges().forEach((change) => {
            if (change.type === "removed") {
                delete teamMembersData[change.doc.id];
            } else {
                teamMembersData[change.doc.id] = change.doc.data();
            }
        });

        setState({ teamMembersData });

        // If the dashboard is currently open, re-render it
        if (DOM.teamDashboardModal.classList.contains('visible')) {
            renderTeamDashboard();
        }
    }, (error) => {
        Logger.error("Error listening to team member summaries:", error);
        showMessage(i18n.t("team.msgRealTimeError"), "error");
    });

    setState({ unsubscribeFromTeamMembers: [unsubscribe] });
}

async function calculateAndSaveMemberSummaryClientSide(userId, teamId, userData, memberInfo) {
    if (!userData || !teamId || !memberInfo) {
        Logger.info(`Missing data for summary calculation for user ${userId}`);
        return;
    }

    let yearlyData = userData.yearlyData ? JSON.parse(JSON.stringify(userData.yearlyData)) : {};

    if (userData.activities && Object.keys(userData.activities).length > 0) {
        const currentYear = new Date().getFullYear().toString();
        if (!yearlyData.hasOwnProperty(currentYear)) {
            yearlyData[currentYear] = {
                activities: userData.activities ? JSON.parse(JSON.stringify(userData.activities)) : {},
                leaveOverrides: {}
            };
        }
    }

    const summaryRef = doc(db, COLLECTIONS.TEAMS, teamId, COLLECTIONS.MEMBER_SUMMARIES, userId);
    const leaveTypes = userData.leaveTypes || [];

    const yearlyLeaveBalances = {};
    const yearlyLeaves = {};
    const systemYear = new Date().getFullYear().toString();

    const relevantYears = new Set(Object.keys(yearlyData));
    if (leaveTypes.length > 0 && !relevantYears.has(systemYear)) {
        relevantYears.add(systemYear);
    }

    for (const year of relevantYears) {
        const yearData = yearlyData[year] || {};
        const activities = yearData.activities || {};
        const overrides = yearData.leaveOverrides || {};

        const leaveCounts = {};
        leaveTypes.forEach(lt => {
            leaveCounts[lt.id] = 0;
        });

        const leavesForYear = {};

        Object.entries(activities).forEach(([dateKey, dayData]) => {
            if (dayData && dayData.leave && typeof dayData.leave === 'object' && dayData.leave.typeId) {
                const leaveInfo = dayData.leave;
                const leaveValue = leaveInfo.dayType === LEAVE_DAY_TYPES.HALF ? 0.5 : 1;

                leavesForYear[dateKey] = {
                    typeId: leaveInfo.typeId,
                    dayType: leaveInfo.dayType
                };

                if (leaveCounts.hasOwnProperty(leaveInfo.typeId)) {
                    leaveCounts[leaveInfo.typeId] += leaveValue;
                }
            }
        });

        if (Object.keys(leavesForYear).length > 0) {
            yearlyLeaves[year] = leavesForYear;
        }

        const leaveBalancesForYear = {};
        leaveTypes.forEach(lt => {
            if (overrides[lt.id]?.hidden) return;
            if (lt.limitYear && String(lt.limitYear) !== year) return;

            const totalDays = overrides[lt.id]?.totalDays ?? lt.totalDays;
            const used = leaveCounts[lt.id] || 0;

            if (totalDays > 0 || overrides[lt.id]) {
                leaveBalancesForYear[lt.id] = {
                    name: lt.name,
                    color: lt.color,
                    total: totalDays,
                    used: parseFloat(used.toFixed(2)),
                    balance: parseFloat((totalDays - used).toFixed(2)),
                };
            }
        });

        if (Object.keys(leaveBalancesForYear).length > 0) {
            yearlyLeaveBalances[year] = leaveBalancesForYear;
        }
    }

    const summaryData = {
        userId: userId,
        displayName: memberInfo.displayName,
        role: memberInfo.role,
        yearlyLeaveBalances: yearlyLeaveBalances,
        yearlyLeaves: yearlyLeaves,
        lastUpdated: serverTimestamp()
    };

    try {
        await setDoc(summaryRef, summaryData);
    } catch (error) {
        Logger.error("Error setting member summary client side:", error);
        throw error;
    }
}

async function triggerTeamSync() {
    if (!state.isOnlineMode || !state.userId || !state.currentTeam) return;

    try {
        Logger.info("Triggering client-side team summary sync...");
        const userDocRef = doc(db, COLLECTIONS.USERS, state.userId);
        const userDocSnap = await getDoc(userDocRef);
        if (!userDocSnap.exists()) return;
        const userData = userDocSnap.data();

        const teamDocRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam);
        const teamDocSnap = await getDoc(teamDocRef);
        if (!teamDocSnap.exists()) return;
        const teamData = teamDocSnap.data();
        const memberInfo = teamData.members?.[state.userId];
        if (!memberInfo) return;

        await calculateAndSaveMemberSummaryClientSide(state.userId, state.currentTeam, userData, memberInfo);
        Logger.info("Team summary synced successfully client-side.");
    } catch (error) {
        Logger.error("Error triggering team sync client-side:", error);
    }
}

function cleanupTeamSubscriptions() {
    if (state.unsubscribeFromTeam) {
        state.unsubscribeFromTeam();
        setState({ unsubscribeFromTeam: null });
    }

    state.unsubscribeFromTeamMembers.forEach(unsub => unsub());
    setState({ unsubscribeFromTeamMembers: [] });
}

async function persistData(data, partialUpdate = null) {
    if (state.isOnlineMode && state.userId) {
        try {
            await saveDataToFirestore(data, partialUpdate);
        } catch (error) {
            Logger.error("Error saving to Firestore:", error);
            showMessage(i18n.t("messages.saveError"), 'error');
        }
    } else {
        saveDataToLocalStorage(data);
    }
}

function handleSaveNote(dayDataCopy, payload) {
    if (payload && payload.trim()) {
        dayDataCopy.note = payload;
    } else {
        dayDataCopy.note = '';
    }
}

function handleAddSlot(dayDataCopy) {
    let newTimeKey = "00:00", counter = 0;
    while (dayDataCopy[newTimeKey]) {
        newTimeKey = `00:00-${++counter}`;
    }
    const existingKeys = Object.keys(dayDataCopy).filter(k => k !== '_userCleared' && k !== 'note' && k !== 'leave');
    const maxOrder = existingKeys.length > 0 ? Math.max(...Object.values(dayDataCopy).filter(v => typeof v === 'object').map(v => v.order || 0)) : -1;
    dayDataCopy[newTimeKey] = { text: "", order: maxOrder + 1 };
    delete dayDataCopy._userCleared;
    return { message: i18n.t("messages.newSlotAdded"), newTimeKey };
}

function handleUpdateActivityText(dayDataCopy, payload) {
    if (dayDataCopy[payload.timeKey]) {
        dayDataCopy[payload.timeKey].text = payload.newText;
    } else {
        const order = Object.keys(dayDataCopy).filter(k => k !== '_userCleared' && k !== 'note' && k !== 'leave').length;
        dayDataCopy[payload.timeKey] = { text: payload.newText, order };
    }
    delete dayDataCopy._userCleared;
    return i18n.t("messages.activityUpdated");
}

function handleUpdateTime(dayDataCopy, payload) {
    let { oldTimeKey, newTimeKey } = payload;
    if (!newTimeKey) {
        showMessage(i18n.t("messages.timeEmpty"), 'error');
        return null;
    }
    // Clean newTimeKey: strip newlines and replace forbidden Firestore chars
    newTimeKey = newTimeKey.replace(/[\r\n]/g, '').trim().replace(/[./]/g, ':');
    payload.newTimeKey = newTimeKey;

    if (Object.prototype.hasOwnProperty.call(dayDataCopy, newTimeKey) && oldTimeKey !== newTimeKey) {
        showMessage(i18n.t("messages.timeExists").replace('{time}', newTimeKey), 'error');
        return null;
    }

    if (oldTimeKey !== newTimeKey && Object.prototype.hasOwnProperty.call(dayDataCopy, oldTimeKey)) {
        dayDataCopy[newTimeKey] = dayDataCopy[oldTimeKey];
        delete dayDataCopy[oldTimeKey];
    }
    return i18n.t("messages.timeUpdated");
}

async function saveData(action) {
    const timestamp = Date.now();
    state.lastUpdated = timestamp;

    const dateKey = getYYYYMMDD(state.selectedDate);
    const year = state.selectedDate.getFullYear();

    const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData));
    if (!updatedYearlyData[year]) {
        updatedYearlyData[year] = { activities: {}, leaveOverrides: {} };
    }
    const dayDataCopy = { ...(updatedYearlyData[year].activities[dateKey] || {}) };

    let successMessage = null;
    let partialUpdate = null;

    // Check if it's a new day (empty or just userCleared)
    const hasPersistedActivities = updatedYearlyData[year].activities[dateKey] && Object.keys(updatedYearlyData[year].activities[dateKey]).filter(key => key !== '_userCleared' && key !== 'note' && key !== 'leave').length > 0;
    const isNewDay = !hasPersistedActivities && !dayDataCopy._userCleared;
    let populatedDefaultSlots = false;

    if (isNewDay && (action.type === ACTION_TYPES.ADD_SLOT || action.type === ACTION_TYPES.UPDATE_ACTIVITY_TEXT || action.type === ACTION_TYPES.UPDATE_TIME)) {
        if (state.selectedDate.getDay() !== 0) {
            const startH = state.defaultStartHour ?? 8;
            const endH = state.defaultEndHour ?? 18;
            for (let h = startH; h < endH; h++) {
                const timeKey = `${String(h).padStart(2, '0')}:00-${String(h + 1).padStart(2, '0')}:00`;
                if (!dayDataCopy[timeKey]) dayDataCopy[timeKey] = { text: "", order: h - startH };
            }
            populatedDefaultSlots = true;
        }
    }

    let addSlotResult = null;

    switch (action.type) {
        case ACTION_TYPES.SAVE_NOTE:
            handleSaveNote(dayDataCopy, action.payload);
            break;
        case ACTION_TYPES.ADD_SLOT:
            addSlotResult = handleAddSlot(dayDataCopy);
            successMessage = addSlotResult.message;
            break;
        case ACTION_TYPES.UPDATE_ACTIVITY_TEXT:
            successMessage = handleUpdateActivityText(dayDataCopy, action.payload);
            break;
        case ACTION_TYPES.UPDATE_TIME:
            // Sanitize time key to prevent Firestore nesting issues
            if (action.payload.newTimeKey) {
                // Trim and replace invalid characters
                action.payload.newTimeKey = action.payload.newTimeKey.trim().replace(/[./]/g, ':');
            }
            successMessage = handleUpdateTime(dayDataCopy, action.payload);
            if (successMessage === null) {
                return;
            }
            break;
    }

    updatedYearlyData[year].activities[dateKey] = dayDataCopy;
    const currentYearData = updatedYearlyData[year] || { activities: {}, leaveOverrides: {} };
    const originalYearlyData = state.yearlyData;

    // Optimistic UI update
    setState({ yearlyData: updatedYearlyData, currentYearData: currentYearData });
    updateView();

    // Construct Partial Update for Firestore
    const basePath = `yearlyData.${year}.activities.${dateKey}`;

    if (populatedDefaultSlots) {
        // If we populated default slots, update the whole day object
        partialUpdate = {
            [basePath]: dayDataCopy
        };
    } else {
        // Granular updates
        partialUpdate = {};

        // Handle _userCleared flag removal
        if (dayDataCopy._userCleared === undefined && originalYearlyData[year]?.activities?.[dateKey]?._userCleared) {
             partialUpdate[`${basePath}._userCleared`] = deleteField();
        }

        if (action.type === ACTION_TYPES.SAVE_NOTE) {
             partialUpdate[`${basePath}.note`] = dayDataCopy.note || "";
        } else if (action.type === ACTION_TYPES.ADD_SLOT && addSlotResult) {
             const { newTimeKey } = addSlotResult;
             partialUpdate[`${basePath}.${newTimeKey}`] = dayDataCopy[newTimeKey];
        } else if (action.type === ACTION_TYPES.UPDATE_ACTIVITY_TEXT) {
             const { timeKey, newText } = action.payload;
             // Ensure we update the whole slot object if it was just created (rare race) or just the text if it existed
             if (originalYearlyData[year]?.activities?.[dateKey]?.[timeKey]) {
                 partialUpdate[`${basePath}.${timeKey}.text`] = newText;
             } else {
                 partialUpdate[`${basePath}.${timeKey}`] = dayDataCopy[timeKey];
             }
        } else if (action.type === ACTION_TYPES.UPDATE_TIME) {
             const { oldTimeKey, newTimeKey } = action.payload;
             partialUpdate[`${basePath}.${oldTimeKey}`] = deleteField();
             partialUpdate[`${basePath}.${newTimeKey}`] = dayDataCopy[newTimeKey];
        }
    }

    const dataToSave = {
        yearlyData: updatedYearlyData,
        leaveTypes: state.leaveTypes,
        lastUpdated: timestamp,
        defaultStartHour: state.defaultStartHour ?? DEFAULT_TIME_SLOTS.START_HOUR,
        defaultEndHour: state.defaultEndHour ?? DEFAULT_TIME_SLOTS.END_HOUR
    };

    renderStorageUsage(calculateDataSize(dataToSave));

    // If migrating away from old structure, implicitly remove old field
    if (state.isOnlineMode && state.yearlyData.activities) {
        dataToSave.activities = deleteField();
        if (partialUpdate) partialUpdate['activities'] = deleteField();
    }

    if (partialUpdate) {
        partialUpdate.lastUpdated = timestamp;
    }

    try {
        await persistData(dataToSave, partialUpdate);
        if (successMessage) showMessage(successMessage, 'success');
    } catch (error) {
        Logger.error("Error persisting data:", error);
        showMessage(i18n.t("messages.saveRevertError"), 'error');
        const revertedCurrentYearData = originalYearlyData[year] || { activities: {}, leaveOverrides: {} };
        setState({ yearlyData: originalYearlyData, currentYearData: revertedCurrentYearData });
        updateView();
    }
}

function loadDataFromLocalStorage() {
    try {
        const storedDataString = localStorage.getItem(LOCAL_STORAGE_KEYS.GUEST_USER_DATA);
        if (!storedDataString) {
            return { yearlyData: {}, leaveTypes: [] };
        }
        let data = JSON.parse(storedDataString);
        if (!data || typeof data !== 'object') {
            return { yearlyData: {}, leaveTypes: [] };
        }
        return data;

    } catch (error) {
        Logger.error("Error loading local data:", error);
        showMessage(i18n.t("admin.msgLoadLocalError"), 'error');
        return { yearlyData: {}, leaveTypes: [] };
    }
}

function saveDataToLocalStorage(data) {
    try {
        if (state.defaultStartHour !== undefined) {
            data.defaultStartHour = state.defaultStartHour;
        }
        if (state.defaultEndHour !== undefined) {
            data.defaultEndHour = state.defaultEndHour;
        }
        renderStorageUsage(calculateDataSize(data));
        localStorage.setItem(LOCAL_STORAGE_KEYS.GUEST_USER_DATA, JSON.stringify(data));
        if (state.defaultStartHour !== undefined) {
            localStorage.setItem(LOCAL_STORAGE_KEYS.DEFAULT_START_HOUR, String(state.defaultStartHour));
        }
        if (state.defaultEndHour !== undefined) {
            localStorage.setItem(LOCAL_STORAGE_KEYS.DEFAULT_END_HOUR, String(state.defaultEndHour));
        }
    } catch (error) {
        Logger.error("Error saving local data:", error);
        showMessage(i18n.t("admin.msgSaveLocalError"), 'error');
    }
}

async function saveDataToFirestore(data, partialUpdate = null) {
    if (!state.userId) return;

    if (partialUpdate) {
        try {
            partialUpdate.lastSeen = serverTimestamp();
            await updateDoc(doc(db, COLLECTIONS.USERS, state.userId), partialUpdate);
            return;
        } catch (e) {
            // Fallback to full save if partial update fails (e.g. document doesn't exist)
            Logger.warn("Partial update failed, falling back to full merge:", e);
        }
    }
    const fullData = data ? { ...data, lastSeen: serverTimestamp() } : { lastSeen: serverTimestamp() };
    await setDoc(doc(db, COLLECTIONS.USERS, state.userId), fullData, { merge: true });
}

function loadOfflineData() {
    localStorage.setItem(LOCAL_STORAGE_KEYS.SESSION_MODE, 'offline');
    const data = loadDataFromLocalStorage(); // This now handles migration

    renderStorageUsage(calculateDataSize(data));

    const year = state.currentMonth.getFullYear();
    const yearlyData = data.yearlyData || {};
    const currentYearData = yearlyData[year] || { activities: {}, leaveOverrides: {} };

    const savedStart = localStorage.getItem(LOCAL_STORAGE_KEYS.DEFAULT_START_HOUR);
    const savedEnd = localStorage.getItem(LOCAL_STORAGE_KEYS.DEFAULT_END_HOUR);
    const startH = savedStart !== null ? parseInt(savedStart, 10) : (data.defaultStartHour ?? DEFAULT_TIME_SLOTS.START_HOUR);
    const endH = savedEnd !== null ? parseInt(savedEnd, 10) : (data.defaultEndHour ?? DEFAULT_TIME_SLOTS.END_HOUR);

    setState({
        yearlyData: yearlyData,
        currentYearData: currentYearData,
        leaveTypes: data.leaveTypes || [],
        isOnlineMode: false,
        userId: null,
        defaultStartHour: startH,
        defaultEndHour: endH
    });
    setupTbUserMenu(null);
    // Switch directly to app view (hide whatever view is currently visible, e.g. loginView or loadingView)
    const currentVisibleView = [DOM.loadingView, DOM.loginView, DOM.welcomeView].find(v => v && !v.classList.contains('hidden')) || DOM.loadingView;
    restoreLastView(currentVisibleView);
    DOM.navTogBtn.classList.remove('hidden');
}

async function performTrackerReset() {
    // Safety check: Ensure we are NOT in Tog View when resetting APP_NAME
    if (DOM.togView && !DOM.togView.classList.contains('hidden')) {
        Logger.warn(`Attempted to reset ${APP_NAME} data while in Tog View. Aborting.`);
        return;
    }

    const button = DOM.confirmResetModal.querySelector('#confirm-reset-btn');
    setButtonLoadingState(button, true);
    await waitForDOMUpdate();

    // Define the reset state
    const resetState = {
        yearlyData: {},
        currentYearData: { activities: {}, leaveOverrides: {} },
        leaveTypes: []
    };

    if (state.isOnlineMode && state.userId) {
        try {
            // Only update specific fields, preserving everything else (like togData, teamId)
            const updates = {
                yearlyData: {},
                leaveTypes: []
            };

            await updateDoc(doc(db, COLLECTIONS.USERS, state.userId), updates);

            // This will trigger onSnapshot, which will update the local state.
            triggerTeamSync();
            showMessage(i18n.t("messages.cloudResetSuccess"), 'success');

        } catch (error) {
            Logger.error("Error resetting cloud data:", error);
            showMessage(i18n.t("messages.cloudResetError"), 'error');
        }
    } else {
        localStorage.removeItem(LOCAL_STORAGE_KEYS.GUEST_USER_DATA);
        setState(resetState);
        updateView();
        showMessage(i18n.t("messages.localResetSuccess"), 'success');
    }

    DOM.confirmResetModal.classList.remove('visible');
    setButtonLoadingState(button, false);
}

async function updateActivityOrder() {
    const dateKey = getYYYYMMDD(state.selectedDate);
    const year = state.selectedDate.getFullYear();
    const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData || {}));

    if (!updatedYearlyData[year]) {
        updatedYearlyData[year] = { activities: {}, leaveOverrides: {} };
    }
    if (!updatedYearlyData[year].activities) {
        updatedYearlyData[year].activities = {};
    }

    let dayData = updatedYearlyData[year].activities[dateKey];

    // If dayData doesn't exist or has no stored activities, populate default slots first if weekday
    const startH = state.defaultStartHour ?? 8;
    const endH = state.defaultEndHour ?? 18;
    const hasStored = dayData && Object.keys(dayData).filter(key => key !== '_userCleared' && key !== 'note' && key !== 'leave').length > 0;
    if (!hasStored && (!dayData || dayData._userCleared !== true) && state.selectedDate.getDay() !== 0) {
        dayData = dayData ? { ...dayData } : {};
        for (let h = startH; h < endH; h++) {
            const timeKey = `${String(h).padStart(2, '0')}:00-${String(h + 1).padStart(2, '0')}:00`;
            if (!dayData[timeKey]) dayData[timeKey] = { text: "", order: h - startH };
        }
    } else if (!dayData) {
        dayData = {};
    }

    const orderedTimeKeys = Array.from(DOM.dailyActivityTableBody.children).map(row => row.dataset.time).filter(Boolean);
    const newDayData = {};

    if (dayData.note) newDayData.note = dayData.note;
    if (dayData.leave) newDayData.leave = dayData.leave;
    if (dayData._userCleared) newDayData._userCleared = true;

    orderedTimeKeys.forEach((timeKey, index) => {
        const originalEntry = dayData[timeKey] || { text: '' };
        newDayData[timeKey] = { ...originalEntry, order: index };
    });

    updatedYearlyData[year].activities[dateKey] = newDayData;
    const currentYearData = updatedYearlyData[year];

    setState({ yearlyData: updatedYearlyData, currentYearData: currentYearData });

    try {
        const timestamp = Date.now();
        state.lastUpdated = timestamp;
        const partialUpdate = {
            [`yearlyData.${year}.activities.${dateKey}`]: newDayData,
            lastUpdated: timestamp
        };
        await persistData({ yearlyData: updatedYearlyData, leaveTypes: state.leaveTypes, lastUpdated: timestamp }, partialUpdate);
        showMessage(i18n.t("messages.activitiesReordered"), 'success');
    } catch (error) {
        Logger.error("Failed to reorder activities:", error);
        showMessage(i18n.t("messages.orderSaveError"), "error");
        // NOTE: Consider rolling back state on error
    }
}

async function deleteActivity(dateKey, timeKey) {
    const timestamp = Date.now();
    state.lastUpdated = timestamp;

    const year = parseInt(dateKey.split('-')[0], 10);
    const originalYearlyData = JSON.parse(JSON.stringify(state.yearlyData));
    const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData));

    if (!updatedYearlyData[year]) {
        updatedYearlyData[year] = { activities: {}, leaveOverrides: {} };
    }
    if (!updatedYearlyData[year].activities) {
        updatedYearlyData[year].activities = {};
    }

    let dayData = updatedYearlyData[year].activities[dateKey];
    const hasStored = dayData && Object.keys(dayData).filter(key => key !== '_userCleared' && key !== 'note' && key !== 'leave').length > 0;
    const dateObj = new Date(dateKey + 'T00:00:00');

    if (!hasStored && (!dayData || dayData._userCleared !== true) && dateObj.getDay() !== 0) {
        dayData = dayData ? { ...dayData } : {};
        const startH = state.defaultStartHour ?? 8;
        const endH = state.defaultEndHour ?? 18;
        for (let h = startH; h < endH; h++) {
            const slotKey = `${String(h).padStart(2, '0')}:00-${String(h + 1).padStart(2, '0')}:00`;
            if (!dayData[slotKey]) dayData[slotKey] = { text: "", order: h - startH };
        }
        updatedYearlyData[year].activities[dateKey] = dayData;
    }

    if (!updatedYearlyData[year].activities[dateKey] || !updatedYearlyData[year].activities[dateKey][timeKey]) {
        return;
    }

    try {
        // Perform the deletion from the copied data
        delete updatedYearlyData[year].activities[dateKey][timeKey];

        const dayHasNoMoreActivities = Object.keys(updatedYearlyData[year].activities[dateKey]).filter(k => k !== '_userCleared' && k !== 'note' && k !== 'leave').length === 0;
        if (dayHasNoMoreActivities) {
            updatedYearlyData[year].activities[dateKey]._userCleared = true;
        }

        const currentYearData = updatedYearlyData[year];

        // Optimistic UI update
        setState({ yearlyData: updatedYearlyData, currentYearData: currentYearData });
        updateView();

        // Persist the changes
        if (state.isOnlineMode && state.userId) {
            const userDocRef = doc(db, COLLECTIONS.USERS, state.userId);
            let updates;
            if (!hasStored) {
                // Since this day had unpersisted default slots, write the entire day object to Firestore
                updates = {
                    [`yearlyData.${year}.activities.${dateKey}`]: updatedYearlyData[year].activities[dateKey],
                    lastUpdated: timestamp
                };
            } else {
                const fieldPathToDelete = `yearlyData.${year}.activities.${dateKey}.${timeKey}`;
                updates = {
                    [fieldPathToDelete]: deleteField(),
                    lastUpdated: timestamp
                };

                if (dayHasNoMoreActivities) {
                    updates[`yearlyData.${year}.activities.${dateKey}._userCleared`] = true;
                }
            }

            await updateDoc(userDocRef, updates);
        } else {
            saveDataToLocalStorage({ yearlyData: updatedYearlyData, leaveTypes: state.leaveTypes, lastUpdated: timestamp });
        }
        showMessage(i18n.t("messages.activityDeleted"), 'success');

    } catch (error) {
        Logger.error("Failed to delete activity:", error);
        showMessage(i18n.t("messages.deleteSaveError"), "error");
        // Rollback on error
        const currentYear = state.currentMonth.getFullYear();
        const rolledBackCurrentYearData = originalYearlyData[currentYear] || { activities: {}, leaveOverrides: {} };
        setState({ yearlyData: originalYearlyData, currentYearData: rolledBackCurrentYearData });
        updateView();
    }
}

// --- CSV Restore/Backup ---
function escapeCsvField(field) {
    const fieldStr = String(field || '');
    if (/[",\n]/.test(fieldStr)) {
        return `"${fieldStr.replace(/"/g, '""')}"`;
    }
    return fieldStr;
}

function downloadCSV() {
    const csvRows = [
        ["Type", "Detail1", "Detail2", "Detail3", "Detail4"] // Headers
    ];

    // Backup Leave Types and Leave Overrides
    state.leaveTypes.forEach(lt => {
        csvRows.push(["LEAVE_TYPE", lt.id, lt.name, lt.totalDays, lt.color]);
    });

    Object.keys(state.yearlyData).forEach(year => {
        const yearData = state.yearlyData[year];
        if (yearData.leaveOverrides) {
            Object.keys(yearData.leaveOverrides).forEach(leaveTypeId => {
                const overrideData = yearData.leaveOverrides[leaveTypeId] || {};
                if (overrideData.totalDays !== undefined || overrideData.hidden) {
                    csvRows.push([
                        "LEAVE_OVERRIDE",
                        year,
                        leaveTypeId,
                        overrideData.totalDays,
                        overrideData.hidden ? "TRUE" : "FALSE"
                    ]);
                }
            });
        }
    });

    // Get all date keys from all years and sort them
    const allDateKeys = Object.values(state.yearlyData)
        .filter(yearData => yearData.activities) // Guard against years with no activities object
        .flatMap(yearData => Object.keys(yearData.activities));
    const sortedDateKeys = [...new Set(allDateKeys)].sort();

    sortedDateKeys.forEach(dateKey => {
        const year = dateKey.substring(0, 4);
        const dayData = state.yearlyData[year]?.activities[dateKey];
        if (!dayData) return;

        // Backup Note, Leave, User Cleared Flag, and Activities for the day
        if (dayData.note) {
            csvRows.push(["NOTE", dateKey, dayData.note, "", ""]);
        }
        if (dayData.leave) {
            csvRows.push(["LEAVE", dateKey, dayData.leave.typeId, dayData.leave.dayType, ""]);
        }
        if (dayData._userCleared) {
            csvRows.push(["USER_CLEARED", dateKey, "", "", ""]);
        }
        const activities = Object.keys(dayData)
            .filter(key => key !== 'note' && key !== 'leave' && key !== '_userCleared')
            .map(timeKey => ({ time: timeKey, ...dayData[timeKey] }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        activities.forEach(activity => {
            if (activity.text?.trim()) {
                csvRows.push(["ACTIVITY", dateKey, activity.time, activity.text, activity.order]);
            }
        });
    });

    if (csvRows.length <= 1) {
        return showMessage(i18n.t("messages.noBackupData"), 'info');
    }

    const csvString = csvRows.map(row => row.map(escapeCsvField).join(",")).join("\n");

    const link = document.createElement("a");
    link.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvString);
    link.download = `${BACKUP_PREFIX}${getYYYYMMDD(new Date())}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const csvContent = e.target.result;

            const yearlyDataCopy = JSON.parse(JSON.stringify(state.yearlyData));
            const leaveTypesMap = new Map(state.leaveTypes.map(lt => [lt.id, { ...lt }]));

            const Papa = (await import('papaparse')).default;
            const parsed = Papa.parse(csvContent, {
                skipEmptyLines: true
            });

            const rows = parsed.data;

            if (rows.length <= 1) {
                return showMessage(i18n.t("messages.emptyCSV"), 'error');
            }

            let processedRows = 0;
            // Skip the header row
            rows.slice(1).forEach(row => {
                if (row.length < 2) return;

                const [type, detail1, detail2, detail3, detail4] = row;
                let rowProcessed = false;
                // Trim potential whitespace from the type
                const recordType = (type || '').trim().toUpperCase();

                switch (recordType) {
                    case 'LEAVE_TYPE':
                        if (detail1 && detail2 && detail3 !== undefined && detail4) {
                            leaveTypesMap.set(detail1, {
                                id: detail1,
                                name: detail2,
                                totalDays: parseFloat(detail3) || 0,
                                color: detail4
                            });
                            rowProcessed = true;
                        }
                        break;

                    case 'LEAVE_OVERRIDE':
                        const year = detail1;
                        const leaveTypeId = detail2;
                        const totalDays = parseFloat(detail3);
                        if (year && leaveTypeId && !isNaN(totalDays)) {
                            if (!yearlyDataCopy[year]) yearlyDataCopy[year] = { activities: {}, leaveOverrides: {} };
                            if (!yearlyDataCopy[year].leaveOverrides) yearlyDataCopy[year].leaveOverrides = {};
                            yearlyDataCopy[year].leaveOverrides[leaveTypeId] = { totalDays };
                            rowProcessed = true;
                        }
                        break;

                    case 'NOTE':
                    case 'LEAVE':
                    case 'ACTIVITY':
                    case 'USER_CLEARED':
                        const dateKey = detail1;
                        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
                            Logger.warn(`Skipping row with invalid date format: ${dateKey}`);
                            return;
                        }
                        const activityYear = dateKey.substring(0, 4);

                        if (!yearlyDataCopy[activityYear]) yearlyDataCopy[activityYear] = { activities: {}, leaveOverrides: {} };
                        if (!yearlyDataCopy[activityYear].activities[dateKey]) yearlyDataCopy[activityYear].activities[dateKey] = {};

                        const dayData = yearlyDataCopy[activityYear].activities[dateKey];

                        if (recordType === 'NOTE') {
                            dayData.note = detail2;
                            rowProcessed = true;
                        } else if (recordType === 'LEAVE') {
                            dayData.leave = { typeId: detail2, dayType: detail3 || 'full' };
                            rowProcessed = true;
                        } else if (recordType === 'ACTIVITY') {
                            const time = detail2;
                            if (time) {
                                dayData[time] = { text: detail3 || "", order: isNaN(parseInt(detail4, 10)) ? 0 : parseInt(detail4, 10) };
                                rowProcessed = true;
                            }
                        } else if (recordType === 'USER_CLEARED') {
                            dayData._userCleared = true;
                            rowProcessed = true;
                        }
                        break;
                }
                if (rowProcessed) processedRows++;
            });

            const finalLeaveTypes = Array.from(leaveTypesMap.values());
            const currentYear = state.currentMonth.getFullYear();
            const newCurrentYearData = yearlyDataCopy[currentYear] || { activities: {}, leaveOverrides: {} };

            setState({
                leaveTypes: finalLeaveTypes,
                yearlyData: yearlyDataCopy,
                currentYearData: newCurrentYearData
            });

            await persistData({
                yearlyData: yearlyDataCopy,
                leaveTypes: finalLeaveTypes
            });
            triggerTeamSync();

            showMessage(i18n.t("messages.restoreSuccess").replace('{count}', processedRows), 'success');
            event.target.value = '';
            updateView();
        } catch (err) {
            Logger.error("Error during CSV restore:", err);
            showMessage(i18n.t("messages.restoreError"), 'error');
        }
    };
    reader.onerror = () => showMessage(i18n.t("messages.readError"), 'error');
    reader.readAsText(file);
}

function handleUserLogout() {
    if (state.unsubscribeFromFirestore) {
        state.unsubscribeFromFirestore();
    }

    // Clean up team subscriptions
    cleanupTeamSubscriptions();

    localStorage.removeItem(LOCAL_STORAGE_KEYS.SESSION_MODE);

    // 1. Reset splash screen to be visible behind the app (z-index -10)
    // IMPORTANT: Keep display: flex but z-index -10 so it acts as a wallpaper
    if (DOM.splashScreen) {
        DOM.splashScreen.style.display = 'flex';
        DOM.splashScreen.style.zIndex = '-10';
        DOM.splashText.style.display = 'none';
        DOM.tapToBegin.style.display = 'none';
        DOM.splashLoading.style.display = 'none';
        DOM.splashText.classList.remove('animating-out');
        DOM.splashScreen.style.cursor = 'default';
        // Ensure opacity is 1 so it's visible behind the fading app
        DOM.splashScreen.style.opacity = '1';
        DOM.splashScreen.style.backgroundColor = ''; // Reset transparent bg if set
    }

    // 2. Fade out App View manually
    let viewToFade = null;
    if (DOM.appView && !DOM.appView.classList.contains('hidden')) {
        viewToFade = DOM.appView;
    } else if (DOM.togView && !DOM.togView.classList.contains('hidden')) {
        viewToFade = DOM.togView;
    }

    if (viewToFade) {
        viewToFade.style.transition = 'opacity 0.5s ease-out';
        viewToFade.style.opacity = '0';

        // Wait for fade out to complete (500ms)
        setTimeout(() => {
            // 3. Hide View completely after fade
            viewToFade.classList.add('hidden');

            // 4. Perform state cleanup and switch to login
            performLogoutCleanup();
        }, 500);
    } else {
        performLogoutCleanup();
    }
}

function performLogoutCleanup() {
    setState({
        currentMonth: new Date(),
        selectedDate: new Date(),
        yearlyData: {},
        currentYearData: { activities: {}, leaveOverrides: {} },
        leaveTypes: [],
        userId: null,
        isOnlineMode: false,
        unsubscribeFromFirestore: null,
        logoTapCount: 0,
        currentTeam: null,
        teamName: null,
        teamRole: null,
        teamMembers: [],
        teamMembersData: {},
        unsubscribeFromTeam: null,
        unsubscribeFromTeamMembers: [],
        isUpdating: false,
        lastUpdated: 0,
        // Reset role/admin state so admin-only UI is cleared on logout
        userRole: USER_ROLES.STANDARD,
        superAdmins: []
    });

    // Hide the TOG nav button (it was shown on login) so it doesn't linger
    // on the login screen.
    if (DOM.navTogBtn) DOM.navTogBtn.classList.add('hidden');

    // Remove the admin dashboard button if present. With userRole/superAdmins
    // now reset above, renderAdminButton() will remove the existing button.
    renderAdminButton();

    // Ensure BOTH app-related views are hidden (not just the one that was
    // faded out) so neither the tracker nor the tog view can show behind login.
    if (DOM.appView) DOM.appView.classList.add('hidden');
    if (DOM.togView) DOM.togView.classList.add('hidden');

    // 5. Show Login View
    // Since appView is now strictly hidden (display: none), switchView will only handle showing loginView
    switchView(DOM.loginView, null);
}

async function initAuth() {
    await authService.initAuthBackend();
    
    let initialAuthResolved = false;
    
    // Add a timeout to force guest mode if Firebase auth takes too long (e.g. flaky network)
    const authTimeout = setTimeout(() => {
        if (!initialAuthResolved) {
            Logger.warn("Firebase Auth timed out, falling back to offline mode.");
            initialAuthResolved = true; // prevent double firing
            showMessage("Offline mode. Loading local data...", "info");
            loadOfflineData();
        }
    }, 5000);

    authService.onAuthChange((user) => {
        if (initialAuthResolved && !user) return; // Ignore if we already timed out and fell back to guest
        initialAuthResolved = true;
        clearTimeout(authTimeout);

        // If the user hasn't seen the current version of the Welcome Screen, intercept the flow
        if (!hasSeenWelcomeScreen()) {
            showWelcomeScreen(DOM, switchView, setupSplashTapListener, user);
            return;
        }

        // Standard Flow (User has seen the Welcome Screen)
        if (user) {
            // User is logged in: Proceed to login flow (which shows spinner -> app)
            // Splash screen remains up (z-index 100) showing loading spinner until app is ready.
            handleUserLogin(user);
        } else {
            if (state.isLoggingOut) {
                // Let handleUserLogout manage the transition to avoid glitches
                return;
            }
            const sessionMode = localStorage.getItem(LOCAL_STORAGE_KEYS.SESSION_MODE);
            if (sessionMode === 'offline') {
                loadOfflineData(); // Centralized offline data loading
            } else {
                // User not logged in: Prepare Login View (behind splash)
                switchView(DOM.loginView, DOM.loadingView);
                // Enable "Tap to Begin" interaction on Splash Screen
                setupSplashTapListener();
            }
        }
        DOM.contentWrapper.style.opacity = '1';
        DOM.footer.style.opacity = '1';
    });
}

async function signUpWithEmail(email, password) {
    const button = DOM.emailSignupBtn;
    let hasError = false;
    if (!email) {
        setInputErrorState(document.getElementById('email-input'), true);
        hasError = true;
    }
    if (password.length < 6) {
        setInputErrorState(document.getElementById('password-input'), true);
        hasError = true;
    }
    if (hasError) {
        return showMessage(i18n.t("auth.msgRequired"), 'error');
    }

    setButtonLoadingState(button, true);
    try {
        sessionStorage.setItem('tb_explicit_login_event', 'true');
        const newUser = await authService.signUpWithEmail(email, password);
        handleUserLogin(newUser);
    } catch (error) {
        if (error.code === 'auth/email-already-in-use') {
            showMessage(i18n.t("auth.msgAccountExists"), 'error');
        } else {
            showMessage(i18n.t("auth.msgSignUpFailed").replace('{error}', error.message), 'error');
        }
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function editTeamName() {
    const button = DOM.editTeamNameModal.querySelector('#save-edit-team-name-btn');
    const newTeamName = DOM.newTeamNameInput.value.trim();

    if (!newTeamName) {
        showMessage(i18n.t("team.msgNameRequired"), 'error');
        return;
    }

    setButtonLoadingState(button, true);
    try {
        const teamRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam);
        const teamSnap = await getDoc(teamRef);
        if (!teamSnap.exists()) {
            throw new Error("Team not found.");
        }
        if (teamSnap.data().adminId !== state.userId) {
            throw new Error("Only the team admin can change the team name.");
        }

        await updateDoc(teamRef, {
            name: newTeamName
        });
        showMessage(i18n.t("team.msgNameUpdated"), 'success');
        closeEditTeamNameModal();
    } catch (error) {
        Logger.error('Error updating team name:', error);
        showMessage(i18n.t("team.msgNameUpdateFailed").replace('{error}', error.message), 'error');
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function updateTeamRoomCode() {
    const button = DOM.editRoomCodeModal?.querySelector('#save-edit-room-code-btn') || DOM.saveEditRoomCodeBtn;
    let newCode = DOM.newRoomCodeInput.value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');

    if (!newCode || newCode.length < 3 || newCode.length > 20) {
        showMessage(i18n.t("team.msgRoomCodeInvalid") || "Room code must be between 3 and 20 alphanumeric characters or hyphens.", 'error');
        return;
    }

    if (newCode === state.currentTeam) {
        closeEditRoomCodeModal();
        return;
    }

    const currentUser = authService.getCurrentUser();
    const isSuperAdmin = state.superAdmins.includes(currentUser?.email);
    const isAdmin = state.teamRole === TEAM_ROLES.ADMIN;

    if (!isAdmin && !isSuperAdmin) {
        showMessage(i18n.t("team.msgOnlyAdminCanUpdateRoomCode"), 'error');
        return;
    }

    setButtonLoadingState(button, true);
    const oldCode = state.currentTeam;

    try {
        const newTeamRef = doc(db, COLLECTIONS.TEAMS, newCode);
        const oldTeamRef = doc(db, COLLECTIONS.TEAMS, oldCode);

        // 1. Check if new code is already taken by another team
        const newTeamSnap = await getDoc(newTeamRef);
        if (newTeamSnap.exists()) {
            throw new Error((i18n.t("team.msgRoomCodeInUse") || "Room code '{code}' is already in use by another team.").replace('{code}', newCode));
        }

        const oldTeamSnap = await getDoc(oldTeamRef);
        if (!oldTeamSnap.exists()) {
            throw new Error("Original team document not found.");
        }

        const oldTeamData = oldTeamSnap.data();
        const updatedTeamData = {
            ...oldTeamData,
            roomCode: newCode
        };

        // 2. Create new team document
        await setDoc(newTeamRef, updatedTeamData);

        // 3. Copy member summaries subcollection
        const oldSummariesRef = collection(db, COLLECTIONS.TEAMS, oldCode, COLLECTIONS.MEMBER_SUMMARIES);
        const summariesSnap = await getDocs(oldSummariesRef);
        for (const summaryDoc of summariesSnap.docs) {
            const newSummaryRef = doc(db, COLLECTIONS.TEAMS, newCode, COLLECTIONS.MEMBER_SUMMARIES, summaryDoc.id);
            await setDoc(newSummaryRef, summaryDoc.data());
            await deleteDoc(summaryDoc.ref);
        }

        // 4. Update teamId for all members in USERS collection
        const memberIds = Object.keys(oldTeamData.members || {});
        for (const memberId of memberIds) {
            const userRef = doc(db, COLLECTIONS.USERS, memberId);
            await updateDoc(userRef, { teamId: newCode });
        }

        // 5. Delete old team document
        await deleteDoc(oldTeamRef);

        // 6. Cleanup old subscription & update state
        cleanupTeamSubscriptions();
        setState({ currentTeam: newCode });

        showMessage((i18n.t("team.msgRoomCodeUpdated") || "Room code updated to '{code}'!").replace('{code}', newCode), 'success');
        closeEditRoomCodeModal();

        // 7. Subscribe to new team & re-render
        subscribeToTeamData();
        renderTeamSection();

    } catch (error) {
        Logger.error('Error updating room code:', error);
        showMessage(error.message || "Failed to update room code.", 'error');
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function signInWithEmail(email, password) {
    const button = DOM.emailSigninBtn;
    let hasError = false;
    if (!email) {
        setInputErrorState(document.getElementById('email-input'), true);
        hasError = true;
    }
    if (!password) {
        setInputErrorState(document.getElementById('password-input'), true);
        hasError = true;
    }
    if (hasError) {
        return showMessage(i18n.t("auth.msgEmailPasswordRequired"), 'error');
    }

    setButtonLoadingState(button, true);
    try {
        sessionStorage.setItem('tb_explicit_login_event', 'true');
        const signedInUser = await authService.signInWithEmail(email, password);
        handleUserLogin(signedInUser);
    } catch (error) {
        if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
            showMessage(i18n.t("auth.msgAuthFailed"), 'error');
        } else {
            showMessage(i18n.t("auth.msgSignInFailed").replace('{error}', error.message), 'error');
        }
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function resetPassword(email) {
    const button = DOM.forgotPasswordBtn;
    if (!email) {
        setInputErrorState(document.getElementById('email-input'), true);
        return showMessage(i18n.t("auth.msgEmailRequired"), 'info');
    }
    setButtonLoadingState(button, true);
    button.classList.add('loading');
    try {
        await authService.sendPasswordReset(email);
        showMessage(i18n.t("auth.msgResetEmailSent"), 'success');
    } catch (error) {
        showMessage(i18n.t("auth.msgResetEmailFailed").replace('{error}', error.message), 'error');
    } finally {
        setButtonLoadingState(button, false);
        button.classList.remove('loading');
    }
}

async function signInWithGoogle() {
    const button = DOM.googleSigninBtn;
    setButtonLoadingState(button, true);
    try {
        sessionStorage.setItem('tb_explicit_login_event', 'true');
        const user = await authService.signInWithSSO();
        handleUserLogin(user);
    } catch (error) {
        showMessage(i18n.t("auth.msgGoogleFailed").replace('{error}', error.message), 'error');
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function appSignOut() {
    sessionStorage.removeItem('tb_just_logged_in');
    sessionStorage.removeItem('tb_explicit_login_event');
    if (state.isOnlineMode) {
        try {
            setState({ isLoggingOut: true });
            await authService.logOut();
            handleUserLogout();
        } catch (error) {
            setState({ isLoggingOut: false });
            showMessage(i18n.t("auth.msgSignOutFailed").replace('{error}', error.message), 'error');
        }
    } else {
        handleUserLogout();
    }
}

function applyTheme(theme) {
    const lightIcon = document.getElementById('theme-icon-light');
    const darkIcon = document.getElementById('theme-icon-dark');
    const themeColorMeta = document.getElementById('theme-color-meta');

    if (theme === 'dark') {
        document.body.classList.add('dark');
        lightIcon.classList.remove('hidden');
        darkIcon.classList.add('hidden');
        if (themeColorMeta) themeColorMeta.content = '#000000';
    } else {
        document.body.classList.remove('dark');
        lightIcon.classList.add('hidden');
        darkIcon.classList.remove('hidden');
        if (themeColorMeta) themeColorMeta.content = '#f0f2f5';
    }
}

function toggleTheme() {
    const isDark = document.body.classList.contains('dark');
    const newTheme = isDark ? 'light' : 'dark';
    localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, newTheme);
    applyTheme(newTheme);
}

function loadTheme() {
    const savedTheme = localStorage.getItem(LOCAL_STORAGE_KEYS.THEME);
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    if (savedTheme) {
        applyTheme(savedTheme);
    } else if (systemPrefersDark) {
        applyTheme('dark');
    } else {
        applyTheme('light');
    }
}

function setupDoubleClickConfirm(element, actionKey, messageKey, callback) {
    if (!element) return;
    element?.addEventListener('click', (e) => {
        if (state.confirmAction[actionKey]) {
            callback(e);
            delete state.confirmAction[actionKey];
            element.classList.remove('confirm-action');
        } else {
            Object.keys(state.confirmAction).forEach(key => {
                const el = state.confirmAction[key].element;
                if (el) el.classList.remove('confirm-action');
            });
            state.confirmAction = {};

            state.confirmAction[actionKey] = {
                element: element,
                timeoutId: setTimeout(() => {
                    element.classList.remove('confirm-action');
                    delete state.confirmAction[actionKey];
                }, 3000)
            };
            element.classList.add('confirm-action');
            // If messageKey looks like a translation key (no spaces), translate it.
            // Otherwise use it as is (backward compatibility or literal string).
            const msg = (messageKey && !messageKey.includes(' ')) ? i18n.t(messageKey) : messageKey;
            showMessage(msg, 'info');
        }
    });
}

function handleMoveUpClick(currentRow) {
    if (currentRow.previousElementSibling) {
        triggerHapticFeedback('medium');
        DOM.dailyActivityTableBody.insertBefore(currentRow, currentRow.previousElementSibling);
        updateActivityOrder();
    }
}

function handleMoveDownClick(currentRow) {
    if (currentRow.nextElementSibling) {
        triggerHapticFeedback('medium');
        DOM.dailyActivityTableBody.insertBefore(currentRow.nextElementSibling, currentRow);
        updateActivityOrder();
    }
}

function handleInlineEditClick(event) {
    const target = event.currentTarget;
    if (state.editingInlineTimeKey && state.editingInlineTimeKey !== target.dataset.time) {
        DOM.dailyActivityTableBody.querySelector(`[data-time="${state.editingInlineTimeKey}"]`)?.blur();
    }
    target.classList.add('editing');
    setState({ editingInlineTimeKey: target.dataset.time });
}

function handleInlineEditBlur(event) {
    const target = event.currentTarget;
    const timeKey = target.dataset.time;
    if (state.editingInlineTimeKey === timeKey) {
        setState({ editingInlineTimeKey: null });
        if (target.classList.contains('time-editable')) {
            const newTimeKey = target.innerText.trim();

            // Only save if the time value has actually changed
            if (timeKey !== newTimeKey) {
                saveData({ type: ACTION_TYPES.UPDATE_TIME, payload: { oldTimeKey: timeKey, newTimeKey } });
            }
        } else {
            const dateKey = getYYYYMMDD(state.selectedDate);
            const year = state.selectedDate.getFullYear();
            const existingText = (state.yearlyData[year]?.activities?.[dateKey]?.[timeKey]?.text || '').trim();
            const newText = target.innerText.trim();

            // Only save if the activity text value has actually changed
            if (newText !== existingText) {
                saveData({ type: ACTION_TYPES.UPDATE_ACTIVITY_TEXT, payload: { timeKey: timeKey, newText: newText } });
            }
        }
    }
    target.classList.remove('editing');
}

function handleInlineEditKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        const target = event.target;
        event.preventDefault();
        // Manually trigger save, then blur (safe to call twice due to state check)
        handleInlineEditBlur({ currentTarget: target });
        target.blur();
    }
}

// --- Easter Egg Functions ---
function createMagicParticles() {
    if (isMobileDevice()) return; // Disable particles on mobile for performance

    const particleCount = 12;
    const container = DOM.logoContainer;
    if (!container) return;

    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'magic-particle';

        const angle = (i / particleCount) * 360;
        const radius = 40 + Math.random() * 20;
        const x = Math.cos(angle * Math.PI / 180) * radius;
        const y = Math.sin(angle * Math.PI / 180) * radius;

        particle.style.setProperty('--x', `${x}px`);
        particle.style.setProperty('--y', `${y}px`);

        const colors = ['#ffd700', '#ffec80', '#ffab40'];
        particle.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];

        container.appendChild(particle);

        setTimeout(() => {
            particle.remove();
        }, 800);
    }
}

function handleLogoTap() {
    state.logoTapCount++;

    if (navigator.vibrate) {
        navigator.vibrate(50);
    }

    DOM.appLogo.classList.add('is-shaking');
    setTimeout(() => {
        DOM.appLogo.classList.remove('is-shaking');
    }, 500);

    createMagicParticles();

    if (state.logoTapCount >= 7) {
        state.logoTapCount = 0;

        const returnToApp = () => {
            DOM.splashScreen.style.zIndex = '-10';
            DOM.splashScreen.style.display = 'none';
        };

        DOM.splashText.style.display = 'block';
        DOM.splashText.classList.remove('animating-out');
        DOM.tapToBegin.style.display = 'block';
        DOM.tapToBegin.classList.remove('hiding');
        DOM.splashLoading.style.display = 'none';

        DOM.splashScreen.style.display = 'flex';
        DOM.splashScreen.style.zIndex = '100';
        DOM.splashScreen.style.cursor = 'pointer';
        DOM.splashScreen.style.opacity = '1';
        DOM.splashScreen.style.backgroundColor = '#0f172a';

        DOM.splashScreen?.addEventListener('click', returnToApp, { once: true });
    }
}

function loadSplashScreenVideo() {
    const splashImage = document.getElementById('splash-image');
    if (!splashImage) return;

    const videoSrc = splashImage.dataset.videoSrc;
    if (!videoSrc) return;

    const video = document.createElement('video');
    video.id = 'splash-video';
    video.style.position = 'absolute';
    video.style.top = '50%';
    video.style.left = '50%';
    video.style.minWidth = '100%';
    video.style.minHeight = '100%';
    video.style.width = 'auto';
    video.style.height = 'auto';
    video.style.transform = 'translateX(-50%) translateY(-50%)';
    video.style.objectFit = 'cover';
    video.style.zIndex = '11';
    video.style.opacity = '0';
    video.style.transition = 'opacity 0.5s ease-in';
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    // Set src directly for better compatibility
    video.src = videoSrc;

    const track = document.createElement('track');
    track.kind = 'captions';
    track.label = 'English';
    track.srclang = 'en';
    track.src = 'data:text/vtt;base64,V0VCVVRUClxu'; // Empty VTT file
    track.default = true;
    video.appendChild(track);

    const showVideo = () => {
        video.style.opacity = '1';
    };

    // Use addEventListener for better reliability
    video?.addEventListener('canplay', showVideo, { once: true });
    video?.addEventListener('loadeddata', showVideo, { once: true });

    // Explicitly try to play
    video.play().catch(error => {
        Logger.warn("Autoplay failed:", error);
    });

    splashImage.parentNode.insertBefore(video, splashImage.nextSibling);
}


// --- Leave Management ---
function getVisibleLeaveTypesForYear(year) {
    const yearData = state.yearlyData[year] || {};
    const overrides = yearData.leaveOverrides || {};
    return state.leaveTypes.filter(lt => {
        if (overrides[lt.id]?.hidden) return false;
        if (lt.limitYear && lt.limitYear !== year) return false;
        return true;
    });
}

function getEffectiveLeaveTypeConfig(lt, year) {
    if (!lt) return null;
    const yearData = state.yearlyData[year] || {};
    const overrides = yearData.leaveOverrides || {};
    const override = overrides[lt.id] || {};

    return {
        ...lt,
        totalDays: override.totalDays !== undefined ? override.totalDays : lt.totalDays,
        carryover: override.carryover !== undefined ? override.carryover : lt.carryover,
        accrual: override.accrual !== undefined ? override.accrual : lt.accrual
    };
}

function calculateAccrualDetails(leaveType, year, asOfDate = new Date()) {
    const accrual = leaveType?.accrual;
    if (!accrual || !accrual.enabled) {
        const total = typeof leaveType?.totalDays === 'number' ? leaveType.totalDays : (parseFloat(leaveType?.totalDays) || 0);
        return {
            isAccrual: false,
            startingBalance: total,
            monthlyRate: 0,
            accrualDay: 1,
            accruedMonths: 0,
            accruedDays: total,
            projectedAnnualTotal: total,
            totalDays: total
        };
    }

    const startingBalance = parseFloat(accrual.startingBalance) || 0;
    const monthlyRate = parseFloat(accrual.monthlyRate) || 0;
    const accrualDay = parseInt(accrual.accrualDay, 10) || 1;
    const projectedAnnualTotal = parseFloat((startingBalance + (12 * monthlyRate)).toFixed(2));

    const asOfYear = asOfDate.getFullYear();
    let accruedMonths = 0;

    if (year < asOfYear) {
        accruedMonths = 12;
    } else if (year > asOfYear) {
        accruedMonths = 0;
    } else {
        const asOfMonth = asOfDate.getMonth();
        const asOfDay = asOfDate.getDate();
        let count = 0;
        for (let m = 0; m <= 11; m++) {
            if (m < asOfMonth) {
                count++;
            } else if (m === asOfMonth) {
                const daysInMonth = new Date(year, m + 1, 0).getDate();
                const effectiveCreditDay = Math.min(accrualDay, daysInMonth);
                if (asOfDay >= effectiveCreditDay) {
                    count++;
                }
            }
        }
        accruedMonths = count;
    }

    const accruedDays = parseFloat((startingBalance + (accruedMonths * monthlyRate)).toFixed(2));

    return {
        isAccrual: true,
        startingBalance,
        monthlyRate,
        accrualDay,
        accruedMonths,
        accruedDays,
        projectedAnnualTotal,
        totalDays: projectedAnnualTotal
    };
}

function getEvaluationDateForCurrentView() {
    const currentMonth = state.currentMonth || new Date();
    const viewYear = currentMonth.getFullYear();
    const viewMonth = currentMonth.getMonth();
    // Evaluate as of the end of the viewed month in that specific year (e.g. Aug 31, 2026 or May 31, 2027)
    return new Date(viewYear, viewMonth + 1, 0, 23, 59, 59);
}

let currentLeaveModalMode = 'fixed';

function setLeaveModalAccrualMode(mode) {
    currentLeaveModalMode = mode;
    if (mode === 'monthly') {
        DOM.accrualModeMonthlyBtn?.classList.add('bg-white', 'dark:bg-gray-700', 'text-gray-800', 'dark:text-gray-200', 'shadow-sm');
        DOM.accrualModeMonthlyBtn?.classList.remove('text-gray-500');
        DOM.accrualModeFixedBtn?.classList.remove('bg-white', 'dark:bg-gray-700', 'text-gray-800', 'dark:text-gray-200', 'shadow-sm');
        DOM.accrualModeFixedBtn?.classList.add('text-gray-500');
        DOM.accrualFieldsContainer?.classList.remove('hidden');
        DOM.standardDaysContainer?.classList.add('hidden');
        updateAccrualPreview();
    } else {
        DOM.accrualModeFixedBtn?.classList.add('bg-white', 'dark:bg-gray-700', 'text-gray-800', 'dark:text-gray-200', 'shadow-sm');
        DOM.accrualModeFixedBtn?.classList.remove('text-gray-500');
        DOM.accrualModeMonthlyBtn?.classList.remove('bg-white', 'dark:bg-gray-700', 'text-gray-800', 'dark:text-gray-200', 'shadow-sm');
        DOM.accrualModeMonthlyBtn?.classList.add('text-gray-500');
        DOM.accrualFieldsContainer?.classList.add('hidden');
        DOM.standardDaysContainer?.classList.remove('hidden');
    }
}

function updateAccrualPreview() {
    const start = parseFloat(DOM.accrualStartBalanceInput?.value) || 0;
    const rate = parseFloat(DOM.accrualMonthlyRateInput?.value) || 0;
    const total = parseFloat((start + (12 * rate)).toFixed(2));
    if (DOM.accrualProjectedText) {
        DOM.accrualProjectedText.textContent = i18n.t('tracker.projectedAnnualTotal', { days: total }) || `Projected annual total: ${total} days`;
    }
}

function updateAnnualTotalPreview() {
    if (!DOM.annualTotalProjectedText) return;
    const rawBase = parseFloat(DOM.leaveDaysInput?.value);
    const carryover = Math.max(0, parseFloat(DOM.leaveCarryoverInput?.value) || 0);
    if (!isNaN(rawBase) && carryover > 0) {
        const total = parseFloat((rawBase + carryover).toFixed(2));
        DOM.annualTotalProjectedText.textContent = i18n.t('tracker.annualTotalWithCarryover', {
            total,
            base: rawBase,
            carryover
        }) || `Total available: ${total} days (${rawBase} annual + ${carryover} carryover)`;
        DOM.annualTotalProjectedText.classList.remove('hidden');
    } else {
        DOM.annualTotalProjectedText.classList.add('hidden');
    }
}

function updateApplyAllYearsHint() {
    if (!DOM.applyAllYearsHint) return;
    const isEditing = Boolean(DOM.editingLeaveTypeId?.value);
    const applyToAllYears = DOM.limitLeaveToYearBtn?.dataset.limited === 'true';
    if (isEditing && applyToAllYears) {
        const year = state.currentMonth.getFullYear();
        DOM.applyAllYearsHint.textContent = i18n.t('tracker.applyAllYearsPastPreserved', { year }) || `Applies to ${year} & future years (past years preserved)`;
        DOM.applyAllYearsHint.classList.remove('hidden');
    } else {
        DOM.applyAllYearsHint.classList.add('hidden');
    }
}

function openLeaveTypeModal(leaveType = null) {
    state.previousActiveElement = document.activeElement;
    DOM.leaveTypeModal.classList.add('visible');
    if (leaveType) {
        const year = state.currentMonth.getFullYear();
        const effectiveConfig = getEffectiveLeaveTypeConfig(leaveType, year);
        const totalDays = effectiveConfig.totalDays;
        const carryover = Math.max(0, parseFloat(effectiveConfig.carryover) || 0);
        const accrual = effectiveConfig.accrual;

        DOM.leaveTypeModalTitle.dataset.i18n = 'editLeaveType';
        DOM.leaveTypeModalTitle.innerHTML = i18n.t('tracker.editLeaveType');
        DOM.editingLeaveTypeId.value = leaveType.id;
        DOM.leaveNameInput.value = leaveType.name;
        selectColorInPicker(leaveType.color);

        if (accrual && accrual.enabled) {
            setLeaveModalAccrualMode('monthly');
            DOM.leaveDaysInput.value = totalDays ?? '';
            if (DOM.leaveCarryoverInput) DOM.leaveCarryoverInput.value = 0;
            if (DOM.accrualStartBalanceInput) DOM.accrualStartBalanceInput.value = accrual.startingBalance ?? 0;
            if (DOM.accrualMonthlyRateInput) DOM.accrualMonthlyRateInput.value = accrual.monthlyRate ?? 1;
            if (DOM.accrualDayInput) DOM.accrualDayInput.value = accrual.accrualDay ?? 1;
            updateAccrualPreview();
        } else {
            setLeaveModalAccrualMode('fixed');
            const numericTotal = parseFloat(totalDays);
            DOM.leaveDaysInput.value = !isNaN(numericTotal) ? Math.max(0, parseFloat((numericTotal - carryover).toFixed(2))) : '';
            if (DOM.leaveCarryoverInput) DOM.leaveCarryoverInput.value = carryover;
            if (DOM.accrualStartBalanceInput) DOM.accrualStartBalanceInput.value = 0;
            if (DOM.accrualMonthlyRateInput) DOM.accrualMonthlyRateInput.value = 1;
            if (DOM.accrualDayInput) DOM.accrualDayInput.value = 1;
            updateAnnualTotalPreview();
        }

        // By default, changes are year-specific. User must click "Apply to all years" to make global changes.
        DOM.limitLeaveToYearBtn.dataset.limited = 'false';
        updateApplyAllYearsHint();
        DOM.deleteLeaveTypeBtn.classList.remove('hidden');
    } else {
        DOM.leaveTypeModalTitle.dataset.i18n = 'addNewLeaveType';
        DOM.leaveTypeModalTitle.innerHTML = i18n.t('tracker.addNewLeaveType');
        DOM.editingLeaveTypeId.value = '';
        DOM.leaveNameInput.value = '';
        DOM.leaveDaysInput.value = '';
        if (DOM.leaveCarryoverInput) DOM.leaveCarryoverInput.value = 0;
        selectColorInPicker(null);

        setLeaveModalAccrualMode('fixed');
        if (DOM.accrualStartBalanceInput) DOM.accrualStartBalanceInput.value = 0;
        if (DOM.accrualMonthlyRateInput) DOM.accrualMonthlyRateInput.value = 1;
        if (DOM.accrualDayInput) DOM.accrualDayInput.value = 1;
        updateAnnualTotalPreview();

        // By default, creating a leave type is year-specific.
        DOM.limitLeaveToYearBtn.dataset.limited = 'false';
        updateApplyAllYearsHint();
        DOM.deleteLeaveTypeBtn.classList.add('hidden');
    }
    DOM.leaveNameInput.focus();
}

function closeLeaveTypeModal() {
    DOM.leaveTypeModal.classList.remove('visible');
    if (state.previousActiveElement) {
        state.previousActiveElement.focus();
        state.previousActiveElement = null;
    }
}

function setupColorPicker() {
    const colors = Object.keys(COLOR_MAP);
    DOM.leaveColorPicker.innerHTML = colors.map(color => `
        <button type="button" data-color="${color}" aria-label="${i18n.t('colors.' + COLOR_MAP[color].toLowerCase())}" style="background-color: ${color};" class="w-10 h-10 rounded-full border-2 border-transparent focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"></button>
    `).join('');
}

function selectColorInPicker(color) {
    DOM.leaveColorPicker.querySelectorAll('button').forEach(btn => {
        if (btn.dataset.color === color) {
            btn.classList.add('ring-2', 'ring-offset-2', 'ring-blue-500');
        } else {
            btn.classList.remove('ring-2', 'ring-offset-2', 'ring-blue-500');
        }
    });
}

async function saveLeaveType() {
    const button = DOM.leaveTypeModal.querySelector('#save-leave-type-btn');
    setButtonLoadingState(button, true);
    await waitForDOMUpdate();

    const id = DOM.editingLeaveTypeId.value || `lt_${new Date().getTime()}`;
    const name = DOM.leaveNameInput.value.trim();
    const isAccrualEnabled = currentLeaveModalMode === 'monthly';

    let totalDays;
    let carryoverData = null;
    let accrualData = null;

    if (isAccrualEnabled) {
        const startBalance = parseFloat(DOM.accrualStartBalanceInput?.value) || 0;
        const monthlyRate = parseFloat(DOM.accrualMonthlyRateInput?.value);
        const accrualDay = parseInt(DOM.accrualDayInput?.value, 10);

        if (isNaN(monthlyRate) || monthlyRate <= 0 || isNaN(accrualDay) || accrualDay < 1 || accrualDay > 31) {
            showMessage(i18n.t("tracker.msgLeaveTypeFieldsRequired"), 'error');
            setButtonLoadingState(button, false);
            return;
        }

        accrualData = {
            enabled: true,
            startingBalance: startBalance,
            monthlyRate: monthlyRate,
            accrualDay: accrualDay
        };
        totalDays = parseFloat((startBalance + (12 * monthlyRate)).toFixed(2));
    } else {
        const baseDays = parseFloat(DOM.leaveDaysInput.value);
        const carryover = Math.max(0, parseFloat(DOM.leaveCarryoverInput?.value) || 0);
        totalDays = !isNaN(baseDays) ? parseFloat((baseDays + carryover).toFixed(2)) : NaN;
        carryoverData = carryover > 0 ? carryover : null;
        accrualData = { enabled: false };
    }

    const applyToAllYears = DOM.limitLeaveToYearBtn.dataset.limited === 'true'; // UI toggle means 'Apply to all years' now
    const selectedColorEl = DOM.leaveColorPicker.querySelector('.ring-blue-500');
    const color = selectedColorEl ? selectedColorEl.dataset.color : null;

    if (!name || isNaN(totalDays) || !color) {
        showMessage(i18n.t("tracker.msgLeaveTypeFieldsRequired"), 'error');
        setButtonLoadingState(button, false);
        return;
    }

    const currentYear = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(currentYear);
    const isColorTaken = visibleLeaveTypes.some(lt => lt.color === color && lt.id !== id);
    if (isColorTaken) {
        showMessage(i18n.t("tracker.msgLeaveTypeColorConflict"), 'error');
        setButtonLoadingState(button, false);
        return;
    }

    const newLeaveTypes = [...state.leaveTypes];
    const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData));
    const existingIndex = newLeaveTypes.findIndex(lt => lt.id === id);

    if (existingIndex > -1) {
        // Editing existing leave type
        const globalLeaveType = newLeaveTypes[existingIndex];

        // Name and Color are always updated globally in this architecture
        globalLeaveType.name = name;
        globalLeaveType.color = color;

        if (applyToAllYears) {
            // Preserve existing configuration for past years (< currentYear) before updating global defaults
            Object.keys(updatedYearlyData).forEach(y => {
                const yearNum = parseInt(y, 10);
                if (isNaN(yearNum)) return;

                if (yearNum < currentYear) {
                    if (!updatedYearlyData[y].leaveOverrides) {
                        updatedYearlyData[y].leaveOverrides = {};
                    }
                    const existingOverride = updatedYearlyData[y].leaveOverrides[id] || {};

                    if (globalLeaveType.limitYear && globalLeaveType.limitYear !== yearNum) {
                        // Leave type did not exist in this past year; keep it hidden there
                        updatedYearlyData[y].leaveOverrides[id] = {
                            ...existingOverride,
                            hidden: true
                        };
                    } else if (!existingOverride.hidden) {
                        const snapshottedOverride = { ...existingOverride };
                        if (snapshottedOverride.totalDays === undefined && globalLeaveType.totalDays !== undefined) {
                            snapshottedOverride.totalDays = globalLeaveType.totalDays;
                        }
                        if (snapshottedOverride.carryover === undefined && globalLeaveType.carryover !== undefined) {
                            snapshottedOverride.carryover = globalLeaveType.carryover;
                        }
                        if (snapshottedOverride.accrual === undefined && globalLeaveType.accrual !== undefined) {
                            snapshottedOverride.accrual = JSON.parse(JSON.stringify(globalLeaveType.accrual));
                        }
                        updatedYearlyData[y].leaveOverrides[id] = snapshottedOverride;
                    }
                } else if (updatedYearlyData[y].leaveOverrides && updatedYearlyData[y].leaveOverrides[id]) {
                    // For currentYear & future years, remove year-specific overrides so they inherit the new global config
                    delete updatedYearlyData[y].leaveOverrides[id].totalDays;
                    delete updatedYearlyData[y].leaveOverrides[id].carryover;
                    delete updatedYearlyData[y].leaveOverrides[id].accrual;
                    // If override object is empty (and not hidden), clean it up
                    if (Object.keys(updatedYearlyData[y].leaveOverrides[id]).length === 0) {
                        delete updatedYearlyData[y].leaveOverrides[id];
                    }
                }
            });

            // Remove limitYear property if it exists to make it global for current & future years
            if (globalLeaveType.limitYear) {
                delete globalLeaveType.limitYear;
            }

            // Apply changes to totalDays, carryover & accrual globally
            globalLeaveType.totalDays = totalDays;
            if (carryoverData !== null) {
                globalLeaveType.carryover = carryoverData;
            } else {
                delete globalLeaveType.carryover;
            }
            if (accrualData && accrualData.enabled) {
                globalLeaveType.accrual = accrualData;
            } else {
                delete globalLeaveType.accrual;
            }
        } else {
            // Default logic: Changes apply to current year only
            if (!updatedYearlyData[currentYear]) {
                updatedYearlyData[currentYear] = { activities: {}, leaveOverrides: {} };
            }
            if (!updatedYearlyData[currentYear].leaveOverrides) {
                updatedYearlyData[currentYear].leaveOverrides = {};
            }
            if (!updatedYearlyData[currentYear].leaveOverrides[id]) {
                updatedYearlyData[currentYear].leaveOverrides[id] = {};
            }

            // Set override for this year specifically
            updatedYearlyData[currentYear].leaveOverrides[id].totalDays = totalDays;
            if (carryoverData !== null) {
                updatedYearlyData[currentYear].leaveOverrides[id].carryover = carryoverData;
            } else {
                delete updatedYearlyData[currentYear].leaveOverrides[id].carryover;
            }
            if (accrualData && accrualData.enabled) {
                updatedYearlyData[currentYear].leaveOverrides[id].accrual = accrualData;
            } else {
                delete updatedYearlyData[currentYear].leaveOverrides[id].accrual;
            }
        }
    } else {
        // Adding a new leave type
        const newLeaveType = { id, name, totalDays, color };
        if (carryoverData !== null) {
            newLeaveType.carryover = carryoverData;
        }
        if (accrualData && accrualData.enabled) {
            newLeaveType.accrual = accrualData;
        }

        if (!applyToAllYears) {
            // Created for this year specifically. Limit it to this year so it doesn't appear in other years.
            newLeaveType.limitYear = currentYear;

            if (!updatedYearlyData[currentYear]) {
                updatedYearlyData[currentYear] = { activities: {}, leaveOverrides: {} };
            }
            if (!updatedYearlyData[currentYear].leaveOverrides) {
                updatedYearlyData[currentYear].leaveOverrides = {};
            }
            if (!updatedYearlyData[currentYear].leaveOverrides[id]) {
                updatedYearlyData[currentYear].leaveOverrides[id] = {};
            }

            updatedYearlyData[currentYear].leaveOverrides[id].totalDays = totalDays;
            if (carryoverData !== null) {
                updatedYearlyData[currentYear].leaveOverrides[id].carryover = carryoverData;
            }
            if (accrualData && accrualData.enabled) {
                updatedYearlyData[currentYear].leaveOverrides[id].accrual = accrualData;
            }
        }

        newLeaveTypes.push(newLeaveType);
    }

    // Optimistically update state
    const currentYearData = updatedYearlyData[currentYear] || { activities: {}, leaveOverrides: {} };
    setState({
        leaveTypes: newLeaveTypes,
        yearlyData: updatedYearlyData,
        currentYearData: currentYearData
    });

    // Persist changes
    try {
        const timestamp = Date.now();
        state.lastUpdated = timestamp;

        // Use granular update if possible
        if (state.isOnlineMode && state.userId) {
            const partialUpdate = {
                leaveTypes: newLeaveTypes,
                lastUpdated: timestamp
            };

            const dataToSave = {
                leaveTypes: newLeaveTypes,
                lastUpdated: timestamp
            };

            if (applyToAllYears) {
                dataToSave.yearlyData = {};
                Object.keys(updatedYearlyData).forEach(y => {
                    if (updatedYearlyData[y]?.leaveOverrides !== undefined) {
                        partialUpdate[`yearlyData.${y}.leaveOverrides`] = updatedYearlyData[y].leaveOverrides;
                        dataToSave.yearlyData[y] = {
                            leaveOverrides: updatedYearlyData[y].leaveOverrides
                        };
                    }
                });
            } else if (updatedYearlyData[currentYear]) {
                partialUpdate[`yearlyData.${currentYear}.leaveOverrides`] = updatedYearlyData[currentYear].leaveOverrides || {};
                dataToSave.yearlyData = {
                    [currentYear]: {
                        leaveOverrides: updatedYearlyData[currentYear].leaveOverrides || {}
                    }
                };
            }

            // Use partialUpdate (updateDoc) so cleared leaveOverrides keys are replaced cleanly
            // without touching 'activities' in any year.
            await saveDataToFirestore(dataToSave, partialUpdate);
        } else {
            saveDataToLocalStorage({
                yearlyData: updatedYearlyData,
                leaveTypes: newLeaveTypes,
                lastUpdated: timestamp
            });
        }

        triggerTeamSync();
        showMessage(i18n.t("tracker.msgLeaveTypeSaved"), 'success');
    } catch (error) {
        Logger.error("Failed to save leave type:", error);
        showMessage(i18n.t("tracker.msgLeaveTypeSaveFailed"), 'error');
        // NOTE: Consider rolling back state
    } finally {
        closeLeaveTypeModal();
        updateView();
        setButtonLoadingState(button, false);
    }
}

async function deleteLeaveType() {
    const id = DOM.editingLeaveTypeId.value;
    if (!id) return;

    const applyToAllYears = DOM.limitLeaveToYearBtn.dataset.limited === 'true'; // Checked means "Apply to all years"
    const timestamp = Date.now();
    state.lastUpdated = timestamp;

    if (!applyToAllYears) {
        // --- SCENARIO A: Limit to Current Year (Hide Only) ---
        const currentYear = state.currentMonth.getFullYear();
        const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData));

        if (!updatedYearlyData[currentYear]) {
            updatedYearlyData[currentYear] = { activities: {}, leaveOverrides: {} };
        }
        if (!updatedYearlyData[currentYear].leaveOverrides) {
            updatedYearlyData[currentYear].leaveOverrides = {};
        }

        // Mark as hidden for this year
        updatedYearlyData[currentYear].leaveOverrides[id] = {
            ...(updatedYearlyData[currentYear].leaveOverrides[id] || {}),
            hidden: true
        };

        // Remove leaves for this year only
        const yearActivities = updatedYearlyData[currentYear].activities || {};
        Object.keys(yearActivities).forEach(dateKey => {
            if (yearActivities[dateKey].leave?.typeId === id) {
                delete yearActivities[dateKey].leave;
            }
        });

        // Capture original data for persistence logic before state update
        const originalYearlyDataForPersistence = state.yearlyData;

        const currentYearData = updatedYearlyData[currentYear];
        setState({
            yearlyData: updatedYearlyData,
            currentYearData: currentYearData
        });

        try {
            if (state.isOnlineMode && state.userId) {
                const batch = writeBatch(db);
                const userDocRef = doc(db, COLLECTIONS.USERS, state.userId);

                batch.update(userDocRef, {
                    [`yearlyData.${currentYear}.leaveOverrides.${id}.hidden`]: true,
                    lastUpdated: timestamp
                });

                const originalYearActivities = originalYearlyDataForPersistence[currentYear]?.activities || {};
                Object.keys(originalYearActivities).forEach(dateKey => {
                    if (originalYearActivities[dateKey].leave?.typeId === id) {
                        batch.update(userDocRef, {
                            [`yearlyData.${currentYear}.activities.${dateKey}.leave`]: deleteField()
                        });
                    }
                });
                await batch.commit();
            } else {
                saveDataToLocalStorage({
                    yearlyData: updatedYearlyData,
                    leaveTypes: state.leaveTypes,
                    lastUpdated: timestamp
                });
            }
            triggerTeamSync();
            showMessage(i18n.t("tracker.msgLeaveTypeHidden").replace('{year}', currentYear), 'success');
        } catch (error) {
            Logger.error("Failed to hide leave type:", error);
            showMessage(i18n.t("tracker.msgLeaveTypeHideFailed"), 'error');
        }

    } else {
        // --- SCENARIO B: Universal Delete (Remove Global & All Entries) ---
        // 1. Remove from Global Leave Types
        const newLeaveTypes = state.leaveTypes.filter(lt => lt.id !== id);

        // 2. Remove from All Yearly Data (Overrides & Entries)
        const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData));

        Object.keys(updatedYearlyData).forEach(year => {
            const yearData = updatedYearlyData[year];

            // Remove Overrides
            if (yearData.leaveOverrides && yearData.leaveOverrides[id]) {
                delete yearData.leaveOverrides[id];
            }

            // Remove Entries
            if (yearData.activities) {
                Object.keys(yearData.activities).forEach(dateKey => {
                    if (yearData.activities[dateKey].leave?.typeId === id) {
                        delete yearData.activities[dateKey].leave;
                    }
                });
            }
        });

        // Capture original data for persistence logic before state update
        const originalYearlyDataForPersistence = state.yearlyData;

        const currentYear = state.currentMonth.getFullYear();
        const currentYearData = updatedYearlyData[currentYear] || { activities: {}, leaveOverrides: {} };

        setState({
            leaveTypes: newLeaveTypes,
            yearlyData: updatedYearlyData,
            currentYearData: currentYearData
        });

        try {
            if (state.isOnlineMode && state.userId) {
                // For global delete, it's safer to overwrite the document structure or use a massive batch
                // But since we are removing a type and potentially many entries across years,
                // a full set/rewrite might be cleaner if the data isn't huge.
                // However, let's try to be efficient.

                // We need to:
                // 1. Update leaveTypes array
                // 2. Remove the override key from every year
                // 3. Remove the leave field from every activity in every year

                // If we use saveLeaveType logic, we just pass the new state.
                // persistData handles `set({ ... }, { merge: true })`.
                // If we pass the new leaveTypes array, it replaces the old one. Good.
                // If we pass updatedYearlyData, it merges.
                // PROBLEM: `merge: true` won't delete keys (overrides/activities) that are missing in the input!
                // To actually DELETE fields in Firestore via merge, we need `deleteField()`.

                const batch = writeBatch(db);
                const userDocRef = doc(db, COLLECTIONS.USERS, state.userId);

                // 1. Update Leave Types
                batch.update(userDocRef, {
                    leaveTypes: newLeaveTypes,
                    lastUpdated: timestamp
                });

                // 2. Delete Overrides & Activities recursively
                // We iterate the *original* state to find what to delete
                Object.keys(originalYearlyDataForPersistence).forEach(year => {
                    const yearData = originalYearlyDataForPersistence[year];

                    // Delete Override if exists
                    if (yearData.leaveOverrides && yearData.leaveOverrides[id]) {
                        batch.update(userDocRef, {
                            [`yearlyData.${year}.leaveOverrides.${id}`]: deleteField()
                        });
                    }

                    // Delete Activities
                    if (yearData.activities) {
                        Object.keys(yearData.activities).forEach(dateKey => {
                            if (yearData.activities[dateKey].leave?.typeId === id) {
                                batch.update(userDocRef, {
                                    [`yearlyData.${year}.activities.${dateKey}.leave`]: deleteField()
                                });
                            }
                        });
                    }
                });

                await batch.commit();
            } else {
                saveDataToLocalStorage({
                    yearlyData: updatedYearlyData,
                    leaveTypes: newLeaveTypes,
                    lastUpdated: timestamp
                });
            }
            triggerTeamSync();
            showMessage(i18n.t("tracker.msgLeaveTypeDeleted"), 'success');
        } catch (error) {
            Logger.error("Failed to delete leave type globally:", error);
            showMessage(i18n.t("tracker.msgLeaveTypeDeleteFailed"), 'error');
        }
    }

    closeLeaveTypeModal();
    updateView();
}

async function saveLeaveTypes() {
    const timestamp = Date.now();
    state.lastUpdated = timestamp;
    // Pass the entire state's yearlyData and leaveTypes to be persisted
    await persistData({ yearlyData: state.yearlyData, leaveTypes: state.leaveTypes, lastUpdated: timestamp });
    triggerTeamSync();
    if (!state.isOnlineMode) {
        updateView();
    }
    showMessage(i18n.t("tracker.msgLeaveTypesReordered"), 'success');
}

async function moveLeaveType(typeId, direction) {
    const newLeaveTypes = [...state.leaveTypes];
    const index = newLeaveTypes.findIndex(lt => lt.id === typeId);

    if (index === -1) return;

    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= newLeaveTypes.length) return;

    [newLeaveTypes[index], newLeaveTypes[newIndex]] = [newLeaveTypes[newIndex], newLeaveTypes[index]];

    setState({ leaveTypes: newLeaveTypes });
    await saveLeaveTypes();
}

function renderLeavePills() {
    const year = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);

    const pills = visibleLeaveTypes.map(lt => {
        const isSelected = state.selectedLeaveTypeId === lt.id;
        const classes = `flex-shrink-0 truncate max-w-40 px-3.5 py-1.5 rounded-full text-sm font-semibold text-white shadow transition-all transform hover:scale-105 ${isSelected ? 'selected-pill-solid' : ''}`;

        return html`
        <button class="${classes}"
                style="background-color: ${lt.color}; --pill-solid-color: ${lt.color};"
                data-id="${lt.id}">
            ${lt.name}
        </button>`;
    });

    try {
        render(html`${pills}`, DOM.leavePillsContainer);
    } catch (err) {
        Logger.warn("Leave pills lit-html render warning, attempting clean DOM render:", err);
        if (DOM.leavePillsContainer) DOM.leavePillsContainer.innerHTML = '';
        render(html`${pills}`, DOM.leavePillsContainer);
    }
}

function calculateLeaveBalances() {
    const balances = {};
    const leaveCounts = {};
    const year = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);
    const currentActivities = state.currentYearData.activities || {};
    const asOfDate = getEvaluationDateForCurrentView();

    visibleLeaveTypes.forEach(lt => {
        leaveCounts[lt.id] = 0;
    });

    const asOfYear = asOfDate.getFullYear();
    const asOfMonth = String(asOfDate.getMonth() + 1).padStart(2, '0');
    const asOfDay = String(asOfDate.getDate()).padStart(2, '0');
    const cutoffDateStr = `${asOfYear}-${asOfMonth}-${asOfDay}`;

    Object.keys(currentActivities).forEach(dateKey => {
        const dayData = currentActivities[dateKey];
        if (dayData.leave) {
            const ltConfig = visibleLeaveTypes.find(lt => lt.id === dayData.leave.typeId);
            const effectiveConfig = getEffectiveLeaveTypeConfig(ltConfig, year);
            const accrualInfo = calculateAccrualDetails(effectiveConfig, year, asOfDate);

            if (!accrualInfo.isAccrual || dateKey <= cutoffDateStr) {
                const leaveValue = dayData.leave.dayType === LEAVE_DAY_TYPES.HALF ? 0.5 : 1;
                if (leaveCounts.hasOwnProperty(dayData.leave.typeId)) {
                    leaveCounts[dayData.leave.typeId] += leaveValue;
                }
            }
        }
    });

    visibleLeaveTypes.forEach(lt => {
        const effectiveConfig = getEffectiveLeaveTypeConfig(lt, year);
        const accrualInfo = calculateAccrualDetails(effectiveConfig, year, asOfDate);
        const totalAvailableDays = accrualInfo.isAccrual ? accrualInfo.accruedDays : accrualInfo.totalDays;
        balances[lt.id] = parseFloat((totalAvailableDays - (leaveCounts[lt.id] || 0)).toFixed(2));
    });

    return balances;
}

function getOrdinalSuffix(day) {
    const d = parseInt(day, 10);
    if (isNaN(d)) return `${day}`;
    const j = d % 10;
    const k = d % 100;
    if (j === 1 && k !== 11) return `${d}st`;
    if (j === 2 && k !== 12) return `${d}nd`;
    if (j === 3 && k !== 13) return `${d}rd`;
    return `${d}th`;
}

function openLeaveOverviewModal(leaveTypeId) {
    setState({ overviewLeaveTypeId: leaveTypeId });
    const year = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);
    const leaveType = visibleLeaveTypes.find(lt => lt.id === leaveTypeId);
    if (!leaveType) return;

    DOM.overviewLeaveTypeName.textContent = leaveType.name;
    DOM.overviewLeaveTypeName.title = leaveType.name;
    DOM.overviewLeaveTypeName.style.color = leaveType.color;

    const currentActivities = state.currentYearData.activities || {};
    const leaveDates = [];

    Object.keys(currentActivities).forEach(dateKey => {
        const dayData = currentActivities[dateKey];
        if (dayData.leave && dayData.leave.typeId === leaveTypeId) {
            leaveDates.push({
                date: dateKey,
                dayType: dayData.leave.dayType,
                formatted: formatDateForDisplay(dateKey, i18n.currentLang)
            });
        }
    });

    leaveDates.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Handle Accrual Subtitle (Clean & Minimal)
    const asOfDate = getEvaluationDateForCurrentView();
    const effectiveConfig = getEffectiveLeaveTypeConfig(leaveType, year);
    const accrualInfo = calculateAccrualDetails(effectiveConfig, year, asOfDate);
    if (accrualInfo.isAccrual && DOM.overviewAccrualSubtitle) {
        const monthName = state.currentMonth.toLocaleDateString(i18n.currentLang || 'en-US', { month: 'long' });
        const dayOrdinal = getOrdinalSuffix(accrualInfo.accrualDay);
        DOM.overviewAccrualSubtitle.textContent = i18n.t('tracker.accrualOverviewSubtitle', {
            rate: accrualInfo.monthlyRate,
            day: dayOrdinal,
            accrued: accrualInfo.accruedDays,
            month: monthName
        }) || `Accrues +${accrualInfo.monthlyRate} day(s) on the ${dayOrdinal} of each month • ${accrualInfo.accruedDays} days accrued as of ${monthName}`;
        DOM.overviewAccrualSubtitle.classList.remove('hidden');
    } else if (DOM.overviewAccrualSubtitle) {
        DOM.overviewAccrualSubtitle.classList.add('hidden');
    }

    renderLeaveOverviewList(leaveDates, leaveType);
    DOM.leaveOverviewModal.classList.add('visible');
}

function closeLeaveOverviewModal() {
    DOM.leaveOverviewModal.classList.remove('visible');
}

function renderLeaveOverviewList(leaveDates, leaveType) {
    DOM.overviewLeaveDaysList.innerHTML = '';

    if (leaveDates.length === 0) {
        DOM.overviewNoLeavesMessage.classList.remove('hidden');
        return;
    }

    DOM.overviewNoLeavesMessage.classList.add('hidden');

    leaveDates.forEach(leaveDate => {
        const item = document.createElement('div');
        item.className = 'leave-overview-item flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 rounded-lg border hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors gap-y-2';
        item.dataset.dateKey = leaveDate.date;

        item.innerHTML = `
            <div class="flex items-center gap-3 w-full sm:w-auto min-w-0">
                <div class="w-4 h-4 rounded-full flex-shrink-0" style="background-color: ${leaveType.color};"></div>
                <div class="flex-grow min-w-0">
                    <span class="font-medium truncate" title="${leaveDate.formatted}">${leaveDate.formatted}</span>
                </div>
            </div>
            <div class="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end mt-2 sm:mt-0">
                <div class="day-type-toggle relative flex w-28 h-8 items-center rounded-full bg-gray-200 p-1 cursor-pointer flex-shrink-0" data-selected-value="${leaveDate.dayType}">
                    <div class="toggle-bg absolute top-1 h-6 w-[calc(50%-0.25rem)] rounded-full bg-blue-500 shadow-md transition-transform duration-300 ease-in-out"></div>
                    <button type="button" class="toggle-btn relative z-10 w-1/2 h-full text-center text-xs font-semibold ${leaveDate.dayType === 'full' ? 'active' : ''}" data-value="full" data-i18n="tracker.full">${i18n.t('tracker.full')}</button>
                    <button type="button" class="toggle-btn relative z-10 w-1/2 h-full text-center text-xs font-semibold ${leaveDate.dayType === 'half' ? 'active' : ''}" data-value="half" data-i18n="tracker.half">${i18n.t('tracker.half')}</button>
                </div>
                <div class="flex items-center gap-1 flex-shrink-0">
                    <button class="edit-leave-day-btn icon-btn" title="Edit this leave entry" aria-label="${i18n.t('common.edit') || 'Edit'} ${leaveDate.formatted}">
                        <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z"></path></svg>
                    </button>
                    <button class="delete-leave-day-btn icon-btn text-red-500 hover:text-red-700 dark:text-red-500 dark:hover:text-red-700" title="Delete this leave entry" aria-label="${i18n.t('common.delete') || 'Delete'} ${leaveDate.formatted}">
                        <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </div>
            </div>
        `;

        DOM.overviewLeaveDaysList.appendChild(item);
    });
}

async function editLeaveDay(dateKey) {
    // Close the overview modal
    closeLeaveOverviewModal();

    const year = new Date(dateKey + 'T00:00:00').getFullYear();
    const existingLeave = state.yearlyData[year]?.activities?.[dateKey]?.leave;
    const leaveTypeId = existingLeave?.typeId || null;

    // Set up the customization modal with just this one day
    setState({
        leaveSelection: new Map([[dateKey, leaveTypeId]]),
        initialLeaveSelection: new Set([dateKey]),
        selectedLeaveTypeId: leaveTypeId
    });

    // Open the customization modal
    openLeaveCustomizationModal();
}

async function deleteLeaveDay(dateKey) {
    const year = parseInt(dateKey.split('-')[0], 10);
    const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData));

    if (!updatedYearlyData[year] || !updatedYearlyData[year].activities || !updatedYearlyData[year].activities[dateKey] || !updatedYearlyData[year].activities[dateKey].leave) {
        return;
    }

    const originalLeaveTypeId = updatedYearlyData[year].activities[dateKey].leave.typeId;

    delete updatedYearlyData[year].activities[dateKey].leave;

    const currentYear = state.currentMonth.getFullYear();
    const currentYearData = updatedYearlyData[currentYear] || { activities: {}, leaveOverrides: {} };

    setState({
        yearlyData: updatedYearlyData,
        currentYearData: currentYearData
    });

    try {
        const timestamp = Date.now();
        state.lastUpdated = timestamp;

        const partialUpdate = {
            [`yearlyData.${year}.activities.${dateKey}.leave`]: deleteField(),
            lastUpdated: timestamp
        };

        await persistData({ yearlyData: updatedYearlyData, leaveTypes: state.leaveTypes, lastUpdated: timestamp }, partialUpdate);
        triggerTeamSync();
        showMessage(i18n.t("tracker.msgLeaveEntryDeleted"), 'success');
    } catch (error) {
        Logger.error("Failed to delete leave day:", error);
        showMessage(i18n.t("messages.deleteSaveError"), "error");
        // NOTE: A robust implementation might roll back the state change here.
    }

    // If the overview modal for the affected leave type is open, refresh it.
    if (DOM.leaveOverviewModal.classList.contains('visible')) {
        requestAnimationFrame(() => openLeaveOverviewModal(originalLeaveTypeId));
    }

    updateView();
}

function renderLeaveStats() {
    const year = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);

    if (visibleLeaveTypes.length === 0) {
        render(html`<p class="text-center text-gray-500">${i18n.t('tracker.noLeaveTypesDefined')}</p>`, DOM.leaveStatsSection);
        return;
    }

    const balances = calculateLeaveBalances();
    const currentActivities = state.currentYearData.activities || {};

    const asOfDate = getEvaluationDateForCurrentView();
    const asOfYear = asOfDate.getFullYear();
    const asOfMonth = String(asOfDate.getMonth() + 1).padStart(2, '0');
    const asOfDay = String(asOfDate.getDate()).padStart(2, '0');
    const cutoffDateStr = `${asOfYear}-${asOfMonth}-${asOfDay}`;

    const stats = visibleLeaveTypes.map((lt, index) => {
        const effectiveConfig = getEffectiveLeaveTypeConfig(lt, year);
        const accrualInfo = calculateAccrualDetails(effectiveConfig, year, asOfDate);
        const totalDays = accrualInfo.isAccrual ? accrualInfo.accruedDays : accrualInfo.projectedAnnualTotal;
        const totalAvailableDays = accrualInfo.isAccrual ? accrualInfo.accruedDays : totalDays;

        let usedCount = 0;
        Object.keys(currentActivities).forEach(dateKey => {
            const dayData = currentActivities[dateKey];
            if (dayData.leave && dayData.leave.typeId === lt.id) {
                if (!accrualInfo.isAccrual || dateKey <= cutoffDateStr) {
                    usedCount += (dayData.leave.dayType === LEAVE_DAY_TYPES.HALF ? 0.5 : 1);
                }
            }
        });

        const calculatedBalance = balances[lt.id] !== undefined ? balances[lt.id] : (totalAvailableDays - usedCount);
        const used = parseFloat(usedCount.toFixed(2));
        const balance = parseFloat(calculatedBalance.toFixed(2));
        const percentage = totalDays > 0 ? Math.min(100, Math.max(0, (used / totalDays) * 100)) : 0;
        const isFirst = index === 0;
        const isLast = index === visibleLeaveTypes.length - 1;

        // Use arrow functions in event listeners to capture 'lt'
        return html`
            <div class="bg-white p-3 sm:p-4 rounded-lg shadow relative border-2" style="border-color: ${lt.color};">
                <div class="flex justify-between items-start">
                    <div class="flex items-center min-w-0 pr-2">
                        <h4 class="font-bold text-base sm:text-lg truncate min-w-0 me-2" style="color: ${lt.color};" title="${lt.name}">${lt.name}</h4>
                    </div>

                    <div class="flex items-center -mt-2 -me-2 flex-shrink-0">
                        <button class="info-leave-btn icon-btn text-gray-400 hover:text-blue-500 transition-colors flex-shrink-0" data-id="${lt.id}" title="${i18n.t('tracker.viewLeaveDetails')}" aria-label="${i18n.t('tracker.viewLeaveDetails')} for ${lt.name}" @click=${() => openLeaveOverviewModal(lt.id)}>
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>
                        </button>
                        <button class="move-leave-btn icon-btn" data-id="${lt.id}" data-direction="-1" title="${i18n.t('tracker.moveUp')}" aria-label="${i18n.t('tracker.moveUp')} ${lt.name}" ?disabled=${isFirst} @click=${() => moveLeaveType(lt.id, -1)}>
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7"></path></svg>
                        </button>
                        <button class="move-leave-btn icon-btn" data-id="${lt.id}" data-direction="1" title="${i18n.t('tracker.moveDown')}" aria-label="${i18n.t('tracker.moveDown')} ${lt.name}" ?disabled=${isLast} @click=${() => moveLeaveType(lt.id, 1)}>
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                        </button>
                        <button class="edit-leave-type-btn icon-btn" data-id="${lt.id}" title="${i18n.t('common.edit')}" aria-label="${i18n.t('common.edit')} ${lt.name}" @click=${() => openLeaveTypeModal(lt)}>
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z"></path></svg>
                        </button>
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-1 sm:gap-2 mt-1 sm:mt-2 text-center">
                    <div class="bg-gray-100 p-1 sm:p-2 rounded">
                        <p class="text-xs text-gray-500">${i18n.t('tracker.used')}</p>
                        <p class="font-bold text-base sm:text-xl text-gray-800">${used}</p>
                    </div>
                    <div class="p-1 sm:p-2 rounded balance-box">
                        <p class="text-xs stats-label">${i18n.t('tracker.balance')}</p>
                        <p class="font-bold text-base sm:text-xl stats-value">${balance}</p>
                    </div>
                </div>
                <div class="bg-gray-100 p-1 sm:p-2 rounded mt-1 sm:mt-2 text-center">
                    <p class="text-xs text-gray-500">${i18n.t('tracker.total')}</p>
                    <p class="font-bold text-base sm:text-xl text-gray-800">${totalDays}</p>
                    <div class="progress-bg h-1.5 sm:h-2 mt-2 bg-gray-200 rounded-full overflow-hidden">
                        <div class="progress-bar h-1.5 sm:h-2 rounded-full transition-all duration-500" style="width: ${percentage}%; background-color: ${lt.color};"></div>
                    </div>
                </div>
            </div>
        `;
    });

    try {
        render(html`<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">${stats}</div>`, DOM.leaveStatsSection);
    } catch (err) {
        Logger.warn("Leave stats lit-html render warning, attempting clean DOM render:", err);
        if (DOM.leaveStatsSection) DOM.leaveStatsSection.innerHTML = '';
        render(html`<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">${stats}</div>`, DOM.leaveStatsSection);
    }
}

function openLeaveCustomizationModal() {
    if (state.leaveSelection.size === 0) {
        showMessage(i18n.t("tracker.msgSelectDayRequired"), 'info');
        return;
    }
    state.previousActiveElement = document.activeElement;
    setState({ initialLeaveSelection: new Set(state.leaveSelection.keys ? state.leaveSelection.keys() : state.leaveSelection) });
    DOM.customizeLeaveModal.classList.add('visible');
    renderLeaveCustomizationModal();
    // Focus first interactive element
    const firstButton = DOM.customizeLeaveModal.querySelector('button, input, select');
    if (firstButton) firstButton.focus();
}

function createLeaveTypeSelector(container, currentTypeId, onTypeChangeCallback) {
    const year = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);
    const selectedType = visibleLeaveTypes.find(lt => lt.id === currentTypeId);

    let triggerHTML;
    if (currentTypeId === 'remove') {
        triggerHTML = `<span class="font-medium text-sm text-red-500">${i18n.t('tracker.noneWillBeRemoved')}</span>`;
    } else if (selectedType) {
        triggerHTML = `
            <span class="flex items-center w-full min-w-0">
                <span class="w-3 h-3 rounded-full me-2 flex-shrink-0" style="background-color: ${selectedType.color};"></span>
                <span class="font-medium text-sm truncate min-w-0">${sanitizeHTML(selectedType.name)}</span>
            </span>
            <i class="fas fa-chevron-down text-xs text-gray-500 ms-1 flex-shrink-0"></i>`;
    } else {
        triggerHTML = `<span class="font-medium text-sm text-gray-500">${i18n.t('tracker.selectType')}</span>`;
    }

    container.innerHTML = `
        <button type="button" class="leave-type-selector-trigger w-full flex items-center justify-between px-3 py-1.5 border rounded-full shadow-sm text-left transition-all duration-200 active:scale-95">
            ${triggerHTML}
        </button>
        <div class="leave-type-selector-panel">
            <div class="flex flex-col space-y-1">
                <button type="button" data-id="remove" class="leave-type-option w-full text-left px-3 py-1.5 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-600 flex items-center transition-all duration-200 active:scale-95">
                    <i class="fas fa-times-circle w-3 h-3 me-2 text-red-500"></i>
                    <span>${i18n.t('tracker.none')}</span>
                </button>
                ${visibleLeaveTypes.map(lt => `
                    <button type="button" data-id="${lt.id}" class="leave-type-option w-full text-left px-3 py-1.5 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-600 flex items-center min-w-0 transition-all duration-200 active:scale-95">
                        <span class="w-3 h-3 rounded-full me-2 flex-shrink-0" style="background-color: ${lt.color};"></span>
                        <span class="truncate min-w-0" title="${sanitizeHTML(lt.name)}">${sanitizeHTML(lt.name)}</span>
                    </button>
                `).join('')}
            </div>
        </div>
    `;

    const trigger = container.querySelector('.leave-type-selector-trigger');
    const panel = container.querySelector('.leave-type-selector-panel');
    trigger.dataset.typeId = currentTypeId || 'remove';

    const closePanel = () => {
        panel.classList.remove('open');
        panel.classList.remove('open-up');
        const parentItem = container.closest('.leave-day-item') || container.parentElement;
        if (parentItem) parentItem.style.zIndex = '';
    };

    trigger?.addEventListener('click', (e) => {
        e.stopPropagation();
        const parentItem = container.closest('.leave-day-item') || container.parentElement;

        document.querySelectorAll('.leave-type-selector-panel.open').forEach(p => {
            if (p !== panel) {
                p.classList.remove('open');
                p.classList.remove('open-up');
                const item = p.closest('.leave-day-item');
                if (item) item.style.zIndex = '';
            }
        });

        const isOpen = panel.classList.toggle('open');
        if (isOpen) {
            if (parentItem) parentItem.style.zIndex = '50';

            const rect = trigger.getBoundingClientRect();
            const scrollContainer = container.closest('#leave-days-list') || container.closest('.modal-container');
            if (scrollContainer) {
                const containerRect = scrollContainer.getBoundingClientRect();
                const spaceTop = rect.top - containerRect.top;
                const spaceBottom = containerRect.bottom - rect.bottom;

                // Only open UPWARDS if space below is limited AND there is sufficient space above
                if (spaceBottom < 170 && spaceTop >= 160) {
                    panel.classList.add('open-up');
                } else {
                    panel.classList.remove('open-up');
                }
            } else {
                panel.classList.remove('open-up');
            }
        } else {
            panel.classList.remove('open-up');
            if (parentItem) parentItem.style.zIndex = '';
        }
    });

    panel.querySelectorAll('.leave-type-option').forEach(option => {
        option?.addEventListener('click', () => {
            const newTypeId = option.dataset.id;
            trigger.dataset.typeId = newTypeId;

            let newTriggerHTML;
            if (newTypeId === 'remove') {
                newTriggerHTML = `<span class="font-medium text-sm text-red-500">${i18n.t('tracker.noneWillBeRemoved')}</span>`;
            } else {
                const newType = visibleLeaveTypes.find(lt => lt.id === newTypeId);

                newTriggerHTML = `
                    <span class="flex items-center w-full min-w-0">
                        <span class="w-3 h-3 rounded-full me-2 flex-shrink-0" style="background-color: ${newType.color};"></span>
                        <span class="font-medium text-sm truncate min-w-0">${sanitizeHTML(newType.name)}</span>
                    </span>
                    <i class="fas fa-chevron-down text-xs text-gray-500 ms-1 flex-shrink-0"></i>`;
            }
            trigger.innerHTML = newTriggerHTML;

            closePanel();
            if (onTypeChangeCallback) {
                onTypeChangeCallback(newTypeId);
            }
        });
    });

    document?.addEventListener('click', closePanel, { once: true });
    container?.addEventListener('click', e => e.stopPropagation());
}

function setupDayTypeToggle(toggleElement) {
    const bg = toggleElement.querySelector('.toggle-bg');
    const buttons = toggleElement.querySelectorAll('.toggle-btn');

    const updateUI = (value) => {
        const isHalf = value === LEAVE_DAY_TYPES.HALF;
        // Transform is handled by CSS based on data-selected-value
        buttons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === value));
    };

    updateUI(toggleElement.dataset.selectedValue || LEAVE_DAY_TYPES.FULL);

    toggleElement?.addEventListener('click', (e) => {
        const clickedButton = e.target.closest('.toggle-btn');
        if (!clickedButton) return;

        const value = clickedButton.dataset.value;
        if (toggleElement.dataset.selectedValue === value) return;

        toggleElement.dataset.selectedValue = value;
        updateUI(value);

        if (toggleElement.id === 'bulk-day-type-toggle') {
            document.querySelectorAll('#leave-days-list .day-type-toggle').forEach(itemToggle => {
                itemToggle.dataset.selectedValue = value;
                const itemButtons = itemToggle.querySelectorAll('.toggle-btn');
                itemButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.value === value));
            });
        }
    });
}

function renderLeaveCustomizationModal() {
    const list = DOM.leaveDaysList;
    list.innerHTML = '';
    const dateKeys = state.leaveSelection.keys ? Array.from(state.leaveSelection.keys()) : Array.from(state.leaveSelection);
    const sortedDates = dateKeys.sort();
    const year = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);

    const updateIndividualSelectorDisplay = (container, newTypeId) => {
        const trigger = container.querySelector('.leave-type-selector-trigger');
        if (!trigger) return;
        trigger.dataset.typeId = newTypeId;

        let newTriggerHTML;
        if (newTypeId === 'remove') {
            newTriggerHTML = `<span class="font-medium text-sm text-red-500">${i18n.t('tracker.noneWillBeRemoved')}</span>`;
        } else {
            const newType = visibleLeaveTypes.find(lt => lt.id === newTypeId);
            if (newType) {
                newTriggerHTML = `
                    <span class="flex items-center w-full min-w-0">
                        <span class="w-3 h-3 rounded-full me-2 flex-shrink-0" style="background-color: ${newType.color};"></span>
                        <span class="font-medium text-sm truncate min-w-0">${newType.name}</span>
                    </span>
                    <i class="fas fa-chevron-down text-xs text-gray-500 ms-1 flex-shrink-0"></i>`;
            }
        }
        if (newTriggerHTML) {
            trigger.innerHTML = newTriggerHTML;
        }
    };

    const bulkPillsContainer = document.getElementById('modal-leave-pills-container');
    let modalBulkTypeId = state.selectedLeaveTypeId || visibleLeaveTypes[0]?.id;

    const renderBulkPills = () => {
        bulkPillsContainer.innerHTML = '';
        visibleLeaveTypes.forEach(lt => {
            const pill = document.createElement('button');
            pill.className = 'flex-shrink-0 truncate max-w-40 px-3 py-1.5 rounded-full text-sm font-semibold text-white shadow transition-transform transform hover:scale-105';
            pill.style.backgroundColor = lt.color;
            pill.textContent = lt.name;
            if (lt.id === modalBulkTypeId) {
                pill.classList.add('ring-2', 'ring-offset-2', 'ring-blue-500', 'dark:ring-offset-gray-800');
            }
            pill?.addEventListener('click', () => {
                modalBulkTypeId = lt.id;
                renderBulkPills();
                list.querySelectorAll('.leave-type-selector').forEach(container => {
                    updateIndividualSelectorDisplay(container, modalBulkTypeId);
                });
            });
            bulkPillsContainer.appendChild(pill);
        });
    };

    renderBulkPills();
    setupDayTypeToggle(document.getElementById('bulk-day-type-toggle'));

    sortedDates.forEach(dateKey => {
        const item = document.createElement('div');
        item.className = 'leave-day-item flex flex-col sm:flex-row items-center justify-between p-3 rounded-lg shadow-sm border';
        item.dataset.dateKey = dateKey;

        const currentActivities = state.currentYearData.activities || {};
        const existingLeave = currentActivities[dateKey]?.leave;
        const selectedTypeForDate = state.leaveSelection.get ? state.leaveSelection.get(dateKey) : null;
        const currentLeaveTypeId = selectedTypeForDate || (existingLeave ? existingLeave.typeId : modalBulkTypeId);
        const currentDayType = existingLeave ? existingLeave.dayType : LEAVE_DAY_TYPES.FULL;

        item.innerHTML = `
            <span class="font-medium mb-2 sm:mb-0 truncate min-w-0 w-full sm:w-auto text-left sm:text-left">${formatDateForDisplay(dateKey, i18n.currentLang)}</span>
            <div class="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 w-full sm:w-auto justify-end min-w-0">
                <div class="leave-type-selector relative flex-grow w-full sm:w-36 min-w-0">
                </div>
                <div class="flex items-center justify-between sm:justify-start w-full sm:w-auto gap-2">
                    <div class="day-type-toggle relative flex w-28 h-8 items-center rounded-full bg-gray-200 p-1 cursor-pointer flex-shrink-0" data-selected-value="${currentDayType}">
                        <div class="toggle-bg absolute top-1 h-6 w-[calc(50%-0.25rem)] rounded-full bg-blue-500 shadow-md transition-transform duration-300 ease-in-out"></div>
                        <button type="button" class="toggle-btn relative z-10 w-1/2 h-full text-center text-xs font-semibold" data-value="full" data-i18n="tracker.full">${i18n.t('tracker.full')}</button>
                        <button type="button" class="toggle-btn relative z-10 w-1/2 h-full text-center text-xs font-semibold" data-value="half" data-i18n="tracker.half">${i18n.t('tracker.half')}</button>
                    </div>
                    <button class="delete-leave-day-btn text-red-500 hover:text-red-700 p-2 flex-shrink-0" title="Remove this day" aria-label="${i18n.t('common.delete') || 'Remove this day'}">
                        <i aria-hidden="true" class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </div>
        `;
        list.appendChild(item);

        createLeaveTypeSelector(item.querySelector('.leave-type-selector'), currentLeaveTypeId);
        setupDayTypeToggle(item.querySelector('.day-type-toggle'));
    });

    list.querySelectorAll('.delete-leave-day-btn').forEach(btn => {
        btn?.addEventListener('click', (e) => {
            e.stopPropagation();
            const item = e.currentTarget.closest('[data-date-key]');
            if (item) {
                item.remove(); // Just remove the row visually
            }
        });
    });
}

async function saveLoggedLeaves() {
    const button = DOM.customizeLeaveModal.querySelector('#save-log-leave-btn');
    setButtonLoadingState(button, true);
    await waitForDOMUpdate();

    // Capture the original data BEFORE any mutations so we can reliably check if fields existed
    const originalYearlyDataForPersistence = JSON.parse(JSON.stringify(state.yearlyData));

    const year = state.currentMonth.getFullYear();
    const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);
    const currentActivities = state.currentYearData.activities || {};
    const balances = calculateLeaveBalances(); // This is now year-specific
    const modalItems = DOM.leaveDaysList.querySelectorAll('[data-date-key]');
    let balanceError = false;

    const changes = {};
    visibleLeaveTypes.forEach(lt => { changes[lt.id] = 0; });

    modalItems.forEach(item => {
        const dateKey = item.dataset.dateKey;
        const newTypeId = item.querySelector('.leave-type-selector-trigger').dataset.typeId;
        const newDayType = item.querySelector('.day-type-toggle').dataset.selectedValue;
        const newCost = newDayType === LEAVE_DAY_TYPES.HALF ? 0.5 : 1;
        const existingLeave = currentActivities[dateKey]?.leave;

        if (existingLeave) {
            const oldCost = existingLeave.dayType === LEAVE_DAY_TYPES.HALF ? 0.5 : 1;
            if (changes.hasOwnProperty(existingLeave.typeId)) {
                changes[existingLeave.typeId] -= oldCost;
            }
        }
        if (newTypeId !== 'remove' && changes.hasOwnProperty(newTypeId)) {
            changes[newTypeId] += newCost;
        }
    });

    for (const typeId in changes) {
        if (changes[typeId] > (balances[typeId] || 0)) {
            const leaveType = visibleLeaveTypes.find(lt => lt.id === typeId);
            if (leaveType) {
                showMessage(i18n.t("tracker.msgBalanceInsufficient").replace('{name}', leaveType.name), 'error');
                balanceError = true;
                break;
            }
        }
    }

    if (balanceError) {
        setButtonLoadingState(button, false);
        return;
    }

    const updatedActivities = { ...currentActivities };
    const datesInModal = new Set(Array.from(modalItems).map(item => item.dataset.dateKey));

    state.initialLeaveSelection.forEach(dateKey => {
        if (!datesInModal.has(dateKey) && updatedActivities[dateKey]?.leave) {
            delete updatedActivities[dateKey].leave;
        }
    });

    modalItems.forEach(item => {
        const dateKey = item.dataset.dateKey;
        updatedActivities[dateKey] = { ...(updatedActivities[dateKey] || {}) };
        const typeId = item.querySelector('.leave-type-selector-trigger').dataset.typeId;

        if (typeId === 'remove') {
            delete updatedActivities[dateKey].leave;
        } else {
            const dayType = item.querySelector('.day-type-toggle').dataset.selectedValue;
            updatedActivities[dateKey].leave = { typeId, dayType };
        }
    });

    const updatedYearData = { ...state.currentYearData, activities: updatedActivities };
    const updatedYearlyData = { ...state.yearlyData, [year]: updatedYearData };

    setState({ yearlyData: updatedYearlyData, currentYearData: updatedYearData });

    try {
        const timestamp = Date.now();
        state.lastUpdated = timestamp;

        if (state.isOnlineMode && state.userId) {
            const batch = writeBatch(db);
            const userDocRef = doc(db, COLLECTIONS.USERS, state.userId);
            let opCount = 0;

            // Handle deletions
            state.initialLeaveSelection.forEach(dateKey => {
                if (!datesInModal.has(dateKey) && originalYearlyDataForPersistence[year]?.activities[dateKey]?.leave) {
                    batch.update(userDocRef, {
                        [`yearlyData.${year}.activities.${dateKey}.leave`]: deleteField()
                    });
                    opCount++;
                }
            });

            // Handle updates/creations
            modalItems.forEach(item => {
                const dateKey = item.dataset.dateKey;
                const typeId = item.querySelector('.leave-type-selector-trigger').dataset.typeId;

                if (typeId === 'remove') {
                    // Check if it actually existed before trying to delete to save ops, or just blindly delete
                     batch.update(userDocRef, {
                        [`yearlyData.${year}.activities.${dateKey}.leave`]: deleteField()
                    });
                } else {
                    const dayType = item.querySelector('.day-type-toggle').dataset.selectedValue;
                    // We only update the 'leave' field of the activity object
                    // This preserves note, text, order, etc.
                    batch.update(userDocRef, {
                        [`yearlyData.${year}.activities.${dateKey}.leave`]: { typeId, dayType }
                    });
                }
                opCount++;
            });

            if (opCount > 0) {
                batch.update(userDocRef, { lastUpdated: timestamp });
                await batch.commit();
            }
        } else {
            saveDataToLocalStorage({ yearlyData: updatedYearlyData, leaveTypes: state.leaveTypes, lastUpdated: timestamp });
        }

        triggerTeamSync();
        showMessage(i18n.t("tracker.msgLeavesSaved"), 'success');
    } catch (error) {
        Logger.error("Failed to save logged leaves:", error);
        showMessage(i18n.t("tracker.msgLeavesSaveFailed"), "error");
    } finally {
        DOM.customizeLeaveModal.classList.remove('visible');
        if (state.previousActiveElement) {
            state.previousActiveElement.focus();
            state.previousActiveElement = null;
        }
        setState({ selectedLeaveTypeId: null, leaveSelection: new Map(), initialLeaveSelection: new Set() });
        // Removed legacy button logic
        updateView();
        setButtonLoadingState(button, false);
    }
}

function handleBulkRemoveClick() {
    const list = DOM.leaveDaysList;
    list.querySelectorAll('.leave-day-item').forEach(item => {
        const selectorContainer = item.querySelector('.leave-type-selector');
        const trigger = selectorContainer.querySelector('.leave-type-selector-trigger');
        trigger.dataset.typeId = 'remove';
        trigger.innerHTML = `<span class="font-medium text-sm text-red-500">${i18n.t('tracker.noneWillBeRemoved')}</span>`;
    });
    showMessage(i18n.t("tracker.msgLeavesRemovalConfirmation"), 'info');
}

// --- Team Management Functions ---
function renderTeamSection() {
    const teamIcon = document.getElementById('team-icon');
    if (teamIcon) {
        if (state.currentTeam) {
            teamIcon.className = 'fa-solid fa-user w-5 h-5 me-2 mt-1 sm:mt-0.5';
        } else {
            teamIcon.className = 'fa-regular fa-user w-5 h-5 me-2 mt-1 sm:mt-0.5';
        }
    }

    if (!state.isOnlineMode) {
        render(html`<p class="text-center text-gray-500">${i18n.t('team.offline')}</p>`, DOM.teamSection);
        return;
    }

    // Check for Pro Access
    const isSuperAdmin = state.superAdmins.includes(authService.getCurrentUser()?.email);
    const isPro = state.userRole === 'pro' || state.userRole === 'co-admin' || isSuperAdmin;

    if (!state.currentTeam) {
        const createTeamTemplate = html`
            <div class="text-center">
                <h3 class="text-lg font-semibold mb-4">${i18n.t('team.management')}</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="team-card bg-gray-50 dark:bg-gray-800 p-4 sm:p-6 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-blue-400 dark:hover:border-blue-400 cursor-pointer transition-all active:scale-95 duration-200">
                        <button id="create-team-btn" class="w-full text-left">
                            <div class="flex items-center justify-center mb-3 sm:mb-4">
                                <div class="w-12 h-12 sm:w-16 sm:h-16 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                                    <svg class="w-6 h-6 sm:w-8 sm:h-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
                                    </svg>
                                </div>
                            </div>
                            <h4 class="text-lg sm:text-xl font-bold text-center mb-1 sm:mb-2">${i18n.t('team.create')}</h4>
                            <p class="text-sm sm:text-base text-center text-gray-600 dark:text-gray-400">${i18n.t('team.createDesc')}</p>
                        </button>
                    </div>
                    <div class="team-card bg-gray-50 dark:bg-gray-800 p-4 sm:p-6 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 hover:border-green-400 dark:hover:border-green-400 cursor-pointer transition-all active:scale-95 duration-200">
                        <button id="join-team-btn" class="w-full text-left">
                            <div class="flex items-center justify-center mb-3 sm:mb-4">
                                <div class="w-12 h-12 sm:w-16 sm:h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                                    <svg class="w-6 h-6 sm:w-8 sm:h-8 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path>
                                    </svg>
                                </div>
                            </div>
                            <h4 class="text-lg sm:text-xl font-bold text-center mb-1 sm:mb-2">${i18n.t('team.join')}</h4>
                            <p class="text-sm sm:text-base text-center text-gray-600 dark:text-gray-400">${i18n.t('team.joinDesc')}</p>
                        </button>
                    </div>
                </div>
            </div>
        `;
        render(createTeamTemplate, DOM.teamSection);
    } else {
        // Has team - show team info and actions
        const isAdmin = state.teamRole === TEAM_ROLES.ADMIN;
        const memberCount = state.teamMembers.length || 0;

        const teamInfoTemplate = html`
            <div class="space-y-4 sm:space-y-6">
                <div class="text-center">
                    <h3 class="text-base sm:text-lg font-semibold mb-2 flex items-center justify-center">
                        <i class="fa-solid fa-user-group w-4 h-4 sm:w-5 sm:h-5 me-2 text-blue-600"></i>
                        <span class="truncate">${sanitizeHTML(state.teamName || 'Your Team')}</span>
                    </h3>
                    <p class="text-xs sm:text-base text-gray-600 dark:text-gray-400">${isAdmin ? i18n.t('team.youAreAdmin') : i18n.t('team.youAreMember')} • ${memberCount === 1 ? i18n.t('team.memberCount').replace('{count}', memberCount) : i18n.t('team.membersCount').replace('{count}', memberCount)}</p>
                </div>

                <div class="bg-white dark:bg-gray-100 p-3 sm:p-4 rounded-lg border">
                    <h4 class="font-semibold text-sm sm:text-base mb-2 sm:mb-3 text-center">${i18n.t('team.roomCode')}</h4>
                    <div class="text-center">
                        <div class="room-code text-sm sm:text-base">
                            <span>${state.currentTeam}</span>
                            <button id="copy-room-code-btn" class="icon-btn hover:border hover:border-white ms-2" title="${i18n.t('team.copyCode')}" aria-label="${i18n.t('team.copyCode') || 'Copy room code'}">
                                <i aria-hidden="true" class="fa-regular fa-copy text-white"></i>
                            </button>
                            ${(isAdmin || isSuperAdmin) ? html`
                            <button id="open-edit-room-code-btn" class="icon-btn hover:border hover:border-white ms-1" title="${i18n.t('team.editRoomCode') || 'Edit Room Code'}" aria-label="${i18n.t('team.editRoomCode') || 'Edit Room Code'}">
                                <i aria-hidden="true" class="fa-solid fa-pencil text-white text-xs"></i>
                            </button>
                            ` : ''}
                        </div>
                    </div>
                    <p class="text-xs sm:text-sm text-gray-600 dark:text-gray-400 text-center mt-2 sm:mt-3">${i18n.t('team.shareCodeMessage')}</p>
                </div>

                <div class="flex flex-col md:flex-row gap-3 sm:gap-4">
                    <button id="team-dashboard-btn" class="w-full md:flex-1 px-3 py-2 sm:px-4 sm:py-3 bg-[#0071e3] text-white rounded-full hover:bg-[#0077ed] transition-colors flex items-center justify-center text-sm sm:text-base active:scale-95 duration-200">
                        <svg class="w-4 h-4 sm:w-5 sm:h-5 me-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
                        </svg>
                        ${i18n.t('team.dashboard')}
                    </button>
                    <button id="edit-display-name-btn" class="w-full md:flex-1 px-3 py-2 sm:px-4 sm:py-3 bg-gray-500 text-white rounded-full hover:bg-gray-600 transition-colors flex items-center justify-center text-sm sm:text-base active:scale-95 duration-200">
                        <svg class="w-4 h-4 sm:w-5 sm:h-5 me-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z"></path>
                        </svg>
                        ${i18n.t('tracker.changeName')}
                    </button>
                    ${isAdmin ? html`
                        <button id="delete-team-btn" class="w-full md:flex-1 px-3 py-2 sm:px-4 sm:py-3 bg-[#ff3b30] text-white rounded-full hover:bg-[#ff4f44] transition-colors flex items-center justify-center text-sm sm:text-base active:scale-95 duration-200">
                            <svg class="w-4 h-4 sm:w-5 sm:h-5 me-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                            </svg>
                            ${i18n.t('team.delete')}
                        </button>
                    ` : html`
                        <button id="leave-team-btn" class="w-full md:flex-1 px-3 py-2 sm:px-4 sm:py-3 bg-[#ff3b30] text-white rounded-full hover:bg-[#ff4f44] transition-colors flex items-center justify-center text-sm sm:text-base active:scale-95 duration-200">
                            <i class="fa-solid fa-door-open w-4 h-4 sm:w-5 sm:h-5 me-2"></i>
                            ${i18n.t('team.leave')}
                        </button>
                    `}
                </div>
            </div>
        `;

        render(teamInfoTemplate, DOM.teamSection);
    }
}

function openCreateTeamModal() {
    const isSuperAdmin = state.superAdmins.includes(authService.getCurrentUser()?.email);
    const isPro = state.userRole === 'pro' || state.userRole === 'co-admin' || isSuperAdmin;

    // Reset visibility of content parts
    let upgradeMsg = DOM.createTeamModal.querySelector('#create-team-upgrade-msg');
    let formContent = DOM.createTeamModal.querySelector('.space-y-4');
    let buttons = DOM.createTeamModal.querySelector('#save-create-team-btn')?.parentElement;

    if (!isPro) {
        if (formContent) formContent.style.display = 'none';
        if (buttons) buttons.style.display = 'none';

        if (!upgradeMsg) {
            upgradeMsg = document.createElement('div');
            upgradeMsg.id = 'create-team-upgrade-msg';
            upgradeMsg.className = 'text-center py-4';
            upgradeMsg.innerHTML = `
                <div class="mx-auto mb-4 text-center">
                    <i class="fas fa-crown text-5xl text-yellow-500"></i>
                </div>
                <h3 class="text-xl font-bold mb-2">${i18n.t('pro.featureTitle')}</h3>
                <p class="text-gray-600 dark:text-gray-400 mb-6">
                    ${i18n.t('pro.createTeamMsg')}
                </p>
                <button class="w-full px-6 py-3 btn-primary rounded-full font-semibold active:scale-95 transition-all duration-200" onclick="window.location.href='mailto:arunthomas04042001@gmail.com?subject=Upgrade%20to%20Pro'">
                    ${i18n.t('pro.upgrade')}
                </button>
                <div class="mt-4">
                    <button class="text-gray-500 hover:text-gray-700 text-sm" onclick="document.getElementById('create-team-modal').classList.remove('visible')">${i18n.t('common.cancel')}</button>
                </div>
            `;
            // Insert after title
            const title = DOM.createTeamModal.querySelector('h2');
            if (title) title.insertAdjacentElement('afterend', upgradeMsg);
        } else {
            upgradeMsg.style.display = 'block';
        }
    } else {
        // Is Pro
        if (formContent) formContent.style.display = 'block';
        if (buttons) buttons.style.display = 'flex';
        if (upgradeMsg) upgradeMsg.style.display = 'none';

        DOM.teamNameInput.value = '';
        if (DOM.teamAdminDisplayNameInput) {
            DOM.teamAdminDisplayNameInput.value = '';
        }
    }

    DOM.createTeamModal.classList.add('visible');
}

function closeCreateTeamModal() {
    DOM.createTeamModal.classList.remove('visible');
}

function openJoinTeamModal() {
    DOM.roomCodeInput.value = '';
    DOM.displayNameInput.value = '';
    DOM.joinTeamModal.classList.add('visible');
}

function closeJoinTeamModal() {
    DOM.joinTeamModal.classList.remove('visible');
}

function openEditDisplayNameModal() {
    const currentMember = state.teamMembers.find(m => m.userId === state.userId);
    DOM.newDisplayNameInput.value = currentMember?.displayName || '';

    const currentUser = authService.getCurrentUser();
    const isSuperAdmin = state.superAdmins.includes(currentUser?.email);
    const isAdmin = state.teamRole === TEAM_ROLES.ADMIN;

    const teamNameGroup = document.getElementById('team-name-field-group');
    if (teamNameGroup) {
        if (isAdmin || isSuperAdmin) {
            teamNameGroup.classList.remove('hidden');
            if (DOM.newTeamNameInput) {
                DOM.newTeamNameInput.value = state.teamName || '';
            }
        } else {
            teamNameGroup.classList.add('hidden');
        }
    }

    DOM.editDisplayNameModal.classList.add('visible');
}

function closeEditDisplayNameModal() {
    DOM.editDisplayNameModal.classList.remove('visible');
}

function openEditRoomCodeModal() {
    if (DOM.newRoomCodeInput) {
        DOM.newRoomCodeInput.value = state.currentTeam || '';
    }
    DOM.editRoomCodeModal?.classList.add('visible');
}

function closeEditRoomCodeModal() {
    DOM.editRoomCodeModal?.classList.remove('visible');
}

async function createTeam() {
    const button = DOM.createTeamModal.querySelector('#save-create-team-btn');
    const teamName = DOM.teamNameInput.value.trim();
    const displayName = DOM.teamAdminDisplayNameInput.value.trim();

    if (!teamName || !displayName) {
        showMessage(i18n.t("team.msgCreateFieldsRequired"), 'error');
        return;
    }

    setButtonLoadingState(button, true);

    const generateRoomCode = () => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let result = '';
        for (let i = 0; i < 8; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    };

    try {
        const roomCode = generateRoomCode();
        const teamRef = doc(db, COLLECTIONS.TEAMS, roomCode);
        const userRef = doc(db, COLLECTIONS.USERS, state.userId);

        await runTransaction(db, async (transaction) => {
            const userSnap = await transaction.get(userRef);
            if (userSnap.exists() && userSnap.data().teamId) {
                throw new Error("You are already in a team.");
            }

            const teamSnap = await transaction.get(teamRef);
            if (teamSnap.exists()) {
                throw new Error("Failed to generate a unique team code. Please try again.");
            }

            const memberInfo = {
                userId: state.userId,
                displayName: displayName,
                role: TEAM_ROLES.ADMIN,
                joinedAt: new Date(),
            };

            transaction.set(teamRef, {
                name: teamName,
                roomCode: roomCode,
                adminId: state.userId,
                createdAt: serverTimestamp(),
                members: {
                    [state.userId]: memberInfo
                }
            });

            transaction.update(userRef, {
                teamId: roomCode,
                teamRole: TEAM_ROLES.ADMIN
            });
        });

        // Trigger local summary sync
        const userDocSnap = await getDoc(userRef);
        const userData = userDocSnap.data();
        const memberInfo = {
            userId: state.userId,
            displayName: displayName,
            role: TEAM_ROLES.ADMIN
        };
        await calculateAndSaveMemberSummaryClientSide(state.userId, roomCode, userData, memberInfo);

        showMessage(i18n.t("team.msgCreatedSuccess") || "Successfully created the team!", 'success');
        closeCreateTeamModal();

    } catch (error) {
        Logger.error('Error creating team:', error);
        showMessage(i18n.t("team.msgCreateFailed").replace('{error}', error.message), 'error');
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function joinTeam() {
    const button = DOM.joinTeamModal.querySelector('#save-join-team-btn');
    const roomCode = DOM.roomCodeInput.value.trim().toUpperCase();
    const displayName = DOM.displayNameInput.value.trim();

    if (!roomCode || !displayName) {
        showMessage(i18n.t("team.msgJoinFieldsRequired"), 'error');
        return;
    }

    setButtonLoadingState(button, true);

    try {
        const teamRef = doc(db, COLLECTIONS.TEAMS, roomCode);
        const userRef = doc(db, COLLECTIONS.USERS, state.userId);

        await runTransaction(db, async (transaction) => {
            const userSnap = await transaction.get(userRef);
            if (userSnap.exists() && userSnap.data().teamId) {
                throw new Error("You are already in a team.");
            }

            const teamSnap = await transaction.get(teamRef);
            if (!teamSnap.exists()) {
                throw new Error("Team not found.");
            }

            const teamData = teamSnap.data();
            const currentMembers = teamData.members || {};
            if (currentMembers[state.userId]) {
                throw new Error("You are already a member of this team.");
            }

            const memberInfo = {
                userId: state.userId,
                displayName: displayName,
                role: TEAM_ROLES.MEMBER,
                joinedAt: new Date(),
            };

            transaction.update(teamRef, {
                [`members.${state.userId}`]: memberInfo
            });

            transaction.update(userRef, {
                teamId: roomCode,
                teamRole: TEAM_ROLES.MEMBER
            });
        });

        // Trigger local summary sync
        const userDocSnap = await getDoc(userRef);
        const userData = userDocSnap.data();
        const memberInfo = {
            userId: state.userId,
            displayName: displayName,
            role: TEAM_ROLES.MEMBER
        };
        await calculateAndSaveMemberSummaryClientSide(state.userId, roomCode, userData, memberInfo);

        showMessage(i18n.t("team.msgJoinSuccess") || "Successfully joined the team!", 'success');
        closeJoinTeamModal();
    } catch (error) {
        Logger.error('Error joining team:', error);
        showMessage(i18n.t("team.msgJoinFailed").replace('{error}', error.message), 'error');
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function editDisplayName() {
    const button = DOM.editDisplayNameModal.querySelector('#save-edit-name-btn');
    const newDisplayName = DOM.newDisplayNameInput.value.trim();
    const newTeamName = DOM.newTeamNameInput?.value.trim();

    if (!newDisplayName) {
        showMessage(i18n.t("team.msgDisplayNameRequired"), 'error');
        return;
    }

    const currentUser = authService.getCurrentUser();
    const isSuperAdmin = state.superAdmins.includes(currentUser?.email);
    const isAdmin = state.teamRole === TEAM_ROLES.ADMIN;

    setButtonLoadingState(button, true);
    try {
        const teamRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam);
        const updateData = {
            [`members.${state.userId}.displayName`]: newDisplayName
        };

        if ((isAdmin || isSuperAdmin) && newTeamName && newTeamName !== state.teamName) {
            updateData.name = newTeamName;
        }

        await updateDoc(teamRef, updateData);

        // Also update local summary
        const userRef = doc(db, COLLECTIONS.USERS, state.userId);
        const userDocSnap = await getDoc(userRef);
        const userData = userDocSnap.data();
        const memberInfo = {
            userId: state.userId,
            displayName: newDisplayName,
            role: state.teamRole
        };
        await calculateAndSaveMemberSummaryClientSide(state.userId, state.currentTeam, userData, memberInfo);

        showMessage(i18n.t("team.msgDisplayNameUpdated"), 'success');
        closeEditDisplayNameModal();
    } catch (error) {
        Logger.error('Error updating name:', error);
        showMessage(i18n.t("team.msgDisplayNameUpdateFailed").replace('{error}', error.message), 'error');
    } finally {
        setButtonLoadingState(button, false);
    }
}

async function leaveTeam(button) {
    if (!state.currentTeam || !state.userId) return;

    try {
        const teamRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam);
        const userRef = doc(db, COLLECTIONS.USERS, state.userId);
        const summaryRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam, COLLECTIONS.MEMBER_SUMMARIES, state.userId);

        const teamSnap = await getDoc(teamRef);
        if (teamSnap.exists() && teamSnap.data().adminId === state.userId) {
            throw new Error(i18n.t("team.msgAdminCannotLeave"));
        }

        const batch = writeBatch(db);
        batch.update(teamRef, {
            [`members.${state.userId}`]: deleteField()
        });
        batch.update(userRef, {
            teamId: deleteField(),
            teamRole: deleteField()
        });
        batch.delete(summaryRef);

        await batch.commit();
        showMessage(i18n.t("team.msgLeftSuccess") || "You have left the team.", 'success');
    } catch (error) {
        Logger.error('Error leaving team:', error);
        showMessage(i18n.t("team.msgLeftFailed").replace('{error}', error.message), 'error');
    } finally {
        if (button) setButtonLoadingState(button, false);
    }
}

async function deleteTeam(button) {
    if (!state.currentTeam) return;

    try {
        const teamRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam);
        const teamSnap = await getDoc(teamRef);
        if (!teamSnap.exists()) {
            throw new Error("Team not found.");
        }

        const teamData = teamSnap.data();
        const currentUser = authService.getCurrentUser();
        const isSuperAdmin = state.superAdmins.includes(currentUser?.email);

        if (teamData.adminId !== state.userId && !isSuperAdmin) {
            throw new Error(i18n.t("team.msgOnlyAdminCanDelete"));
        }

        const members = teamData.members || {};
        const batch = writeBatch(db);

        // Clear teamId / teamRole for all members
        Object.keys(members).forEach(memberId => {
            const userRef = doc(db, COLLECTIONS.USERS, memberId);
            batch.update(userRef, {
                teamId: deleteField(),
                teamRole: deleteField()
            });

            const summaryRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam, COLLECTIONS.MEMBER_SUMMARIES, memberId);
            batch.delete(summaryRef);
        });

        batch.delete(teamRef);

        await batch.commit();
        showMessage(i18n.t("team.msgDeletedSuccess") || "Team deleted successfully.", 'success');
    } catch (error) {
        Logger.error('Error deleting team:', error);
        showMessage(i18n.t("team.msgDeleteFailed").replace('{error}', error.message), 'error');
    } finally {
        if (button) setButtonLoadingState(button, false);
    }
}

function copyRoomCode() {
    navigator.clipboard.writeText(state.currentTeam).then(() => {
        showMessage(i18n.t("team.msgCodeCopied"), 'success');
    }).catch(() => {
        showMessage(i18n.t("team.msgCodeCopyFailed"), 'error');
    });
}

function openRemoveMemberModal(memberId, memberName) {
    DOM.kickModalText.innerHTML = (i18n.t('team.confirmRemoveMessage') || "You are about to remove <strong>{name}</strong> from the team. This action cannot be undone.").replace('{name}', sanitizeHTML(memberName));
    DOM.confirmKickModal.dataset.memberId = memberId;
    DOM.confirmKickModal.classList.add('visible');
}

function closeRemoveMemberModal() {
    DOM.confirmKickModal.classList.remove('visible');
}

async function removeMember() {
    const memberId = DOM.confirmKickModal.dataset.memberId;
    if (!memberId || !state.currentTeam) return;

    const button = DOM.confirmKickModal.querySelector('#confirm-kick-btn');
    setButtonLoadingState(button, true);

    try {
        const teamRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam);
        const memberRef = doc(db, COLLECTIONS.USERS, memberId);
        const summaryRef = doc(db, COLLECTIONS.TEAMS, state.currentTeam, COLLECTIONS.MEMBER_SUMMARIES, memberId);

        const currentUser = authService.getCurrentUser();
        const isSuperAdmin = state.superAdmins.includes(currentUser?.email);
        const isAdmin = state.teamRole === TEAM_ROLES.ADMIN;

        if (!isAdmin && !isSuperAdmin) {
            throw new Error(i18n.t("team.msgOnlyAdminCanRemove"));
        }
        if (memberId === state.userId && !isSuperAdmin) {
            throw new Error(i18n.t("team.msgAdminCannotRemoveSelf"));
        }

        const batch = writeBatch(db);
        batch.update(teamRef, {
            [`members.${memberId}`]: deleteField()
        });
        batch.update(memberRef, {
            teamId: deleteField(),
            teamRole: deleteField()
        });
        batch.delete(summaryRef);

        await batch.commit();

        showMessage(i18n.t("team.msgRemoveSuccess") || "Member removed successfully.", 'success');
        closeRemoveMemberModal();

        if (DOM.teamDashboardModal?.classList.contains('visible')) {
            renderTeamDashboard();
        }
    } catch (error) {
        Logger.error('Error removing member:', error);
        showMessage(i18n.t("team.msgRemoveFailed").replace('{error}', error.message), 'error');
    } finally {
        setButtonLoadingState(button, false);
    }
}

function openTeamDashboard() {
    if (!state.teamDashboardViewMode) {
        state.teamDashboardViewMode = 'week';
    }
    state.teamDashboardStartDate = new Date(state.selectedDate || new Date());
    // Adjust to the start of the week (Sunday) if weekly
    if (state.teamDashboardViewMode === 'week') {
        state.teamDashboardStartDate.setDate(state.teamDashboardStartDate.getDate() - state.teamDashboardStartDate.getDay());
    } else {
        // For monthly, adjust to start of the month
        state.teamDashboardStartDate.setDate(1);
    }
    DOM.teamDashboardModal.classList.add('visible');
    renderTeamDashboard();
}

function closeTeamDashboard() {
    DOM.teamDashboardModal.classList.remove('visible');
}

function renderTeamDashboard() {
    // Remember which rows are open before re-rendering.
    const openMemberIds = new Set();
    DOM.teamDashboardContent.querySelectorAll('details[open]').forEach(detail => {
        if (detail.dataset.userId) {
            openMemberIds.add(detail.dataset.userId);
        }
    });
    if (!state.teamMembers || state.teamMembers.length === 0) {
        render(html`<p class="text-center text-gray-500">${i18n.t('team.loadingData')}</p>`, DOM.teamDashboardContent);
        return;
    }

    // Combine team member info with their summary data
    const combinedMembers = state.teamMembers.map(member => ({
        ...member,
        summary: state.teamMembersData[member.userId] || {}
    }));

    // Sort all team members alphabetically A-Z by display name
    const sortedMembers = [...combinedMembers].sort((a, b) =>
        (a.displayName || '').localeCompare(b.displayName || '', undefined, { sensitivity: 'base' })
    );

    const currentUser = authService.getCurrentUser();
    const isSuperAdmin = state.superAdmins.includes(currentUser?.email);
    const isUserAdmin = state.teamRole === TEAM_ROLES.ADMIN;
    const canViewDetails = isUserAdmin || isSuperAdmin;

    const dashboardYear = state.currentMonth.getFullYear().toString();

    // --- BUILD CALENDAR ---
    if (!state.teamDashboardViewMode) {
        state.teamDashboardViewMode = 'week';
    }

    if (!state.teamDashboardStartDate) {
        state.teamDashboardStartDate = new Date(state.selectedDate || new Date());
        if (state.teamDashboardViewMode === 'week') {
            state.teamDashboardStartDate.setDate(state.teamDashboardStartDate.getDate() - state.teamDashboardStartDate.getDay());
        } else {
            state.teamDashboardStartDate.setDate(1);
        }
    }

    const daysKey = (isMobileDevice() && i18n.getValue('common.shortDays')) ? 'common.shortDays' : 'common.days';
    const days = i18n.getValue(daysKey) || ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const calendarHeaderTemplates = days.map((day, i) => html`<div class="py-3 text-center text-sm font-semibold ${i === 0 ? 'text-red-500' : 'text-gray-700'}">${day}</div>`);

    const today = new Date();
    const leavesByDate = {}; // dateKey -> array of { member, leaveType, dayType, color }

    const isWeekView = state.teamDashboardViewMode === 'week';
    const numDays = isWeekView ? 7 : new Date(state.teamDashboardStartDate.getFullYear(), state.teamDashboardStartDate.getMonth() + 1, 0).getDate();

    // Determine the array of days to render
    const displayDays = [];
    if (isWeekView) {
        for (let i = 0; i < 7; i++) {
            const d = new Date(state.teamDashboardStartDate);
            d.setDate(d.getDate() + i);
            displayDays.push(d);
        }
    } else {
        for (let day = 1; day <= numDays; day++) {
            const d = new Date(state.teamDashboardStartDate.getFullYear(), state.teamDashboardStartDate.getMonth(), day);
            displayDays.push(d);
        }
    }

    // Pre-process leaves for the displayed days
    displayDays.forEach(date => {
        const dateKey = getYYYYMMDD(date);
        const yearStr = date.getFullYear().toString();

        sortedMembers.forEach(member => {
            const memberLeaves = member.summary.yearlyLeaves ? (member.summary.yearlyLeaves[yearStr] || {}) : {};
            const leaveOnDate = memberLeaves[dateKey];

            if (leaveOnDate) {
                if (!leavesByDate[dateKey]) leavesByDate[dateKey] = [];
                const balances = member.summary.yearlyLeaveBalances ? (member.summary.yearlyLeaveBalances[yearStr] || {}) : {};
                const leaveDetails = balances[leaveOnDate.typeId] || { name: 'Leave', color: '#9ca3af' };

                leavesByDate[dateKey].push({
                    member: member,
                    leaveType: leaveOnDate.typeId,
                    leaveName: leaveDetails.name,
                    color: leaveDetails.color,
                    dayType: leaveOnDate.dayType
                });
            }
        });
    });

    const emptyCellsBeforeTemplates = [];
    const emptyCellsAfterTemplates = [];

    if (!isWeekView) {
        const firstDay = new Date(state.teamDashboardStartDate.getFullYear(), state.teamDashboardStartDate.getMonth(), 1).getDay();
        for (let i = 0; i < firstDay; i++) {
            emptyCellsBeforeTemplates.push(html`<div class="calendar-day-cell other-month" aria-hidden="true"><div class="calendar-day-content"></div></div>`);
        }

        const totalCells = firstDay + numDays;
        const remainingCells = Math.ceil(totalCells / 7) * 7 - totalCells;
        for (let i = 0; i < remainingCells; i++) {
            emptyCellsAfterTemplates.push(html`<div class="calendar-day-cell other-month" aria-hidden="true"><div class="calendar-day-content"></div></div>`);
        }
    }

    const dayCellTemplates = displayDays.map(date => {
        const dateKey = getYYYYMMDD(date);
        const isToday = getYYYYMMDD(date) === getYYYYMMDD(today);
        const isSunday = date.getDay() === 0;

        const dayLeaves = leavesByDate[dateKey] || [];

        let indicatorsTemplate = html``;
        if (dayLeaves.length > 0) {
            indicatorsTemplate = html`
                <div class="flex flex-wrap justify-center gap-1 mt-1">
                    ${dayLeaves.map(l => html`<div class="w-2 h-2 rounded-full" style="background-color: ${l.color};" title="${l.member?.displayName || 'Member'}"></div>`)}
                </div>
            `;
        }

        const classes = ['calendar-day-cell', 'current-month', 'cursor-pointer'];
        if (isSunday) classes.push('is-sunday');
        if (isToday) classes.push('is-today');

        const teamDayLabel = date.toLocaleDateString(i18n?.currentLang || undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + (dayLeaves.length > 0 ? `, ${dayLeaves.length} members on leave` : '');

        return html`
            <div class="${classes.join(' ')}" data-dashboard-date="${dateKey}" role="button" tabindex="0" aria-label="${teamDayLabel}">
                <div class="calendar-day-content pointer-events-none">
                    <div class="day-number" style="${isSunday ? 'color: #ef4444' : ''}">${date.getDate()}</div>
                    ${indicatorsTemplate}
                </div>
            </div>
        `;
    });

    const headerDateText = state.teamDashboardStartDate.toLocaleDateString(i18n.currentLang, { month: 'long', year: 'numeric' });

    const calendarTemplate = canViewDetails ? html`
        <div class="mb-6">
            <div class="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                <div class="flex items-center w-full md:w-auto justify-between md:justify-start gap-2 sm:gap-4">
                    <button id="team-cal-prev" class="icon-btn hover:bg-gray-100 rounded-full transition-colors" aria-label="Previous"><i class="fa-solid fa-chevron-left"></i></button>
                    <h3 id="team-cal-header-text" class="text-lg sm:text-xl font-bold text-center flex-grow md:flex-grow-0 cursor-pointer hover:text-blue-600 transition-colors">${headerDateText}</h3>
                    <button id="team-cal-next" class="icon-btn hover:bg-gray-100 rounded-full transition-colors" aria-label="Next"><i class="fa-solid fa-chevron-right"></i></button>
                </div>

                <div class="flex flex-row items-center justify-between w-full md:w-auto gap-4">
                    <button id="team-cal-today" class="px-3 py-1.5 text-sm font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-full transition-colors flex-shrink-0" data-i18n="common.jumpToToday">Jump to Today</button>

                    <div class="day-type-toggle relative flex w-32 h-8 items-center rounded-full bg-gray-200 dark:bg-gray-700 p-1 cursor-pointer flex-shrink-0" data-selected-value="${state.teamDashboardViewMode}">
                        <div class="toggle-bg absolute top-1 h-6 w-[calc(50%-0.25rem)] rounded-full bg-blue-500 shadow-md transition-transform duration-300 ease-in-out ${state.teamDashboardViewMode === 'month' ? 'translate-x-full' : ''}"></div>
                        <button type="button" class="toggle-btn relative z-10 w-1/2 h-full text-center text-xs font-semibold ${state.teamDashboardViewMode === 'week' ? 'active text-white' : 'text-gray-600 dark:text-gray-300'}" data-value="week" data-i18n="common.week">Week</button>
                        <button type="button" class="toggle-btn relative z-10 w-1/2 h-full text-center text-xs font-semibold ${state.teamDashboardViewMode === 'month' ? 'active text-white' : 'text-gray-600 dark:text-gray-300'}" data-value="month" data-i18n="common.month">Month</button>
                    </div>
                </div>
            </div>
            <div class="calendar-grid grid grid-cols-7 gap-1 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-2">
                ${calendarHeaderTemplates}
                ${emptyCellsBeforeTemplates}
                ${dayCellTemplates}
                ${emptyCellsAfterTemplates}
            </div>
            <div id="team-dashboard-date-details" class="mt-4 hidden bg-gray-50 dark:bg-gray-800 rounded-lg p-4 border border-gray-100 dark:border-gray-700">
                <!-- Details injected here -->
            </div>
        </div>
    ` : html``;

    const memberTemplates = sortedMembers.map(member => {
        const balances = member.summary?.yearlyLeaveBalances ? (member.summary.yearlyLeaveBalances[dashboardYear] || {}) : {};
        const isAdmin = member.role === TEAM_ROLES.ADMIN;
        const displayName = member.displayName || member.name || 'Member';
        const initial = (displayName.charAt(0) || 'M').toUpperCase();
        const isSelf = member.userId === state.userId;
        const canRemove = (state.teamRole === TEAM_ROLES.ADMIN || isSuperAdmin) && !isSelf;

        if (!canViewDetails) {
            return html`
                <div class="team-member-card bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700 p-3.5 sm:p-4 flex flex-row items-center justify-between gap-3 w-full">
                    <div class="flex items-center min-w-0 flex-1">
                        <div class="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-base sm:text-lg flex-shrink-0">
                            ${initial}
                        </div>
                        <div class="ms-3 min-w-0 flex-1">
                            <h4 class="font-bold text-base sm:text-lg text-gray-800 dark:text-gray-100 truncate">${displayName}</h4>
                            <p class="text-xs sm:text-sm text-gray-600 dark:text-gray-400 truncate">${isAdmin ? i18n.t('team.roleAdmin') : i18n.t('team.roleMember')}</p>
                        </div>
                    </div>
                    ${isAdmin ? html`
                    <div class="flex-shrink-0 ms-auto">
                        <div class="w-8 h-8 sm:w-9 sm:h-9 bg-yellow-100 dark:bg-yellow-900/50 border border-yellow-300 dark:border-yellow-600 rounded-full flex items-center justify-center shadow-sm" title="${i18n.t('team.roleAdmin')}">
                            <svg class="w-4 h-4 sm:w-5 sm:h-5 text-yellow-600 dark:text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                            </svg>
                        </div>
                    </div>
                    ` : html``}
                </div>
            `;
        }

        const balanceList = Object.values(balances);
        const leaveTypesTemplate = balanceList.length > 0
            ? html`
                <div class="leave-stat-grid">
                    ${balanceList.map(balance => {
                        const usedPercentage = balance.total > 0 ? (balance.used / balance.total) * 100 : 0;
                        const radius = 26;
                        const circumference = 2 * Math.PI * radius;
                        const offset = circumference - (usedPercentage / 100) * circumference;

                        return html`
                            <div class="leave-stat-card">
                                <div class="radial-progress-container">
                                    <svg class="w-full h-full" viewBox="0 0 60 60">
                                        <circle class="radial-progress-bg" cx="30" cy="30" r="${radius}"></circle>
                                        <circle class="radial-progress-bar"
                                                cx="30" cy="30" r="${radius}"
                                                stroke="${balance.color}"
                                                stroke-dasharray="${circumference}"
                                                stroke-dashoffset="${offset}"
                                                transform="rotate(-90 30 30)">
                                        </circle>
                                    </svg>
                                    <div class="radial-progress-center-text" style="color: ${balance.color};">
                                        ${Math.round(usedPercentage)}%
                                    </div>
                                </div>
                                <div class="stat-card-info min-w-0 overflow-hidden">
                                    <h5 class="truncate" title="${balance.name}">${balance.name}</h5>
                                    <p>${i18n.t('tracker.balance')}: ${balance.balance} ${i18n.t('tracker.days')}</p>
                                    <p>${i18n.t('tracker.used')}: ${balance.used} / ${balance.total} ${i18n.t('tracker.days')}</p>
                                </div>
                            </div>
                        `;
                    })}
                </div>
            `
            : html`
                <div class="text-center py-6 text-gray-500">
                    <svg class="w-12 h-12 mx-auto mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                    </svg>
                    <p>${i18n.t('tracker.noLeaveTypesOrSummary').replace('{year}', dashboardYear)}</p>
                </div>
            `;

        const isDetailOpen = openMemberIds.has(member.userId);

        return html`
           <details class="team-member-card ${isAdmin ? 'team-admin-card' : ''} bg-white dark:bg-gray-50 rounded-lg shadow-sm border-l-4 overflow-hidden" data-user-id="${member.userId}" ?open="${isDetailOpen}">
                <summary class="flex items-center justify-between p-3 sm:p-6 cursor-pointer w-full gap-3">
                    <div class="flex items-center min-w-0 flex-1">
                        <div class="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-base sm:text-lg flex-shrink-0">
                            ${initial}
                        </div>
                        <div class="ms-3 min-w-0 flex-1">
                            <h4 class="font-bold text-base sm:text-lg truncate">${displayName}</h4>
                            <p class="text-xs sm:text-sm text-gray-600 dark:text-gray-400 truncate" data-i18n="${isAdmin ? 'teamAdmin' : 'member'}">${isAdmin ? i18n.t('team.roleAdmin') : i18n.t('team.roleMember')}</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-2 flex-shrink-0 ms-auto">
                        ${isAdmin ? html`
                        <div class="w-8 h-8 sm:w-9 sm:h-9 bg-yellow-100 dark:bg-yellow-900/50 border border-yellow-300 dark:border-yellow-600 rounded-full flex items-center justify-center shadow-sm" title="${i18n.t('team.roleAdmin')}">
                            <svg class="w-4 h-4 sm:w-5 sm:h-5 text-yellow-600 dark:text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                            </svg>
                        </div>
                        ` : html``}
                        ${canRemove ? html`
                        <button class="remove-member-btn px-3 py-1.5 text-xs font-semibold bg-red-100 hover:bg-red-200 dark:bg-red-900/50 dark:hover:bg-red-900/70 text-red-600 dark:text-red-300 rounded-full transition-all active:scale-95 flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 shadow-sm" title="${i18n.t('team.removeMember') || 'Remove Member'}" aria-label="${i18n.t('team.removeMember') || 'Remove member'} ${displayName}" data-remove-member-id="${member.userId}" data-remove-member-name="${displayName}">
                            <i aria-hidden="true" class="fa-solid fa-circle-xmark text-xs"></i>
                            <span>${i18n.t('common.remove') || 'Remove'}</span>
                        </button>
                        ` : html``}
                        <svg class="w-6 h-6 text-gray-500 accordion-arrow transition-transform flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                    </div>
                </summary>
                <div class="team-member-details-content p-4 sm:p-6 border-t border-gray-200 dark:border-gray-700">
                    <div>
                        <h5 class="font-semibold mb-3 sm:mb-4 team-dashboard-title">${i18n.t('tracker.leaveBalanceOverview')} (${dashboardYear})</h5>
                        ${leaveTypesTemplate}
                    </div>
                </div>
            </details>
        `;
    });

    let rawHeader = i18n.t('team.teamMembersHeader');
    if (!rawHeader || rawHeader === 'team.teamMembersHeader' || !rawHeader.includes('{count}')) {
        rawHeader = 'Team Members - {count}';
    }
    const headerTitleText = rawHeader.replace('{count}', sortedMembers.length);

    try {
        render(html`
            ${calendarTemplate}
            <h3 class="text-xl font-bold mb-4">${headerTitleText}</h3>
            <div class="space-y-3">
                ${memberTemplates}
            </div>
        `, DOM.teamDashboardContent);
    } catch (err) {
        Logger.warn("Team dashboard lit-html render warning, attempting clean DOM render:", err);
        if (DOM.teamDashboardContent) DOM.teamDashboardContent.innerHTML = '';
        render(html`
            ${calendarTemplate}
            <h3 class="text-xl font-bold mb-4">${headerTitleText}</h3>
            <div class="space-y-3">
                ${memberTemplates}
            </div>
        `, DOM.teamDashboardContent);
    }

    // Attach Delegated Team Dashboard Navigation Listeners ONLY ONCE on container
    if (DOM.teamDashboardModal && !DOM.teamDashboardModal._navListenersAttached) {
        DOM.teamDashboardModal._navListenersAttached = true;

        DOM.teamDashboardModal.addEventListener('click', (e) => {
            const headerTextBtn = e.target.closest('#team-cal-header-text');
            if (headerTextBtn) {
                state.pickerYear = state.teamDashboardStartDate.getFullYear();
                state.pickerCallback = (selectedDate) => {
                    state.teamDashboardStartDate = new Date(selectedDate);
                    if (state.teamDashboardViewMode === 'week') {
                        state.teamDashboardStartDate.setDate(state.teamDashboardStartDate.getDate() - state.teamDashboardStartDate.getDay());
                    } else {
                        state.teamDashboardStartDate.setDate(1);
                    }
                    renderTeamDashboard();
                };
                renderMonthPicker();
                DOM.monthPickerModal?.classList.add('visible');
                return;
            }

            const prevBtn = e.target.closest('#team-cal-prev');
            if (prevBtn) {
                if (state.teamDashboardViewMode === 'week') {
                    state.teamDashboardStartDate.setDate(state.teamDashboardStartDate.getDate() - 7);
                } else {
                    const y = state.teamDashboardStartDate.getFullYear();
                    const m = state.teamDashboardStartDate.getMonth();
                    state.teamDashboardStartDate = new Date(y, m - 1, 1);
                }
                renderTeamDashboard();
                return;
            }

            const nextBtn = e.target.closest('#team-cal-next');
            if (nextBtn) {
                if (state.teamDashboardViewMode === 'week') {
                    state.teamDashboardStartDate.setDate(state.teamDashboardStartDate.getDate() + 7);
                } else {
                    const y = state.teamDashboardStartDate.getFullYear();
                    const m = state.teamDashboardStartDate.getMonth();
                    state.teamDashboardStartDate = new Date(y, m + 1, 1);
                }
                renderTeamDashboard();
                return;
            }

            const todayBtn = e.target.closest('#team-cal-today');
            if (todayBtn) {
                state.teamDashboardStartDate = new Date();
                if (state.teamDashboardViewMode === 'week') {
                    state.teamDashboardStartDate.setDate(state.teamDashboardStartDate.getDate() - state.teamDashboardStartDate.getDay());
                } else {
                    state.teamDashboardStartDate.setDate(1);
                }
                renderTeamDashboard();
                return;
            }

            const toggleBtn = e.target.closest('.day-type-toggle .toggle-btn');
            if (toggleBtn) {
                const val = toggleBtn.dataset.value;
                if (val && val !== state.teamDashboardViewMode) {
                    state.teamDashboardViewMode = val;
                    if (val === 'week') {
                        const snapDate = new Date(state.teamDashboardStartDate);
                        snapDate.setDate(snapDate.getDate() - snapDate.getDay());
                        state.teamDashboardStartDate = snapDate;
                    } else {
                        state.teamDashboardStartDate.setDate(1);
                    }
                    renderTeamDashboard();
                }
                return;
            }
        });
    }

    // Attach Calendar Cell Listeners
    DOM.teamDashboardContent.querySelectorAll('.calendar-day-cell.current-month').forEach(cell => {
        cell.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                cell.click();
            }
        });
        cell.addEventListener('click', (e) => {
            const dateKey = cell.dataset.dashboardDate;
            if (!dateKey) return;

            // Highlight selected cell
            DOM.teamDashboardContent.querySelectorAll('.calendar-day-cell.selected-day').forEach(c => c.classList.remove('selected-day'));
            cell.classList.add('selected-day');

            const dayLeaves = leavesByDate[dateKey] || [];
            const detailsContainer = document.getElementById('team-dashboard-date-details');

            if (dayLeaves.length === 0) {
                detailsContainer.innerHTML = `<p class="text-gray-500 text-center text-sm py-2">No team members on leave on ${formatDateForDisplay(dateKey, i18n.currentLang)}.</p>`;
            } else {
                let html = `<h4 class="font-bold mb-3">Leaves on ${formatDateForDisplay(dateKey, i18n.currentLang)}:</h4><ul class="space-y-2">`;
                dayLeaves.forEach(l => {
                    html += `
                        <li class="flex items-center justify-between bg-white dark:bg-gray-700 p-2 rounded shadow-sm">
                            <a href="#" class="team-dash-member-link text-blue-600 dark:text-blue-400 hover:underline font-medium" data-target-user="${l.member.userId}">
                                ${sanitizeHTML(l.member.displayName)}
                            </a>
                            <div class="flex items-center text-sm text-gray-600 dark:text-gray-300">
                                <span class="w-3 h-3 rounded-full mr-2" style="background-color: ${l.color};"></span>
                                ${sanitizeHTML(l.leaveName)} (${l.dayType === LEAVE_DAY_TYPES.HALF ? 'Half Day' : 'Full Day'})
                            </div>
                        </li>
                    `;
                });
                html += `</ul>`;
                detailsContainer.innerHTML = html;

                // Attach listeners to member links
                detailsContainer.querySelectorAll('.team-dash-member-link').forEach(link => {
                    link.addEventListener('click', (ev) => {
                        ev.preventDefault();
                        const targetId = link.dataset.targetUser;
                        const detailElement = DOM.teamDashboardContent.querySelector(`details[data-user-id="${targetId}"]`);
                        if (detailElement) {
                            detailElement.open = true;
                            detailElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                    });
                });
            }
            detailsContainer.classList.remove('hidden');
        });
    });

    // Restore the open state of the rows that were open before.
    if (openMemberIds.size > 0) {
        openMemberIds.forEach(userId => {
            const detailElement = DOM.teamDashboardContent.querySelector(`details[data-user-id="${userId}"]`);
            if (detailElement) {
                detailElement.open = true;
            }
        });
    }
}

// --- OPTIMIZATION: Event Delegation Setup for Daily View ---
function setupDailyViewEventListeners() {
    const tableBody = DOM.dailyActivityTableBody;
    if (!tableBody) {
        Logger.error("Table body not found in setupDailyViewEventListeners");
        return;
    }

    // Enable draggable ONLY when clicking/holding the hamburger handle
    tableBody?.addEventListener('mousedown', e => {
        const handle = e.target.closest('.drag-handle-btn');
        if (handle) {
            const row = handle.closest('tr');
            if (row) {
                row.setAttribute('draggable', 'true');
            }
        }
    });

    tableBody?.addEventListener('mouseup', e => {
        const row = e.target.closest('tr');
        if (row && !row.classList.contains('dragging')) {
            row.removeAttribute('draggable');
        }
    });

    let draggedRow = null;

    tableBody?.addEventListener('dragstart', e => {
        const row = e.target.closest('tr');
        if (!row || row.getAttribute('draggable') !== 'true') {
            e.preventDefault();
            return;
        }
        draggedRow = row;
        row.classList.add('dragging', 'opacity-50');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', row.dataset.time || '');
    });

    tableBody?.addEventListener('dragover', e => {
        e.preventDefault();
        if (!draggedRow) return;
        e.dataTransfer.dropEffect = 'move';

        const targetRow = e.target.closest('tr');
        if (targetRow && targetRow !== draggedRow && targetRow.parentNode === tableBody) {
            const rect = targetRow.getBoundingClientRect();
            const next = (e.clientY - rect.top) / (rect.bottom - rect.top) > 0.5;
            tableBody.insertBefore(draggedRow, next ? targetRow.nextSibling : targetRow);
        }
    });

    tableBody?.addEventListener('dragend', e => {
        if (draggedRow) {
            draggedRow.classList.remove('dragging', 'opacity-50');
            draggedRow.removeAttribute('draggable');
            draggedRow = null;
            triggerHapticFeedback('medium');
            updateActivityOrder();
        }
    });

    // Touch events for mobile drag-and-hold support
    let touchRow = null;

    tableBody?.addEventListener('touchstart', e => {
        const handle = e.target.closest('.drag-handle-btn');
        if (handle) {
            touchRow = handle.closest('tr');
            if (touchRow) {
                touchRow.classList.add('dragging', 'opacity-50');
                triggerHapticFeedback('light');
            }
        }
    }, { passive: true });

    tableBody?.addEventListener('touchmove', e => {
        if (!touchRow) return;
        const touch = e.touches[0];
        const element = document.elementFromPoint(touch.clientX, touch.clientY);
        const targetRow = element?.closest('tr');

        if (targetRow && targetRow !== touchRow && targetRow.parentNode === tableBody) {
            const rect = targetRow.getBoundingClientRect();
            const next = (touch.clientY - rect.top) / (rect.bottom - rect.top) > 0.5;
            tableBody.insertBefore(touchRow, next ? targetRow.nextSibling : targetRow);
        }
    }, { passive: true });

    const handleTouchEnd = () => {
        if (touchRow) {
            touchRow.classList.remove('dragging', 'opacity-50');
            touchRow = null;
            triggerHapticFeedback('medium');
            updateActivityOrder();
        }
    };

    tableBody?.addEventListener('touchend', handleTouchEnd);
    tableBody?.addEventListener('touchcancel', handleTouchEnd);

    tableBody?.addEventListener('click', async e => {
        const target = e.target;

        const editableCell = target.closest('.activity-text-editable, .time-editable');
        if (editableCell) {
            handleInlineEditClick({ currentTarget: editableCell });
            return;
        }

        const button = target.closest('.icon-btn');
        if (!button) return;

        const row = button.closest('tr');
        if (!row) return;

        const timeKey = row.dataset.time;

        if (button.classList.contains('delete-btn')) {
            if (button.classList.contains('confirm-action')) {
                await deleteActivity(getYYYYMMDD(state.selectedDate), timeKey);
                button.classList.remove('confirm-action');
                clearTimeout(button.dataset.timeoutId);
            } else {
                tableBody.querySelectorAll('.confirm-action').forEach(el => el.classList.remove('confirm-action'));

                button.classList.add('confirm-action');
                showMessage(i18n.t("tracker.msgClickToConfirm"), 'info');
                const timeoutId = setTimeout(() => {
                    button.classList.remove('confirm-action');
                }, 3000);
                button.dataset.timeoutId = timeoutId;
            }
        }
    });

// Global click listener for haptic feedback
document?.addEventListener('click', (e) => {
    // Check if the click target or its parents is a button, link, or interactive element
    if (e.target.closest('button, a, .calendar-day-cell, .leave-day-item, .team-member-card summary, .toggle-btn, .spotlight-result-item')) {
        triggerHapticFeedback('light');
    }
});

    tableBody?.addEventListener('paste', e => {
        const target = e.target.closest('.activity-text-editable, .time-editable');
        if (!target) return;
        e.preventDefault();
        const clipboardData = e.clipboardData || window.clipboardData;
        const text = clipboardData ? clipboardData.getData('text/plain') : '';
        const cleanText = target.classList.contains('time-editable') ? text.replace(/[\r\n]/g, '').trim() : text;
        if (document.queryCommandSupported && document.queryCommandSupported('insertText')) {
            document.execCommand('insertText', false, cleanText);
        } else {
            const selection = window.getSelection();
            if (selection.rangeCount) {
                selection.getRangeAt(0).deleteContents();
                selection.getRangeAt(0).insertNode(document.createTextNode(cleanText));
            }
        }
    });

    tableBody?.addEventListener('focusout', e => {
        const target = e.target;
        if (target.matches('.activity-text-editable, .time-editable')) {
            handleInlineEditBlur({ currentTarget: target });
        }
    });

    tableBody?.addEventListener('keydown', e => {
        const target = e.target;
        if (target.matches('.activity-text-editable, .time-editable')) {
            handleInlineEditKeydown(e);
        }
    });
}

// --- Search Functionality (Spotlight) ---
function openSpotlight() {
    state.previousActiveElement = document.activeElement;
    DOM.spotlightModal.classList.add('visible');
    DOM.spotlightInput.focus();

    // If there's a previous query, perform search again to refresh results
    if (state.searchQuery) {
        performSearch(state.searchQuery);
    } else {
        DOM.spotlightResultsList.innerHTML = '';
        DOM.spotlightEmptyState.classList.add('hidden');
        DOM.spotlightCount.textContent = '';
    }
}

function closeSpotlight() {
    DOM.spotlightModal.classList.remove('visible');
    updateView();
    if (state.previousActiveElement) {
        state.previousActiveElement.focus();
        state.previousActiveElement = null;
    }
}

function performSearch(query) {
    setState({ searchQuery: query });

    if (!query) {
        DOM.spotlightResultsList.innerHTML = '';
        DOM.spotlightEmptyState.classList.add('hidden');
        DOM.spotlightCount.textContent = '';
        // Clear navigation context so standard navigation resumes
        setState({ searchResultDates: [] });
        if (DOM.exitSearchBtn) DOM.exitSearchBtn.classList.remove('visible');
        return;
    }

    if (DOM.exitSearchBtn) DOM.exitSearchBtn.classList.add('visible');

    const lowerQuery = query.toLowerCase();
    const results = [];
    const foundDateKeys = new Set();

    // Determine which years to search
    let yearsToSearch = [];
    if (state.searchScope === 'global') {
        yearsToSearch = Object.keys(state.yearlyData);
    } else {
        yearsToSearch = [state.currentMonth.getFullYear().toString()];
    }

    yearsToSearch.forEach(year => {
        const yearData = state.yearlyData[year];
        if (!yearData || !yearData.activities) return;

        Object.keys(yearData.activities).forEach(dateKey => {
            const dayData = yearData.activities[dateKey];
            let matchFound = false;

            // Search in Note
            if (dayData.note && dayData.note.toLowerCase().includes(lowerQuery)) {
                results.push({
                    type: 'note',
                    date: dateKey,
                    content: dayData.note,
                        formattedDate: formatDateForDisplay(dateKey, i18n.currentLang)
                });
                matchFound = true;
            }

            // Search in Leave
            if (dayData.leave) {
                const leaveType = state.leaveTypes.find(lt => lt.id === dayData.leave.typeId);
                if (leaveType && leaveType.name.toLowerCase().includes(lowerQuery)) {
                    results.push({
                        type: 'leave',
                        date: dateKey,
                        content: `${leaveType.name} (${dayData.leave.dayType === 'full' ? i18n.t('tracker.full') : i18n.t('tracker.half')})`,
                        formattedDate: formatDateForDisplay(dateKey, i18n.currentLang),
                        color: leaveType.color
                    });
                    matchFound = true;
                }
            }

            // Search in Activities
            Object.keys(dayData).forEach(key => {
                if (key !== 'note' && key !== 'leave' && key !== '_userCleared' && typeof dayData[key] === 'object' && dayData[key].text) {
                    if (dayData[key].text.toLowerCase().includes(lowerQuery)) {
                        results.push({
                            type: 'activity',
                            date: dateKey,
                            time: key,
                            content: dayData[key].text,
                            formattedDate: formatDateForDisplay(dateKey, i18n.currentLang)
                        });
                        matchFound = true;
                    }
                }
            });

            if (matchFound) {
                foundDateKeys.add(dateKey);
            }
        });
    });

    // Store sorted date keys for navigation (always chronological)
    const sortedDateKeys = Array.from(foundDateKeys).sort();
    setState({ searchResultDates: sortedDateKeys });

    renderSearchResults(results);
}

function toggleSearchSort() {
    const newOrder = state.searchSortOrder === 'newest' ? 'oldest' : 'newest';
    setState({ searchSortOrder: newOrder });
    performSearch(state.searchQuery);
}

function toggleSearchScope() {
    const newScope = state.searchScope === 'year' ? 'global' : 'year';
    setState({ searchScope: newScope });

    // Update button text
    if (DOM.spotlightScopeLabel) {
        const scopeKey = newScope === 'year' ? 'search.currentYear' : 'search.allYears';
        DOM.spotlightScopeLabel.textContent = i18n.t(scopeKey);
        DOM.spotlightScopeLabel.setAttribute('data-i18n', scopeKey);
    }

    performSearch(state.searchQuery);
}

function renderSearchResults(results) {
    DOM.spotlightResultsList.innerHTML = '';

    // Sort results for display
    if (state.searchSortOrder === 'newest') {
        results.sort((a, b) => new Date(b.date) - new Date(a.date));
        DOM.spotlightSortLabel.textContent = i18n.t('search.newestFirst');
        DOM.spotlightSortLabel.setAttribute('data-i18n', 'search.newestFirst');
        DOM.spotlightSortBtn.querySelector('i').className = "fas fa-sort-amount-down ms-2";
    } else {
        results.sort((a, b) => new Date(a.date) - new Date(b.date));
        DOM.spotlightSortLabel.textContent = i18n.t('search.oldestFirst');
        DOM.spotlightSortLabel.setAttribute('data-i18n', 'search.oldestFirst');
        DOM.spotlightSortBtn.querySelector('i').className = "fas fa-sort-amount-up ms-2";
    }

    DOM.spotlightCount.textContent = `${results.length} ${i18n.t('search.results')}`;

    if (results.length === 0) {
        DOM.spotlightEmptyState.classList.remove('hidden');
        return;
    }
    DOM.spotlightEmptyState.classList.add('hidden');

    results.forEach(result => {
        const item = document.createElement('div');
        item.className = 'spotlight-result-item bg-white p-3 rounded-lg border border-gray-200 hover:bg-blue-50 cursor-pointer transition-colors flex items-start group';

        let iconHtml = '';
        let contentHtml = '';

        if (result.type === 'note') {
            iconHtml = '<div class="text-yellow-500 me-3 mt-1"><i class="fas fa-sticky-note"></i></div>';
            contentHtml = `<p class="font-medium text-gray-800">Note: <span class="font-normal text-gray-600">${sanitizeHTML(result.content)}</span></p>`;
        } else if (result.type === 'leave') {
            iconHtml = `<div class="me-3 mt-1" style="color: ${result.color};"><i class="fas fa-calendar-check"></i></div>`;
            contentHtml = `<p class="font-medium" style="color: ${result.color};">${sanitizeHTML(result.content)}</p>`;
        } else {
            iconHtml = '<div class="text-blue-500 me-3 mt-1"><i class="fas fa-clock"></i></div>';
            contentHtml = `
                <div class="flex flex-col">
                    <span class="text-xs font-semibold text-gray-500 uppercase">${sanitizeHTML(result.time)}</span>
                    <p class="text-gray-800">${sanitizeHTML(result.content)}</p>
                </div>`;
        }

        item.innerHTML = `
            ${iconHtml}
            <div class="flex-grow">
                <div class="flex justify-between">
                    <h5 class="text-sm font-bold text-gray-500 mb-1">${result.formattedDate}</h5>
                    <i class="fas fa-chevron-right text-gray-300 group-hover:text-blue-400 transition-colors"></i>
                </div>
                ${contentHtml}
            </div>
        `;

        item?.addEventListener('click', () => {
            const date = new Date(result.date + 'T00:00:00');
            const currentYear = state.currentMonth.getFullYear();
            const newYear = date.getFullYear();

            const newState = { selectedDate: date, currentView: VIEW_MODES.DAY };

            if (newYear !== currentYear) {
                newState.currentMonth = new Date(newYear, date.getMonth(), 1);
                newState.currentYearData = state.yearlyData[newYear] || { activities: {}, leaveOverrides: {} };
            }

            setState(newState);
            closeSpotlight();
            updateView();
        });

        DOM.spotlightResultsList.appendChild(item);
    });
}

// --- Event Listener Setup ---
function setupEventListeners() {
    setupWelcomeScreenListener(DOM, switchView, handleUserLogin, loadOfflineData);

    const emailInput = document.getElementById('email-input');
    const passwordInput = document.getElementById('password-input');
    if (emailInput && passwordInput) {
        DOM.emailSignupBtn?.addEventListener('click', () => signUpWithEmail(emailInput.value, passwordInput.value));
        DOM.emailSigninBtn?.addEventListener('click', () => signInWithEmail(emailInput.value, passwordInput.value));
        DOM.forgotPasswordBtn?.addEventListener('click', () => resetPassword(emailInput.value));
    }
    DOM.googleSigninBtn?.addEventListener('click', signInWithGoogle);
    DOM.ssoSigninBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof showAppMessage === 'function') {
            showAppMessage('Coming Soon!', 'info');
        }
    });
    document.getElementById('anon-continue-btn')?.addEventListener('click', () => {
        sessionStorage.setItem('tb_explicit_login_event', 'true');
        loadOfflineData();
    });

    // Nav Toggle
    DOM.navTogBtn?.addEventListener('click', toggleAppMode);

    // TOG Events
    document.addEventListener('tog-reset-request', confirmTogReset);

    // User Menu
    document.getElementById('tb-backup-btn')?.addEventListener('click', downloadCSV);
    document.getElementById('tb-restore-btn')?.addEventListener('click', () => DOM.uploadCsvBtn.click());
    document.getElementById('tb-reset-btn')?.addEventListener('click', confirmTrackerReset);
    document.getElementById('tb-logout-btn')?.addEventListener('click', appSignOut);

    const passwordToggleBtn = document.getElementById('password-toggle-btn');
    const passwordToggleIcon = document.getElementById('password-toggle-icon');
    passwordToggleBtn?.addEventListener('click', () => {
        const isPassword = passwordInput.type === 'password';
        passwordInput.type = isPassword ? 'text' : 'password';
        passwordToggleIcon.classList.toggle('fa-eye', !isPassword);
        passwordToggleIcon.classList.toggle('fa-eye-slash', isPassword);
    });

    emailInput?.addEventListener('input', () => setInputErrorState(emailInput, false));
    passwordInput?.addEventListener('input', () => setInputErrorState(passwordInput, false));
    document.getElementById('theme-toggle-btn')?.addEventListener('click', toggleTheme);
    document.getElementById('tog-theme-toggle-btn')?.addEventListener('click', toggleTheme);
    DOM.monthViewBtn?.addEventListener('click', () => setTrackerView(VIEW_MODES.MONTH));
    DOM.dayViewBtn?.addEventListener('click', () => setTrackerView(VIEW_MODES.DAY));

    document.getElementById('prev-btn')?.addEventListener('click', async (e) => {
        triggerHapticFeedback('medium');
        const button = e.currentTarget;
        setButtonLoadingState(button, true);
        try {
            await waitForDOMUpdate();

            const oldYear = state.currentMonth.getFullYear();
            let newDate;

            if (state.currentView === VIEW_MODES.MONTH) {
                // Avoid mutating state.currentMonth in place
                newDate = new Date(state.currentMonth);
                newDate.setMonth(newDate.getMonth() - 1);
                setState({ currentMonth: newDate });
            } else {
                // Check if we are in search navigation mode (Day View + Active Search Results)
                if (state.searchResultDates.length > 0) {
                    const currentKey = getYYYYMMDD(state.selectedDate);
                    // searchResultDates is always sorted ascending (oldest to newest)
                    const currentIndex = state.searchResultDates.indexOf(currentKey);

                    let newIndex;
                    if (currentIndex === -1) {
                        // Not in list, find closest previous date
                        // Since list is sorted ascending, we look for the last date smaller than current
                        newIndex = -1;
                        for (let i = state.searchResultDates.length - 1; i >= 0; i--) {
                            if (state.searchResultDates[i] < currentKey) {
                                newIndex = i;
                                break;
                            }
                        }
                        if (newIndex === -1 && state.searchResultDates.length > 0) {
                            // If no previous date, wrap to end or stay? Let's wrap to end for better UX
                            newIndex = state.searchResultDates.length - 1;
                        }
                    } else {
                        newIndex = currentIndex - 1;
                        if (newIndex < 0) {
                            // Wrap around
                            newIndex = state.searchResultDates.length - 1;
                        }
                    }

                    if (newIndex >= 0 && newIndex < state.searchResultDates.length) {
                        newDate = new Date(state.searchResultDates[newIndex] + 'T00:00:00');
                        showMessage(i18n.t("search.msgResultView").replace('{current}', newIndex + 1).replace('{total}', state.searchResultDates.length), 'info');
                    } else {
                        // Fallback to standard nav if empty (shouldn't happen due to check)
                        newDate = new Date(state.selectedDate);
                        newDate.setDate(newDate.getDate() - 1);
                    }
                } else {
                    newDate = new Date(state.selectedDate);
                    newDate.setDate(newDate.getDate() - 1);
                }
                setState({ selectedDate: newDate, currentMonth: new Date(newDate.getFullYear(), newDate.getMonth(), 1) });
            }

            const newYear = newDate.getFullYear();
            if (newYear !== oldYear) {
                setState({ currentYearData: state.yearlyData[newYear] || { activities: {}, leaveOverrides: {} } });
            }

            updateView();
        } catch (error) {
            Logger.error("Error navigating previous:", error);
            showMessage(i18n.t("messages.renderError") || "Error navigating", 'error');
        } finally {
            setButtonLoadingState(button, false);
        }
    });

    document.getElementById('next-btn')?.addEventListener('click', async (e) => {
        triggerHapticFeedback('medium');
        const button = e.currentTarget;
        setButtonLoadingState(button, true);
        try {
            await waitForDOMUpdate();

            const oldYear = state.currentMonth.getFullYear();
            let newDate;

            if (state.currentView === VIEW_MODES.MONTH) {
                newDate = new Date(state.currentMonth);
                newDate.setMonth(newDate.getMonth() + 1);
                setState({ currentMonth: newDate });
            } else {
                // Check if we are in search navigation mode (Day View + Active Search Results)
                if (state.searchResultDates.length > 0) {
                    const currentKey = getYYYYMMDD(state.selectedDate);
                    // searchResultDates is always sorted ascending (oldest to newest)
                    const currentIndex = state.searchResultDates.indexOf(currentKey);

                    let newIndex;
                    if (currentIndex === -1) {
                        // Not in list, find closest next date
                        newIndex = -1;
                        for (let i = 0; i < state.searchResultDates.length; i++) {
                            if (state.searchResultDates[i] > currentKey) {
                                newIndex = i;
                                break;
                            }
                        }
                        if (newIndex === -1 && state.searchResultDates.length > 0) {
                            // Wrap to start
                            newIndex = 0;
                        }
                    } else {
                        newIndex = currentIndex + 1;
                        if (newIndex >= state.searchResultDates.length) {
                            // Wrap around
                            newIndex = 0;
                        }
                    }

                    if (newIndex >= 0 && newIndex < state.searchResultDates.length) {
                        newDate = new Date(state.searchResultDates[newIndex] + 'T00:00:00');
                        showMessage(i18n.t("search.msgResultView").replace('{current}', newIndex + 1).replace('{total}', state.searchResultDates.length), 'info');
                    } else {
                        newDate = new Date(state.selectedDate);
                        newDate.setDate(newDate.getDate() + 1);
                    }
                } else {
                    newDate = new Date(state.selectedDate);
                    newDate.setDate(newDate.getDate() + 1);
                }
                setState({ selectedDate: newDate, currentMonth: new Date(newDate.getFullYear(), newDate.getMonth(), 1) });
            }

            const newYear = newDate.getFullYear();
            if (newYear !== oldYear) {
                setState({ currentYearData: state.yearlyData[newYear] || { activities: {}, leaveOverrides: {} } });
            }

            updateView();
        } catch (error) {
            Logger.error("Error navigating next:", error);
            showMessage(i18n.t("messages.renderError") || "Error navigating", 'error');
        } finally {
            setButtonLoadingState(button, false);
        }
    });
    DOM.todayBtnDay?.addEventListener('click', async () => {
        setButtonLoadingState(DOM.todayBtnDay, true);
        try {
            await waitForDOMUpdate();
            const today = new Date();
            const currentYear = state.currentMonth.getFullYear();
            const newYear = today.getFullYear();

            const newState = {
                selectedDate: today,
                currentMonth: new Date(today.getFullYear(), today.getMonth(), 1)
            };

            if (newYear !== currentYear) {
                newState.currentYearData = state.yearlyData[newYear] || { activities: {}, leaveOverrides: {} };
            }

            setState(newState);
            updateView();
        } catch (error) {
            Logger.error("Error navigating to today:", error);
            showMessage(i18n.t("messages.renderError") || "Error navigating", 'error');
        } finally {
            setButtonLoadingState(DOM.todayBtnDay, false);
        }
    });

    DOM.currentPeriodDisplay?.addEventListener('click', () => {
        state.previousActiveElement = document.activeElement;
        setState({ pickerYear: state.currentView === VIEW_MODES.MONTH ? state.currentMonth.getFullYear() : state.selectedDate.getFullYear() });
        renderMonthPicker();
        DOM.monthPickerModal.classList.add('visible');
        // Focus close button or first interactive element
        document.getElementById('close-month-picker-btn')?.focus();
    });

    document.getElementById('close-month-picker-btn')?.addEventListener('click', () => {
        DOM.monthPickerModal.classList.remove('visible');
        if (state.previousActiveElement) {
            state.previousActiveElement.focus();
            state.previousActiveElement = null;
        }
    });
    document.getElementById('prev-year-btn')?.addEventListener('click', async (e) => {
        const button = e.currentTarget;
        setButtonLoadingState(button, true);
        await waitForDOMUpdate();
        setState({ pickerYear: state.pickerYear - 1 });
        renderMonthPicker();
        setButtonLoadingState(button, false);
    });

    document.getElementById('next-year-btn')?.addEventListener('click', async (e) => {
        const button = e.currentTarget;
        setButtonLoadingState(button, true);
        await waitForDOMUpdate();
        setState({ pickerYear: state.pickerYear + 1 });
        renderMonthPicker();
        setButtonLoadingState(button, false);
    });

    // Use debounced 'input' for a better UX
    DOM.dailyNoteInput?.addEventListener('input', debounce((e) => {
        saveData({ type: ACTION_TYPES.SAVE_NOTE, payload: e.target.value });
    }, 500));

    // Spotlight Search Listeners
    if (DOM.openSpotlightBtn) {
        DOM.openSpotlightBtn?.addEventListener('click', openSpotlight);
    }

    if (DOM.spotlightCloseBtn) {
        DOM.spotlightCloseBtn?.addEventListener('click', closeSpotlight);
    }

    if (DOM.spotlightModal) {
        DOM.spotlightModal?.addEventListener('click', (e) => {
            if (e.target === DOM.spotlightModal) {
                closeSpotlight();
            }
        });
    }

    if (DOM.spotlightInput) {
        DOM.spotlightInput?.addEventListener('input', debounce((e) => {
            performSearch(e.target.value.trim());
        }, 300));

        DOM.spotlightInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeSpotlight();
            }
        });
    }

    if (DOM.spotlightSortBtn) {
        DOM.spotlightSortBtn?.addEventListener('click', toggleSearchSort);
    }

    if (DOM.spotlightScopeBtn) {
        DOM.spotlightScopeBtn?.addEventListener('click', toggleSearchScope);
    }

    if (DOM.exitSearchBtn) {
        DOM.exitSearchBtn?.addEventListener('click', exitSearchMode);
    }

function openTimeSlotsModal() {
    if (!DOM.timeSlotsModal) return;

    const startSelect = DOM.slotStartTimeSelect;
    const endSelect = DOM.slotEndTimeSelect;

    const currentStart = state.defaultStartHour ?? 8;
    const currentEnd = state.defaultEndHour ?? 18;

    if (startSelect && endSelect) {
        if (startSelect.options.length === 0) {
            for (let h = 0; h < 24; h++) {
                const padH = String(h).padStart(2, '0');
                const optStart = new Option(`${padH}:00`, String(h), false, h === currentStart);
                startSelect.add(optStart);
            }
        } else {
            startSelect.value = String(currentStart);
        }

        if (endSelect.options.length === 0) {
            for (let h = 1; h <= 24; h++) {
                const padH = String(h).padStart(2, '0');
                const optEnd = new Option(`${padH}:00`, String(h), false, h === currentEnd);
                endSelect.add(optEnd);
            }
        } else {
            endSelect.value = String(currentEnd);
        }
    }

    i18n.translatePage();
    DOM.timeSlotsModal.classList.add('visible');
}

async function confirmTimeSlots() {
    const startHour = parseInt(DOM.slotStartTimeSelect?.value ?? '8', 10);
    const endHour = parseInt(DOM.slotEndTimeSelect?.value ?? '18', 10);

    if (isNaN(startHour) || isNaN(endHour) || startHour >= endHour) {
        showMessage(i18n.t("messages.invalidTimeRange") || "Start time must be before end time", "error");
        return;
    }

    state.defaultStartHour = startHour;
    state.defaultEndHour = endHour;

    const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData || {}));
    const currentYear = state.currentMonth.getFullYear();

    if (!updatedYearlyData[currentYear]) {
        updatedYearlyData[currentYear] = { activities: {}, leaveOverrides: {} };
    }
    if (!updatedYearlyData[currentYear].activities) {
        updatedYearlyData[currentYear].activities = {};
    }

    const currentYearActivities = updatedYearlyData[currentYear].activities;

    // Helper to generate fresh new hourly slots for an untouched day (clearing old slots outside range)
    const generateFreshSlotsForDay = (dayObj = {}) => {
        const newDay = {};
        if (dayObj.note) newDay.note = dayObj.note;
        if (dayObj.leave) newDay.leave = dayObj.leave;
        if (dayObj._userCleared) newDay._userCleared = true;

        let orderCounter = 0;
        for (let h = startHour; h < endHour; h++) {
            const timeKey = `${String(h).padStart(2, '0')}:00-${String(h + 1).padStart(2, '0')}:00`;
            newDay[timeKey] = { text: '', order: orderCounter++ };
        }
        return newDay;
    };

    const hasCustomText = (dayObj) => {
        if (!dayObj) return false;
        return Object.keys(dayObj).some(key => key !== '_userCleared' && key !== 'note' && key !== 'leave' && typeof dayObj[key]?.text === 'string' && dayObj[key].text.trim() !== '');
    };

    // Update currently selected date ONLY IF it has no custom typed text
    const selectedDateKey = getYYYYMMDD(state.selectedDate);
    if (!hasCustomText(currentYearActivities[selectedDateKey])) {
        currentYearActivities[selectedDateKey] = generateFreshSlotsForDay(currentYearActivities[selectedDateKey]);
    }

    // Update all other days in currentYearActivities ONLY IF they have no custom typed text and are not _userCleared
    Object.keys(currentYearActivities).forEach(dateKey => {
        const dayObj = currentYearActivities[dateKey];
        if (!dayObj) return;

        if (!hasCustomText(dayObj) && !dayObj._userCleared) {
            currentYearActivities[dateKey] = generateFreshSlotsForDay(dayObj);
        }
    });

    const currentYearData = updatedYearlyData[currentYear];

    try {
        localStorage.setItem(LOCAL_STORAGE_KEYS.DEFAULT_START_HOUR, String(startHour));
        localStorage.setItem(LOCAL_STORAGE_KEYS.DEFAULT_END_HOUR, String(endHour));
    } catch (e) {}

    setState({
        yearlyData: updatedYearlyData,
        currentYearData: currentYearData,
        defaultStartHour: startHour,
        defaultEndHour: endHour
    });

    DOM.timeSlotsModal?.classList.remove('visible');

    try {
        const timestamp = Date.now();
        state.lastUpdated = timestamp;
        await persistData({
            yearlyData: updatedYearlyData,
            leaveTypes: state.leaveTypes,
            lastUpdated: timestamp,
            defaultStartHour: startHour,
            defaultEndHour: endHour
        });
        triggerTeamSync();
        showMessage(i18n.t("messages.timeSlotsUpdated") || "Daily time slots updated for all days!", 'success');
    } catch (error) {
        Logger.error("Failed to save time slots:", error);
        showMessage(i18n.t("messages.updateSaveError") || "Error saving time slots", "error");
    }

    updateView();
}

    DOM.configureTimeSlotsBtn?.addEventListener('click', openTimeSlotsModal);
    DOM.cancelTimeSlotsBtn?.addEventListener('click', () => DOM.timeSlotsModal?.classList.remove('visible'));
    DOM.confirmTimeSlotsBtn?.addEventListener('click', confirmTimeSlots);

    const openLangBtn = document.getElementById('open-lang-btn');
    const closeLangBtn = document.getElementById('close-lang-btn');
    const languageModal = document.getElementById('language-modal');
    const languageList = document.getElementById('language-list');

    if (openLangBtn && languageModal && languageList) {
        openLangBtn?.addEventListener('click', () => {
            // Render language options
            languageList.innerHTML = ''; // Clear existing
            i18n.supportedLangs.forEach(lang => {
                const isActive = lang.code === i18n.currentLang;
                const option = document.createElement('div');
                option.className = `language-option ${isActive ? 'active' : ''}`;
                option.dataset.lang = lang.code;

                // You could use a flag icon here if desired, but text is robust
                option.innerHTML = `
                    <span class="text-base font-medium text-gray-800 dark:text-gray-200">${lang.name}</span>
                    ${isActive ? '<i class="fas fa-check ms-auto text-blue-500"></i>' : ''}
                `;

                option?.addEventListener('click', () => {
                    i18n.setLanguage(lang.code);
                    languageModal.classList.remove('visible');
                });

                languageList.appendChild(option);
            });

            languageModal.classList.add('visible');
        });

        const closeLangModal = () => languageModal.classList.remove('visible');

        if (closeLangBtn) closeLangBtn?.addEventListener('click', closeLangModal);

        languageModal?.addEventListener('click', (e) => {
            if (e.target === languageModal) closeLangModal();
        });
    }

    // Global shortcuts
    document?.addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
            e.preventDefault();
            openSpotlight();
        }
        if (e.key === 'Escape' && !DOM.spotlightModal.classList.contains('hidden')) {
            closeSpotlight();
        }

        // Navigation Shortcuts (if no input is focused)
        if (!['INPUT', 'TEXTAREA', 'SELECT', 'TD'].includes(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
            switch(e.key) {
                case 'ArrowLeft':
                    document.getElementById('prev-btn')?.click();
                    break;
                case 'ArrowRight':
                    document.getElementById('next-btn')?.click();
                    break;
                case 'm':
                case 'M':
                    DOM.monthViewBtn?.click();
                    break;
                case 'd':
                case 'D':
                    DOM.dayViewBtn?.click();
                    break;
                case 't':
                case 'T':
                    DOM.todayBtnDay?.click();
                    break;
            }
        }
    });

    const addNewSlotBtn = document.getElementById('add-new-slot-btn');
    if (addNewSlotBtn) {
        addNewSlotBtn?.addEventListener('click', async () => {
            setButtonLoadingState(addNewSlotBtn, true);
            await saveData({ type: ACTION_TYPES.ADD_SLOT });
            setButtonLoadingState(addNewSlotBtn, false);
        });
    }

    document.getElementById('reset-data-btn')?.addEventListener('click', confirmTrackerReset);
    document.getElementById('cancel-reset-btn')?.addEventListener('click', () => {
        state.pendingConfirmCallback = null;
        DOM.confirmResetModal?.classList.remove('visible');
    });
    document.getElementById('confirm-reset-btn')?.addEventListener('click', async () => {
        if (state.pendingConfirmCallback) {
            const callback = state.pendingConfirmCallback;
            state.pendingConfirmCallback = null;
            DOM.confirmResetModal?.classList.remove('visible');
            await callback();
        } else {
            performTrackerReset();
        }
    });

    DOM.deleteSelectionBtn?.addEventListener('click', () => {
        if (!state.leaveSelection || state.leaveSelection.size === 0) return;

        state.pendingConfirmCallback = async () => {
            const selectedDateKeys = state.leaveSelection.keys ? Array.from(state.leaveSelection.keys()) : Array.from(state.leaveSelection);
            const currentYear = state.currentMonth.getFullYear();
            const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData || {}));
            const timestamp = Date.now();
            const partialUpdate = { lastUpdated: timestamp };

            let deletedAny = false;
            selectedDateKeys.forEach(dateKey => {
                const year = parseInt(dateKey.split('-')[0], 10);
                if (updatedYearlyData[year]?.activities?.[dateKey]?.leave) {
                    delete updatedYearlyData[year].activities[dateKey].leave;
                    partialUpdate[`yearlyData.${year}.activities.${dateKey}.leave`] = deleteField();
                    deletedAny = true;
                }
            });

            if (deletedAny) {
                const currentYearData = updatedYearlyData[currentYear] || { activities: {}, leaveOverrides: {} };
                setState({
                    yearlyData: updatedYearlyData,
                    currentYearData: currentYearData,
                    leaveSelection: new Map()
                });

                try {
                    state.lastUpdated = timestamp;
                    await persistData({ yearlyData: updatedYearlyData, leaveTypes: state.leaveTypes, lastUpdated: timestamp }, partialUpdate);
                    triggerTeamSync();
                    showMessage(i18n.t("tracker.msgLeaveEntryDeleted") || "Selected leaves deleted successfully.", 'success');
                } catch (error) {
                    Logger.error("Failed to delete leaves from selection:", error);
                    showMessage(i18n.t("messages.deleteSaveError") || "Error saving deletion.", "error");
                }
            } else {
                state.leaveSelection.clear();
            }

            updateView();
        };

        if (DOM.resetModalText) {
            DOM.resetModalText.textContent = i18n.t('tracker.msgLeavesRemovalConfirmation') || 'This will remove leaves for selected days.';
        }
        const confirmBtn = DOM.confirmResetModal?.querySelector('#confirm-reset-btn');
        if (confirmBtn) {
            confirmBtn.textContent = i18n.t('tracker.deleteLeaveEntry') || 'Delete Leave';
        }
        DOM.confirmResetModal?.classList.add('visible');
    });

    const uploadCsvInput = document.getElementById('upload-csv-input');
    DOM.uploadCsvBtn?.addEventListener('click', () => uploadCsvInput.click());
    DOM.downloadCsvBtn?.addEventListener('click', downloadCSV);
    uploadCsvInput?.addEventListener('change', handleFileUpload);

    DOM.addLeaveTypeBtn?.addEventListener('click', () => {
        dismissPlusBtnOnboarding();
        openLeaveTypeModal();
    });
    DOM.plusTooltip?.addEventListener('click', dismissPlusBtnOnboarding);
    DOM.dismissPlusTooltipBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        dismissPlusBtnOnboarding();
    });
    DOM.limitLeaveToYearBtn?.addEventListener('click', () => {
        const isLimited = DOM.limitLeaveToYearBtn.dataset.limited === 'true';
        DOM.limitLeaveToYearBtn.dataset.limited = !isLimited;
        updateApplyAllYearsHint();
    });
    DOM.accrualModeFixedBtn?.addEventListener('click', () => setLeaveModalAccrualMode('fixed'));
    DOM.accrualModeMonthlyBtn?.addEventListener('click', () => setLeaveModalAccrualMode('monthly'));
    DOM.leaveDaysInput?.addEventListener('input', updateAnnualTotalPreview);
    DOM.leaveCarryoverInput?.addEventListener('input', updateAnnualTotalPreview);
    DOM.accrualStartBalanceInput?.addEventListener('input', updateAccrualPreview);
    DOM.accrualMonthlyRateInput?.addEventListener('input', updateAccrualPreview);
    DOM.accrualDayInput?.addEventListener('input', updateAccrualPreview);

    document.getElementById('cancel-leave-type-btn')?.addEventListener('click', closeLeaveTypeModal);
    document.getElementById('save-leave-type-btn')?.addEventListener('click', saveLeaveType);
    DOM.deleteLeaveTypeBtn?.addEventListener('click', (e) => {
        const applyToAllYears = DOM.limitLeaveToYearBtn.dataset.limited === 'true';
        if (!applyToAllYears) {
            // Use existing double-click confirm for local delete
            if (state.confirmAction['deleteLeaveType']) {
                deleteLeaveType();
                delete state.confirmAction['deleteLeaveType'];
                DOM.deleteLeaveTypeBtn.classList.remove('confirm-action');
            } else {
                Object.keys(state.confirmAction).forEach(key => {
                    const el = state.confirmAction[key].element;
                    if (el) el.classList.remove('confirm-action');
                });
                state.confirmAction['deleteLeaveType'] = {
                    element: DOM.deleteLeaveTypeBtn,
                    timeoutId: setTimeout(() => {
                        DOM.deleteLeaveTypeBtn.classList.remove('confirm-action');
                        delete state.confirmAction['deleteLeaveType'];
                    }, 3000)
                };
                DOM.deleteLeaveTypeBtn.classList.add('confirm-action');
                showMessage(i18n.t("tracker.confirmDeleteLeaveType"), 'info');
            }
        } else {
            // Use Swipe Confirm for Universal Delete
            state.pendingSwipeAction = 'deleteLeaveType';
            if (DOM.swipeText) DOM.swipeText.textContent = i18n.t('admin.swipeToDelete');
            DOM.swipeConfirmModal.classList.add('visible');
            resetSwipeConfirm();
        }
    });
    DOM.leaveColorPicker?.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            selectColorInPicker(e.target.dataset.color);
        }
    });
    DOM.statsToggleBtn?.addEventListener('click', () => {
        DOM.leaveStatsSection.classList.toggle('visible');
        renderActionButtons();
    });

    // Team toggle button
    DOM.teamToggleBtn?.addEventListener('click', () => {
        const isVisible = DOM.teamSection.classList.toggle('visible');
        renderActionButtons();

        if (isVisible && !state.unsubscribeFromTeam) {
            // If the section is opened and we're not subscribed yet, subscribe.
            subscribeToTeamData();
        } else if (!isVisible && state.unsubscribeFromTeam) {
            // If the section is closed and we are subscribed, clean up.
            cleanupTeamSubscriptions();
        }
    });

    DOM.cancelSelectionBtn?.addEventListener('click', () => {
        setState({ selectedLeaveTypeId: null, leaveSelection: new Map() });
        renderLeavePills();
        renderCalendar();
        renderActionButtons();
    });

    DOM.confirmSelectionBtn?.addEventListener('click', () => {
        if (state.leaveSelection.size > 0) {
            openLeaveCustomizationModal();
        }
    });

    DOM.leavePillsContainer?.addEventListener('click', (e) => {
        const pill = e.target.closest('button');
        if (!pill) return;

        const leaveTypeId = pill.dataset.id;
        if (state.selectedLeaveTypeId === leaveTypeId) {
            // Deselect/Cancel
            setState({ selectedLeaveTypeId: null, leaveSelection: new Map() });
        } else {
            // Switch to new leave type while preserving already selected days with their types
            setState({ selectedLeaveTypeId: leaveTypeId });
        }
        updateView();
    });

    // Context Menu Logic
    let longPressTimer;
    const LONG_PRESS_DURATION = 500;

    const showContextMenu = (e, dateKey, x, y) => {
        if (state.selectedLeaveTypeId) return; // Don't show if in selection mode

        const year = new Date(dateKey + 'T00:00:00').getFullYear();
        const hasLeave = !!state.yearlyData[year]?.activities?.[dateKey]?.leave;

        e.preventDefault(); // Prevent standard right-click menu or other long-press behaviors
        state.contextMenuDate = dateKey;

        if (hasLeave) {
            DOM.contextEditLeaveBtn.style.display = 'flex';
            DOM.contextDeleteLeaveBtn.style.display = 'flex';
        } else {
            DOM.contextEditLeaveBtn.style.display = 'none';
            DOM.contextDeleteLeaveBtn.style.display = 'none';
        }

        // Position the menu
        // Keep it inside the viewport
        const menuWidth = 160;
        const menuHeight = 90; // Approx height for two items
        let finalX = x;
        let finalY = y;

        if (x + menuWidth > window.innerWidth) finalX = window.innerWidth - menuWidth - 10;
        if (y + menuHeight > window.innerHeight) finalY = window.innerHeight - menuHeight - 10;

        DOM.calendarContextMenu.style.left = `${finalX}px`;
        DOM.calendarContextMenu.style.top = `${finalY}px`;
        DOM.calendarContextMenu.classList.remove('hidden');

        // Small delay to allow display:block to apply before animating opacity
        requestAnimationFrame(() => {
            DOM.calendarContextMenu.classList.remove('opacity-0', 'scale-95', 'pointer-events-none');
        });
        triggerHapticFeedback('medium');
    };

    const hideContextMenu = () => {
        if (!DOM.calendarContextMenu?.classList.contains('hidden')) {
            DOM.calendarContextMenu.classList.add('opacity-0', 'scale-95', 'pointer-events-none');
            setTimeout(() => {
                DOM.calendarContextMenu.classList.add('hidden');
                state.contextMenuDate = null;
            }, 210);
        }
    };

    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
        if (DOM.calendarContextMenu && !DOM.calendarContextMenu.contains(e.target)) {
            hideContextMenu();
        }
    });

    DOM.calendarView?.addEventListener('contextmenu', (e) => {
        const cell = e.target.closest('.calendar-day-cell.current-month');
        if (!cell) return;
        showContextMenu(e, cell.dataset.date, e.clientX, e.clientY);
    });

    DOM.calendarView?.addEventListener('touchstart', (e) => {
        const cell = e.target.closest('.calendar-day-cell.current-month');
        if (!cell) return;
        // Don't start timer if we are in selection mode
        if (state.selectedLeaveTypeId) return;

        longPressTimer = setTimeout(() => {
            const touch = e.touches[0];
            showContextMenu(e, cell.dataset.date, touch.clientX, touch.clientY);
        }, LONG_PRESS_DURATION);
    }, { passive: false });

    const cancelLongPress = () => {
        if (longPressTimer) clearTimeout(longPressTimer);
    };

    DOM.calendarView?.addEventListener('touchend', cancelLongPress, { passive: true });
    DOM.calendarView?.addEventListener('touchmove', cancelLongPress, { passive: true });
    DOM.calendarView?.addEventListener('touchcancel', cancelLongPress, { passive: true });

    // Context Menu Actions
    DOM.contextEditLeaveBtn?.addEventListener('click', () => {
        const dateKey = state.contextMenuDate;
        hideContextMenu();
        if (dateKey) {
            const year = new Date(dateKey + 'T00:00:00').getFullYear();
            const leaveData = state.yearlyData[year]?.activities?.[dateKey]?.leave;
            const typeId = leaveData?.typeId || null;
            // Enter edit mode directly into modal
            setState({ leaveSelection: new Map([[dateKey, typeId]]) });
            openLeaveCustomizationModal();
        }
    });

    DOM.contextSelectMoreBtn?.addEventListener('click', () => {
        const dateKey = state.contextMenuDate;
        hideContextMenu();
        if (dateKey) {
            const year = new Date(dateKey + 'T00:00:00').getFullYear();
            const leaveData = state.yearlyData[year]?.activities?.[dateKey]?.leave;

            if (leaveData) {
                // Extract the leave type ID so we can enter selection mode for that specific type
                setState({
                    selectedLeaveTypeId: leaveData.typeId,
                    leaveSelection: new Map([[dateKey, leaveData.typeId]])
                });
                updateView();
            } else {
                // No leave on this day. Fallback to the first available leave type.
                const visibleLeaveTypes = getVisibleLeaveTypesForYear(year);
                if (visibleLeaveTypes.length > 0) {
                    setState({
                        selectedLeaveTypeId: visibleLeaveTypes[0].id,
                        leaveSelection: new Map([[dateKey, visibleLeaveTypes[0].id]])
                    });
                    updateView();
                }
            }
        }
    });

    DOM.contextDeleteLeaveBtn?.addEventListener('click', async () => {
        const dateKey = state.contextMenuDate;
        hideContextMenu();
        if (dateKey) {
            // Instant Delete without confirmation
            await deleteLeaveDay(dateKey);
        }
    });


    DOM.calendarView?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            const cell = e.target.closest('.calendar-day-cell.current-month');
            if (cell) {
                e.preventDefault();
                cell.click();
            }
        }
    });

    DOM.calendarView?.addEventListener('click', (e) => {
        const cell = e.target.closest('.calendar-day-cell.current-month');
        if (!cell) return;

        // If context menu is open and they clicked the cell, it should just close the menu (handled by document click)
        // Let's prevent standard click navigation if they just finished a long press
        if (state.contextMenuDate) return;

        const dateKey = cell.dataset.date;

        if (state.selectedLeaveTypeId) {
            // Toggle selection
            if (state.leaveSelection.has(dateKey)) {
                const currentTypeForDate = state.leaveSelection.get ? state.leaveSelection.get(dateKey) : state.selectedLeaveTypeId;
                if (currentTypeForDate === state.selectedLeaveTypeId) {
                    state.leaveSelection.delete(dateKey);
                } else {
                    // Update to the newly active leave type
                    if (state.leaveSelection.set) {
                        state.leaveSelection.set(dateKey, state.selectedLeaveTypeId);
                    }
                }
            } else {
                if (state.leaveSelection.set) {
                    state.leaveSelection.set(dateKey, state.selectedLeaveTypeId);
                } else {
                    state.leaveSelection.add(dateKey);
                }
            }
            // Haptic feedback
            triggerHapticFeedback('light');
            renderCalendar();
            renderActionButtons(); // Updates Floating Button Visibility
        } else {
            // Normal navigation
            const date = new Date(dateKey + 'T00:00:00');
            setState({ selectedDate: date, currentView: VIEW_MODES.DAY });
            updateView();
        }
    });

    // Weekend Option Modal Listeners
    DOM.toggleSatBtn?.addEventListener('click', () => {
        const isExcluded = DOM.toggleSatBtn.dataset.excluded === 'true';
        DOM.toggleSatBtn.dataset.excluded = !isExcluded;
    });

    DOM.toggleSunBtn?.addEventListener('click', () => {
        const isExcluded = DOM.toggleSunBtn.dataset.excluded === 'true';
        DOM.toggleSunBtn.dataset.excluded = !isExcluded;
    });

    // Weekend/Range Logic is removed/hidden for now as per new flow requirements.
    // If needed, we can re-introduce it as a feature of the selection mode later.

    document.getElementById('cancel-log-leave-btn')?.addEventListener('click', () => {
        DOM.customizeLeaveModal.classList.remove('visible');
        if (state.previousActiveElement) {
            state.previousActiveElement.focus();
            state.previousActiveElement = null;
        }
    });

    document.getElementById('save-log-leave-btn')?.addEventListener('click', saveLoggedLeaves);
    DOM.removeAllLeavesBtn?.addEventListener('click', handleBulkRemoveClick);

    DOM.logoContainer?.addEventListener('click', handleLogoTap);

    if (DOM.infoToggleBtn && DOM.infoDescription) {
        DOM.infoToggleBtn?.addEventListener('click', () => {
            DOM.infoDescription.classList.toggle('visible');
        });
    }

    // Help Modal
    if (DOM.helpToggleBtn) {
        DOM.helpToggleBtn?.addEventListener('click', () => {
            DOM.helpModal.classList.add('visible');
        });
    }
    if (DOM.tbHelpBtn) {
        DOM.tbHelpBtn?.addEventListener('click', () => {
            DOM.helpModal.classList.add('visible');
        });
    }
    if (DOM.closeHelpBtn) {
        DOM.closeHelpBtn?.addEventListener('click', () => {
            DOM.helpModal.classList.remove('visible');
        });
    }
    if (DOM.helpModal) {
        DOM.helpModal?.addEventListener('click', (e) => {
            if (e.target === DOM.helpModal) {
                DOM.helpModal.classList.remove('visible');
            }
        });
    }

    // Swipe Gestures
    let touchStartX = 0;
    let touchEndX = 0;
    let swipeStartTarget = null;

    const addSwipeListeners = (element) => {
        if (!element) return;
        element?.addEventListener('touchstart', e => {
            touchStartX = e.changedTouches[0].screenX;
            swipeStartTarget = e.target;
        }, { passive: true });

        element?.addEventListener('touchend', e => {
            touchEndX = e.changedTouches[0].screenX;
            handleSwipe();
        }, { passive: true });
    };

    addSwipeListeners(DOM.calendarView);
    addSwipeListeners(DOM.dailyView);

    function handleSwipe() {
        // Check if swipe started in excluded areas (e.g., bottom controls in day view)
        if (swipeStartTarget && swipeStartTarget.closest('#day-view-bottom-controls')) return;

        // Check for editing mode or open modals to prevent swipe
        if (state.editingInlineTimeKey) return;

        const openModals = document.querySelectorAll('.modal-backdrop.visible, .spotlight-overlay.visible');
        if (openModals.length > 0) return;

        // Check if an input or contenteditable is focused
        const activeElement = document.activeElement;
        if (activeElement && (
            activeElement.tagName === 'INPUT' ||
            activeElement.tagName === 'TEXTAREA' ||
            activeElement.isContentEditable
        )) {
            return;
        }

        // Check if text is selected
        if (window.getSelection().toString().length > 0) return;

        // Minimum distance for a swipe
        if (Math.abs(touchEndX - touchStartX) < 50) return;

        if (touchEndX < touchStartX) {
            // Swiped Left -> Next
            triggerHapticFeedback('medium');
            document.getElementById('next-btn')?.click();
        }

        if (touchEndX > touchStartX) {
            // Swiped Right -> Prev
            triggerHapticFeedback('medium');
            document.getElementById('prev-btn')?.click();
        }
    }

    document.getElementById('close-leave-overview-btn')?.addEventListener('click', closeLeaveOverviewModal);

    DOM.overviewLeaveDaysList?.addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.edit-leave-day-btn');
        const deleteBtn = e.target.closest('.delete-leave-day-btn');
        const toggleBtn = e.target.closest('.toggle-btn');

        if (editBtn) {
            const item = editBtn.closest('.leave-overview-item');
            const dateKey = item.dataset.dateKey;
            editLeaveDay(dateKey);
        } else if (deleteBtn) {
            const item = deleteBtn.closest('.leave-overview-item');
            const dateKey = item.dataset.dateKey;

            if (deleteBtn.classList.contains('confirm-action')) {
                deleteLeaveDay(dateKey);
                deleteBtn.classList.remove('confirm-action');
                clearTimeout(deleteBtn.dataset.timeoutId);
            } else {
                DOM.overviewLeaveDaysList.querySelectorAll('.confirm-action').forEach(el => {
                    el.classList.remove('confirm-action');
                    clearTimeout(el.dataset.timeoutId);
                });

                deleteBtn.classList.add('confirm-action');
                showMessage(i18n.t("tracker.msgClickToConfirm"), 'info');
                const timeoutId = setTimeout(() => {
                    deleteBtn.classList.remove('confirm-action');
                }, 3000);
                deleteBtn.dataset.timeoutId = timeoutId;
            }
        } else if (toggleBtn) {
            const toggle = toggleBtn.closest('.day-type-toggle');
            const newValue = toggleBtn.dataset.value;
            const oldValue = toggle.dataset.selectedValue;

            if (newValue === oldValue) return;

            const item = toggleBtn.closest('.leave-overview-item');
            const dateKey = item.dataset.dateKey;
            const year = parseInt(dateKey.split('-')[0], 10);

            const updatedYearlyData = JSON.parse(JSON.stringify(state.yearlyData));
            const leaveData = updatedYearlyData[year]?.activities[dateKey]?.leave;
            if (!leaveData) return;

            const costChange = (newValue === 'full' ? 1 : 0.5) - (oldValue === 'full' ? 1 : 0.5);
            if (costChange > 0) {
                const balances = calculateLeaveBalances();
                const leaveType = state.leaveTypes.find(lt => lt.id === leaveData.typeId);
                if (leaveType && balances[leaveData.typeId] < costChange) {
                    showMessage(i18n.t("tracker.msgBalanceInsufficient").replace('{name}', leaveType.name), 'error');
                    return;
                }
            }

            toggle.dataset.selectedValue = newValue;
            toggle.querySelectorAll('.toggle-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.value === newValue));

            leaveData.dayType = newValue;

            const currentYear = state.currentMonth.getFullYear();
            const currentYearData = updatedYearlyData[currentYear] || { activities: {}, leaveOverrides: {} };

            setState({ yearlyData: updatedYearlyData, currentYearData });

            try {
        const timestamp = Date.now();
        state.lastUpdated = timestamp;
        await persistData({ yearlyData: updatedYearlyData, leaveTypes: state.leaveTypes, lastUpdated: timestamp });
                triggerTeamSync();
                showMessage(i18n.t("tracker.msgLeaveDayUpdated"), 'success');
            } catch (error) {
                Logger.error("Failed to update leave day:", error);
                showMessage(i18n.t("tracker.msgUpdateSaveFailed"), "error");
            }

            updateView();
        }
    });

    // Team Management Event Listeners
    document.getElementById('cancel-create-team-btn')?.addEventListener('click', closeCreateTeamModal);
    document.getElementById('save-create-team-btn')?.addEventListener('click', createTeam);
    document.getElementById('cancel-join-team-btn')?.addEventListener('click', closeJoinTeamModal);
    document.getElementById('save-join-team-btn')?.addEventListener('click', joinTeam);
    document.getElementById('cancel-edit-name-btn')?.addEventListener('click', closeEditDisplayNameModal);
    document.getElementById('save-edit-name-btn')?.addEventListener('click', editDisplayName);
    document.getElementById('close-team-dashboard-btn')?.addEventListener('click', closeTeamDashboard);
    document.getElementById('cancel-edit-team-name-btn')?.addEventListener('click', closeEditTeamNameModal);
    document.getElementById('save-edit-team-name-btn')?.addEventListener('click', editTeamName);
    document.getElementById('cancel-edit-room-code-btn')?.addEventListener('click', closeEditRoomCodeModal);
    document.getElementById('save-edit-room-code-btn')?.addEventListener('click', updateTeamRoomCode);

    if (DOM.closeAdminDashboardBtn) {
        DOM.closeAdminDashboardBtn?.addEventListener('click', () => {
            DOM.adminDashboardModal.classList.remove('visible');
        });
    }

    DOM.teamDashboardContent?.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.remove-member-btn') || e.target.closest('.kick-member-btn');
        if (removeBtn) {
            const memberId = removeBtn.dataset.removeMemberId || removeBtn.dataset.kickMemberId;
            const memberName = removeBtn.dataset.removeMemberName || removeBtn.dataset.kickMemberName;
            openRemoveMemberModal(memberId, memberName);
        }
    });

    document.getElementById('cancel-kick-btn')?.addEventListener('click', closeRemoveMemberModal);
    document.getElementById('confirm-kick-btn')?.addEventListener('click', removeMember);

    // Delegated event listener for the team section
    DOM.teamSection?.addEventListener('click', (e) => {
        const button = e.target.closest('button');
        if (!button) return;

        const action = button.id;

        const handleDoubleClick = (actionKey, messageKey, callback) => {
            if (button.classList.contains('confirm-action')) {
                callback(button);
                button.classList.remove('confirm-action');
                clearTimeout(button.dataset.timeoutId);
            } else {
                DOM.teamSection.querySelectorAll('.confirm-action').forEach(el => {
                    el.classList.remove('confirm-action');
                    clearTimeout(el.dataset.timeoutId);
                });

                button.classList.add('confirm-action');
                // Check if messageKey looks like a translation key (no spaces)
                const msg = (messageKey && !messageKey.includes(' ')) ? i18n.t(messageKey) : messageKey;
                showMessage(msg, 'info');
                const timeoutId = setTimeout(() => {
                    button.classList.remove('confirm-action');
                }, 3000);
                button.dataset.timeoutId = timeoutId;
            }
        };

        switch (action) {
            case 'create-team-btn': openCreateTeamModal(); break;
            case 'join-team-btn': openJoinTeamModal(); break;
            case 'team-dashboard-btn': openTeamDashboard(); break;
            case 'edit-display-name-btn': openEditDisplayNameModal(); break;
            case 'open-edit-team-name-btn': openEditTeamNameModal(); break;
            case 'open-edit-room-code-btn': openEditRoomCodeModal(); break;
            case 'copy-room-code-btn': copyRoomCode(); break;
            case 'leave-team-btn':
                handleDoubleClick('leaveTeam', 'team.confirmLeave', (btn) => {
                    setButtonLoadingState(btn, true);
                    leaveTeam(btn);
                });
                break;
            case 'delete-team-btn':
                handleDoubleClick('deleteTeam', 'team.confirmDelete', (btn) => {
                    setButtonLoadingState(btn, true);
                    deleteTeam(btn);
                });
                break;
        }
    });

    // Format room code input & Validate (supports 3-20 characters, letters, numbers, hyphens, underscores)
    DOM.roomCodeInput?.addEventListener('input', (e) => {
        const input = e.target;
        input.value = input.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').substring(0, 20);

        // Validation for Join button
        const joinBtn = document.getElementById('save-join-team-btn');
        if (joinBtn) {
            if (input.value.length >= 3 && input.value.length <= 20) {
                joinBtn.disabled = false;
                joinBtn.classList.remove('opacity-50', 'cursor-not-allowed');
            } else {
                joinBtn.disabled = true;
                joinBtn.classList.add('opacity-50', 'cursor-not-allowed');
            }
        }
    });

    DOM.newRoomCodeInput?.addEventListener('input', (e) => {
        const input = e.target;
        input.value = input.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').substring(0, 20);
    });

    // Pro Duration Modal Listeners
    const proDurationModal = document.getElementById('pro-duration-modal');
    if (proDurationModal) {
        document.getElementById('cancel-pro-duration-btn')?.addEventListener('click', () => {
            proDurationModal.classList.remove('visible');
            state.adminTargetUserId = null;
        });

        document.getElementById('pro-till-revoked-btn')?.addEventListener('click', async () => {
            await setProStatus(state.adminTargetUserId, null);
        });

        document.getElementById('pro-save-date-btn')?.addEventListener('click', async () => {
            const dateVal = document.getElementById('pro-expiry-date').value;
            if (!dateVal) {
                showMessage(i18n.t("tracker.pleaseSelectDate"), "error");
                return;
            }
            await setProStatus(state.adminTargetUserId, dateVal);
        });
    }
}

function exitSearchMode() {
    setState({ searchQuery: '', searchResultDates: [] });
    if (DOM.exitSearchBtn) DOM.exitSearchBtn.classList.remove('visible');
    if (DOM.spotlightInput) DOM.spotlightInput.value = '';
    updateView();
}

function renderAdminButton() {
    // Only render if user matches state.superAdmins or is a co-admin
    const currentUser = authService.getCurrentUser();
    const isSuperAdmin = currentUser && state.superAdmins.includes(currentUser.email);
    const isCoAdmin = state.userRole === 'co-admin';

    if (!isSuperAdmin && !isCoAdmin) {
        const existingBtn = document.getElementById('admin-dashboard-btn');
        if (existingBtn) existingBtn.remove();
        return;
    }

    if (document.getElementById('admin-dashboard-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'admin-dashboard-btn';
    btn.className = 'inline-flex items-center gap-2 text-sm text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 cursor-pointer';
    btn.innerHTML = `<i class="fas fa-shield-alt text-base"></i><span class="hidden sm:inline" data-i18n="admin.dashboard">${i18n.t("admin.dashboard")}</span>`;

    // Insert before the language button or at the start
    const footer = document.getElementById('main-footer');
    if (footer) {
        footer.insertBefore(btn, footer.firstChild);
        btn?.addEventListener('click', openAdminDashboard);
    }
}

function openProDurationModal(userId) {
    state.adminTargetUserId = userId;
    const modal = document.getElementById('pro-duration-modal');
    if (modal) {
        modal.classList.add('visible');
        document.getElementById('pro-expiry-date').value = '';
    }
}

async function setProStatus(targetUserId, expiryDate) {
    const modal = document.getElementById('pro-duration-modal');
    if (modal) {
        const btnId = expiryDate ? 'pro-save-date-btn' : 'pro-till-revoked-btn';
        const btn = document.getElementById(btnId);
        setButtonLoadingState(btn, true);
    }

    try {
        await loadFirebaseModules();
        const userDocRef = doc(db, COLLECTIONS.USERS, targetUserId);
        await setDoc(userDocRef, {
            role: USER_ROLES.PRO,
            isPro: true,
            proSince: serverTimestamp(),
            proExpiry: expiryDate ? new Date(expiryDate).toISOString() : null
        }, { merge: true });

        await refreshAdminUserList(true);

        showMessage(i18n.t('pro.msgPromoted'), 'success');
        if (modal) modal.classList.remove('visible');
    } catch (error) {
        Logger.error("Failed to set pro status:", error);
        showMessage(i18n.t("pro.msgFailedUpdateRole"), 'error');
    } finally {
        if (modal) {
            const btnId = expiryDate ? 'pro-save-date-btn' : 'pro-till-revoked-btn';
            const btn = document.getElementById(btnId);
            setButtonLoadingState(btn, false);
        }
        state.adminTargetUserId = null;
    }
}

// Helper to grant pro to email directly in Firestore
async function grantProByEmail(email) {
    if (!email) return;
    try {
        await loadFirebaseModules();
        const cleanEmail = email.trim().toLowerCase();
        await setDoc(doc(db, COLLECTIONS.PRO_WHITELIST, cleanEmail), {
            email: cleanEmail,
            role: USER_ROLES.PRO,
            addedAt: serverTimestamp()
        }, { merge: true });

        showMessage("Added user to Pro whitelist.", 'success');
        await refreshAdminUserList(true);
    } catch (error) {
        Logger.error("Failed to grant pro by email:", error);
        showMessage(i18n.t("pro.msgFailedGrant"), 'error');
    }
}

async function refreshAdminUserList(reset = true) {
    if (reset) {
        setState({ adminUsers: [], adminNextPageToken: null });
        DOM.adminUserList.innerHTML = '<div class="flex justify-center py-8"><i class="fas fa-spinner fa-spin text-3xl text-blue-500"></i></div>';
    }

    const loadMoreBtn = document.getElementById('admin-load-more-btn');
    if (loadMoreBtn) setButtonLoadingState(loadMoreBtn, true);

    try {
        await loadFirebaseModules();

        // 1. Fetch active users directly from Firestore
        const usersSnap = await getDocs(collection(db, COLLECTIONS.USERS));
        const users = [];
        const safeDate = (val) => {
            if (!val) return null;
            if (typeof val.toDate === 'function') return val.toDate().toISOString();
            if (val instanceof Date) return val.toISOString();
            const d = new Date(val);
            return isNaN(d.getTime()) ? null : d.toISOString();
        };

        usersSnap.forEach(docSnap => {
            const data = docSnap.data();
            const rawEmail = data.email || data.userEmail || (docSnap.id.includes('@') ? docSnap.id : null);
            const userEmail = rawEmail || i18n.t('pro.emailSyncsOnNextLogin');
            const userDisplayName = data.displayName || data.name || (rawEmail ? rawEmail.split('@')[0] : docSnap.id);

            users.push({
                uid: docSnap.id,
                email: userEmail,
                displayName: userDisplayName,
                photoURL: data.photoURL || null,
                creationTime: safeDate(data.creationTime || data.createdAt || data.proSince),
                lastSignInTime: safeDate(data.lastSeen || data.lastUpdated || data.updatedAt || data.lastSignInTime),
                role: data.role || USER_ROLES.STANDARD,
                isPro: data.isPro || false,
                teamId: data.teamId || null,
                proSince: safeDate(data.proSince),
                proExpiry: safeDate(data.proExpiry),
                lastSeen: safeDate(data.lastSeen || data.lastUpdated || data.updatedAt || data.lastSignInTime),
                status: 'active'
            });
        });

        // 2. Fetch pending whitelisted users directly from Firestore
        const whitelistSnap = await getDocs(collection(db, COLLECTIONS.PRO_WHITELIST));
        const existingEmails = new Set(users.map(u => u.email));
        whitelistSnap.forEach(docSnap => {
            const w = docSnap.data();
            const email = w.email || docSnap.id;
            if (!existingEmails.has(email)) {
                users.push({
                    uid: `pending_${email}`,
                    email: email,
                    displayName: 'Pending Signup',
                    role: w.role || USER_ROLES.PRO,
                    proSince: safeDate(w.addedAt),
                    status: 'pending'
                });
            }
        });

        setState({
            adminUsers: users,
            adminNextPageToken: null
        });

        renderAdminUserList(users, state.adminSearchQuery || '');
    } catch (error) {
        Logger.error("Failed to load users:", error);
        if (reset) {
            DOM.adminUserList.innerHTML = `<p class="text-center text-red-500">${i18n.t('pro.msgFailedLoadUsers', {error: error.message})}</p>`;
        } else {
            showMessage(i18n.t('pro.msgFailedLoadUsers', {error: error.message}), 'error');
        }
    } finally {
        if (loadMoreBtn) setButtonLoadingState(loadMoreBtn, false);
    }
}

async function openAdminDashboard() {
    const currentUser = authService.getCurrentUser();
    const isSuperAdmin = currentUser && state.superAdmins.includes(currentUser.email);
    const isCoAdmin = state.userRole === 'co-admin';
    if (!isSuperAdmin && !isCoAdmin) {
        showMessage("Access restricted to Admins.", "error");
        return;
    }
    DOM.adminDashboardModal.classList.add('visible');
    setState({ adminSearchQuery: '' });
    await refreshAdminUserList(true);
}

function renderAdminUserList(users, searchQuery = '') {
    setState({ adminSearchQuery: searchQuery });

    // Add search bar if not present
    let searchContainer = DOM.adminDashboardModal.querySelector('#admin-search-container');
    if (!searchContainer) {
        searchContainer = document.createElement('div');
        searchContainer.id = 'admin-search-container';
        searchContainer.className = 'mb-4 sticky top-0 z-10 pt-1 pb-2 px-1 -mx-1';
        searchContainer.innerHTML = `
            <div class="relative mx-1">
                <div class="absolute inset-y-0 left-0 flex items-center pointer-events-none pl-4">
                    <i class="fas fa-search text-gray-400 text-sm"></i>
                </div>
                <input type="text" id="admin-user-search" placeholder="${i18n.t('pro.searchUserPlaceholder') || 'Search loaded users...'}" style="padding-left: 2.75rem; padding-right: 1rem;"
                    class="block w-full py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/40 border-none sm:text-sm transition-all duration-200">
            </div>
        `;
        // Insert it into the modal body, before the list wrapper.
        const modalBody = DOM.adminDashboardModal.querySelector('.modal-container > div:last-child');
        modalBody.insertBefore(searchContainer, modalBody.firstChild);

        // Add event listener for search
        const searchInput = searchContainer.querySelector('#admin-user-search');
        searchInput?.addEventListener('input', debounce((e) => {
            renderAdminUserList(state.adminUsers, e.target.value.trim());
        }, 300));
    }

    DOM.adminUserList.innerHTML = '';

    // Filter users (Client-side filtering of loaded users)
    const lowerQuery = searchQuery.toLowerCase();
    const filteredUsers = users.filter(user => {
        const name = (user.displayName || '').toLowerCase();
        const email = (user.email || '').toLowerCase();
        return name.includes(lowerQuery) || email.includes(lowerQuery);
    });

    // Check for "Grant to New" condition
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(searchQuery);
    const exactMatch = filteredUsers.find(u => u.email.toLowerCase() === lowerQuery);

    if (isEmail && !exactMatch) {
        const grantCard = document.createElement('div');
        grantCard.className = 'bg-blue-50/80 dark:bg-blue-950/30 rounded-2xl p-4 mb-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3';
        grantCard.innerHTML = `
            <div>
                <p class="font-semibold text-blue-900 dark:text-blue-200 text-sm">${i18n.t('pro.userNotFound')}</p>
                <p class="text-xs text-blue-600 dark:text-blue-400 mt-0.5">${i18n.t('pro.grantAccessTo', {email: sanitizeHTML(searchQuery)})}</p>
            </div>
            <button id="grant-pro-btn" class="px-4 py-2 bg-[#0071e3] hover:bg-[#0077ed] text-white rounded-full transition-all text-xs font-bold active:scale-95 shadow-sm">${i18n.t('pro.grantAccess')}</button>
        `;
        DOM.adminUserList.appendChild(grantCard);

        grantCard.querySelector('#grant-pro-btn')?.addEventListener('click', async (e) => {
            const btn = e.target;
            setButtonLoadingState(btn, true);
            await grantProByEmail(searchQuery);
        });
    }

    if (filteredUsers.length === 0 && !isEmail) {
        DOM.adminUserList.innerHTML += `<p class="text-center text-gray-500 py-4">${i18n.t('pro.noUsersFound')}</p>`;
        return;
    }

    // Sort: Owners (4), Co-Admins (3), Pros (2), Standard (1)
    filteredUsers.sort((a, b) => {
        const getScore = (user) => {
            if (state.superAdmins.includes(user.email)) return 4; // Owner is #1
            if (user.role === 'co-admin') return 3;               // Co-Admin is #2
            if (user.role === 'pro') return 2;
            return 1;
        };
        return getScore(b) - getScore(a);
    });

    filteredUsers.forEach(user => {
        const isSuperAdmin = state.superAdmins.includes(user.email);
        const item = document.createElement('div');
        item.className = 'admin-user-item flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 bg-gray-50/80 dark:bg-gray-800/50 hover:bg-gray-100/90 dark:hover:bg-gray-800/90 rounded-2xl transition-all duration-200 gap-3';

        let roleBadgeClass = user.role === 'co-admin' ? 'co-admin' : (user.role === 'pro' ? 'pro' : 'standard');
        const isPending = user.status === 'pending';

        // Format Member Since date
        let memberSince = '-';
        if (user.creationTime) {
            try {
                memberSince = new Date(user.creationTime).toLocaleDateString(i18n.currentLang, { year: 'numeric', month: 'short', day: 'numeric' });
            } catch (e) { Logger.error("Date parse error", e); }
        }

        // Format Pro Since
        let proSinceDate = '';
        let proExpiryText = '';
        let isExpired = false;

        if (user.proSince && !isSuperAdmin) { // Hide for Super Admin
             try {
                proSinceDate = new Date(user.proSince).toLocaleDateString(i18n.currentLang, { year: 'numeric', month: 'short', day: 'numeric' });
                if (user.proExpiry) {
                    const expiryDate = new Date(user.proExpiry);
                    if (expiryDate < new Date()) {
                        isExpired = true;
                        proExpiryText = `<span class="text-red-500 font-bold">${i18n.t('pro.expired')}</span>`;
                    } else {
                        const expiry = expiryDate.toLocaleDateString(i18n.currentLang, { year: 'numeric', month: 'short', day: 'numeric' });
                        proExpiryText = `${i18n.t('pro.expLabel')} ${expiry}`;
                    }
                } else if (user.role === 'pro') {
                     proExpiryText = i18n.t('pro.tillRevoked');
                }
             } catch(e) {}
        }

        // Format Last Seen
        let lastSeenDate = '-';
        const lastSeenVal = user.lastSeen || user.lastSignInTime;
        if (lastSeenVal) {
            try {
                const dateObj = new Date(lastSeenVal);
                const dateStr = dateObj.toLocaleDateString(i18n.currentLang, { year: 'numeric', month: 'short', day: 'numeric' });
                const timeStr = dateObj.toLocaleTimeString(i18n.currentLang, { hour: '2-digit', minute: '2-digit' });
                lastSeenDate = `${dateStr} ${timeStr}`;
            } catch (e) { }
        }

        // Logic for button text
        let proButtonText = user.role === 'pro' ? i18n.t('pro.revoke') : i18n.t('pro.makePro');
        if (isPending && user.role === 'pro') {
            proButtonText = i18n.t('pro.revokeInvite');
        }
        if (isExpired && user.role === 'pro') {
            proButtonText = i18n.t('pro.renew');
            roleBadgeClass = 'standard';
        }

        let displayRole = (isExpired && user.role === 'pro') ? 'standard' : user.role;
        let roleBadgeHTML;

        if (isPending) {
            roleBadgeHTML = `<span class="role-badge pending">${i18n.t('pro.pendingSignup')}</span>`;
        } else if (isSuperAdmin) {
            roleBadgeHTML = `<span class="role-badge owner">${i18n.t('pro.owner')}</span>`;
        } else {
            const roleKeyMap = {
                'pro': 'pro.label',
                'standard': 'pro.standard',
                'co-admin': 'pro.coAdmin'
            };
            const i18nKey = roleKeyMap[displayRole] || `pro.${displayRole}`;
            roleBadgeHTML = `<span class="role-badge ${roleBadgeClass}" data-i18n="${i18nKey}">${i18n.t(i18nKey)}</span>`;
        }

        item.innerHTML = `
            <div class="flex items-center w-full sm:w-auto flex-grow min-w-0 me-0 sm:me-2 ${isPending ? 'opacity-70' : ''}">
                <div class="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold me-3 flex-shrink-0 shadow-sm">
                    ${(user.displayName || user.email || '?').charAt(0).toUpperCase()}
                </div>
                <div class="min-w-0 flex-grow">
                    <p class="font-semibold text-gray-800 dark:text-gray-100 text-sm truncate">${sanitizeHTML(user.displayName || i18n.t('pro.noName'))}</p>
                    <p class="text-gray-500 dark:text-gray-400 truncate text-[11px]">${sanitizeHTML(user.email)}</p>
                    <div class="mt-1 flex items-center gap-2">
                        ${roleBadgeHTML}
                    </div>
                </div>
            </div>

            <!-- Date Stack (Clean Minimal) -->
            <div class="flex flex-row sm:flex-col justify-between sm:items-end w-full sm:w-auto sm:min-w-[90px] mt-1 sm:mt-0 text-[11px]">
                <div class="text-gray-400">
                    <span class="font-medium text-gray-500 dark:text-gray-400">${i18n.t('pro.joined')}</span> ${memberSince}
                </div>
                <div class="text-gray-400 ms-4 sm:ms-0 sm:mt-0.5 text-right">
                     <span class="font-medium text-gray-500 dark:text-gray-400">${i18n.t('pro.lastSeen')}</span> ${lastSeenDate}
                </div>
                ${proSinceDate ? `
                <div class="text-gray-400 ms-4 sm:ms-0 sm:mt-0.5 text-right">
                    <span class="font-medium text-blue-500">${i18n.t('pro.label')}</span> ${proSinceDate}
                    ${proExpiryText ? `<div class="text-gray-400 text-[10px]">${proExpiryText}</div>` : ''}
                </div>` : ''}
            </div>

            ${!isSuperAdmin ? `
            <div class="flex items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                <div class="flex flex-col gap-1.5 w-full sm:w-auto min-w-[120px] justify-center items-stretch">
                    <button class="toggle-role-btn px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-full border transition-all active:scale-95 duration-200 justify-center text-center whitespace-nowrap ${user.role === 'pro' ? 'bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200 dark:bg-blue-900/50 dark:text-blue-300 dark:border-blue-700' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'}"
                            data-uid="${user.uid}" data-email="${user.email}" data-pending="${isPending}" data-role="pro" data-current="${user.role === 'pro'}" data-expired="${isExpired}">
                        ${proButtonText}
                    </button>
                    <button class="toggle-role-btn px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-full border transition-all active:scale-95 duration-200 justify-center text-center whitespace-nowrap ${user.role === 'co-admin' ? 'bg-pink-100 text-pink-700 border-pink-200 hover:bg-pink-200 dark:bg-pink-900/50 dark:text-pink-300 dark:border-pink-700' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'}"
                            data-uid="${user.uid}" data-role="co-admin" data-current="${user.role === 'co-admin'}" ${isPending ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>
                        ${user.role === 'co-admin' ? i18n.t('pro.revokeCoAdmin') : i18n.t('pro.makeCoAdmin')}
                    </button>
                    ${state.superAdmins.includes(authService.getCurrentUser()?.email) ? `
                    <button class="delete-user-data-btn px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-red-50 hover:text-red-600 hover:border-red-300 dark:hover:bg-red-950/30 dark:hover:text-red-400 dark:hover:border-red-700 transition-all active:scale-95 duration-200 justify-center flex items-center gap-1.5 whitespace-nowrap"
                            data-uid="${user.uid}" data-email="${user.email}" data-pending="${isPending}">
                        <i class="fas fa-trash-alt text-[10px] text-red-500"></i> ${i18n.t('tracker.delete')}
                    </button>
                    ` : ''}
                </div>
            </div>
            ` : ''}
        `;

        DOM.adminUserList.appendChild(item);
    });

    // Add event listeners for role toggle
    DOM.adminUserList.querySelectorAll('.toggle-role-btn').forEach(btn => {
        btn?.addEventListener('click', async (e) => {
            const uid = btn.dataset.uid;
            const email = btn.dataset.email;
            const isPending = btn.dataset.pending === 'true';
            const targetRole = btn.dataset.role; // 'pro' or 'co-admin'
            const isCurrent = btn.dataset.current === 'true';
            const isExpired = btn.dataset.expired === 'true';

            setButtonLoadingState(btn, true);

            try {
                if (isPending && targetRole === 'pro') {
                    // Handle Revoke Invite for pending users
                    if (isCurrent) { // Only action for pending pro is revoke
                        await revokeProWhitelist(email);
                    }
                } else {
                    if (targetRole === 'pro' && (!isCurrent || isExpired)) {
                        openProDurationModal(uid);
                        setButtonLoadingState(btn, false);
                        return;
                    }

                    // If already has this role, we revoke it -> set to 'standard'
                    // If doesn't have it, we set to targetRole
                    const newRole = isCurrent ? USER_ROLES.STANDARD : targetRole;

                    await loadFirebaseModules();
                    const userDocRef = doc(db, COLLECTIONS.USERS, uid);
                    const updateData = {
                        role: newRole,
                        isPro: (newRole === USER_ROLES.PRO || newRole === USER_ROLES.CO_ADMIN)
                    };
                    if (newRole === USER_ROLES.PRO) {
                        updateData.proSince = serverTimestamp();
                    } else if (newRole === USER_ROLES.STANDARD) {
                        updateData.proSince = deleteField();
                        updateData.proExpiry = deleteField();
                    }
                    await setDoc(userDocRef, updateData, { merge: true });

                    // Refresh list
                    await refreshAdminUserList(true);

                    const roleKeyMap = {
                        'pro': 'pro.label',
                        'standard': 'pro.standard',
                        'co-admin': 'pro.coAdmin'
                    };
                    const roleLabelKey = roleKeyMap[newRole] || `pro.${newRole}`;
                    showMessage(i18n.t('pro.msgRoleUpdated', {role: i18n.t(roleLabelKey)}), 'success');
                }
            } catch (error) {
                Logger.error("Failed to update role:", error);
                showMessage(i18n.t("pro.msgFailedUpdateRole"), 'error');
            } finally {
                // Ensure loading state is cleared if not re-rendered
                // If re-rendered, this element is gone anyway.
            }
        });
    });

    // Add event listeners for Delete User
    DOM.adminUserList.querySelectorAll('.delete-user-data-btn').forEach(btn => {
        btn?.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const uid = btn.dataset.uid;
            const email = btn.dataset.email;
            const isPending = btn.dataset.pending === 'true';
            await deleteUserData(uid, email, isPending, btn);
        });
    });

    // Add Load More Button if there's a next page token and no active search
    // (Search is client-side filtering on loaded data, complex to combine with server pagination without Algolia)
    if (state.adminNextPageToken && !searchQuery) {
        const loadMoreContainer = document.createElement('div');
        loadMoreContainer.className = 'text-center py-4';
        loadMoreContainer.innerHTML = `
            <button id="admin-load-more-btn" class="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-sm font-medium active:scale-95 duration-200">
                ${i18n.t('pro.loadMore') || 'Load More'}
            </button>
        `;
        DOM.adminUserList.appendChild(loadMoreContainer);

        loadMoreContainer.querySelector('#admin-load-more-btn')?.addEventListener('click', () => {
            refreshAdminUserList(false);
        });
    }
}

// --- App Initialization ---
function initSplashScreen() {
    requestAnimationFrame(() => {
        // Reset Splash Screen State (for reload/logout scenarios)
        if (DOM.splashScreen) {
            DOM.splashScreen.style.display = 'flex';
            DOM.splashScreen.style.zIndex = '100'; // Bring to front
            DOM.splashScreen.style.opacity = '1';
            DOM.splashScreen.style.backgroundColor = '#0f172a'; // Reset background color
            DOM.splashScreen.style.cursor = 'default';
        }

        // Show Loading, Hide Tap to Begin initially
        if (DOM.splashLoading) {
            DOM.splashLoading.style.display = 'flex';
            DOM.splashLoading.classList.remove('hiding');
        }
        if (DOM.tapToBegin) {
            DOM.tapToBegin.style.display = 'none';
            DOM.tapToBegin.classList.remove('hiding');
        }
        if (DOM.splashText) {
            DOM.splashText.style.display = 'block';
            DOM.splashText.classList.remove('animating-out');
        }
    });
}

function setupSplashTapListener() {
    requestAnimationFrame(() => {
        if (DOM.splashLoading) DOM.splashLoading.style.display = 'none';
        if (DOM.tapToBegin) {
            DOM.tapToBegin.style.display = 'block';
            DOM.tapToBegin.style.opacity = '1'; // Ensure visibility
        }
        if (DOM.splashScreen) {
            DOM.splashScreen.style.cursor = 'pointer';
            DOM.splashScreen?.addEventListener('click', dismissSplashScreen, { once: true });
        }
    });
}

function dismissSplashScreen() {
    if (DOM.tapToBegin) DOM.tapToBegin.style.display = 'none';
    if (DOM.splashLoading) DOM.splashLoading.style.display = 'none';
    if (DOM.splashText) DOM.splashText.classList.add('animating-out');

    // Explicitly trigger background fade to transparent
    if (DOM.splashScreen) {
        DOM.splashScreen.style.backgroundColor = 'transparent';
    }

    // Wait for the splash screen to fade out
    const handleSplashTransitionEnd = (e) => {
        if (e.target === DOM.splashScreen) {
             DOM.splashScreen.style.zIndex = '-10';
             DOM.splashScreen.style.cursor = 'default';
             // Background color is already transparent from above
             DOM.splashScreen.removeEventListener('transitionend', handleSplashTransitionEnd);
        }
    };

    // Wait for splash text to animate out
    const handleTextAnimationEnd = (e) => {
        if (e.target === DOM.splashText) {
             DOM.splashText.style.display = 'none';
             DOM.splashText.removeEventListener('animationend', handleTextAnimationEnd);
        }
    };

    DOM.splashScreen?.addEventListener('transitionend', handleSplashTransitionEnd);
    if (DOM.splashText) {
         DOM.splashText?.addEventListener('animationend', handleTextAnimationEnd);

         // Fallback safety
         setTimeout(() => {
             if (DOM.splashText && DOM.splashText.style.display !== 'none') {
                 DOM.splashText.style.display = 'none';
             }
         }, 1100);
    }

    // Fallback safety for splash screen
    setTimeout(() => {
         if (DOM.splashScreen && DOM.splashScreen.style.zIndex !== '-10') {
             DOM.splashScreen.style.zIndex = '-10';
             DOM.splashScreen.style.cursor = 'default';
             DOM.splashScreen.style.backgroundColor = 'transparent';
         }
    }, 500);
}

// ---------------------------------------------------------------------------
// Accessibility: modal dialog semantics + focus management (Tier 1 + 2)
//
// Rather than annotate 18 modals by hand, this centralizes it: every element
// with the `smooth-modal` class is treated as a dialog. When it becomes
// visible we move focus inside, trap Tab within it, close on Escape, and
// restore focus to whatever was focused before it opened.
// ---------------------------------------------------------------------------
function setupModalAccessibility() {
    const modals = document.querySelectorAll('.smooth-modal, .spotlight-overlay');
    let lastFocusedBeforeModal = null;

    const getFocusable = (container) =>
        Array.from(container.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(el => el.offsetParent !== null); // visible only

    modals.forEach((modal) => {
        // Static dialog semantics
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        // Point the accessible name at the modal's heading if it has one
        const heading = modal.querySelector('h1, h2, h3');
        if (heading) {
            if (!heading.id) heading.id = `modal-title-${Math.random().toString(36).slice(2, 8)}`;
            modal.setAttribute('aria-labelledby', heading.id);
        }

        // Watch the `visible` class toggling to manage focus.
        const observer = new MutationObserver(() => {
            const isOpen = modal.classList.contains('visible');
            if (isOpen && !modal.dataset.a11yOpen) {
                modal.dataset.a11yOpen = 'true';
                lastFocusedBeforeModal = document.activeElement;
                // Move focus to the first focusable element inside the modal
                const focusable = getFocusable(modal);
                if (focusable.length) {
                    setTimeout(() => focusable[0].focus(), 50);
                }
            } else if (!isOpen && modal.dataset.a11yOpen) {
                delete modal.dataset.a11yOpen;
                // Return focus to whatever opened the modal
                if (lastFocusedBeforeModal && document.body.contains(lastFocusedBeforeModal) && typeof lastFocusedBeforeModal.focus === 'function') {
                    lastFocusedBeforeModal.focus();
                }
                lastFocusedBeforeModal = null;
            }
        });
        observer.observe(modal, { attributes: true, attributeFilter: ['class'] });

        // Trap Tab within the modal
        modal.addEventListener('keydown', (e) => {
            if (!modal.classList.contains('visible')) return;

            if (e.key === 'Tab') {
                const focusable = getFocusable(modal);
                if (focusable.length === 0) return;
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });
    });

    // Global Escape handler to reliably close any active modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const visibleModals = document.querySelectorAll('.smooth-modal.visible, .spotlight-overlay.visible');
            if (visibleModals.length > 0) {
                const topModal = visibleModals[visibleModals.length - 1];
                const closeBtn = topModal.querySelector('#close-help-btn, #tog-close-help-btn, .close-modal-btn, [id*="close"]');
                if (closeBtn && typeof closeBtn.click === 'function') {
                    closeBtn.click();
                } else {
                    topModal.classList.remove('visible');
                }
            }
        }
    });
}

async function init() {
    initUI();

    // Start loading Firebase modules in parallel
    const firebaseLoad = loadFirebaseModules();

    try {
        await i18n.init(); // Initialize i18n and wait for it
    } catch (e) {
        Logger.error("i18n init error:", e);
    }
    subscribeToAppConfig(); // Start listening for config changes
    setupEventListeners();
    setupDailyViewEventListeners();
    setupColorPicker();
    loadTheme();

    initSplashScreen();
    loadSplashScreenVideo();
    initAuth(); // Call immediately

    setupModalAccessibility(); // A11y: role/aria-modal, focus management, Escape-to-close

    // Register Service Worker (skip in local development to avoid stale caching)
    if ('serviceWorker' in navigator) {
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            navigator.serviceWorker.getRegistrations().then(registrations => {
                for (const registration of registrations) {
                    registration.unregister();
                }
            });
            if (typeof caches !== 'undefined') {
                caches.keys().then(keys => keys.forEach(k => caches.delete(k)));
            }
        } else {
            navigator.serviceWorker.register('/service-worker.js')
                .then(registration => {
                    Logger.info('ServiceWorker registration successful with scope: ', registration.scope);
                })
                .catch(err => {
                    Logger.info('ServiceWorker registration failed: ', err);
                });
        }
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

function mergeUserData(cloudState, guestData) {
    const mergedYearlyData = JSON.parse(JSON.stringify(cloudState.yearlyData || {}));
    const mergedLeaveTypes = [...(cloudState.leaveTypes || [])];
    const cloudLeaveTypeIds = new Set(mergedLeaveTypes.map(lt => lt.id));

    if (guestData.leaveTypes) {
        guestData.leaveTypes.forEach(lt => {
            if (!cloudLeaveTypeIds.has(lt.id)) {
                mergedLeaveTypes.push(lt);
                cloudLeaveTypeIds.add(lt.id);
            }
        });
    }

    if (guestData.yearlyData) {
        Object.keys(guestData.yearlyData).forEach(year => {
            if (!mergedYearlyData[year]) {
                mergedYearlyData[year] = guestData.yearlyData[year];
            } else {
                const cloudYear = mergedYearlyData[year];
                const guestYear = guestData.yearlyData[year];

                if (guestYear.leaveOverrides) {
                    if (!cloudYear.leaveOverrides) cloudYear.leaveOverrides = {};
                    Object.keys(guestYear.leaveOverrides).forEach(ltId => {
                        if (!cloudYear.leaveOverrides[ltId]) {
                            cloudYear.leaveOverrides[ltId] = guestYear.leaveOverrides[ltId];
                        }
                    });
                }

                if (guestYear.activities) {
                    if (!cloudYear.activities) cloudYear.activities = {};
                    Object.keys(guestYear.activities).forEach(dateKey => {
                        const guestDay = guestYear.activities[dateKey];
                        const cloudDay = cloudYear.activities[dateKey];

                        if (!cloudDay || Object.keys(cloudDay).length === 0) {
                            cloudYear.activities[dateKey] = guestDay;
                        } else {
                            if (!cloudDay.note && guestDay.note) cloudDay.note = guestDay.note;
                            if (!cloudDay.leave && guestDay.leave) cloudDay.leave = guestDay.leave;
                            if (cloudDay._userCleared === undefined && guestDay._userCleared !== undefined) {
                                cloudDay._userCleared = guestDay._userCleared;
                            }
                            Object.keys(guestDay).forEach(key => {
                                if (key !== 'note' && key !== 'leave' && key !== '_userCleared') {
                                    if (!cloudDay[key]) {
                                        cloudDay[key] = guestDay[key];
                                    }
                                }
                            });
                        }
                    });
                }
            }
        });
    }

    return {
        yearlyData: mergedYearlyData,
        leaveTypes: mergedLeaveTypes
    };
}
window.renderAdminUserList = renderAdminUserList; window.openAdminDashboard = openAdminDashboard;

// Helper to call backend for revoking pro whitelist
async function revokeProWhitelist(email) {
    if (!email) return;
    try {
        await loadFirebaseModules();
        const cleanEmail = email.trim().toLowerCase();
        await deleteDoc(doc(db, COLLECTIONS.PRO_WHITELIST, cleanEmail));
        showMessage("User removed from Pro whitelist.", 'success');
        await refreshAdminUserList(true);
    } catch (error) {
        Logger.error("Failed to revoke pro whitelist:", error);
        showMessage(i18n.t("pro.msgFailedRevoke"), 'error');
    }
}

// Helper for Super Admins to permanently delete a user & all their Firestore data
async function deleteUserData(userId, email, isPending) {
    const targetLabel = email || userId;
    if (!confirm(i18n.t('pro.confirmDeleteUserData', { label: targetLabel }))) {
        return;
    }

    try {
        await loadFirebaseModules();

        if (isPending || (userId && userId.startsWith('pending_'))) {
            if (email && email.includes('@')) {
                await deleteDoc(doc(db, COLLECTIONS.PRO_WHITELIST, email.toLowerCase()));
            }
        } else {
            // 1. Delete user document
            await deleteDoc(doc(db, COLLECTIONS.USERS, userId));

            // 2. Delete history subcollection
            try {
                const historySnap = await getDocs(collection(db, COLLECTIONS.USERS, userId, 'history'));
                const batch = writeBatch(db);
                historySnap.forEach(hDoc => batch.delete(hDoc.ref));
                await batch.commit();
            } catch (e) {}

            // 3. Delete pro whitelist entry if present
            if (email && email.includes('@')) {
                try {
                    await deleteDoc(doc(db, COLLECTIONS.PRO_WHITELIST, email.toLowerCase()));
                } catch (e) {}
            }
        }

        showMessage(i18n.t('pro.msgUserDeletedSuccess', { label: targetLabel }), 'success');
        await refreshAdminUserList(true);
    } catch (error) {
        Logger.error("Failed to delete user data:", error);
        showMessage(i18n.t('pro.msgUserDeletedFailed', { error: error.message }), 'error');
    }
}

async function subscribeToAppConfig() {
    await loadFirebaseModules();
    const configRef = doc(db, COLLECTIONS.CONFIG, COLLECTIONS.APP_CONFIG);

    // Feature: Disable real-time updates for now
    // onSnapshot(configRef, (doc) => { ... });

    try {
        const docSnapshot = await getDoc(configRef);
        if (docSnapshot.exists()) {
             const data = docSnapshot.data();
             setState({ superAdmins: data.superAdmins || [] });
        } else {
             setState({ superAdmins: [] });
        }
        renderAdminButton();
        renderTeamSection(); // Re-render team section as pro status depends on super admin check
    } catch (error) {
        Logger.warn("Could not fetch app config (likely permission issue or missing doc):", error);
    }
}

// --- TOG Tracker Integration ---

function restoreLastView(viewToHide) {
    let lastView = localStorage.getItem(LOCAL_STORAGE_KEYS.LAST_VIEW_MODE);
    let lastTrackerView = localStorage.getItem(LOCAL_STORAGE_KEYS.LAST_TRACKER_VIEW);

    if (state.userId) {
        if (state.lastViewMode) lastView = state.lastViewMode;
        if (state.lastTrackerView) lastTrackerView = state.lastTrackerView;
    }

    if (lastTrackerView && (lastTrackerView === VIEW_MODES.MONTH || lastTrackerView === VIEW_MODES.DAY)) {
        setState({ currentView: lastTrackerView });
    }

    if (lastView === 'tog') {
        switchToTogMode(viewToHide);
    } else {
        switchToTrackerMode(viewToHide);
    }
}

function switchToTogMode(viewToHide = DOM.appView) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.LAST_VIEW_MODE, 'tog');
    if (state.userId && state.isOnlineMode) {
        saveDataToFirestore(null, { lastViewMode: 'tog' }).catch(console.error);
    }
    try {
        initTog(state.userId, db, authService.getAuthInstance(), i18n);
    } catch (e) {
        Logger.error("Error in initTog:", e);
    }
    switchView(DOM.togView, viewToHide, () => {
        refreshTogUI();
    });
    if (DOM.navTogBtn) {
        DOM.navTogBtn.innerHTML = `<i class="fas fa-chart-pie text-base"></i><span class="hidden sm:inline">${APP_NAME}</span>`;
        DOM.navTogBtn.title = `Switch to ${APP_NAME}`;
    }
}

function toggleAppMode() {
    if (DOM.appView.classList.contains('hidden')) {
        switchToTrackerMode();
    } else {
        switchToTogMode();
    }
}

let plusTooltipAutoDismissTimer = null;
let hasShownFollowupTooltipThisSession = false;

function setTrackerView(viewMode) {
    setState({ currentView: viewMode });
    updateView();
    if (viewMode === VIEW_MODES.MONTH) {
        triggerLeaveTrackerOnboarding();
    }
    localStorage.setItem(LOCAL_STORAGE_KEYS.LAST_TRACKER_VIEW, viewMode);
    if (state.userId && state.isOnlineMode) {
        saveDataToFirestore(null, { lastTrackerView: viewMode }).catch(console.error);
    }
}

function dismissPlusBtnOnboarding() {
    if (plusTooltipAutoDismissTimer) {
        clearTimeout(plusTooltipAutoDismissTimer);
        plusTooltipAutoDismissTimer = null;
    }
    if (DOM.addLeaveTypeBtn) {
        DOM.addLeaveTypeBtn.classList.remove('onboarding-pulse');
    }
    if (DOM.plusTooltip) {
        DOM.plusTooltip.classList.add('hidden');
    }
    localStorage.setItem(LOCAL_STORAGE_KEYS.HAS_SEEN_PLUS_TOOLTIP, 'true');
}

function triggerLeaveTrackerOnboarding() {
    const hasSeenHelp = localStorage.getItem(LOCAL_STORAGE_KEYS.HAS_SEEN_LEAVE_HELP);
    if (!hasSeenHelp) {
        if (DOM.helpModal) {
            DOM.helpModal.classList.add('visible');
        }
        localStorage.setItem(LOCAL_STORAGE_KEYS.HAS_SEEN_LEAVE_HELP, 'true');
    }

    // Must ONLY appear on Calendar main page (month view), NOT in activities or day view or TOG view
    const isCalendarMainPage = state.currentView === VIEW_MODES.MONTH && DOM.appView && !DOM.appView.classList.contains('hidden');
    if (!isCalendarMainPage) {
        if (DOM.plusTooltip) DOM.plusTooltip.classList.add('hidden');
        if (DOM.addLeaveTypeBtn) DOM.addLeaveTypeBtn.classList.remove('onboarding-pulse');
        if (plusTooltipAutoDismissTimer) {
            clearTimeout(plusTooltipAutoDismissTimer);
            plusTooltipAutoDismissTimer = null;
        }
        return;
    }

    const hasSeenPlus = localStorage.getItem(LOCAL_STORAGE_KEYS.HAS_SEEN_PLUS_TOOLTIP);

    if (plusTooltipAutoDismissTimer) {
        clearTimeout(plusTooltipAutoDismissTimer);
        plusTooltipAutoDismissTimer = null;
    }

    if (!hasSeenPlus) {
        // First creation / first launch: Persistent until dismissed or + clicked
        // If they navigate away and come back to Calendar main page before dismissing, it reappears
        if (DOM.addLeaveTypeBtn) {
            DOM.addLeaveTypeBtn.classList.add('onboarding-pulse');
        }
        if (DOM.plusTooltip) {
            DOM.plusTooltip.classList.remove('hidden');
        }
    } else {
        // Follow-up logins (new device / logging in after logout): Non-persistent (disappears after 5 seconds)
        // MUST NOT show on plain page reload / refresh
        const isFreshLogin = sessionStorage.getItem('tb_just_logged_in') === 'true';
        if (!isFreshLogin) return;

        sessionStorage.removeItem('tb_just_logged_in');

        if (DOM.addLeaveTypeBtn) {
            DOM.addLeaveTypeBtn.classList.add('onboarding-pulse');
        }
        if (DOM.plusTooltip) {
            DOM.plusTooltip.classList.remove('hidden');
        }
        plusTooltipAutoDismissTimer = setTimeout(() => {
            if (DOM.addLeaveTypeBtn) {
                DOM.addLeaveTypeBtn.classList.remove('onboarding-pulse');
            }
            if (DOM.plusTooltip) {
                DOM.plusTooltip.classList.add('hidden');
            }
            plusTooltipAutoDismissTimer = null;
        }, 5000);
    }
}

function switchToTrackerMode(viewToHide = DOM.togView) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.LAST_VIEW_MODE, 'tracker');
    if (state.userId && state.isOnlineMode) {
        saveDataToFirestore(null, { lastViewMode: 'tracker' }).catch(console.error);
    }
    switchView(DOM.appView, viewToHide, () => {
        updateView();
        triggerLeaveTrackerOnboarding();
    });
    if (DOM.navTogBtn) {
        DOM.navTogBtn.innerHTML = `<i class="fas fa-clock text-base"></i><span class="hidden sm:inline">${TOG_APP_NAME}</span>`;
        DOM.navTogBtn.title = `Switch to ${TOG_APP_NAME}`;
    }
}

window.openSharedMonthPicker = function(initialDate, callback) {
    state.pickerYear = initialDate.getFullYear();
    state.pickerCallback = callback;
    renderMonthPicker();
    DOM.monthPickerModal.classList.add('visible');
}

function injectRealTimeControls(context) {
    // Feature: Disable real-time updates for now, simply return early to prevent injection
    return;

    const isTb = context === 'trackerbuddy';
    const containerId = isTb ? 'real-time-toggle-container-tb' : 'real-time-toggle-container-tog';
    const toggleBtnId = isTb ? 'real-time-toggle-btn-tb' : 'real-time-toggle-btn-tog';
    const syncContainerId = isTb ? 'tb-sync-container' : 'tog-sync-container';
    const syncBtnId = isTb ? 'tb-sync-now-btn' : 'tog-sync-now-btn';
    const lastSyncId = isTb ? 'tb-last-sync-text' : 'tog-last-sync-text';

    // Check if already exists
    if (document.getElementById(containerId)) return;

    // Determine insertion point
    let insertTarget = null;
    let menuContainer = null;

    if (isTb) {
        // APP_NAME: Insert before Help button
        insertTarget = document.getElementById('tb-help-btn');
        if (insertTarget) menuContainer = insertTarget.parentNode;
    } else {
        // TOG: Insert after User Info (header)
        const dropdown = document.getElementById('tog-user-dropdown');
        if (dropdown) {
            menuContainer = dropdown.querySelector('.p-2');
            if (menuContainer && menuContainer.children.length > 0) {
                // First child is header, insert after it
                insertTarget = menuContainer.children[0].nextElementSibling;
            }
        }
    }

    if (!menuContainer) return;

    const controlsDiv = document.createElement('div');
    controlsDiv.id = containerId + '-wrapper'; // Wrapper to hold both elements
    controlsDiv.innerHTML = `
        <div id="${containerId}" class="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                    <i class="fas fa-bolt text-gray-500 dark:text-gray-400 text-sm"></i>
                    <span class="text-sm text-gray-700 dark:text-gray-200 font-medium" data-i18n="common.realTimeUpdates">${i18n.t('common.realTimeUpdates') || 'Real-time Updates'}</span>
                </div>
                <button id="${toggleBtnId}" class="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none bg-blue-500" role="switch" aria-checked="true">
                    <span aria-hidden="true" class="toggle-knob pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out translate-x-5 rtl:-translate-x-5"></span>
                </button>
            </div>
        </div>
        <div id="${syncContainerId}" class="px-4 py-2 border-b border-gray-100 dark:border-gray-700" style="display: none;">
            <button id="${syncBtnId}" class="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors shadow-sm">
                <i class="fas fa-sync-alt"></i>
                <span data-i18n="common.syncNow">${i18n.t('common.syncNow') || 'Sync Now'}</span>
            </button>
            <p id="${lastSyncId}" class="text-xs text-center text-gray-500 mt-1"></p>
        </div>
    `;

    if (isTb) {
        menuContainer.insertBefore(controlsDiv, insertTarget);
    } else {
        if (insertTarget) {
            menuContainer.insertBefore(controlsDiv, insertTarget);
        } else {
            menuContainer.appendChild(controlsDiv);
        }
    }

    // Attach Listeners
    const toggleBtn = document.getElementById(toggleBtnId);
    if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const current = localStorage.getItem(LOCAL_STORAGE_KEYS.REAL_TIME_UPDATES) !== 'false';
            toggleRealTimeUpdates(!current);
        });
    }

    const syncBtn = document.getElementById(syncBtnId);
    if (syncBtn) {
        syncBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            performSync();
        });
    }

    // Initial UI Update
    updateSyncUI();
}

async function toggleRealTimeUpdates(enabled) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.REAL_TIME_UPDATES, enabled);

    // Update both buttons if they exist
    ['real-time-toggle-btn-tb', 'real-time-toggle-btn-tog'].forEach(id => {
        const toggleBtn = document.getElementById(id);
        if (toggleBtn) {
            const knob = toggleBtn.querySelector('.toggle-knob');
            if (enabled) {
                toggleBtn.classList.remove('bg-gray-200');
                toggleBtn.classList.add('bg-blue-500');
                knob.classList.add('translate-x-5');
                knob.classList.add('rtl:-translate-x-5');
            } else {
                toggleBtn.classList.remove('bg-blue-500');
                toggleBtn.classList.add('bg-gray-200');
                knob.classList.remove('translate-x-5');
                knob.classList.remove('rtl:-translate-x-5');
            }
        }
    });

    if (enabled) {
        try {
            await enableNetwork(db);
            showMessage(i18n.t('landing.realTimeEnabled') || "Real-time updates enabled", 'success');
        } catch (e) {
            Logger.error("Error enabling network:", e);
            showMessage(i18n.t("messages.error") || "Error", 'error');
        }
    } else {
        try {
            await disableNetwork(db);
            showMessage(i18n.t('landing.realTimeDisabled') || "Real-time updates disabled", 'success');
        } catch (e) {
            Logger.error("Error disabling network:", e);
            showMessage(i18n.t("messages.error") || "Error", 'error');
        }
    }
    updateSyncUI();
}

async function performSync() {
    ['tb-sync-now-btn', 'tog-sync-now-btn'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            const icon = btn.querySelector('i');
            if (icon) icon.classList.add('fa-spin');
            btn.disabled = true;
        }
    });

    try {
        await enableNetwork(db);
        await waitForPendingWrites(db);
        await new Promise(resolve => setTimeout(resolve, 2000));

        const now = new Date();
        localStorage.setItem(LOCAL_STORAGE_KEYS.LAST_SYNC_TIME, now.toISOString());

        await disableNetwork(db);
        showMessage(i18n.t('landing.syncSuccess') || "Synced successfully", 'success');
    } catch (e) {
        Logger.error("Sync failed:", e);
        showMessage(i18n.t('landing.syncFailed') || "Sync failed", 'error');
    } finally {
        ['tb-sync-now-btn', 'tog-sync-now-btn'].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) {
                const icon = btn.querySelector('i');
                if (icon) icon.classList.remove('fa-spin');
                btn.disabled = false;
            }
        });
        updateSyncUI();
    }
}

function updateSyncUI() {
    const isRealTime = localStorage.getItem(LOCAL_STORAGE_KEYS.REAL_TIME_UPDATES) !== 'false';
    const lastSync = localStorage.getItem(LOCAL_STORAGE_KEYS.LAST_SYNC_TIME);
    let lastSyncTextContent = `${i18n.t('common.lastSynced') || 'Last synced'}: -`;

    if (lastSync) {
        const date = new Date(lastSync);
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = date.toLocaleDateString();
        lastSyncTextContent = `${i18n.t('common.lastSynced') || 'Last synced'}: ${dateStr} ${timeStr}`;
    }

    // Update both TB and TOG interfaces
    ['tb', 'tog'].forEach(prefix => {
        const container = document.getElementById(`${prefix}-sync-container`);
        const text = document.getElementById(`${prefix}-last-sync-text`);
        const toggleBtn = document.getElementById(`real-time-toggle-btn-${prefix}`);

        if (container) {
            container.style.display = isRealTime ? 'none' : 'block';
        }
        if (text && !isRealTime) {
            text.textContent = lastSyncTextContent;
        }
        if (toggleBtn) {
            const knob = toggleBtn.querySelector('.toggle-knob');
            if (isRealTime) {
                toggleBtn.classList.add('bg-blue-500');
                toggleBtn.classList.remove('bg-gray-200');
                knob.classList.add('translate-x-5');
            } else {
                toggleBtn.classList.add('bg-gray-200');
                toggleBtn.classList.remove('bg-blue-500');
                knob.classList.remove('translate-x-5');
            }
        }
    });
}

function isUserAdminOrCoAdmin(u) {
    if (!u) return false;
    const email = u.email || '';
    const isOwner = email === 'arunthomashyd@gmail.com';
    const isSuper = (state.superAdmins && state.superAdmins.includes(email));
    const isRoleAdmin = state.userRole === 'admin' || state.userRole === 'co-admin' || u.role === 'admin' || u.role === 'co-admin' || u.role === 'super-admin';
    return isOwner || isSuper || isRoleAdmin;
}

function isProOrAdminUser(u) {
    if (!u) return false;
    const email = u.email || '';
    if (email === 'arunthomashyd@gmail.com') return true;
    if (state.superAdmins && state.superAdmins.includes(email)) return true;
    const role = (u.role || state.userRole);
    if (role === 'pro' || role === 'co-admin' || role === 'admin' || role === 'super-admin' || u.isPro) return true;
    return false;
}

function getEffectiveAvatarSeed(u) {
    if (!u) return localStorage.getItem('tb_avatar_seed_guest') || 'guest';
    const uid = u.uid || u.email || 'user';
    const localOverride = localStorage.getItem('tb_avatar_seed_' + uid);
    if (localOverride) return localOverride;
    if (u.customAvatarSeed) return u.customAvatarSeed;
    return uid;
}

function setupTbUserMenu(user) {
    if (!DOM.tbUserAvatarBtn || !DOM.tbUserDropdown) return;

    // Always preserve clean default icon in top navbar
    DOM.tbUserAvatarBtn.innerHTML = `<svg class="w-6 h-6 sm:w-7 sm:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>`;

    // Set Avatar and Email / Display Name
    if (user) {
        const seed = user.uid || user.email || 'user';
        const displayName = user.displayName || (user.email ? user.email.split('@')[0] : 'User');
        const email = user.email || '';
        const initial = (displayName || email || 'U').charAt(0).toUpperCase();

        // Update Dropdown Avatar with simple colorful initial gradient
        if (DOM.tbMenuAvatar) {
            DOM.tbMenuAvatar.innerHTML = generateAvatarSVG(seed, initial, 36);
        }

        if (DOM.tbMenuName) {
            DOM.tbMenuName.innerText = displayName;
            DOM.tbMenuName.title = displayName;
        }

        if (DOM.tbMenuEmail) {
            DOM.tbMenuEmail.innerText = email;
            DOM.tbMenuEmail.title = email;
        }

        // Inject Real-time Controls if User is Logged In (For APP_NAME)
        injectRealTimeControls('trackerbuddy');
        // Inject Real-time Controls if User is Logged In (For TOG_APP_NAME)
        injectRealTimeControls('tog');
    } else {
        if (DOM.tbMenuAvatar) {
            DOM.tbMenuAvatar.innerHTML = generateAvatarSVG('guest', 'G', 36);
        }
        if (DOM.tbMenuName) DOM.tbMenuName.innerText = i18n.t('auth.guest') || 'Guest';
        if (DOM.tbMenuEmail) {
            DOM.tbMenuEmail.innerText = i18n.t('auth.localGuestMode') || 'Local Guest Mode';
            DOM.tbMenuEmail.title = i18n.t('auth.guestSession') || 'Guest Session';
        }

        // Remove Real-time Controls if present (Guest Mode)
        const tbWrapper = document.getElementById('real-time-toggle-container-tb-wrapper');
        if (tbWrapper) tbWrapper.remove();

        const togWrapper = document.getElementById('real-time-toggle-container-tog-wrapper');
        if (togWrapper) togWrapper.remove();
    }

    // Toggle
    DOM.tbUserAvatarBtn.onclick = (e) => {
        e.stopPropagation();
        const isClosed = DOM.tbUserDropdown.classList.contains('opacity-0');
        if (isClosed) {
            DOM.tbUserDropdown.classList.remove('opacity-0', 'scale-95', 'pointer-events-none');
        } else {
            DOM.tbUserDropdown.classList.add('opacity-0', 'scale-95', 'pointer-events-none');
        }
    };

    // Close on outside click
    document.addEventListener('click', (e) => {
        if (DOM.tbMenuContainer && !DOM.tbMenuContainer.contains(e.target)) {
            DOM.tbUserDropdown.classList.add('opacity-0', 'scale-95', 'pointer-events-none');
        }
    });
}

function confirmTrackerReset() {
    state.pendingSwipeAction = 'performTrackerReset';
    if (DOM.swipeText) DOM.swipeText.textContent = i18n.t('dashboard.swipeToResetTracker');
    const desc = DOM.swipeConfirmModal.querySelector('p');
    if (desc) desc.textContent = state.isOnlineMode ? i18n.t('dashboard.resetConfirmCloud') : i18n.t('dashboard.resetConfirmLocal');
    DOM.swipeConfirmModal.classList.add('visible');
    resetSwipeConfirm();
}

function confirmTogReset() {
    state.pendingSwipeAction = 'performTogReset';
    if (DOM.swipeText) DOM.swipeText.textContent = i18n.t('tog.swipeToReset');
    const desc = DOM.swipeConfirmModal.querySelector('p');
    if (desc) desc.textContent = i18n.t('tog.resetConfirm');
    DOM.swipeConfirmModal.classList.add('visible');
    resetSwipeConfirm();
}

function setupSwipeConfirm() {
    const track = DOM.swipeTrack;
    const thumb = DOM.swipeThumb;
    const fill = DOM.swipeFill;
    const text = DOM.swipeText;
    const successText = DOM.swipeSuccessText;

    if (!track || !thumb) return;

    let isDragging = false;
    let startX = 0;
    let maxDrag = 0;

    const startDrag = (clientX) => {
        isDragging = true;
        startX = clientX;
        maxDrag = track.clientWidth - thumb.clientWidth - 8; // -8 for padding/borders approx
        thumb.classList.remove('resetting');
        fill.classList.remove('resetting');
    };

    const onMove = (clientX) => {
        if (!isDragging) return;

        let moveX = clientX - startX;
        if (moveX < 0) moveX = 0;
        if (moveX > maxDrag) moveX = maxDrag;

        requestAnimationFrame(() => {
            thumb.style.transform = `translateX(${moveX}px)`;
            fill.style.width = `${moveX + thumb.clientWidth / 2}px`;
            text.style.opacity = Math.max(0, 1 - (moveX / (maxDrag * 0.6)));
        });
    };

    const endDrag = (clientX) => {
        if (!isDragging) return;
        isDragging = false;

        let moveX = clientX - startX;
        if (moveX > maxDrag * 0.9) {
            // Confirm
            fill.style.width = '100%';
            thumb.style.transform = `translateX(${maxDrag}px)`; // Snap to end
            text.style.opacity = '0';
            successText.style.opacity = '1';

            triggerHapticFeedback('success');

            // Perform Action after brief delay
            setTimeout(() => {
                DOM.swipeConfirmModal.classList.remove('visible');
                if (state.pendingSwipeAction === 'performTrackerReset') {
                    performTrackerReset();
                } else if (state.pendingSwipeAction === 'performTogReset') {
                    performTogReset(state.userId, db);
                } else if (state.pendingSwipeAction === 'deleteLeaveType') { // Explicit check
                     deleteLeaveType();
                } else {
                     // Default behavior only if explicit action matches or legacy handling if strictly needed,
                     // but for safety, we should avoid default destructive actions.
                     // However, deleteLeaveType was the implied default in original code.
                     // To be safe, we only run deleteLeaveType if it was set (which we handle below).
                     // If pendingSwipeAction is null or unknown, do nothing.
                     if (!state.pendingSwipeAction) {
                         deleteLeaveType(); // Keeping legacy default for now if it was relying on null?
                         // Actually, deleteLeaveType logic sets confirmAction on the button,
                         // BUT `DOM.deleteLeaveTypeBtn` listener sets `swipeConfirmModal` visible.
                         // Let's check `DOM.deleteLeaveTypeBtn` listener.
                         // It does: `DOM.swipeConfirmModal.classList.add('visible'); resetSwipeConfirm();`
                         // It DOES NOT set `state.pendingSwipeAction`.
                         // So it relies on the 'else' block.
                         // We should update the listener to set the action.
                     } else {
                         // Unknown action, do nothing
                         Logger.warn("Unknown swipe action:", state.pendingSwipeAction);
                     }
                }
                state.pendingSwipeAction = null;
            }, 300);
        } else {
            // Reset
            thumb.classList.add('resetting');
            fill.classList.add('resetting');
            thumb.style.transform = 'translateX(0)';
            fill.style.width = '0';
            text.style.opacity = '1';
        }
    };

    // Mouse Events
    thumb?.addEventListener('mousedown', (e) => {
        e.preventDefault(); // Prevent text selection
        startDrag(e.clientX);
    });
    document?.addEventListener('mousemove', (e) => {
        if (isDragging) onMove(e.clientX);
    });
    document?.addEventListener('mouseup', (e) => {
        if (isDragging) endDrag(e.clientX);
    });

    // Touch Events
    thumb?.addEventListener('touchstart', (e) => {
        // e.preventDefault(); // Might block scrolling if not careful, but needed here?
        // Using touch-action: none in CSS on track instead.
        startDrag(e.touches[0].clientX);
    }, { passive: true });

    track?.addEventListener('touchmove', (e) => {
        if (isDragging) onMove(e.touches[0].clientX);
    }, { passive: true });

    document?.addEventListener('touchend', (e) => {
        if (isDragging) endDrag(e.changedTouches[0].clientX);
    });

    DOM.cancelSwipeBtn?.addEventListener('click', () => {
        DOM.swipeConfirmModal.classList.remove('visible');
    });
}

function resetSwipeConfirm() {
    if (!DOM.swipeThumb) return;
    DOM.swipeThumb.classList.add('resetting');
    DOM.swipeFill.classList.add('resetting');
    DOM.swipeThumb.style.transform = 'translateX(0)';
    DOM.swipeFill.style.width = '0';
    DOM.swipeText.style.opacity = '1';
    DOM.swipeSuccessText.style.opacity = '0';

    // Remove resetting class after animation to allow drag without lag
    setTimeout(() => {
        DOM.swipeThumb.classList.remove('resetting');
        DOM.swipeFill.classList.remove('resetting');
    }, 350);
}
