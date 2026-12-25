import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';
import { renderHook } from '@testing-library/react';

import { type CompositeWidgetPreset } from '../../../types';
import { usePresetsState } from '../use-presets-state';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateListenTo: jest.fn( () => jest.fn() ),
} ) );

jest.mock( '@elementor/editor-responsive', () => ( {
	...jest.requireActual( '@elementor/editor-responsive' ),
	useActiveBreakpoint: () => 'desktop',
} ) );

jest.mock( '../is-preset-overridden', () => ( {
	createPartSnapshotReader: () => () => null,
	isPresetOverridden: () => false,
} ) );

const ROOT_ID = 'root';

const PRESET: CompositeWidgetPreset = {
	id: 'look',
	label: 'Look',
	default: 'filled',
	options: [ { id: 'filled', label: 'Filled', styles: {} } ],
};

describe( 'usePresetsState', () => {
	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should not listen to style changes when the widget has no presets', () => {
		// Act
		const { result } = renderHook( () => usePresetsState( ROOT_ID, [] ) );

		// Assert
		expect( listenTo ).not.toHaveBeenCalled();
		expect( result.current ).toEqual( {} );
	} );

	it( 'should listen to style changes and give each preset its default option', () => {
		// Arrange
		const presets = [ PRESET ];

		// Act
		const { result } = renderHook( () => usePresetsState( ROOT_ID, presets ) );

		// Assert
		expect( listenTo ).toHaveBeenCalledTimes( 1 );
		expect( result.current ).toEqual( { look: { activeOptionId: 'filled', isOverridden: false } } );
	} );
} );
