import { buildAngieV3LayoutPrompt } from '../../../prompts';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn(),
} ) );

describe( 'buildAngieV3LayoutPrompt', () => {
	it( 'puts the document type and position in the hidden context for a new layout', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3LayoutPrompt( {
			mode: 'new-layout',
			documentType: 'page',
			at: 2,
		} );

		// Assert
		expect( prompt ).toBe( 'Build a new section here about: ' );
		expect( agentContext ).toEqual( {
			entryPoint: 'classic-new-layout',
			editor: 'classic',
			documentType: 'page',
			insertAt: 2,
			instructions: 'Insert it at canvas index insertAt.',
		} );
	} );

	it( 'names the Atomic editor in the hidden context when the layout is built in Atomic', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3LayoutPrompt( {
			mode: 'new-layout',
			editor: 'atomic',
			documentType: 'wp-page',
		} );

		// Assert
		expect( prompt ).toBe( 'Build a new section here about: ' );
		expect( agentContext ).toEqual(
			expect.objectContaining( { entryPoint: 'atomic-new-layout', editor: 'atomic' } )
		);
	} );

	it( 'adds the section at the end of the page when no index is given', () => {
		// Act
		const { agentContext } = buildAngieV3LayoutPrompt( { mode: 'new-layout', documentType: 'page' } );

		// Assert
		expect( agentContext?.insertAt ).toBeUndefined();
		expect( agentContext?.instructions ).toBe( 'Add it at the end of the page, after the last element.' );
	} );
} );
