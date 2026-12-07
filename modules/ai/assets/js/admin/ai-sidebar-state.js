export const AI_SIDEBAR_STATE_STORAGE_KEY = 'elementor_ai_sidebar_state';

const LEGACY_ADMIN_SIDEBAR_STATE_STORAGE_KEY = 'elementor_admin_pages_angie_sidebar_state';

const LEGACY_EDITOR_FLOATING_PANELS_STORAGE_KEY = 'elementor_floating_panels_state';

export const SIDEBAR_STATE_OPEN = 'open';

export const SIDEBAR_STATE_CLOSED = 'closed';

const ANGIE_PANEL_STORAGE_ID = 'angie-panel';

const isSidebarState = ( value ) => value === SIDEBAR_STATE_OPEN || value === SIDEBAR_STATE_CLOSED;

const readLegacyAdminSidebarState = () => {
	try {
		const legacy = localStorage.getItem( LEGACY_ADMIN_SIDEBAR_STATE_STORAGE_KEY );

		return isSidebarState( legacy ) ? legacy : null;
	} catch {
		return null;
	}
};

const readLegacyEditorSidebarState = () => {
	try {
		const raw = localStorage.getItem( LEGACY_EDITOR_FLOATING_PANELS_STORAGE_KEY );

		if ( ! raw ) {
			return null;
		}

		const parsed = JSON.parse( raw );
		const panel = parsed?.[ ANGIE_PANEL_STORAGE_ID ];

		if ( ! panel || typeof panel.isOpen !== 'boolean' ) {
			return null;
		}

		return panel.isOpen ? SIDEBAR_STATE_OPEN : SIDEBAR_STATE_CLOSED;
	} catch {
		return null;
	}
};

const removeLegacyAdminSidebarState = () => {
	try {
		localStorage.removeItem( LEGACY_ADMIN_SIDEBAR_STATE_STORAGE_KEY );
	} catch {
	}
};

export const migrateSidebarStateIfNeeded = () => {
	try {
		if ( localStorage.getItem( AI_SIDEBAR_STATE_STORAGE_KEY ) ) {
			return;
		}

		const migrated = readLegacyAdminSidebarState() ?? readLegacyEditorSidebarState();

		if ( ! migrated ) {
			return;
		}

		localStorage.setItem( AI_SIDEBAR_STATE_STORAGE_KEY, migrated );
		removeLegacyAdminSidebarState();
	} catch {
	}
};

export const readSidebarState = () => {
	migrateSidebarStateIfNeeded();

	try {
		const value = localStorage.getItem( AI_SIDEBAR_STATE_STORAGE_KEY );

		return isSidebarState( value ) ? value : null;
	} catch {
		return null;
	}
};

export const writeSidebarState = ( isOpen ) => {
	try {
		localStorage.setItem(
			AI_SIDEBAR_STATE_STORAGE_KEY,
			isOpen ? SIDEBAR_STATE_OPEN : SIDEBAR_STATE_CLOSED,
		);
	} catch {
	}
};
