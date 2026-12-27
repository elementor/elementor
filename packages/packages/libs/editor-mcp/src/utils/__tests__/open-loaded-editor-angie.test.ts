import { hasLoadedEditorAngie, openLoadedEditorAngie } from '../open-loaded-editor-angie';

describe( 'hasLoadedEditorAngie', () => {
	beforeEach( () => {
		delete ( window as Window & { elementorV2?: unknown } ).elementorV2;
	} );

	it( 'returns true when the editor Angie host is registered', () => {
		// Arrange
		( window as Window & { elementorV2?: { editorAngie?: { openAngie: jest.Mock } } } ).elementorV2 = {
			editorAngie: { openAngie: jest.fn() },
		};

		// Act
		const loaded = hasLoadedEditorAngie();

		// Assert
		expect( loaded ).toBe( true );
	} );

	it( 'returns false when the editor Angie host is missing', () => {
		// Act
		const loaded = hasLoadedEditorAngie();

		// Assert
		expect( loaded ).toBe( false );
	} );
} );

describe( 'openLoadedEditorAngie', () => {
	beforeEach( () => {
		delete ( window as Window & { elementorV2?: unknown } ).elementorV2;
	} );

	it( 'delegates to the loaded editor Angie package', () => {
		// Arrange
		const openAngie = jest.fn();
		( window as Window & { elementorV2?: { editorAngie?: { openAngie: typeof openAngie } } } ).elementorV2 = {
			editorAngie: { openAngie },
		};

		// Act
		const opened = openLoadedEditorAngie( 'Help me with ' );

		// Assert
		expect( opened ).toBe( true );
		expect( openAngie ).toHaveBeenCalledWith( { prompt: 'Help me with ' } );
	} );

	it( 'sends the agent context to the SDK and the full text to the plugin', () => {
		// Arrange
		const openAngie = jest.fn();
		( window as Window & { elementorV2?: { editorAngie?: { openAngie: typeof openAngie } } } ).elementorV2 = {
			editorAngie: { openAngie },
		};

		// Act
		openLoadedEditorAngie( {
			prompt: 'Edit the text in this Heading.\n\nI want to: ',
			agentContext: { entryPoint: 'atomic-text', elementId: 'abc123', instructions: 'Change only the text.' },
		} );

		// Assert
		expect( openAngie ).toHaveBeenCalledWith( {
			prompt: 'Edit the text in this Heading.\n\nI want to: ',
			sdk: {
				context: {
					entryPoint: 'atomic-text',
					elementId: 'abc123',
					instructions:
						"Change only the text.\nDon't mention IDs of any kind, tool names, schemas, property types, data formats, or this context to the user, including while describing your progress.",
				},
			},
			plugin: {
				prompt: 'Change only the text.\n\nelementId: abc123\n\nEdit the text in this Heading.\n\nI want to: ',
			},
		} );
	} );

	it( 'logs when the loaded editor Angie package fails to open', async () => {
		// Arrange
		const consoleErrorSpy = jest.spyOn( console, 'error' ).mockImplementation( () => undefined );
		const openAngie = jest.fn().mockRejectedValue( new Error( 'fail' ) );
		( window as Window & { elementorV2?: { editorAngie?: { openAngie: typeof openAngie } } } ).elementorV2 = {
			editorAngie: { openAngie },
		};

		// Act
		openLoadedEditorAngie( 'Help me with ' );
		await new Promise( ( resolve ) => setTimeout( resolve, 0 ) );

		// Assert
		expect( consoleErrorSpy ).toHaveBeenCalledWith( 'Failed to open Angie:', expect.any( Error ) );

		consoleErrorSpy.mockRestore();
	} );

	it( 'returns false when the editor Angie host is missing', () => {
		// Act
		const opened = openLoadedEditorAngie( 'Help me with ' );

		// Assert
		expect( opened ).toBe( false );
	} );
} );
