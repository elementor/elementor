import { formatAngiePromptAsText, toAngiePrompt } from '../format-angie-prompt';

describe( 'formatAngiePromptAsText', () => {
	it( 'returns the prompt as is when there is no agent context', () => {
		// Act
		const text = formatAngiePromptAsText( { prompt: 'Write a heading' } );

		// Assert
		expect( text ).toBe( 'Write a heading' );
	} );

	it( 'puts the instructions and details first so the user-facing prompt stays last', () => {
		// Act
		const text = formatAngiePromptAsText( {
			prompt: 'Edit the text in this Heading.\n\nI want to: ',
			agentContext: {
				entryPoint: 'atomic-text',
				editor: 'atomic',
				elementId: 'abc123',
				instructions: 'Change only the text.',
			},
		} );

		// Assert
		expect( text ).toBe(
			'Change only the text.\n\neditor: atomic\nelementId: abc123\n\nEdit the text in this Heading.\n\nI want to: '
		);
	} );

	it( 'skips empty details and writes objects as JSON', () => {
		// Act
		const text = formatAngiePromptAsText( {
			prompt: 'Build a new section here about: ',
			agentContext: { entryPoint: 'classic-new-layout', insertAt: undefined, parent: null, size: { w: 1 } },
		} );

		// Assert
		expect( text ).toBe( 'size: {"w":1}\n\nBuild a new section here about: ' );
	} );
} );

describe( 'toAngiePrompt', () => {
	it.each( [
		[ 'a string', 'Hello', { prompt: 'Hello' } ],
		[ 'undefined', undefined, { prompt: '' } ],
		[
			'a two-part prompt',
			{ prompt: 'Hi', agentContext: { entryPoint: 'x' } },
			{ prompt: 'Hi', agentContext: { entryPoint: 'x' } },
		],
	] )( 'normalizes %s', ( _, input, expected ) => {
		// Act & Assert
		expect( toAngiePrompt( input ) ).toEqual( expected );
	} );
} );
