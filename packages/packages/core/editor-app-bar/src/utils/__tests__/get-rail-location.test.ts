import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';

import { getRailLocation, getRailSecondaryLocation } from '../get-rail-location';

jest.mock( '@elementor/editor-sidebar', () => ( { isEditorExperienceEnabled: jest.fn() } ) );

const LOCATIONS = { sidebar: 'Sidebar', topBar: 'Top Bar' };
const SECONDARY_LOCATIONS = { elementorLogo: 'Elementor Logo', history: 'History' };

describe( 'getRailLocation', () => {
	it.each( [
		{ isEnabled: true, location: LOCATIONS.sidebar, secondaryLocation: SECONDARY_LOCATIONS.history },
		{ isEnabled: false, location: LOCATIONS.topBar, secondaryLocation: SECONDARY_LOCATIONS.elementorLogo },
	] )(
		'should return $location and $secondaryLocation when the editor experience is $isEnabled',
		( { isEnabled, location, secondaryLocation } ) => {
			// Arrange.
			jest.mocked( isEditorExperienceEnabled ).mockReturnValue( isEnabled );

			// Act.
			const result = [ getRailLocation( LOCATIONS ), getRailSecondaryLocation( SECONDARY_LOCATIONS, 'history' ) ];

			// Assert.
			expect( result ).toEqual( [ location, secondaryLocation ] );
		}
	);
} );
