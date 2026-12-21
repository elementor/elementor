import { type Control } from '@elementor/editor-elements';

import { toQuickAccessControl } from '../widget-general-field';

const createControl = ( type: string ): Control => ( {
	type: 'control',
	value: { bind: 'paragraph', label: 'Text', type, props: {} },
} );

describe( 'toQuickAccessControl', () => {
	it( 'should hide the label and use full layout for a labeled-row removable switch', () => {
		// Arrange
		const control = createControl( 'svg-media' );

		// Act
		const quickAccessControl = toQuickAccessControl( control, 'List icon', {
			hideLabel: true,
			useFullWidthLayout: true,
		} );

		// Assert
		expect( quickAccessControl.value.label ).toBe( '' );
		expect( quickAccessControl.value.meta?.layout ).toBe( 'full' );
		expect( quickAccessControl.value.props?.controlVariant ).toBe( 'compact' );
	} );

	it( 'should keep the two-column layout when the labeled row shows the field label', () => {
		// Arrange
		const control = createControl( 'svg-media' );

		// Act
		const quickAccessControl = toQuickAccessControl( control, 'List icon' );

		// Assert
		expect( quickAccessControl.value.label ).toBe( 'List icon' );
		expect( quickAccessControl.value.meta?.layout ).toBe( 'two-columns' );
	} );
} );