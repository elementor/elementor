import { connectStructure } from '../controller';
import { getCustomCssStyleId, getInteractionCount } from '../data/layer-data';
import { type NavigatorLayout } from '../legacy/types';
import { getFilterResult } from '../store/filter-result';
import { setStructureFilters } from '../store/structure-filters';
import { createModel, createRoot, resetLegacyWindow, setupLegacyWindow } from './test-helpers';

jest.mock( '@elementor/editor-documents', () => ( { getCurrentDocument: () => ( { id: 1 } ) } ) );
jest.mock( '@elementor/editor-editing-panel', () => ( { focusElementPanel: jest.fn() } ) );
jest.mock( '@elementor/editor-styles-repository', () => ( {
	stylesRepository: { subscribe: jest.fn( () => jest.fn() ) },
} ) );
jest.mock( '../data/layer-data', () => ( {
	...jest.requireActual( '../data/layer-data' ),
	getInteractionCount: jest.fn(),
	getCustomCssStyleId: jest.fn(),
} ) );

const createLayout = (): NavigatorLayout => ( {
	getRootModel: () =>
		createRoot( [
			createModel( {
				id: 'parent',
				elType: 'e-flexbox',
				children: [ createModel( { id: 'with-interactions' } ) ],
			} ),
			createModel( { id: 'plain' } ),
		] ),
	getHeaderActionsElement: jest.fn(),
	getElementsFooterElement: jest.fn(),
	onRowsChange: jest.fn( () => jest.fn() ),
	refreshElementBadges: jest.fn(),
	applyStructureFilter: jest.fn(),
} );

describe( 'connectStructure', () => {
	let rafCallbacks: FrameRequestCallback[];

	beforeEach( () => {
		setupLegacyWindow();
		sessionStorage.clear();
		setStructureFilters( { interactions: false, css: false } );
		rafCallbacks = [];
		jest.spyOn( window, 'requestAnimationFrame' ).mockImplementation( ( callback: FrameRequestCallback ) => {
			rafCallbacks.push( callback );
			return rafCallbacks.length;
		} );
		jest.spyOn( window, 'cancelAnimationFrame' ).mockImplementation( () => {} );
		jest.mocked( getInteractionCount ).mockImplementation( ( model ) =>
			'with-interactions' === model.get( 'id' ) ? 2 : 0
		);
		jest.mocked( getCustomCssStyleId ).mockReturnValue( null );
	} );

	afterEach( () => {
		resetLegacyWindow();
		jest.restoreAllMocks();
	} );

	const flushFrames = () => rafCallbacks.splice( 0 ).forEach( ( callback ) => callback( 0 ) );

	it( 'applies the current filter and refreshes badges when connected', () => {
		// Arrange.
		const layout = createLayout();

		// Act.
		const disconnect = connectStructure( layout );

		// Assert.
		expect( layout.applyStructureFilter ).toHaveBeenCalledWith( {
			isActive: false,
			matchIds: new Set(),
			contextIds: new Set(),
		} );
		expect( layout.refreshElementBadges ).toHaveBeenCalledTimes( 1 );

		disconnect();
	} );

	it( 'filters to matches and their ancestors in one frame, however many changes', () => {
		// Arrange.
		const layout = createLayout();
		const disconnect = connectStructure( layout );

		// Act.
		setStructureFilters( { interactions: true, css: false } );
		window.dispatchEvent( new CustomEvent( 'elementor/element/update_interactions' ) );
		flushFrames();

		// Assert.
		expect( layout.applyStructureFilter ).toHaveBeenCalledTimes( 2 );
		expect( layout.applyStructureFilter ).toHaveBeenLastCalledWith( {
			isActive: true,
			matchIds: new Set( [ 'with-interactions' ] ),
			contextIds: new Set( [ 'document', 'parent' ] ),
		} );
		expect( getFilterResult() ).toEqual( { isActive: true, matchCount: 1 } );

		disconnect();
	} );

	it( 'stops syncing once disconnected', () => {
		// Arrange.
		const layout = createLayout();
		const disconnect = connectStructure( layout );

		// Act.
		disconnect();
		setStructureFilters( { interactions: true, css: false } );
		window.dispatchEvent( new CustomEvent( 'elementor/element/update_interactions' ) );
		flushFrames();

		// Assert.
		expect( layout.applyStructureFilter ).toHaveBeenCalledTimes( 1 );
	} );
} );
