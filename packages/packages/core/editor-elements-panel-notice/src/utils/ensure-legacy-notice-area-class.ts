import { ELEMENTS_PANEL_NOTICE_AREA_CLASS, ELEMENTS_PANEL_NOTICE_AREA_ID } from '../consts';

export function ensureLegacyElementsPanelNoticeAreaClass() {
	document.getElementById( ELEMENTS_PANEL_NOTICE_AREA_ID )?.classList.add( ELEMENTS_PANEL_NOTICE_AREA_CLASS );
}
