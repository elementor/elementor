import { ELEMENTS_PANEL_NOTICE_AREA_CLASS, ELEMENTS_PANEL_NOTICE_AREA_ID } from '../consts';

function isNoticeContainerVisible( element: HTMLElement ): boolean {
	if ( ! element.isConnected || element.hasAttribute( 'hidden' ) ) {
		return false;
	}

	if ( element.closest( '[hidden]' ) ) {
		return false;
	}

	const style = window.getComputedStyle( element );

	return style.display !== 'none' && style.visibility !== 'hidden';
}

export function getElementsPanelNoticeContainer(): HTMLElement | null {
	const byClass = document.getElementsByClassName( ELEMENTS_PANEL_NOTICE_AREA_CLASS );

	for ( const node of byClass ) {
		if ( node instanceof HTMLElement && isNoticeContainerVisible( node ) ) {
			return node;
		}
	}

	const byId = document.getElementById( ELEMENTS_PANEL_NOTICE_AREA_ID );

	if ( byId instanceof HTMLElement && isNoticeContainerVisible( byId ) ) {
		return byId;
	}

	return null;
}
