import { sendPromptToAngie } from '../send-prompt-to-angie';

const mockGetAngieIframe = jest.fn();
const mockToggleAngieSidebar = jest.fn();
const mockAngieIframe = document.createElement( 'iframe' );

jest.mock( '@elementor/editor-angie-sdk', () => ( {
	getAngieIframe: () => mockGetAngieIframe(),
	toggleAngieSidebar: ( ...args: unknown[] ) => mockToggleAngieSidebar( ...args ),
} ) );

describe( 'sendPromptToAngie', () => {
	beforeEach( () => {
		mockGetAngieIframe.mockReset();
		mockToggleAngieSidebar.mockReset();
		mockGetAngieIframe.mockReturnValue( mockAngieIframe );
		window.location.hash = '';
		delete ( window as Window & { elementorV2?: unknown } ).elementorV2;
	} );

	it( 'opens the loaded editor Angie package with the prompt', () => {
		// Arrange.
		const openAngie = jest.fn();
		( window as Window & { elementorV2?: { editorAngie?: { openAngie: typeof openAngie } } } ).elementorV2 = {
			editorAngie: { openAngie },
		};

		// Act.
		sendPromptToAngie( 'Create a pricing widget' );

		// Assert.
		expect( openAngie ).toHaveBeenCalledWith( { prompt: 'Create a pricing widget' } );
		expect( mockToggleAngieSidebar ).not.toHaveBeenCalled();
		expect( window.location.hash ).toBe( '' );
	} );

	it( 'opens the Angie sidebar with the prompt when editor Angie is not loaded', () => {
		// Act.
		sendPromptToAngie( 'Create a pricing widget' );

		// Assert.
		expect( mockToggleAngieSidebar ).toHaveBeenCalledWith( mockAngieIframe, true );
		expect( window.location.hash ).toBe( '#angie-prompt=Create%20a%20pricing%20widget' );
	} );

	it( 'writes the agent context into the plugin prompt when editor Angie is not loaded', () => {
		// Act.
		sendPromptToAngie( {
			prompt: 'Improve the title text in this Heading.',
			agentContext: { entryPoint: 'classic-text', instructions: 'Use only v3-text-control.' },
		} );

		// Assert.
		expect( window.location.hash ).toBe(
			`#angie-prompt=${ encodeURIComponent(
				'Use only v3-text-control.\n\nImprove the title text in this Heading.'
			) }`
		);
	} );
} );
