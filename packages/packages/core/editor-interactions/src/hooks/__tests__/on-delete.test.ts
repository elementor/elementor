import { getAllDescendants, getElementInteractions } from '@elementor/editor-elements';
import { registerDataHook } from '@elementor/editor-v1-adapters';

import { findListenersOf, warnAboutOrphanedListeners } from '../../utils/interaction-events';
import { initWarnOnDeleteEventEmitters } from '../on-delete';

jest.mock( '@elementor/editor-elements' );
jest.mock( '@elementor/editor-v1-adapters' );
jest.mock( '../../utils/interaction-events', () => ( {
	...jest.requireActual( '../../utils/interaction-events' ),
	findListenersOf: jest.fn(),
	warnAboutOrphanedListeners: jest.fn(),
} ) );

describe( 'initWarnOnDeleteEventEmitters', () => {
	const getHook = () => {
		initWarnOnDeleteEventEmitters();

		return jest.mocked( registerDataHook ).mock.calls[ 0 ][ 2 ] as unknown as ( args: unknown ) => boolean;
	};

	it( 'should register on the delete command and never block it', () => {
		// Arrange.
		jest.mocked( getAllDescendants ).mockReturnValue( [] );
		const hook = getHook();

		// Act.
		const result = hook( { containers: [] } );

		// Assert.
		expect( registerDataHook ).toHaveBeenCalledWith(
			'dependency',
			'document/elements/delete',
			expect.any( Function )
		);
		expect( result ).toBe( true );
	} );

	it( 'should warn about listeners of events fired by the deleted subtree', () => {
		// Arrange.
		jest.mocked( getAllDescendants ).mockReturnValue( [ { id: 'parent' }, { id: 'child' } ] as never );
		jest.mocked( getElementInteractions ).mockImplementation( ( id ) =>
			id === 'child'
				? ( {
						version: 1,
						items: [
							{
								value: {
									animation: { value: { fires_event: { value: 'ready' } } },
								},
							},
						],
				  } as never )
				: undefined
		);
		jest.mocked( findListenersOf ).mockReturnValue( [ 'ready' ] );
		const hook = getHook();

		// Act.
		hook( { container: { id: 'parent' } } );

		// Assert.
		expect( findListenersOf ).toHaveBeenCalledWith( [ 'ready' ], [ 'parent', 'child' ] );
		expect( warnAboutOrphanedListeners ).toHaveBeenCalledWith( [ 'ready' ] );
	} );
} );
