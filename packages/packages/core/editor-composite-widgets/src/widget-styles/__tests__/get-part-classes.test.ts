import { createIconButtonDefinition } from '../../__tests__/icon-button-definition-fixture';
import { getPartClasses } from '../get-part-classes';

const ROOT_CLASS = 'e-w-elementor_icon-button__root';

describe( 'getPartClasses', () => {
	it( "should give each part its default, then the active option's class", () => {
		// Arrange.
		const definition = createIconButtonDefinition();

		// Act.
		const classes = getPartClasses( definition, { presets: { button_style: 'filled' } } );

		// Assert.
		expect( classes ).toEqual( {
			root: [ ROOT_CLASS, 'e-w-elementor_icon-button__root--button_style--filled' ],
			label: [ 'e-w-elementor_icon-button__label--button_style--filled' ],
		} );
	} );

	it( 'should skip parts the active option does not style', () => {
		// Arrange.
		const definition = createIconButtonDefinition();

		// Act.
		const classes = getPartClasses( definition, { presets: { button_style: 'outline' } } );

		// Assert.
		expect( classes.root ).toEqual( [ ROOT_CLASS ] );
		expect( classes.label ).toEqual( [ 'e-w-elementor_icon-button__label--button_style--outline' ] );
	} );

	it( 'should fall back to the preset default for a missing or unknown option', () => {
		// Arrange.
		const definition = createIconButtonDefinition();

		// Act.
		const withoutValues = getPartClasses( definition, undefined );
		const withUnknownOption = getPartClasses( definition, { presets: { button_style: 'removed' } } );

		// Assert.
		expect( withoutValues.label ).toEqual( [ 'e-w-elementor_icon-button__label--button_style--filled' ] );
		expect( withUnknownOption ).toEqual( withoutValues );
	} );
} );
