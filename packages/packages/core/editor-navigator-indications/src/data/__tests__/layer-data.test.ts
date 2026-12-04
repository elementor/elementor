import { getElementInteractions, getElementStyles } from '@elementor/editor-elements';
import { stylesRepository } from '@elementor/editor-styles-repository';

import { createModel, customCssStyle, resetLegacyWindow, setupLegacyWindow } from '../../__tests__/test-helpers';
import { getCustomCssStyleId, getInteractionCount, invalidateLayerDataCache } from '../layer-data';

jest.mock( '@elementor/editor-elements', () => ( {
	getElementInteractions: jest.fn(),
	getElementStyles: jest.fn(),
} ) );
jest.mock( '@elementor/editor-styles-repository', () => ( {
	stylesRepository: { all: jest.fn( () => [] ) },
} ) );

const classes = ( ...ids: string[] ) => ( { classes: { $$type: 'classes', value: ids } } );

describe( 'layer data', () => {
	beforeEach( () => {
		setupLegacyWindow();
		invalidateLayerDataCache();
		jest.mocked( getElementInteractions ).mockReturnValue( undefined );
		jest.mocked( getElementStyles ).mockReturnValue( null );
		jest.mocked( stylesRepository.all ).mockReturnValue( [] );
	} );

	afterEach( () => {
		resetLegacyWindow();
		jest.clearAllMocks();
	} );

	describe( 'getInteractionCount', () => {
		it( 'counts interactions from the element', () => {
			// Arrange.
			jest.mocked( getElementInteractions ).mockReturnValue( { version: 1, items: [ {}, {} ] as never } );

			// Act.
			const count = getInteractionCount( createModel( { id: 'a' } ) );

			// Assert.
			expect( count ).toBe( 2 );
		} );

		it( 'falls back to serialized interactions on the model', () => {
			// Arrange.
			const model = createModel( { id: 'a', interactions: JSON.stringify( { items: [ {} ] } ) } );

			// Act.
			const count = getInteractionCount( model );

			// Assert.
			expect( count ).toBe( 1 );
		} );

		it( 'treats invalid serialized data as no interactions', () => {
			// Arrange.
			jest.mocked( getElementInteractions ).mockImplementation( () => {
				throw new SyntaxError( 'bad json' );
			} );
			const model = createModel( { id: 'a', interactions: '{not json' } );

			// Act.
			const count = getInteractionCount( model );

			// Assert.
			expect( count ).toBe( 0 );
		} );

		it( 'ignores V3 elements', () => {
			// Arrange.
			jest.mocked( getElementInteractions ).mockReturnValue( { version: 1, items: [ {} ] as never } );

			// Act.
			const count = getInteractionCount( createModel( { id: 'a', elType: 'section' } ) );

			// Assert.
			expect( count ).toBe( 0 );
		} );
	} );

	describe( 'getCustomCssStyleId', () => {
		it( 'prefers the element’s own style over applied classes', () => {
			// Arrange.
			jest.mocked( getElementStyles ).mockReturnValue( {
				local: customCssStyle( 'local', 'color: red;' ),
			} as never );
			jest.mocked( stylesRepository.all ).mockReturnValue( [
				customCssStyle( 'global', 'color: blue;' ),
			] as never );
			const model = createModel( { id: 'a', settings: classes( 'local', 'global' ) } );

			// Act.
			const styleId = getCustomCssStyleId( model );

			// Assert.
			expect( styleId ).toBe( 'local' );
		} );

		it( 'finds Custom CSS on an applied global class', () => {
			// Arrange.
			jest.mocked( stylesRepository.all ).mockReturnValue( [
				{ id: 'plain', variants: [ { custom_css: null } ] },
				customCssStyle( 'global', 'color: blue;' ),
			] as never );
			const model = createModel( { id: 'a', settings: classes( 'plain', 'global' ) } );

			// Act.
			const styleId = getCustomCssStyleId( model );

			// Assert.
			expect( styleId ).toBe( 'global' );
		} );

		it( 'ignores whitespace-only Custom CSS', () => {
			// Arrange.
			jest.mocked( getElementStyles ).mockReturnValue( { local: customCssStyle( 'local', '   ' ) } as never );

			// Act.
			const styleId = getCustomCssStyleId( createModel( { id: 'a' } ) );

			// Assert.
			expect( styleId ).toBeNull();
		} );

		it( 'reads global classes once until the cache is invalidated', () => {
			// Arrange.
			const model = createModel( { id: 'a', settings: classes( 'x', 'y' ) } );

			// Act.
			getCustomCssStyleId( model );
			getCustomCssStyleId( model );
			invalidateLayerDataCache();
			getCustomCssStyleId( model );

			// Assert.
			expect( stylesRepository.all ).toHaveBeenCalledTimes( 2 );
		} );
	} );
} );
