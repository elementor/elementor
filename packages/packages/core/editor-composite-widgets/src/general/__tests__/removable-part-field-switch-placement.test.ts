import { type Control, type ControlLayout } from '@elementor/editor-elements';

import { getRemovablePartFieldSwitchPlacement } from '../removable-part-field-switch-placement';

const createControl = ( type: string, layout?: ControlLayout ): Control => ( {
	type: 'control',
	value: {
		bind: 'test',
		label: 'Test',
		type,
		props: {},
		...( layout ? { meta: { layout } } : {} ),
	},
} );

describe( 'getRemovablePartFieldSwitchPlacement', () => {
	it( 'should place the switch on a labeled row for svg-media controls', () => {
		// Act
		const placement = getRemovablePartFieldSwitchPlacement( createControl( 'svg-media' ) );

		// Assert
		expect( placement ).toBe( 'labeled-row' );
	} );

	it( 'should place the switch on a labeled row for video controls', () => {
		// Act
		const placement = getRemovablePartFieldSwitchPlacement( createControl( 'video' ) );

		// Assert
		expect( placement ).toBe( 'labeled-row' );
	} );

	it( 'should place the switch in the control header for inline editing controls', () => {
		// Act
		const placement = getRemovablePartFieldSwitchPlacement( createControl( 'inline-editing' ) );

		// Assert
		expect( placement ).toBe( 'control-header' );
	} );

	it( 'should respect an explicit two-column layout override', () => {
		// Act
		const placement = getRemovablePartFieldSwitchPlacement( createControl( 'inline-editing', 'two-columns' ) );

		// Assert
		expect( placement ).toBe( 'labeled-row' );
	} );
} );
