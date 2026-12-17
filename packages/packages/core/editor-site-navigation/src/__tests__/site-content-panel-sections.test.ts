import { registerSiteContentType, resetSiteContentTypes } from '../content-types';
import {
	getSiteContentPanelSectionDescriptors,
	hasHiddenSiteContentPanelSections,
} from '../site-content-panel-sections';
import { createPopupsContentType } from './content-type-fixtures';

describe( 'site-content-panel-sections', () => {
	afterEach( () => {
		resetSiteContentTypes();
	} );

	it( 'builds descriptors from the accessible content types', () => {
		registerSiteContentType( createPopupsContentType() );

		const descriptors = getSiteContentPanelSectionDescriptors( [ 'page', 'post', 'popups' ] );

		expect( descriptors ).toEqual( [
			{ id: 'page', label: 'Pages' },
			{ id: 'post', label: 'Posts' },
			{ id: 'popups', label: 'Popups' },
		] );
	} );

	it( 'detects when any section is hidden', () => {
		expect( hasHiddenSiteContentPanelSections( new Set() ) ).toBe( false );
		expect( hasHiddenSiteContentPanelSections( new Set( [ 'post' ] ) ) ).toBe( true );
	} );
} );
