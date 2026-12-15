import { renderHook } from '@testing-library/react';

import { useOnFinderOpenPanel } from '../hooks/use-on-finder-open-panel';

const FINDER_OPEN_PANEL_EVENT = 'elementor/finder/open-panel';

describe( 'useOnFinderOpenPanel', () => {
	it( 'should call the handler when the finder requests its panel', () => {
		// Arrange.
		const onOpen = jest.fn();
		renderHook( () => useOnFinderOpenPanel( 'components', onOpen ) );

		// Act.
		window.dispatchEvent( new CustomEvent( FINDER_OPEN_PANEL_EVENT, { detail: { panel: 'components' } } ) );

		// Assert.
		expect( onOpen ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should ignore requests for other panels', () => {
		// Arrange.
		const onOpen = jest.fn();
		renderHook( () => useOnFinderOpenPanel( 'components', onOpen ) );

		// Act.
		window.dispatchEvent( new CustomEvent( FINDER_OPEN_PANEL_EVENT, { detail: { panel: 'design-system' } } ) );

		// Assert.
		expect( onOpen ).not.toHaveBeenCalled();
	} );

	it( 'should stop listening after unmount', () => {
		// Arrange.
		const onOpen = jest.fn();
		const { unmount } = renderHook( () => useOnFinderOpenPanel( 'components', onOpen ) );

		// Act.
		unmount();
		window.dispatchEvent( new CustomEvent( FINDER_OPEN_PANEL_EVENT, { detail: { panel: 'components' } } ) );

		// Assert.
		expect( onOpen ).not.toHaveBeenCalled();
	} );
} );
