import { getElementsPanelNoticeContainer } from '../get-notice-container';

describe( 'getElementsPanelNoticeContainer', () => {
	beforeEach( () => {
		document.body.innerHTML = '';
	} );

	it( 'returns the visible notice container when the legacy area is hidden', () => {
		const legacy = document.createElement( 'div' );
		legacy.id = 'elementor-panel-elements-notice-area';
		legacy.className = 'elementor-panel-elements-notice-area';
		legacy.setAttribute( 'hidden', 'hidden' );

		const atomic = document.createElement( 'div' );
		atomic.className = 'elementor-panel-elements-notice-area';

		document.body.append( legacy, atomic );

		expect( getElementsPanelNoticeContainer() ).toBe( atomic );
	} );

	it( 'returns null when every notice container is hidden', () => {
		const legacy = document.createElement( 'div' );
		legacy.className = 'elementor-panel-elements-notice-area';
		legacy.setAttribute( 'hidden', 'hidden' );
		document.body.append( legacy );

		expect( getElementsPanelNoticeContainer() ).toBeNull();
	} );
} );
