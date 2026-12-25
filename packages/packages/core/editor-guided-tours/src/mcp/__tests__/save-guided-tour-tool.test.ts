import type * as EditorMcp from '@elementor/editor-mcp';

import { type GuidedToursRunner } from '../../types';
import { initSaveGuidedTourTool, type SaveGuidedTourResult } from '../save-guided-tour-tool';

type Handler = ( args: Record< string, unknown > ) => Promise< SaveGuidedTourResult >;

const captureHandler = (): Handler => {
	let handler: Handler | null = null;
	const reg = {
		addTool: jest.fn( ( opts: { handler: Handler } ) => {
			handler = opts.handler;
		} ),
		resource: jest.fn(),
		setMCPDescription: jest.fn(),
		sendResourceUpdated: jest.fn(),
		waitForReady: jest.fn(),
	};

	initSaveGuidedTourTool( reg as unknown as EditorMcp.MCPRegistryEntry );

	return ( args ) => {
		if ( ! handler ) {
			throw new Error( 'addTool was not called' );
		}

		return handler( args );
	};
};

const setRunner = ( runner: Partial< GuidedToursRunner > | undefined ) => {
	window.elementorGuidedTours = runner
		? ( { startGeneratedTour: jest.fn( () => true ), ...runner } as GuidedToursRunner )
		: undefined;
};

describe( 'save-guided-tour tool', () => {
	afterEach( () => {
		setRunner( undefined );
	} );

	it( 'fails when the runner is not loaded', async () => {
		// Arrange.
		setRunner( undefined );

		// Act.
		const result = await captureHandler()( {} );

		// Assert.
		expect( result.success ).toBe( false );
		expect( result.message ).toContain( 'not loaded' );
	} );

	it( 'fails when no tour was prepared, listing what is already saved', async () => {
		// Arrange.
		setRunner( {
			saveGeneratedTour: jest.fn(),
			getLastGeneratedTour: () => null,
			getSavedTours: () => [ { id: 'generated-1', title: 'Loop', intro: '', steps: [] } ],
		} );

		// Act.
		const result = await captureHandler()( {} );

		// Assert.
		expect( result.success ).toBe( false );
		expect( result.message ).toContain( 'start-guided-tour' );
		expect( result.savedTours ).toEqual( [ { id: 'generated-1', title: 'Loop' } ] );
	} );

	it( 'saves the last tour under the given title and reports the list', async () => {
		// Arrange.
		const saved = { id: 'generated-2', title: 'My classes tour', intro: '', steps: [] };
		const saveGeneratedTour = jest.fn( () => Promise.resolve( saved ) );
		setRunner( {
			saveGeneratedTour,
			getLastGeneratedTour: () => ( { id: 'generated-2', title: 'Classes', intro: '', steps: [] } ),
			getSavedTours: () => [ saved ],
		} );

		// Act.
		const result = await captureHandler()( { title: '<b>My classes</b> tour' } );

		// Assert.
		expect( saveGeneratedTour ).toHaveBeenCalledWith( 'My classes tour' );
		expect( result ).toMatchObject( { success: true, tourId: 'generated-2', title: 'My classes tour' } );
		expect( result.message ).toContain( 'Help > Tours' );
	} );

	it( 'reports a failed save', async () => {
		// Arrange.
		setRunner( {
			saveGeneratedTour: jest.fn( () => Promise.resolve( null ) ),
			getLastGeneratedTour: () => ( { id: 'generated-2', title: 'Classes', intro: '', steps: [] } ),
			getSavedTours: () => [],
		} );

		// Act.
		const result = await captureHandler()( {} );

		// Assert.
		expect( result.success ).toBe( false );
		expect( result.message ).toContain( 'failed' );
	} );
} );
