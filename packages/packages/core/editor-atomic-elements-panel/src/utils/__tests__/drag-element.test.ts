import { endDragElementFromPanel, startDragElementFromPanel } from '@elementor/editor-canvas';

import { isDraggableTile, startTileDrag } from '../drag-element';

jest.mock( '@elementor/editor-canvas', () => ( {
	endDragElementFromPanel: jest.fn(),
	startDragElementFromPanel: jest.fn(),
} ) );

const tile = {
	elType: 'widget',
	widgetType: 'e-heading',
	title: 'Heading',
	settings: { title: 'x' },
	custom: { isPreset: true },
};

describe( 'drag-element', () => {
	beforeEach( () => {
		( window as unknown as { elementor: unknown } ).elementor = {
			channels: { editor: {}, panelElements: {} },
			modules: { elements: { models: { Element: jest.fn() } } },
			userCan: () => true,
		};
	} );

	it( 'should drag the click-insert model with its custom data', () => {
		// Arrange.
		const event = { currentTarget: document.createElement( 'button' ) } as unknown as React.DragEvent;

		// Act.
		startTileDrag( tile, event );

		// Assert.
		expect( startDragElementFromPanel ).toHaveBeenCalledWith(
			{ elType: 'widget', widgetType: 'e-heading', title: 'Heading' },
			event,
			tile.custom,
			undefined
		);
	} );

	it( 'should end the drag once when the tile is removed from the page before dragend', () => {
		// Arrange.
		const tileElement = document.createElement( 'button' );
		document.body.appendChild( tileElement );
		startTileDrag( tile, { currentTarget: tileElement } as unknown as React.DragEvent );
		tileElement.remove();

		// Act.
		tileElement.dispatchEvent( new Event( 'dragend' ) );
		tileElement.dispatchEvent( new Event( 'dragend' ) );

		// Assert.
		expect( endDragElementFromPanel ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not be draggable before the editor is ready, when locked, or when not editable', () => {
		// Act & Assert.
		expect( isDraggableTile( tile ) ).toBe( true );
		expect( isDraggableTile( { ...tile, promotionType: 'atomic-form' } ) ).toBe( false );
		expect( isDraggableTile( { ...tile, editable: false } ) ).toBe( false );

		( window as unknown as { elementor: unknown } ).elementor = {};

		expect( isDraggableTile( tile ) ).toBe( false );
	} );
} );
