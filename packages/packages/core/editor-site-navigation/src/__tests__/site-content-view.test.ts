import {
	getActiveSiteContentView,
	getInitialSiteContentView,
	resetSiteContentViewStateForTests,
	setPendingSiteContentHome,
	setPendingSiteContentSection,
} from '../site-content-view';

describe( 'site-content-view', () => {
	afterEach( () => {
		resetSiteContentViewStateForTests();
	} );

	it( 'returns hub when no pending open is set', () => {
		expect( getInitialSiteContentView() ).toBeNull();
	} );

	it( 'returns the pending section when setPendingSiteContentSection was called', () => {
		setPendingSiteContentSection( 'page' );

		expect( getInitialSiteContentView() ).toBe( 'page' );
	} );

	it( 'returns hub when setPendingSiteContentHome was called', () => {
		setPendingSiteContentHome();

		expect( getInitialSiteContentView() ).toBeNull();
	} );

	it( 'tracks active view in memory', () => {
		setPendingSiteContentSection( 'post' );
		getInitialSiteContentView();

		expect( getActiveSiteContentView() ).toBe( 'post' );
	} );
} );
