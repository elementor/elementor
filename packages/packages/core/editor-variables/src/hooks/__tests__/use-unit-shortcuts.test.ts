import { act, renderHook } from '@testing-library/react';

import { type SizeValue } from '../../types';
import { useUnitShortcuts } from '../use-unit-shortcuts';

describe( 'useUnitShortcuts', () => {
	const createKeyboardEvent = ( key: string ): React.KeyboardEvent< HTMLInputElement > =>
		( {
			key,
			preventDefault: jest.fn(),
		} ) as unknown as React.KeyboardEvent< HTMLInputElement >;

	it( 'should call onUnitMatched when a matching unit is found', () => {
		const onUnitMatched = jest.fn();
		const units: SizeValue[ 'unit' ][] = [ 'px', 'em', 'rem', '%' ];

		const { result } = renderHook( () => useUnitShortcuts( 'rem', units, onUnitMatched ) );

		act( () => {
			result.current( createKeyboardEvent( 'p' ) );
		} );

		expect( onUnitMatched ).toHaveBeenCalledWith( 'px' );
	} );

	it( 'should not call onUnitMatched  when no unit matches', () => {
		const onUnitMatched = jest.fn();
		const units: SizeValue[ 'unit' ][] = [ 'px', 'em', 'rem' ];

		const { result } = renderHook( () => useUnitShortcuts( 'px', units, onUnitMatched ) );

		act( () => {
			result.current( createKeyboardEvent( 't' ) );
		} );

		expect( onUnitMatched ).not.toHaveBeenCalled();
	} );

	it( 'should handle % key as valid input', () => {
		const onUnitMatched = jest.fn();
		const units: SizeValue[ 'unit' ][] = [ 'px', '%', 'em' ];

		const { result } = renderHook( () => useUnitShortcuts( 'px', units, onUnitMatched ) );

		act( () => {
			result.current( createKeyboardEvent( '%' ) );
		} );

		expect( onUnitMatched ).toHaveBeenCalledWith( '%' );
	} );

	it( 'should buffer multiple key presses to match multi-character units', () => {
		const onUnitMatched = jest.fn();
		const units: SizeValue[ 'unit' ][] = [ 'px', 'em', 'rem', 'vw', 'vh' ];

		const { result } = renderHook( () => useUnitShortcuts( 'px', units, onUnitMatched ) );

		act( () => {
			result.current( createKeyboardEvent( 'r' ) );
		} );

		expect( onUnitMatched ).toHaveBeenCalledWith( 'rem' );

		onUnitMatched.mockClear();

		act( () => {
			result.current( createKeyboardEvent( 'e' ) );
		} );

		expect( onUnitMatched ).toHaveBeenCalledWith( 'rem' );

		onUnitMatched.mockClear();

		act( () => {
			result.current( createKeyboardEvent( 'm' ) );
		} );

		expect( onUnitMatched ).toHaveBeenCalledWith( 'rem' );
	} );

	it( 'should convert uppercase keys to lowercase', () => {
		const onUnitMatched = jest.fn();
		const units: SizeValue[ 'unit' ][] = [ 'px', 'em', 'rem' ];

		const { result } = renderHook( () => useUnitShortcuts( 'em', units, onUnitMatched ) );

		act( () => {
			result.current( createKeyboardEvent( 'P' ) );
		} );

		expect( onUnitMatched ).toHaveBeenCalledWith( 'px' );
	} );

	it( 'should handle empty units array', () => {
		const onUnitMatched = jest.fn();
		const units: SizeValue[ 'unit' ][] = [];

		const { result } = renderHook( () => useUnitShortcuts( 'px', units, onUnitMatched ) );

		act( () => {
			result.current( createKeyboardEvent( 'p' ) );
		} );

		expect( onUnitMatched ).not.toHaveBeenCalled();
	} );

	it( 'should prioritize exact buffer match over partial matches', () => {
		const onUnitMatched = jest.fn();
		const units: SizeValue[ 'unit' ][] = [ 'em', 'rem' ];

		const { result } = renderHook( () => useUnitShortcuts( 'rem', units, onUnitMatched ) );

		act( () => {
			result.current( createKeyboardEvent( 'e' ) );
		} );

		onUnitMatched.mockClear();

		act( () => {
			result.current( createKeyboardEvent( 'm' ) );
		} );

		expect( onUnitMatched ).toHaveBeenCalledWith( 'em' );
	} );
} );
