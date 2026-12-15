import { type InteractionItemPropValue, type V1ElementData } from '@elementor/editor-elements';
import { isTempId } from '@elementor/editor-interactions';

import { withOwnInteractionIds } from '../with-own-interaction-ids';

function createItem( id?: string ): InteractionItemPropValue {
	return {
		$$type: 'interaction-item',
		value: {
			...( id && { interaction_id: { $$type: 'string', value: id } } ),
			trigger: { $$type: 'string', value: 'load' },
			animation: {
				$$type: 'animation-preset-props',
				value: {
					effect: { $$type: 'string', value: 'fade' },
					type: { $$type: 'string', value: 'in' },
				},
			},
		},
	} as InteractionItemPropValue;
}

describe( 'withOwnInteractionIds', () => {
	it( 'replaces interaction ids across the whole tree with fresh temp ids without mutating the source', () => {
		// Arrange.
		const source: V1ElementData = {
			id: 'root',
			elType: 'e-flexbox',
			interactions: { version: 1, items: [ createItem( 'stored-root' ) ] },
			elements: [
				{
					id: 'child',
					elType: 'widget',
					widgetType: 'e-heading',
					interactions: { version: 1, items: [ createItem() ] },
				},
			],
		};

		// Act.
		const first = withOwnInteractionIds( source );
		const second = withOwnInteractionIds( source );

		// Assert.
		const ids = [ first, second ].flatMap( ( copy ) => [
			typeof copy.interactions === 'object' ? copy.interactions.items[ 0 ].value.interaction_id?.value : null,
			typeof copy.elements?.[ 0 ].interactions === 'object'
				? copy.elements[ 0 ].interactions.items[ 0 ].value.interaction_id?.value
				: null,
		] );

		expect( ids.every( ( id ) => typeof id === 'string' && isTempId( id ) ) ).toBe( true );
		expect( new Set( ids ).size ).toBe( 4 );
		expect(
			typeof source.interactions === 'object' ? source.interactions.items[ 0 ].value.interaction_id?.value : null
		).toBe( 'stored-root' );
	} );
} );
