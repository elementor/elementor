import { createMockPropType } from 'test-utils';
import { act, renderHook } from '@testing-library/react';

import { useSizeValue } from '../use-size-value';

const createDefaultPropType = ( settings = {} ) =>
	createMockPropType( {
		kind: 'union',
		prop_types: {
			size: createMockPropType( { key: 'size', kind: 'plain', settings } ),
		},
	} );

describe( 'useSizeValue', () => {
	describe( 'Initialization', () => {
		it( 'should parse initial value correctly', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();

			const { result } = renderHook( () => useSizeValue( '140px', onChange, onUnitChange ) );

			expect( result.current.currentValue ).toEqual( { size: 140, unit: 'px' } );
		} );

		it( 'should use default unit when value is empty', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();

			const { result } = renderHook( () => useSizeValue( '', onChange, onUnitChange ) );

			expect( result.current.currentValue ).toEqual( { size: null, unit: 'px' } );
		} );

		it( 'should handle auto value', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();
			const propType = createDefaultPropType( { available_units: [ 'px', 'auto' ] } );

			const { result } = renderHook( () => useSizeValue( 'auto', onChange, onUnitChange, propType ) );

			expect( result.current.currentValue ).toEqual( { size: '', unit: 'auto' } );
		} );

		it( 'should handle custom value with propTypeKey', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();

			const { result } = renderHook( () =>
				useSizeValue( 'calc(100% - 20px)', onChange, onUnitChange, undefined, 'global-custom-size-variable' )
			);

			expect( result.current.currentValue ).toEqual( { size: 'calc(100% - 20px)', unit: 'custom' } );
		} );

		it( 'should call onUnitChange on mount when unit is custom', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();

			renderHook( () =>
				useSizeValue( 'calc(100% - 20px)', onChange, onUnitChange, undefined, 'global-custom-size-variable' )
			);

			expect( onUnitChange ).toHaveBeenCalledWith( 'custom' );
		} );
	} );

	describe( 'Set Size', () => {
		it( 'should not update size when unit is auto', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();
			const propType = createDefaultPropType( { available_units: [ 'px', 'auto' ] } );

			const { result } = renderHook( () => useSizeValue( 'auto', onChange, onUnitChange, propType ) );

			act( () => {
				result.current.setSize( '100' );
			} );

			expect( result.current.currentValue ).toEqual( { size: '', unit: 'auto' } );
		} );

		it( 'should keep string value for custom unit', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();

			const { result } = renderHook( () =>
				useSizeValue( 'calc(100% - 20px)', onChange, onUnitChange, undefined, 'global-custom-size-variable' )
			);

			act( () => {
				result.current.setSize( 'clamp(1rem, 2rem, 10px)' );
			} );

			expect( result.current.currentValue ).toEqual( { size: 'clamp(1rem, 2rem, 10px)', unit: 'custom' } );
		} );
	} );

	describe( 'setUnit', () => {
		it( 'should call onUnitChange when unit changes', () => {
			const onChange = jest.fn();
			const onUnitChange = jest.fn();

			const { result } = renderHook( () => useSizeValue( '10px', onChange, onUnitChange ) );

			act( () => {
				result.current.setUnit( 'em' );
			} );

			expect( onUnitChange ).toHaveBeenCalledWith( 'em' );
		} );
	} );
} );
