import { ANGIE_PANEL_ID } from './constants';

export const AI_SIDEBAR_STATE_STORAGE_KEY = 'elementor_ai_sidebar_state';

const LEGACY_ADMIN_SIDEBAR_STATE_STORAGE_KEY = 'elementor_admin_pages_angie_sidebar_state';

const LEGACY_EDITOR_FLOATING_PANELS_STORAGE_KEY = 'elementor_floating_panels_state';

export const SIDEBAR_STATE_OPEN = 'open';

export const SIDEBAR_STATE_CLOSED = 'closed';

export type SidebarState = typeof SIDEBAR_STATE_OPEN | typeof SIDEBAR_STATE_CLOSED;

const isSidebarState = ( value: string | null ): value is SidebarState =>
	value === SIDEBAR_STATE_OPEN || value === SIDEBAR_STATE_CLOSED;

const readLegacyAdminSidebarState = (): SidebarState | null => {
	try {
		const legacy = localStorage.getItem( LEGACY_ADMIN_SIDEBAR_STATE_STORAGE_KEY );

		return isSidebarState( legacy ) ? legacy : null;
	} catch {
		return null;
	}
};

const readLegacyEditorSidebarState = (): SidebarState | null => {
	try {
		const raw = localStorage.getItem( LEGACY_EDITOR_FLOATING_PANELS_STORAGE_KEY );

		if ( ! raw ) {
			return null;
		}

		const parsed = JSON.parse( raw ) as Record< string, { isOpen?: boolean } >;
		const panel = parsed[ ANGIE_PANEL_ID ];

		if ( ! panel || typeof panel.isOpen !== 'boolean' ) {
			return null;
		}

		return panel.isOpen ? SIDEBAR_STATE_OPEN : SIDEBAR_STATE_CLOSED;
	} catch {
		return null;
	}
};

const removeLegacyAdminSidebarState = (): void => {
	try {
		localStorage.removeItem( LEGACY_ADMIN_SIDEBAR_STATE_STORAGE_KEY );
	} catch {}
};

export const migrateSidebarStateIfNeeded = (): void => {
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
	} catch {}
};

export const readSidebarState = (): SidebarState | null => {
	migrateSidebarStateIfNeeded();

	try {
		const value = localStorage.getItem( AI_SIDEBAR_STATE_STORAGE_KEY );

		return isSidebarState( value ) ? value : null;
	} catch {
		return null;
	}
};

export const writeSidebarState = ( isOpen: boolean ): void => {
	try {
		localStorage.setItem( AI_SIDEBAR_STATE_STORAGE_KEY, isOpen ? SIDEBAR_STATE_OPEN : SIDEBAR_STATE_CLOSED );
	} catch {}
};
