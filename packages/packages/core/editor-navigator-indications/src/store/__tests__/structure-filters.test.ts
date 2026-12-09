import { isCustomCssAvailable } from '../../config';
import { type LegacyWindow } from '../../legacy/types';
import {
	getStructureFilters,
	isFiltering,
	refreshStructureFilters,
	setStructureFilters,
	subscribeToStructureFilters,
} from '../structure-filters';

jest.mock( '../../config' );

const showDocument = ( id: number ) => {
	( window as LegacyWindow ).elementor = { documents: { getCurrentId: () => id } };
};

describe( 'structure filters', () => {
	beforeEach( () => {
		sessionStorage.clear();
		jest.mocked( isCustomCssAvailable ).mockReturnValue( true );
		showDocument( 1 );
		setStructureFilters( { interactions: false, css: false } );
	} );

	afterEach( () => {
		delete ( window as LegacyWindow ).elementor;
		jest.clearAllMocks();
	} );

	it( 'keeps filters per document', () => {
		// Arrange.
		setStructureFilters( { interactions: true, css: false } );

		// Act.
		showDocument( 2 );
		const otherDocument = getStructureFilters();
		showDocument( 1 );
		const firstDocument = getStructureFilters();

		// Assert.
		expect( otherDocument ).toEqual( { interactions: false, css: false } );
		expect( firstDocument ).toEqual( { interactions: true, css: false } );
	} );

	it( 'returns the same object until the filters change', () => {
		// Act.
		const first = getStructureFilters();
		const second = getStructureFilters();

		// Assert.
		expect( first ).toBe( second );
	} );

	it( 'drops the Custom CSS filter without Custom CSS access', () => {
		// Arrange.
		jest.mocked( isCustomCssAvailable ).mockReturnValue( false );

		// Act.
		setStructureFilters( { interactions: false, css: true } );

		// Assert.
		expect( getStructureFilters().css ).toBe( false );
	} );

	it( 'notifies subscribers on a change and on a refresh', () => {
		// Arrange.
		const listener = jest.fn();
		const unsubscribe = subscribeToStructureFilters( listener );

		// Act.
		setStructureFilters( { interactions: true, css: false } );
		refreshStructureFilters();
		unsubscribe();
		setStructureFilters( { interactions: false, css: false } );

		// Assert.
		expect( listener ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'is filtering when any filter is on', () => {
		expect( isFiltering( { interactions: false, css: false } ) ).toBe( false );
		expect( isFiltering( { interactions: false, css: true } ) ).toBe( true );
	} );
} );
