import { act } from 'react';
import { getSessionStorageItem, setSessionStorageItem } from '@elementor/session';
import { renderHook } from '@testing-library/react';

import { useElement } from '../../contexts/element-context';
import { useStateByElement } from '../../hooks/use-state-by-element';
import { focusElementPanel } from '../focus-element-panel';
import { clearStyleSectionReveal, useStyleSectionReveal } from '../style-section-reveal';

jest.mock( '../../contexts/element-context' );
jest.mock( '@elementor/session' );

const ELEMENT_ID = 'element-1';
const OTHER_ELEMENT_ID = 'element-2';
const STYLE_ID = 'e-style-1';
const SECTION_NAME = 'Custom CSS';

describe( 'focusElementPanel', () => {
	let store: Record< string, unknown >;

	beforeEach( () => {
		store = {};
		jest.mocked( useElement ).mockReturnValue( {
			element: { id: ELEMENT_ID },
		} as unknown as ReturnType< typeof useElement > );
		jest.mocked( getSessionStorageItem ).mockImplementation( ( key: string ) => store[ key ] as never );
		jest.mocked( setSessionStorageItem ).mockImplementation( ( key: string, value: unknown ) => {
			store[ key ] = value;
		} );
	} );

	afterEach( () => {
		clearStyleSectionReveal();
		jest.clearAllMocks();
	} );

	it( 'stores the tab and the active style for the element', () => {
		// Act.
		focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleId: STYLE_ID } );

		// Assert.
		expect( store[ `elementor/editor-state/${ ELEMENT_ID }/tab` ] ).toBe( 'style' );
		expect( store[ `elementor/editor-state/${ ELEMENT_ID }/active-style-id` ] ).toBe( STYLE_ID );
	} );

	it( 'switches the tab of a panel that is already open for the element', () => {
		// Arrange.
		const { result } = renderHook( () => useStateByElement( 'tab', 'settings' ) );

		// Act.
		act( () => {
			focusElementPanel( { elementId: ELEMENT_ID, tab: 'interactions' } );
		} );

		// Assert.
		expect( result.current[ 0 ] ).toBe( 'interactions' );
	} );

	it( 'requests a reveal of the style section for that element only', () => {
		// Arrange.
		const { result: target } = renderHook( () => useStyleSectionReveal( ELEMENT_ID, SECTION_NAME ) );
		const { result: otherElement } = renderHook( () => useStyleSectionReveal( OTHER_ELEMENT_ID, SECTION_NAME ) );
		const { result: otherSection } = renderHook( () => useStyleSectionReveal( ELEMENT_ID, 'Typography' ) );

		// Act.
		act( () => {
			focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleSection: SECTION_NAME } );
		} );

		// Assert.
		expect( target.current ).toBe( true );
		expect( otherElement.current ).toBe( false );
		expect( otherSection.current ).toBe( false );
	} );

	it( 'stops requesting the reveal once it is cleared', () => {
		// Arrange.
		const { result } = renderHook( () => useStyleSectionReveal( ELEMENT_ID, SECTION_NAME ) );

		act( () => {
			focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleSection: SECTION_NAME } );
		} );

		// Act.
		act( () => {
			clearStyleSectionReveal();
		} );

		// Assert.
		expect( result.current ).toBe( false );
	} );
} );
