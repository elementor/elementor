import {
	createIconButtonDefinition,
	FILLED_LABEL_CLASS,
	FILLED_ROOT_CLASS,
	OUTLINE_LABEL_CLASS,
	ROOT_CLASS,
} from '../../__tests__/icon-button-definition-fixture';
import { getPartClasses } from '../get-part-classes';

describe( 'getPartClasses', () => {
	it( "should give each part its default, then the active option's class", () => {
		// Arrange.
		const definition = createIconButtonDefinition();

		// Act.
		const classes = getPartClasses( definition, { presets: { button_style: 'filled' } } );

		// Assert.
		expect( classes ).toEqual( {
			root: [ ROOT_CLASS, FILLED_ROOT_CLASS ],
			label: [ FILLED_LABEL_CLASS ],
		} );
	} );

	it( 'should skip parts the active option does not style', () => {
		// Arrange.
		const definition = createIconButtonDefinition();

		// Act.
		const classes = getPartClasses( definition, { presets: { button_style: 'outline' } } );

		// Assert.
		expect( classes.root ).toEqual( [ ROOT_CLASS ] );
		expect( classes.label ).toEqual( [ OUTLINE_LABEL_CLASS ] );
	} );

	it( 'should fall back to the preset default for a missing or unknown option', () => {
		// Arrange.
		const definition = createIconButtonDefinition();

		// Act.
		const withoutValues = getPartClasses( definition, undefined );
		const withUnknownOption = getPartClasses( definition, { presets: { button_style: 'removed' } } );

		// Assert.
		expect( withoutValues.label ).toEqual( [ FILLED_LABEL_CLASS ] );
		expect( withUnknownOption ).toEqual( withoutValues );
	} );

	it( 'should render no widget classes when the server sent no class map', () => {
		// Arrange.
		const { widget_styles: _widgetStyles, ...definition } = createIconButtonDefinition();

		// Act.
		const classes = getPartClasses( definition, { presets: { button_style: 'filled' } } );

		// Assert.
		expect( classes ).toEqual( {} );
	} );
} );
