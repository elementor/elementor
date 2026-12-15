import { getWidgetsCache } from '../get-widgets-cache';
import { isAtomicElement } from '../is-atomic-element';

jest.mock( '../get-widgets-cache' );

describe( 'isAtomicElement', () => {
	beforeEach( () => {
		jest.mocked( getWidgetsCache ).mockReturnValue( {
			'e-heading': { atomic_props_schema: {} },
			'e-tabs': { meta: { is_compound: true } },
			heading: { controls: {} },
		} as unknown as ReturnType< typeof getWidgetsCache > );
	} );

	it( 'is true for an atomic widget', () => {
		expect( isAtomicElement( 'e-heading' ) ).toBe( true );
	} );

	it( 'is true for a compound element', () => {
		expect( isAtomicElement( 'e-tabs' ) ).toBe( true );
	} );

	it( 'is false for a V3 widget, an unknown type and no type', () => {
		expect( isAtomicElement( 'heading' ) ).toBe( false );
		expect( isAtomicElement( 'unknown' ) ).toBe( false );
		expect( isAtomicElement( undefined ) ).toBe( false );
	} );
} );
