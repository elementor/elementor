const ADMIN_NAV_CLICK_EVENT = 'elementor/admin/nav-click';

export const NAV_AREAS = {
	CONTEXTUAL_NAV: 'contextual_nav',
	ADDONS_DROPDOWN: 'addons_dropdown',
} as const;

export function trackNavClick( itemId: string, area: ( typeof NAV_AREAS )[ keyof typeof NAV_AREAS ] ) {
	window.dispatchEvent( new CustomEvent( ADMIN_NAV_CLICK_EVENT, { detail: { itemId, area } } ) );
}
