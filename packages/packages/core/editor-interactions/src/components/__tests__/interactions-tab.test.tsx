import * as React from 'react';
import { type ElementInteractions, getElementInteractions } from '@elementor/editor-elements';
import { render, screen } from '@testing-library/react';

import { useElementInteractions } from '../../hooks/use-element-interactions';
import { registerInteractionsControl } from '../../interactions-controls-registry';
import { MAX_NUMBER_OF_INTERACTIONS } from '../interactions-list';
import { InteractionsTab } from '../interactions-tab';

jest.mock( '@elementor/editor-elements' );
jest.mock( '../../hooks/use-element-interactions' );
jest.mock( '../../utils/get-interactions-config', () => ( {
	getInteractionsConfig: jest.fn( () => ( {
		constants: {
			defaultDuration: 600,
			defaultDelay: 0,
			slideDistance: 100,
			scaleStart: 0,
			defaultEasing: 'easeIn',
		},
	} ) ),
} ) );

const ELEMENT_ID = 'part-1';
const EMPTY_STATE_TITLE = 'Animate elements with Interactions';

const createMockInteractionItem = ( index: number ) => ( {
	$$type: 'interaction-item',
	value: {
		interaction_id: { $$type: 'string', value: `id-${ index }` },
		trigger: { $$type: 'string', value: 'load' },
		animation: {
			$$type: 'animation-preset-props',
			value: {
				effect: { $$type: 'string', value: 'fade' },
				type: { $$type: 'string', value: 'in' },
				direction: { $$type: 'string', value: '' },
				timing_config: {
					$$type: 'timing-config',
					value: {
						duration: { $$type: 'size', value: { size: 600, unit: 'ms' } },
						delay: { $$type: 'size', value: { size: 0, unit: 'ms' } },
					},
				},
			},
		},
	},
} );

describe( 'InteractionsTab', () => {
	beforeEach( () => {
		jest.mocked( useElementInteractions ).mockReturnValue( { version: 1, items: [] } as ElementInteractions );
	} );

	it( 'shows the empty state when the element has no interactions', () => {
		// Act
		render( <InteractionsTab elementId={ ELEMENT_ID } /> );

		// Assert
		expect( screen.getByText( EMPTY_STATE_TITLE ) ).toBeInTheDocument();
	} );

	it( 'shows the list with its label instead of the empty state when the empty state is off', () => {
		// Act
		render( <InteractionsTab elementId={ ELEMENT_ID } label="Icon" showEmptyState={ false } /> );

		// Assert
		expect( screen.queryByText( EMPTY_STATE_TITLE ) ).not.toBeInTheDocument();
		expect( screen.getByText( 'Icon' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: /add/i } ) ).toBeInTheDocument();
	} );

	it( 'disables the add button once the element reaches the interaction limit', () => {
		// Arrange
		const items = Array.from( { length: MAX_NUMBER_OF_INTERACTIONS }, ( _, index ) =>
			createMockInteractionItem( index )
		);
		jest.mocked( useElementInteractions ).mockReturnValue( { version: 1, items } as ElementInteractions );

		// Act
		render( <InteractionsTab elementId={ ELEMENT_ID } label="Icon" showEmptyState={ false } /> );

		// Assert
		expect( screen.getByRole( 'button', { name: /add/i } ) ).toBeDisabled();
	} );

	it( 'counts hidden interactions toward the interaction limit', () => {
		// Arrange
		registerInteractionsControl( { type: 'effect', component: () => null, options: [ 'fade' ] } );
		const items = Array.from( { length: MAX_NUMBER_OF_INTERACTIONS }, ( _, index ) =>
			createMockInteractionItem( index )
		);
		const [ hiddenItem, ...visibleItems ] = items;
		hiddenItem.value.animation.value.effect.value = 'code';
		jest.mocked( getElementInteractions ).mockReturnValue( { version: 1, items } as ElementInteractions );
		jest.mocked( useElementInteractions ).mockReturnValue( {
			version: 1,
			items: visibleItems,
		} as ElementInteractions );

		// Act
		render( <InteractionsTab elementId={ ELEMENT_ID } label="Icon" showEmptyState={ false } /> );

		// Assert
		expect( screen.getByRole( 'button', { name: /add/i } ) ).toBeDisabled();
	} );
} );
