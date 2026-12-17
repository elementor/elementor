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
} );
