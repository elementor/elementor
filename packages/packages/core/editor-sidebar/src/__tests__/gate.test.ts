import { isExperimentActive } from '@elementor/editor-v1-adapters';

import { isEditorExperienceEnabled } from '../gate';

jest.mock( '@elementor/editor-v1-adapters' );

describe( 'isEditorExperienceEnabled', () => {
	it.each( [
		[ true, true, true ],
		[ true, false, false ],
		[ false, true, false ],
		[ false, false, false ],
	] )( 'should be v4=%s editorExperience=%s => %s', ( v4, editorExperience, expected ) => {
		// Arrange.
		jest.mocked( isExperimentActive ).mockImplementation( ( name ) => {
			if ( name === 'e_atomic_elements' ) {
				return v4;
			}

			return name === 'e_editor_experience' ? editorExperience : false;
		} );

		// Act & Assert.
		expect( isEditorExperienceEnabled() ).toBe( expected );
	} );
} );
