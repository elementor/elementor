import { renderHook } from '@testing-library/react';

import { useGuidedTours } from '../use-guided-tours';

type GuidedToursWindow = Window & { elementorGuidedToursConfig?: unknown };

describe( 'useGuidedTours', () => {
	afterEach( () => {
		delete ( window as GuidedToursWindow ).elementorGuidedToursConfig;
	} );

	it( 'should return no tours when the config is missing', () => {
		// Act.
		const { result } = renderHook( () => useGuidedTours() );

		// Assert.
		expect( result.current.tours ).toEqual( [] );
	} );

	it( 'should map menu tours to id and label', () => {
		// Arrange.
		( window as GuidedToursWindow ).elementorGuidedToursConfig = {
			menuTours: [ { id: 'editor-experience', label: 'Take a tour', tour: { steps: [] } } ],
		};

		// Act.
		const { result } = renderHook( () => useGuidedTours() );

		// Assert.
		expect( result.current.tours ).toEqual( [ { id: 'editor-experience', label: 'Take a tour' } ] );
	} );

	it( 'should dispatch the start event with the tour id', () => {
		// Arrange.
		const listener = jest.fn();
		window.addEventListener( 'elementor/guided-tours/start', listener );
		const { result } = renderHook( () => useGuidedTours() );

		// Act.
		result.current.startTour( 'editor-experience' );

		// Assert.
		window.removeEventListener( 'elementor/guided-tours/start', listener );
		expect( listener ).toHaveBeenCalledTimes( 1 );
		expect( ( listener.mock.calls[ 0 ][ 0 ] as CustomEvent ).detail ).toEqual( { tourId: 'editor-experience' } );
	} );
} );
