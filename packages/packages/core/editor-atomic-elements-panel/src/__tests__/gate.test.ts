import { isExperimentActive } from '@elementor/editor-v1-adapters';

import { isAtomicElementsPanelEnabled, isCreativeTabEnabled } from '../gate';

jest.mock( '@elementor/editor-v1-adapters', () => ( { isExperimentActive: jest.fn() } ) );

describe( 'isAtomicElementsPanelEnabled', () => {
	it.each( [
		[ true, true, true ],
		[ true, false, false ],
		[ false, true, false ],
		[ false, false, false ],
	] )( 'should be %s/%s => %s', ( atomic, panel, expected ) => {
		// Arrange.
		jest.mocked( isExperimentActive ).mockImplementation( ( name ) =>
			name === 'e_atomic_elements' ? atomic : panel
		);

		// Act & Assert.
		expect( isAtomicElementsPanelEnabled() ).toBe( expected );
	} );
} );

describe( 'isCreativeTabEnabled', () => {
	it.each( [
		[ true, true, true, true ],
		[ true, true, false, false ],
		[ true, false, true, false ],
		[ false, true, true, false ],
	] )(
		'should be atomic=%s panel=%s creative=%s => %s',
		( atomic, panel, creative, expected ) => {
			jest.mocked( isExperimentActive ).mockImplementation( ( name ) => {
				if ( name === 'e_atomic_elements' ) {
					return atomic;
				}
				if ( name === 'e_editor_atomic_panel' ) {
					return panel;
				}
				return creative;
			} );

			expect( isCreativeTabEnabled() ).toBe( expected );
		}
	);
} );
