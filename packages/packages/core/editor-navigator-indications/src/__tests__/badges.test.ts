import { focusElementPanel } from '@elementor/editor-editing-panel';

import { addIndicationBadges, CUSTOM_CSS_SECTION_NAME, matchesStructureFilters } from '../badges';
import { getCustomCssStyleId, getInteractionCount } from '../data/layer-data';
import { type NavigatorBadge } from '../legacy/types';
import { PREFERENCE_KEYS } from '../store/indication-visibility';
import { createModel, resetLegacyWindow, setupLegacyWindow } from './test-helpers';

jest.mock( '@elementor/editor-editing-panel', () => ( { focusElementPanel: jest.fn() } ) );
jest.mock( '../data/layer-data' );

const ELEMENT_ID = 'element-1';
const STYLE_ID = 'e-style-1';

const getBadge = ( badges: NavigatorBadge[], id: string ) => badges.find( ( badge ) => badge.id === id );

describe( 'indication badges', () => {
	beforeEach( () => {
		setupLegacyWindow();
		jest.mocked( getInteractionCount ).mockReturnValue( 3 );
		jest.mocked( getCustomCssStyleId ).mockReturnValue( STYLE_ID );
	} );

	afterEach( () => {
		resetLegacyWindow();
		jest.clearAllMocks();
	} );

	it( 'adds Interactions and Custom CSS badges to a V4 element', () => {
		// Act.
		const badges = addIndicationBadges( [], createModel( { id: ELEMENT_ID } ) );

		// Assert.
		expect( badges.map( ( badge ) => badge.id ) ).toEqual( [ 'interactions', 'custom-css' ] );
		expect( getBadge( badges, 'interactions' ) ).toMatchObject( {
			icon: 'eicon-flash',
			title: 'Open item interactions',
			label: 'Open item interactions (3 interactions)',
			countLabel: '3',
			replacesIndicator: 'motionFX',
		} );
		expect( getBadge( badges, 'custom-css' ) ).toMatchObject( {
			icon: 'eicon-code-bold',
			label: 'Open item Custom CSS',
			replacesIndicator: 'customCSS',
		} );
	} );

	it( 'shows no count for a single interaction', () => {
		// Arrange.
		jest.mocked( getInteractionCount ).mockReturnValue( 1 );

		// Act.
		const badges = addIndicationBadges( [], createModel( { id: ELEMENT_ID } ) );

		// Assert.
		expect( getBadge( badges, 'interactions' )?.countLabel ).toBe( '' );
	} );

	it( 'leaves V3 elements unchanged', () => {
		// Arrange.
		const existing = [ { id: 'other' } as NavigatorBadge ];

		// Act.
		const badges = addIndicationBadges( existing, createModel( { id: ELEMENT_ID, elType: 'section' } ) );

		// Assert.
		expect( badges ).toBe( existing );
	} );

	it( 'hides badges the user turned off in preferences', () => {
		// Arrange.
		setupLegacyWindow( { preferences: { [ PREFERENCE_KEYS.interactions ]: '' } } );

		// Act.
		const badges = addIndicationBadges( [], createModel( { id: ELEMENT_ID } ) );

		// Assert.
		expect( badges.map( ( badge ) => badge.id ) ).toEqual( [ 'custom-css' ] );
	} );

	it( 'never shows the Custom CSS badge without Custom CSS access', () => {
		// Arrange.
		setupLegacyWindow( { isCustomCssAvailable: false } );

		// Act.
		const badges = addIndicationBadges( [], createModel( { id: ELEMENT_ID } ) );

		// Assert.
		expect( badges.map( ( badge ) => badge.id ) ).toEqual( [ 'interactions' ] );
	} );

	it( 'opens the Custom CSS section of the style that has it', () => {
		// Arrange.
		const model = createModel( { id: ELEMENT_ID } );
		const badge = getBadge( addIndicationBadges( [], model ), 'custom-css' );

		// Act.
		badge?.onClick( model );

		// Assert.
		expect( focusElementPanel ).toHaveBeenCalledWith( {
			elementId: ELEMENT_ID,
			tab: 'style',
			styleId: STYLE_ID,
			styleSection: CUSTOM_CSS_SECTION_NAME,
		} );
	} );

	it( 'opens the Interactions tab', () => {
		// Arrange.
		const model = createModel( { id: ELEMENT_ID } );
		const badge = getBadge( addIndicationBadges( [], model ), 'interactions' );

		// Act.
		badge?.onClick( model );

		// Assert.
		expect( focusElementPanel ).toHaveBeenCalledWith( { elementId: ELEMENT_ID, tab: 'interactions' } );
	} );

	it( 'matches the filter on either selected kind', () => {
		// Arrange.
		jest.mocked( getInteractionCount ).mockReturnValue( 0 );
		const model = createModel( { id: ELEMENT_ID } );

		// Act.
		const byInteractions = matchesStructureFilters( model, { interactions: true, css: false } );
		const byCss = matchesStructureFilters( model, { interactions: false, css: true } );

		// Assert.
		expect( byInteractions ).toBe( false );
		expect( byCss ).toBe( true );
	} );
} );
