import { buildAngieV3TextPrompt } from '../../../prompts';

describe( 'buildAngieV3TextPrompt', () => {
	it( 'includes element, control, and the write-back tool name without embedding the current value', () => {
		// Arrange / Act
		const prompt = buildAngieV3TextPrompt( {
			elementId: 'el-1',
			controlName: 'title',
			controlType: 'text',
			currentValue: 'Hello',
		} );

		// Assert
		expect( prompt ).toContain( 'el-1' );
		expect( prompt ).toContain( 'title' );
		expect( prompt ).not.toContain( 'Hello' );
		expect( prompt ).toContain( 'existing text' );
		expect( prompt ).toContain( 'Use only v3-text-control' );
		expect( prompt ).toContain( 'Classic text control' );
		expect( prompt ).not.toContain( 'V3' );
		expect( prompt ).toContain( 'change its tone' );
	} );

	it( 'mentions an empty control when there is no current value', () => {
		// Arrange / Act
		const prompt = buildAngieV3TextPrompt( {
			elementId: 'el-1',
			controlName: 'title',
			controlType: 'textarea',
			currentValue: '   ',
		} );

		// Assert
		expect( prompt ).toContain( 'The control is empty.' );
		expect( prompt ).toContain( 'Write new text' );
	} );
} );
