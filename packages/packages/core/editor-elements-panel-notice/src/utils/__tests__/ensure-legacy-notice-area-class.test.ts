import { ELEMENTS_PANEL_NOTICE_AREA_CLASS, ELEMENTS_PANEL_NOTICE_AREA_ID } from '../../consts';
import { ensureLegacyElementsPanelNoticeAreaClass } from '../ensure-legacy-notice-area-class';

describe( 'ensureLegacyElementsPanelNoticeAreaClass', () => {
	beforeEach( () => {
		document.body.innerHTML = '';
	} );

	it( 'adds the shared notice area class to the legacy container', () => {
		const legacy = document.createElement( 'div' );
		legacy.id = ELEMENTS_PANEL_NOTICE_AREA_ID;
		document.body.append( legacy );

		ensureLegacyElementsPanelNoticeAreaClass();

		expect( legacy.classList.contains( ELEMENTS_PANEL_NOTICE_AREA_CLASS ) ).toBe( true );
	} );
} );