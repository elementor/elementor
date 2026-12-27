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

	it( 'decodes named HTML entities and emoji in the library block title', () => {
		// Act
		const { prompt } = buildAngieV3LayoutPrompt( {
			mode: 'library-variation',
			libraryTemplateTitle: 'Tom&rsquo;s Caf&eacute; &mdash; &#127881;',
		} );

		// Assert
		expect( prompt ).toBe(
			'Create a variation of the "Tom\u2019s Caf\u00e9 \u2014 \u{1F389}" block from the Template Library.'
		);
	} );

	it( 'decodes HTML entities in the library block title', () => {
		// Act
		const { prompt } = buildAngieV3LayoutPrompt( {
			mode: 'library-variation',
			libraryTemplateTitle: 'Live Music Venue &#8211; 404',
		} );

		// Assert
		expect( prompt ).toBe(
			'Create a variation of the "Live Music Venue \u2013 404" block from the Template Library.'
		);
	} );

	it( 'tells the agent to build an inspired section when it cannot read the library block', () => {
		// Act
		const { agentContext } = buildAngieV3LayoutPrompt( { mode: 'library-variation', libraryTemplateId: 42 } );

		// Assert
		expect( agentContext?.instructions ).toContain(
			"If you can't read this template, build a new section inspired by its title"
		);
	} );

	it( 'tells the agent to reuse the container content in a variation', () => {
		// Act
		const { agentContext } = buildAngieV3LayoutPrompt( { mode: 'container-variation', at: 3 } );

		// Assert
		expect( agentContext?.instructions ).toContain( "Read the container's content first and reuse it" );
		expect( agentContext?.instructions ).toContain( 'Insert it at canvas index insertAt.' );
	} );
} );
