import { isAtomicElement } from '@elementor/editor-elements';
import { stylesRepository } from '@elementor/editor-styles-repository';

import { createModel, customCssStyle } from '../../__tests__/test-helpers';
import { getCustomCssStyleId, getInteractionCount, invalidateGlobalStyles, isV4Element } from '../layer-data';

jest.mock( '@elementor/editor-elements', () => ( { isAtomicElement: jest.fn() } ) );
jest.mock( '@elementor/editor-styles-repository', () => ( { stylesRepository: { all: jest.fn( () => [] ) } } ) );

describe( 'layer data', () => {
	beforeEach( () => {
		jest.mocked( isAtomicElement ).mockImplementation( ( type ) => 'e-heading' === type || 'e-flexbox' === type );
		invalidateGlobalStyles();
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'checks the widget type for widgets and the element type otherwise', () => {
		expect( isV4Element( createModel( { widgetType: 'e-heading' } ) ) ).toBe( true );
		expect( isV4Element( createModel( { widgetType: 'heading' } ) ) ).toBe( false );
		expect( isV4Element( createModel( { elType: 'e-flexbox' } ) ) ).toBe( true );
	} );

	it( 'counts interactions from the model, serialized or not', () => {
		expect( getInteractionCount( createModel( { interactions: { items: [ 1, 2 ] } } ) ) ).toBe( 2 );
		expect( getInteractionCount( createModel( { interactions: JSON.stringify( { items: [ 1 ] } ) } ) ) ).toBe( 1 );
		expect( getInteractionCount( createModel( { interactions: '{invalid' } ) ) ).toBe( 0 );
		expect( getInteractionCount( createModel() ) ).toBe( 0 );
	} );

	it( 'counts no interactions on a V3 element', () => {
		expect( getInteractionCount( createModel( { widgetType: 'heading', interactions: { items: [ 1 ] } } ) ) ).toBe(
			0
		);
	} );

	it( 'finds the local style with Custom CSS first', () => {
		// Arrange.
		const model = createModel( {
			styles: { local: customCssStyle( 'local', 'color: red;' ) },
			settings: { classes: { $$type: 'classes', value: [ 'global' ] } },
		} );
		jest.mocked( stylesRepository.all ).mockReturnValue( [ customCssStyle( 'global', 'color: blue;' ) ] as never );

		// Act & Assert.
		expect( getCustomCssStyleId( model ) ).toBe( 'local' );
	} );

	it( 'falls back to an applied class with Custom CSS', () => {
		// Arrange.
		const model = createModel( { settings: { classes: { $$type: 'classes', value: [ 'empty', 'global' ] } } } );
		jest.mocked( stylesRepository.all ).mockReturnValue( [
			customCssStyle( 'empty', '   ' ),
			customCssStyle( 'global', 'color: blue;' ),
		] as never );

		// Act & Assert.
		expect( getCustomCssStyleId( model ) ).toBe( 'global' );
	} );

	it( 'reads global classes once until they change', () => {
		// Arrange.
		const model = createModel( { settings: { classes: { $$type: 'classes', value: [ 'global' ] } } } );

		// Act.
		getCustomCssStyleId( model );
		getCustomCssStyleId( model );
		invalidateGlobalStyles();
		getCustomCssStyleId( model );

		// Assert.
		expect( stylesRepository.all ).toHaveBeenCalledTimes( 2 );
	} );
} );
