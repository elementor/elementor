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

	it( 'adds the section at the end of the page when no index is given', () => {
		// Act
		const { agentContext } = buildAngieV3LayoutPrompt( { mode: 'new-layout', documentType: 'page' } );

		// Assert
		expect( agentContext?.insertAt ).toBeUndefined();
		expect( agentContext?.instructions ).toBe( 'Add it at the end of the page, after the last element.' );
	} );

	it( 'names the container by its title and keeps its IDs hidden', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3LayoutPrompt( {
			mode: 'container-variation',
			targetContainerId: 'abc123',
			parentContainerId: 'parent-1',
			replaceElementId: 'abc123',
			targetElementTitle: 'Hero',
			documentType: 'page',
		} );

		// Assert
		expect( prompt ).toBe( 'Create a layout variation of the "Hero" container.' );
		expect( prompt ).not.toContain( 'abc123' );
		expect( agentContext ).toMatchObject( {
			targetContainerId: 'abc123',
			parentContainerId: 'parent-1',
			replaceElementId: 'abc123',
			instructions: expect.stringContaining( 'Pass replaceElementId to the layout tool' ),
		} );
	} );

	it( 'leaves out the replace instruction when there is nothing to replace', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3LayoutPrompt( {
			mode: 'container-variation',
			targetContainerId: 'abc123',
			documentType: 'page',
		} );

		// Assert
		expect( prompt ).toBe( 'Create a layout variation of this container.' );
		expect( agentContext?.instructions ).not.toContain( 'replaceElementId' );
	} );

	it( 'builds the template library variation prompt', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3LayoutPrompt( {
			mode: 'library-variation',
			libraryTemplateId: 77,
			libraryTemplateTitle: 'Hero',
			documentType: 'page',
			at: 0,
		} );

		// Assert
		expect( prompt ).toBe( 'Create a variation of the "Hero" block from the Template Library.' );
		expect( agentContext ).toMatchObject( { libraryTemplateId: 77, insertAt: 0 } );
	} );
} );
