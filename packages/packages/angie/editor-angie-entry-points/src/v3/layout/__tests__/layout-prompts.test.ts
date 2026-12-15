import { buildAngieV3LayoutPrompt } from '../../../prompts';

describe( 'buildAngieV3LayoutPrompt', () => {
	it( 'includes document type and position for a new layout', () => {
		// Act
		const prompt = buildAngieV3LayoutPrompt( {
			mode: 'new-layout',
			documentType: 'page',
			at: 2,
		} );

		// Assert
		expect( prompt ).toBe( 'Build a new section.\n\nDocument type: page\nInsertion position: canvas index 2' );
	} );

	it( 'includes the container id for variation mode', () => {
		// Act
		const prompt = buildAngieV3LayoutPrompt( {
			mode: 'container-variation',
			targetContainerId: 'abc123',
			documentType: 'page',
		} );

		// Assert
		expect( prompt ).toContain( 'abc123' );
	} );

	it( 'includes parent and replace ids for variation mode', () => {
		const prompt = buildAngieV3LayoutPrompt( {
			mode: 'container-variation',
			targetContainerId: 'abc123',
			parentContainerId: 'parent-1',
			replaceElementId: 'abc123',
			documentType: 'page',
		} );

		expect( prompt ).toContain( 'parent-1' );
		expect( prompt ).toContain( 'Replace element ID: abc123' );
	} );

	it( 'falls back to the clicked position when no index is given', () => {
		const prompt = buildAngieV3LayoutPrompt( { mode: 'new-layout', documentType: 'page' } );

		expect( prompt ).toContain( 'Insertion position: where the button was clicked' );
	} );

	it( 'omits empty optional lines for variation mode', () => {
		const prompt = buildAngieV3LayoutPrompt( {
			mode: 'container-variation',
			targetContainerId: 'abc123',
			documentType: 'page',
		} );

		expect( prompt ).not.toContain( 'Parent container ID' );
		expect( prompt ).not.toContain( 'Replace element ID' );
	} );

	it( 'builds the template library variation prompt', () => {
		const prompt = buildAngieV3LayoutPrompt( {
			mode: 'library-variation',
			libraryTemplateId: 77,
			libraryTemplateTitle: 'Hero',
			documentType: 'page',
			at: 0,
		} );

		expect( prompt ).toBe(
			'Create a variation of the Template Library block "Hero" (77).\n\nDocument type: page\nInsertion position: canvas index 0'
		);
	} );
} );
