import { buildAngieV3ConvertWidgetPrompt } from '../../../prompts';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementLabel: jest.fn(),
} ) );

describe( 'buildAngieV3ConvertWidgetPrompt', () => {
	it( 'names the widget and the element in one line and points at the snapshot tool', () => {
		// Act
		const prompt = buildAngieV3ConvertWidgetPrompt( {
			elementId: 'abc123',
			widgetTitle: 'Icon Box',
		} );

		// Assert
		expect( prompt ).toBe(
			'Convert the Icon Box (element abc123) to an atomic widget. Start with v3-widget-snapshot.'
		);
	} );

	it( 'keeps the line clean when the title has quotes or line breaks', () => {
		// Act
		const prompt = buildAngieV3ConvertWidgetPrompt( {
			elementId: 'abc123',
			widgetTitle: 'My "fancy"\nbox',
		} );

		// Assert
		expect( prompt ).toContain( "Convert the My 'fancy' box (element abc123)" );
	} );

	it( 'falls back to a generic name when the widget has no title', () => {
		// Act
		const prompt = buildAngieV3ConvertWidgetPrompt( { elementId: 'abc123' } );

		// Assert
		expect( prompt ).toBe(
			'Convert the widget (element abc123) to an atomic widget. Start with v3-widget-snapshot.'
		);
	} );
} );
