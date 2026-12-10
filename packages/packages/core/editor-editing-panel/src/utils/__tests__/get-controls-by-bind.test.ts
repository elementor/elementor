import { type Control, type ControlItem } from '@elementor/editor-elements';

import { getControlsByBind } from '../get-controls-by-bind';

const createControl = ( bind: string ): Control => ( {
	type: 'control',
	value: { bind, label: bind, type: 'text', props: {} },
} );

describe( 'getControlsByBind', () => {
	it( 'should index controls by bind, inside sections included, and skip element controls', () => {
		// Arrange
		const title = createControl( 'title' );
		const link = createControl( 'link' );
		const controls: ControlItem[] = [
			title,
			{ type: 'section', value: { label: 'Settings', items: [ link ] } },
			{ type: 'element-control', value: { type: 'display-conditions', label: 'Display Conditions', props: {} } },
		];

		// Act
		const controlsByBind = getControlsByBind( controls );

		// Assert
		expect( controlsByBind ).toEqual( { title, link } );
	} );
} );
