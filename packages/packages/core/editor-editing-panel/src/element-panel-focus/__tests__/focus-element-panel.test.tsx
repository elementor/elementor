import { act } from 'react';
import { getSessionStorageItem } from '@elementor/session';
import { renderHook } from '@testing-library/react';

import { useElement } from '../../contexts/element-context';
import { focusElementPanel } from '../focus-element-panel';
import { SECTION_REVEAL_TIMEOUT_MS, useSectionReveal } from '../section-reveal';

jest.mock( '../../contexts/element-context' );

const ELEMENT_ID = 'element-1';
const key = ( name: string ) => `elementor/editor-state/${ ELEMENT_ID }/${ name }`;

describe( 'focusElementPanel', () => {
	beforeEach( () => {
		jest.mocked( useElement ).mockReturnValue( {
			element: { id: ELEMENT_ID },
		} as unknown as ReturnType< typeof useElement > );
	} );

	afterEach( () => {
		sessionStorage.clear();
		jest.useRealTimers();
		jest.clearAllMocks();
	} );

	it( 'stores the tab and active style for the element', () => {
		// Act.
		focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleId: 'style-1' } );

		// Assert.
		expect( getSessionStorageItem( key( 'tab' ) ) ).toBe( 'style' );
		expect( getSessionStorageItem( key( 'active-style-id' ) ) ).toBe( 'style-1' );
	} );

	it( 'requests a reveal of the named section only', () => {
		// Arrange.
		focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleSection: 'Custom CSS' } );

		// Act.
		const { result: customCss } = renderHook( () => useSectionReveal( 'Custom CSS' ) );
		const { result: typography } = renderHook( () => useSectionReveal( 'Typography' ) );

		// Assert.
		expect( customCss.current.isRequested ).toBe( true );
		expect( typography.current.isRequested ).toBe( false );
	} );

	it( 'drops an earlier reveal request when focused without a section', () => {
		// Arrange.
		focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleSection: 'Custom CSS' } );

		// Act.
		focusElementPanel( { elementId: ELEMENT_ID, tab: 'interactions' } );
		const { result } = renderHook( () => useSectionReveal( 'Custom CSS' ) );

		// Assert.
		expect( result.current.isRequested ).toBe( false );
	} );

	it( 'clears the request once revealed', () => {
		// Arrange.
		focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleSection: 'Custom CSS' } );
		const { result } = renderHook( () => useSectionReveal( 'Custom CSS' ) );

		// Act.
		act( () => result.current.clear() );

		// Assert.
		expect( result.current.isRequested ).toBe( false );
	} );

	it( 'ignores a request that was never revealed in time', () => {
		// Arrange.
		jest.useFakeTimers();
		focusElementPanel( { elementId: ELEMENT_ID, tab: 'style', styleSection: 'Custom CSS' } );

		// Act.
		jest.advanceTimersByTime( SECTION_REVEAL_TIMEOUT_MS + 1 );
		const { result } = renderHook( () => useSectionReveal( 'Custom CSS' ) );

		// Assert.
		expect( result.current.isRequested ).toBe( false );
	} );
} );
