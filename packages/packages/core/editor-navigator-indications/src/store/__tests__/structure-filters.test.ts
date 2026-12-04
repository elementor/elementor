import { getCurrentDocument } from '@elementor/editor-documents';

import { resetLegacyWindow, setupLegacyWindow } from '../../__tests__/test-helpers';
import { getStructureFilters, setStructureFilters, subscribeToStructureFilters } from '../structure-filters';

jest.mock( '@elementor/editor-documents', () => ( { getCurrentDocument: jest.fn() } ) );

const mockDocument = ( id: number ) => {
	jest.mocked( getCurrentDocument ).mockReturnValue( { id } as never );
};

describe( 'structure filters', () => {
	beforeEach( () => {
		sessionStorage.clear();
		setupLegacyWindow();
		mockDocument( 1 );
		setStructureFilters( { interactions: false, css: false } );
	} );

	afterEach( () => {
		resetLegacyWindow();
		jest.clearAllMocks();
	} );

	it( 'keeps filters per document', () => {
		// Arrange.
		setStructureFilters( { interactions: true, css: false } );

		// Act.
		mockDocument( 2 );
		const otherDocument = getStructureFilters();
		mockDocument( 1 );
		const firstDocument = getStructureFilters();

		// Assert.
		expect( otherDocument ).toEqual( { interactions: false, css: false } );
		expect( firstDocument ).toEqual( { interactions: true, css: false } );
	} );

	it( 'drops the Custom CSS filter without Custom CSS access', () => {
		// Arrange.
		setupLegacyWindow( { isCustomCssAvailable: false } );

		// Act.
		setStructureFilters( { interactions: false, css: true } );

		// Assert.
		expect( getStructureFilters().css ).toBe( false );
	} );

	it( 'notifies subscribers when the filters change', () => {
		// Arrange.
		const listener = jest.fn();
		const unsubscribe = subscribeToStructureFilters( listener );

		// Act.
		setStructureFilters( { interactions: true, css: false } );
		unsubscribe();
		setStructureFilters( { interactions: false, css: false } );

		// Assert.
		expect( listener ).toHaveBeenCalledTimes( 1 );
	} );
} );
