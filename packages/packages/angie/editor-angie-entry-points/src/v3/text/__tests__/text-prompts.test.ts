import { getElementLabel } from '@elementor/editor-elements';

import { buildAngieV3TextPrompt } from '../../../prompts';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn( () => 'Heading' ),
} ) );

describe( 'buildAngieV3TextPrompt', () => {
	it( 'shows a plain request and keeps the IDs and tool name in the hidden context', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3TextPrompt( {
			elementId: 'el-1',
			controlName: 'title',
			controlType: 'text',
			currentValue: 'Hello',
		} );

		// Assert
		expect( getElementLabel ).toHaveBeenCalledWith( 'el-1' );
		expect( prompt ).toBe( 'Improve the title text in this Heading.' );
		expect( agentContext ).toEqual( {
			entryPoint: 'classic-text',
			editor: 'classic',
			elementId: 'el-1',
			controlName: 'title',
			controlType: 'text',
			instructions: expect.stringContaining( 'Use only v3-text-control' ),
		} );
		expect( agentContext?.instructions ).toContain( 'change its tone' );
		expect( agentContext?.instructions ).toContain( 'Read the current text with v3-text-control first.' );
		expect( JSON.stringify( { prompt, agentContext } ) ).not.toContain( 'Hello' );
	} );

	it( 'asks to write new text when the control is empty', () => {
		// Act
		const { prompt, agentContext } = buildAngieV3TextPrompt( {
			elementId: 'el-1',
			controlName: 'editor',
			controlType: 'wysiwyg',
			currentValue: '   ',
		} );

		// Assert
		expect( prompt ).toBe( 'Write the text for this Heading.' );
		expect( agentContext?.instructions ).toContain( 'The control is empty.' );
	} );

	it.each( [
		[ 'post_title', 'Page title', 'Improve my page title.', 'Base it on the page content' ],
		[ 'site_name', 'My site', 'Improve my site name.', "site's content and branding" ],
		[ 'site_description', 'Just another site', 'Improve my site description.', "site's content and branding" ],
	] )( 'gives the %s settings field its own wording, with no element', ( controlName, value, expected, hint ) => {
		// Act
		const { prompt, agentContext } = buildAngieV3TextPrompt( { controlName, currentValue: value } );

		// Assert
		expect( prompt ).toBe( expected );
		expect( prompt ).not.toContain( 'this element' );
		expect( agentContext?.instructions ).toContain( hint );
	} );

	it( 'asks to write a site description when the field is empty', () => {
		// Act
		const { prompt } = buildAngieV3TextPrompt( { controlName: 'site_description', currentValue: '' } );

		// Assert
		expect( prompt ).toBe( 'Write my site description.' );
	} );
} );
