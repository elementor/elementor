import { v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { BREAKPOINTS_SCHEMA_URI, initBreakpointsResource } from '../breakpoints-resource';

type BreakpointsResult = { contents: { uri: string; text: string }[] };

const mockBreakpoints = ( breakpoints?: Record< string, unknown > ) => {
	( window as unknown as { elementor: unknown } ).elementor = { config: { responsive: { breakpoints } } };
};

const setup = () => {
	const resource = jest.fn();
	const sendResourceUpdated = jest.fn();

	initBreakpointsResource( { resource, sendResourceUpdated } as never );

	const readBreakpoints = resource.mock.calls[ 0 ][ 3 ] as () => BreakpointsResult;

	return { readBreakpoints, sendResourceUpdated };
};

describe( 'breakpoints-resource', () => {
	it( 'should list the enabled breakpoints with their IDs', () => {
		// Arrange.
		mockBreakpoints( {
			mobile: { label: 'Mobile Portrait', value: 767, direction: 'max', is_enabled: true },
			mobile_extra: { label: 'Mobile Landscape', value: 880, direction: 'max', is_enabled: false },
			widescreen: { label: 'Widescreen', value: 2400, direction: 'min', is_enabled: true },
		} );
		const { readBreakpoints } = setup();

		// Act.
		const { contents } = readBreakpoints();

		// Assert.
		expect( contents[ 0 ].uri ).toBe( BREAKPOINTS_SCHEMA_URI );
		expect( JSON.parse( contents[ 0 ].text ) ).toEqual( [
			{ id: 'mobile', label: 'Mobile Portrait', constraint: 'max', value: 767 },
			{ id: 'widescreen', label: 'Widescreen', constraint: 'min', value: 2400 },
		] );
	} );

	it( 'should return an empty list when the breakpoints config is missing', () => {
		// Arrange.
		mockBreakpoints();
		const { readBreakpoints } = setup();

		// Act.
		const { contents } = readBreakpoints();

		// Assert.
		expect( JSON.parse( contents[ 0 ].text ) ).toEqual( [] );
	} );

	it( 'should notify that the list was updated when the editor is ready', () => {
		// Arrange.
		const { sendResourceUpdated } = setup();

		// Act.
		window.dispatchEvent( new Event( v1ReadyEvent().name ) );

		// Assert.
		expect( sendResourceUpdated ).toHaveBeenCalledWith(
			expect.objectContaining( { uri: BREAKPOINTS_SCHEMA_URI } )
		);
	} );
} );
